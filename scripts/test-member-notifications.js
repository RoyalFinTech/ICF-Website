'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const registerPublicRoutes=require('../routes/public');
const routes=Object.create(null),app={};
['get','post','put','delete'].forEach(function(method){app[method]=function(path){const handlers=Array.prototype.slice.call(arguments,1);routes[method.toUpperCase()+' '+path]=handlers[handlers.length-1];};});
const members=[{id:'member-one',authUserId:'auth-one',status:'approved'},{id:'member-two',authUserId:'auth-two',status:'approved'}];
const notices=[{id:'11111111-1111-4111-8111-111111111111',memberId:'member-one',title:'Approved',message:'Welcome',read:false,createdAt:'2026-12-25T10:00:00.000Z'},{id:'22222222-2222-4222-8222-222222222222',memberId:'member-two',title:'Private',message:'Not yours',read:false,createdAt:'2026-12-25T10:01:00.000Z'}];
const state={members:members,notices:notices};
function query(collection){const filters={};return {
 select:function(){return this;},eq:function(k,v){filters[k]=v;return this;},contains:function(_k,v){filters.authUserId=v.authUserId;return this;},order:function(){return this;},limit:function(){return this;},
 maybeSingle:async function(){if(filters.collection==='members'){const m=state.members.find(x=>x.authUserId===filters.authUserId);return {data:m?{data:m}:null,error:null};}if(filters.collection==='memberNotifications'){const n=state.notices.find(x=>x.id===filters.record_id);return {data:n?{data:n}:null,error:null};}return {data:null,error:null};},
 upsert:async function(row){const n=row.data,i=state.notices.findIndex(x=>x.id===row.record_id);if(i<0)state.notices.push(n);else state.notices[i]=n;return {error:null};},
 then:function(resolve,reject){const rows=filters.collection==='memberNotifications'?state.notices.filter(n=>n.memberId===filters['data->>memberId']).map(n=>({record_id:n.id,data:n,created_at:n.createdAt})):[];return Promise.resolve({data:rows,error:null}).then(resolve,reject);}
};}
function multer(){return {single:function(){return function(_req,_res,next){if(next)next();};}};}multer.memoryStorage=function(){return {};};
registerPublicRoutes(app,{requireStorage:function(_q,_s,n){n();},fail:function(res,status,error){return res.status(status).json({error:error});},PUBLIC_COLLECTIONS:[],readCollection:async function(){return[];},PUBLIC_SUBMISSIONS:new Set(),publicLimit:function(_q,_s,n){n();},publicRecord:function(){return{};},insertRecord:async function(){return{};},authClient:function(){return {auth:{getUser:async function(token){return token==='token-one'?{data:{user:{id:'auth-one'}},error:null}:token==='token-two'?{data:{user:{id:'auth-two'}},error:null}:{data:null,error:{message:'invalid'}};}}};},db:function(){return {from:query};},multer:multer,crypto:crypto,PRIVATE_BUCKET:'private'});
function response(){return {statusCode:200,body:null,headers:{},status:function(n){this.statusCode=n;return this;},set:function(k,v){this.headers[k]=v;return this;},json:function(v){this.body=v;return this;}};}
async function call(method,path,token,body){const handler=routes[method+' '+path];assert.equal(typeof handler,'function','registered '+method+' '+path);const res=response();await handler({headers:token?{authorization:'Bearer '+token}:{},body:body||{}},res);return res;}
(async function(){
 const denied=await call('GET','/api/member/notifications','');assert.equal(denied.statusCode,401);
 const one=await call('GET','/api/member/notifications','token-one');assert.equal(one.statusCode,200);assert.equal(one.body.notifications.length,1);assert.equal(one.body.notifications[0].message,'Welcome');
 const other=await call('POST','/api/member/notifications/read','token-one',{id:'22222222-2222-4222-8222-222222222222'});assert.equal(other.statusCode,404);
 const own=await call('POST','/api/member/notifications/read','token-one',{id:'11111111-1111-4111-8111-111111111111'});assert.equal(own.statusCode,200);assert.equal(state.notices[0].read,true);
 const two=await call('GET','/api/member/notifications','token-two');assert.equal(two.body.notifications.length,1);assert.equal(two.body.notifications[0].message,'Not yours');
 process.stdout.write('Member notification tests passed: authentication, owner isolation, private reads and mark-as-read.\n');
})().catch(function(error){process.stderr.write(error.stack||String(error));process.exitCode=1;});
