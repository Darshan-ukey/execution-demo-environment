"use strict";(function(){
const $=id=>document.getElementById(id),log=[];
const events=[
{type:"PROPOSE",key:"d1",taskId:"T-IMEI",agentId:"evidence",actor:"ORCHESTRATOR",inputRefs:["INV-100","IMEI-100"],handoffTo:"HUMAN"},
{type:"ESCALATE",key:"d2",taskId:"T-IMEI",actor:"evidence",reason:"IMEI evidence differs"},
{type:"REVIEW_APPROVE",key:"d3",taskId:"T-IMEI",actor:"HUMAN",rationale:"Source identifiers checked; proceed to resumption"},
{type:"RESUME",key:"d4",taskId:"T-IMEI",actor:"ORCHESTRATOR"},
{type:"COMPLETE",key:"d5",taskId:"T-IMEI",actor:"evidence",output:{finding:"Evidence checked"}},
{type:"PROPOSE",key:"d6",taskId:"T-CASE",agentId:"case_management",actor:"ORCHESTRATOR",inputRefs:["T-IMEI"]},
{type:"COMPLETE",key:"d7",taskId:"T-CASE",actor:"case_management",output:{handoff:"Supervisor-ready"}}];
const label=["Start execution","Escalate conflict to human","Record human approval","Resume evidence agent","Complete evidence task","Hand off to case manager","Complete case task","Completed"];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function render(){const response=await fetch("/api/agent-tasks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({caseId:"VD-AGENT-001",events:log})}),x=await response.json();if(!response.ok)throw Error(x.error||"Execution failed");
$("total").textContent=x.tasks.length;$("human").textContent=x.tasks.filter(t=>t.state==="WAIT_HUMAN").length;$("count").textContent=x.history.length;
$("tasks").innerHTML=x.tasks.map(t=>'<div class="task"><div><b>'+esc(t.persona)+'</b><small>'+esc(t.id)+' · '+esc(t.owner)+'</small></div><span class="status '+(t.state==="WAIT_HUMAN"?"hold":"")+'">'+esc(t.state)+'</span></div>').join("")||'<div class="task">No task started</div>';
$("history").innerHTML=x.history.map(e=>'<li><b>'+esc(e.sequence+" "+e.type)+'</b> · '+esc(e.actor)+' · '+esc(e.before||"NEW")+' → '+esc(e.after)+'</li>').join("")||'<li>Awaiting execution</li>';
$("next").textContent=label[log.length];$("next").disabled=log.length===events.length;
}
$("next").addEventListener("click",async()=>{log.push(events[log.length]);try{await render();$("error").textContent=""}catch(e){log.pop();$("error").textContent=e.message}});
$("reset").addEventListener("click",()=>{log.length=0;render().catch(e=>$("error").textContent=e.message)});
render().catch(e=>$("error").textContent=e.message);
})();