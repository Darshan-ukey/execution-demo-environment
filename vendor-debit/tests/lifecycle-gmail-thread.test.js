'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scopedReplyPayload,mailRaw}=require('../core/gmail-oauth');
const env={VD_LIFECYCLE_INTAKE_MODE:'PM_GTM_MAIL',VD_LIFECYCLE_PM_GTM_SENDER:'pm@example.test'};
const row={recipient:'pm@example.test',body:'Please confirm the pricing basis.'},source={message_id:'m1',thread_id:'t1'};
function meta(){return {id:'m1',threadId:'t1',payload:{headers:[{name:'From',value:'PM <pm@example.test>'},{name:'Subject',value:'PRG-AST-5 loading request'},{name:'Message-ID',value:'<original@example.test>'}]}};}
test('clarification uses actual original subject and Gmail thread with RFC reply headers',()=>{const p=scopedReplyPayload(row,source,meta(),env);assert.equal(p.threadId,'t1');const raw=Buffer.from(p.raw,'base64url').toString();assert.match(raw,/Subject: Re: PRG-AST-5 loading request\r\n/);assert.match(raw,/In-Reply-To: <original@example.test>\r\nReferences: <original@example.test>/);assert.match(raw,/To: pm@example.test/);});
test('wrong sender, wrong provider identity or wrong thread cannot be used for clarification',()=>{for(const mutate of [m=>m.id='other',m=>m.threadId='other',m=>m.payload.headers[0].value='unknown@example.test']){const m=meta();mutate(m);assert.throws(()=>scopedReplyPayload(row,source,m,env),/SOURCE_NOT_AUTHORIZED/);}});
test('missing or injected reply headers fail closed',()=>{let m=meta();m.payload.headers.pop();assert.throws(()=>scopedReplyPayload(row,source,m,env),/METADATA_REQUIRED/);assert.throws(()=>mailRaw({to:'pm@example.test',subject:'test\r\nBcc: other@example.test',body:'test'}),/INVALID_OUTBOUND_CONTENT/);assert.throws(()=>mailRaw({to:'pm@example.test',subject:'test',body:'test',inReplyTo:'<x>\r\nBcc: other@example.test'}),/INVALID_REPLY_REFERENCE/);});
