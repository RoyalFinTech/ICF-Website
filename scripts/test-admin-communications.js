'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const path = require('node:path');
const registerAdminRoutes = require('../routes/admin');

const routes = Object.create(null);
const app = {};
['get','post','put','patch','delete'].forEach(function(method) {
  app[method] = function(route) { routes[method.toUpperCase() + ' ' + route] = Array.prototype.slice.call(arguments,1); };
});

let member = { id:'member-123', name:'Test Member', email:'member@example.test', authUserId:'auth-123', status:'approved' };
let inserted = null;
const notificationStore = new Map();
const historyRows = [{
  record_id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  data:{ id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', memberId:'member-123', type:'direct_message', title:'Membership update', message:'Please contact the church office.', actorName:'ICF Admin', createdAt:'2026-12-26T10:00:00.000Z', read:false },
  created_at:'2026-12-26T10:00:00.000Z'
}];

function queryBuilder(table) {
  let collection = '', recordId = '', type = '', insertValue = null;
  const builder = {
    select: function() { return builder; },
    eq: function(key,value) {
      if (key === 'collection') collection = value;
      if (key === 'record_id') recordId = value;
      if (key === 'data->>type') type = value;
      return builder;
    },
    order: function() { return builder; },
    limit: function() { return builder; },
    insert: function(value) { insertValue = value; inserted = value; return builder; },
    maybeSingle: async function() {
      if (table === 'app_records' && collection === 'members' && recordId === 'member-123') return { data:{ data:member }, error:null };
      if (table === 'app_records' && collection === 'memberNotifications' && notificationStore.has(recordId)) return { data:{ data:notificationStore.get(recordId) }, error:null };
      return { data:null, error:null };
    },
    single: async function() { notificationStore.set(insertValue.record_id,insertValue.data); return { data:{ record_id:insertValue.record_id }, error:null }; },
    then: function(resolve,reject) {
      const data = table === 'app_records' && collection === 'memberNotifications' && type === 'direct_message' ? historyRows : [];
      return Promise.resolve({ data:data, error:null }).then(resolve,reject);
    }
  };
  return builder;
}

function fakeMulter() {
  return { single:function(){return function(){};}, array:function(){return function(){};}, fields:function(){return function(){};} };
}
fakeMulter.memoryStorage = function() { return {}; };

const permissions = [];
registerAdminRoutes(app, {
  requireStorage:function(){}, requireAdmin:function(){},
  requireAdminPermission:function(permission){permissions.push(permission);return function(){};},
  fail:function(res,status,error){return res.status(status).json({error:error});},
  COLLECTIONS:[], readCollection:async function(){return[];}, validCollection:function(){return true;},
  canAccessCollection:function(){return true;}, replaceCollection:function(){}, multer:fakeMulter,
  MAX_UPLOAD_BYTES:1024, path:path, crypto:crypto, PUBLIC_BUCKET:'public-test', PRIVATE_BUCKET:'private-test',
  normalizeRecord:function(record){return record;}, db:function(){return {from:queryBuilder};}
});

function response() {
  return {
    statusCode:200, body:null, headers:{},
    status:function(code){this.statusCode=code;return this;},
    set:function(key,value){this.headers[key]=value;return this;},
    json:function(body){this.body=body;return this;}
  };
}
async function call(route,method,body) {
  const handlers=routes[method+' '+route];
  assert.ok(handlers && handlers.length,'Expected route '+method+' '+route);
  const res=response();
  await handlers[handlers.length-1]({
    body:body || {},
    identity:{user:{id:'admin-1',email:'admin@example.test'},admin:{display_name:'ICF Admin',role:'senior_pastor'}}
  },res);
  return res;
}

(async function() {
  assert.ok(permissions.includes('manage_member_notifications'),'Private messaging must be permission-gated.');
  let result=await call('/api/admin/member-notifications','POST',{
    memberId:'member-123', requestId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', title:'Membership update',
    message:'Please contact the church office to complete your membership details.'
  });
  assert.equal(result.statusCode,201);
  assert.equal(result.body.saved,true);
  assert.equal(result.body.delivery.memberInbox,'saved');
  assert.equal(result.body.delivery.email,'not_sent');
  assert.equal(inserted.data.type,'direct_message');
  assert.equal(inserted.data.memberId,'member-123');
  assert.equal(inserted.data.read,false);
  result=await call('/api/admin/member-notifications','POST',{
    memberId:'member-123', requestId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', title:'Membership update',
    message:'Please contact the church office to complete your membership details.'
  });
  assert.equal(result.statusCode,200,'A retry with the same request ID should return the original saved message.');
  assert.equal(result.body.duplicate,true);
  assert.equal(notificationStore.size,1,'Retry must not create a second private inbox message.');

  inserted=null;
  member={id:'member-123',name:'Test Member',email:'member@example.test',status:'pending'};
  result=await call('/api/admin/member-notifications','POST',{
    memberId:'member-123', requestId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', title:'Membership update',
    message:'Please contact the church office to complete your membership details.'
  });
  assert.equal(result.statusCode,409);
  assert.equal(inserted,null,'A member without a linked sign-in identity must not receive an inbox notice.');

  result=await call('/api/admin/member-notifications','POST',{memberId:'member-123',title:'No',message:'Too short'});
  assert.equal(result.statusCode,400);

  member={id:'member-123',name:'Test Member',email:'member@example.test',authUserId:'auth-123',status:'approved'};
  result=await call('/api/admin/member-notifications','GET');
  assert.equal(result.statusCode,200);
  assert.equal(result.body.notifications.length,1);
  assert.equal(result.body.notifications[0].memberName,'Test Member');
  assert.equal(result.body.notifications[0].title,'Membership update');
  process.stdout.write('Admin communications tests passed: permissions, private inbox save, duplicate-safe retries, account-link validation, input validation and message history.\\n');
})().catch(function(error){console.error(error);process.exitCode=1;});
