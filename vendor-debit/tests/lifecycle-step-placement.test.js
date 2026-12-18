'use strict';
// Where two simulated events sit in the flow: the vendor's reply belongs to Collection, after the debit note goes out,
// and the commercial activity sits between the programme load (Front Office) and the claim (Back Office).
const test=require('node:test'),assert=require('node:assert/strict');
const m=require('../core/lifecycle-model'),ap=require('../core/lifecycle-autopilot'),steps=require('../core/lifecycle-steps');
const ui=require('../demo/lifecycle/autopilot-ui'),screens=require('../demo/lifecycle/lifecycle-screens');
const fresh=()=>JSON.parse(JSON.stringify(m.makeCases().find(c=>c.scenario==='LC-S01'&&c.stage===0)));
const esc=s=>String(s??'').replace(/[&<>"']/g,'');
const h={esc,steps,model:m,lastStep:()=>null,money:(c,v)=>String(v)+' '+c.currency,totals:m.totals,STAGES:m.STAGES};
const advanceTo=(c,stop)=>{for(let n=0;n<80;n++){const mv=ap.nextMove(c);if(mv.kind==='HANDOVER'&&!stop(c,mv)){ap.handover(c,'QA');continue;}if(stop(c,mv)||!['ACT','AGENT','FAIL'].includes(mv.kind))return mv;ap.step(c,{expected:mv.id,simulateAgents:true});}throw Error('did not settle');};

test('Front Office shows no vendor reply choice; it appears once Back Office starts and locks once the vendor has replied',()=>{
 const c=fresh();ap.start(c,{});
 const fo=ui.panel(c,h);
 assert.doesNotMatch(fo,/data-apset="vendorScenario"/);assert.doesNotMatch(fo,/Vendor reply to simulate|Vendor replied|Vendor.s reply at Collection/);
 assert.doesNotMatch(c.history.at(-1).detail,/Vendor reply/,'the autopilot start at Front Office does not mention the vendor reply');
 advanceTo(c,x=>x.stage>=1);assert.equal(c.stage,1);
 const bo=ui.panel(c,h);
 assert.match(bo,/Vendor's reply at Collection \(simulated\)<select data-apset="vendorScenario">/);assert.match(bo,/Vendor reply to simulate at Collection: Credit note for the full claim/);
 ap.configure(c,{vendorScenario:'DISPUTE'});assert.equal(c.autopilot.vendorScenario,'DISPUTE');
 advanceTo(c,(x,mv)=>x.stage>=2&&(x.recovery?.credits?.length||x.recovery?.dispute||x.recovery?.noResponse));
 const col=ui.panel(c,h);
 assert.match(col,/data-apset="vendorScenario" disabled/);assert.match(col,/Vendor replied: Disputes part of the claim/);
});

test('the commercial activity is shown between the programme load and the claim, and waits for its step',()=>{
 const c=fresh();ap.start(c,{});
 advanceTo(c,x=>x.stage>=1);
 const pause=ap.nextMove(c);assert.equal(pause.kind,'HANDOVER','Front Office ends with a pause before Back Office');assert.equal(pause.button,'Start Back Office');assert.match(pause.reason,/Commercial activity: resellers now sell under this programme/);
 ap.handover(c,'QA');
 const sales=ap.nextMove(c);assert.equal(sales.id,'sales','the first Back Office step is the commercial activity');
 assert.equal(steps.find('sales').name,'Commercial activity: pull eligible sales');
 let html=screens.stagePanel(c,1,'',h);
 assert.match(html,/Commercial activity · simulated · between Front Office and Back Office/);
 assert.match(html,/waiting for the commercial simulation/);assert.match(html,/Sales not pulled yet/);
 assert.ok(html.indexOf('Commercial activity')<html.indexOf('Debit note · simulated'),'commercial activity comes before the debit note');
 ap.step(c,{expected:'sales',simulateAgents:true});
 html=screens.stagePanel(c,1,'',h);
 assert.match(html,new RegExp('Sales made against the programme: '+c.sold+' units'));
 assert.match(html,/Eligible sales handed to Back Office for the claim/);
 assert.match(html,new RegExp('Not sold, not claimed</span><strong>'+(c.approved-c.sold)+'<'));
 assert.match(html,/Sales pulled from SAP/);
});

test('a case moved by hand gets its sales with the programme load, so the panel shows them at once',()=>{
 const c=fresh();m.prepareFo?.(c);
 const html=screens.stagePanel({...c,stage:1},1,'',h);
 assert.match(html,/Sales made against the programme/);
});
