'use strict';

module.exports = function registerAdminRoutes(app, deps) {
  const {
    requireStorage, requireAdmin, requireAdminPermission, fail, COLLECTIONS, readCollection, validCollection, canAccessCollection,
    replaceCollection, multer, MAX_UPLOAD_BYTES, path, crypto, PUBLIC_BUCKET,
    PRIVATE_BUCKET, normalizeRecord, db
  } = deps;


  const DEFAULT_GIVING_SETTINGS={id:'givingPaymentSettings',published:false,bank:{enabled:false,bankName:'',accountName:'',accountNumber:'',branch:'',swift:'',currency:'GMD',instructions:''},wave:{enabled:false,accountName:'',phone:''},international:{enabled:false,instructions:''},card:{enabled:false,checkoutUrl:''},paypal:{enabled:false,checkoutUrl:''}};
  function givingText(value,max){return String(value||'').trim().slice(0,max);}
  function normalizeGivingSettings(input){
    const s=input&&typeof input==='object'?input:{},b=s.bank||{},w=s.wave||{},i=s.international||{},c=s.card||{},p=s.paypal||{};
    function httpsUrl(value){const raw=givingText(value,500);if(!raw)return '';try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname&&!u.username&&!u.password?u.toString():null;}catch(_){return null;}}
    const out={id:'givingPaymentSettings',published:s.published===true,bank:{enabled:b.enabled===true,bankName:givingText(b.bankName,120),accountName:givingText(b.accountName,120),accountNumber:givingText(b.accountNumber,80),branch:givingText(b.branch,120),swift:givingText(b.swift,40),currency:givingText(b.currency||'GMD',3).toUpperCase(),instructions:givingText(b.instructions,600)},wave:{enabled:w.enabled===true,accountName:givingText(w.accountName,120),phone:givingText(w.phone,40)},international:{enabled:i.enabled===true,instructions:givingText(i.instructions,1000)},card:{enabled:c.enabled===true,checkoutUrl:httpsUrl(c.checkoutUrl)},paypal:{enabled:p.enabled===true,checkoutUrl:httpsUrl(p.checkoutUrl)}};
    if(out.card.checkoutUrl===null||out.paypal.checkoutUrl===null)throw new Error('Card and PayPal links must use a valid HTTPS URL.');
    if(!/^[A-Z]{3}$/.test(out.bank.currency))throw new Error('Enter a valid three-letter bank currency code.');
    if(out.published){let count=0;if(out.bank.enabled){if(!out.bank.bankName||!out.bank.accountName||!out.bank.accountNumber)throw new Error('Complete the bank name, account name and account number before publishing bank transfer details.');count++;}if(out.wave.enabled){if(!out.wave.accountName||out.wave.phone.replace(/[^0-9]/g,'').length<7)throw new Error('Complete the Wave account name and valid phone number before publishing Wave.');count++;}if(out.international.enabled){if(!out.international.instructions)throw new Error('Add international giving instructions before publishing this method.');count++;}if(out.card.enabled){if(!out.card.checkoutUrl)throw new Error('Add the approved card checkout HTTPS link before publishing card payments.');count++;}if(out.paypal.enabled){if(!out.paypal.checkoutUrl)throw new Error('Add the approved PayPal HTTPS link before publishing PayPal.');count++;}if(!count)throw new Error('Enable and complete at least one payment method before publishing.');}
    return out;
  }
  app.get('/api/admin/giving-settings',requireStorage,requireAdmin,requireAdminPermission('manage_giving'),async function(req,res){try{const r=await db().from('app_records').select('data').eq('collection','siteSettings').eq('record_id','givingPaymentSettings').maybeSingle();if(r.error)throw r.error;res.set('Cache-Control','no-store');res.json({settings:Object.assign({},DEFAULT_GIVING_SETTINGS,r.data&&r.data.data||{})});}catch(e){console.error('Giving settings read failed:',e.message);fail(res,503,'Could not load church giving settings.');}});
  app.put('/api/admin/giving-settings',requireStorage,requireAdmin,requireAdminPermission('manage_giving'),async function(req,res){try{const settings=normalizeGivingSettings(req.body||{});settings.updatedAt=new Date().toISOString();settings.updatedBy=String(req.identity.user.id||'');const r=await db().from('app_records').upsert({collection:'siteSettings',record_id:'givingPaymentSettings',data:settings,updated_at:settings.updatedAt},{onConflict:'collection,record_id'}).select('data').single();if(r.error)throw r.error;res.set('Cache-Control','no-store');res.json({settings:r.data.data,saved:true});}catch(e){if(/Complete|valid|Enable|HTTPS/.test(e.message||''))return fail(res,400,e.message);console.error('Giving settings save failed:',e.message);fail(res,503,'Could not save church giving settings.');}});

  app.get('/api/admin/administrators', requireStorage, requireAdmin, requireAdminPermission('manage_admins'), async function(req,res) {
    try {
      const result=await db().from('admin_users').select('user_id,display_name,role,created_at').order('created_at',{ascending:true});
      if(result.error)throw result.error;
      const admins=result.data||[];
      // Fetch only profiles linked to administrators, not the entire members collection.
      const linked=await Promise.all(admins.map(async function(row){
        const member=await db().from('app_records').select('data').eq('collection','members').eq('data->>authUserId',String(row.user_id)).maybeSingle();
        if(member.error)throw member.error;
        return [String(row.user_id),member.data&&member.data.data||{}];
      }));
      const members=new Map(linked);
      res.set('Cache-Control','no-store, private');
      res.json({administrators:admins.map(function(row){const m=members.get(String(row.user_id))||{};return {user_id:row.user_id,display_name:row.display_name,role:row.role,created_at:row.created_at,email:m.email||'',member_id:m.id||''};})});
    } catch(error){console.error('Administrator list failed:',error.message);fail(res,503,'Could not load administrator accounts.');}
  });
  app.post('/api/admin/administrators', requireStorage, requireAdmin, requireAdminPermission('manage_admins'), async function(req,res) {
    const memberId=String((req.body||{}).memberId||'').trim();
    const role=String((req.body||{}).role||'').trim().toLowerCase();
    const allowedRoles=new Set(['senior_pastor','junior_pastor','media_admin','worship_admin']);
    if(!memberId||memberId.length>150||!allowedRoles.has(role))return fail(res,400,'Choose an approved member and a supported administrator role.');
    try {
      const found=await db().from('app_records').select('data').eq('collection','members').eq('record_id',memberId).maybeSingle();
      if(found.error)throw found.error;
      const member=found.data&&found.data.data;
      if(!member||member.status!=='approved')return fail(res,409,'Only approved ICF members can be granted administrator access.');
      const userId=String(member.authUserId||'');
      if(!userId)return fail(res,409,'This member account is not linked to a sign-in identity. Ask the member to complete account registration first.');
      const saved=await db().from('admin_users').upsert({user_id:userId,display_name:String(member.name||member.fullName||member.email||'ICF Administrator').slice(0,120),role:role},{onConflict:'user_id'}).select('user_id,display_name,role,created_at').single();
      if(saved.error)throw saved.error;
      res.status(201).json({administrator:saved.data});
    } catch(error){console.error('Administrator assignment failed:',error.message);fail(res,503,'Could not assign administrator access.');}
  });
  app.delete('/api/admin/administrators/:userId', requireStorage, requireAdmin, requireAdminPermission('manage_admins'), async function(req,res) {
    const userId=String(req.params.userId||'');
    if(!userId||userId.length>80)return fail(res,400,'Invalid administrator account.');
    if(userId===String(req.identity.user.id))return fail(res,409,'You cannot remove your own administrator access while signed in.');
    try {
      const existing=await db().from('admin_users').select('role').eq('user_id',userId).maybeSingle();
      if(existing.error)throw existing.error;
      if(!existing.data)return fail(res,404,'Administrator account not found.');
      if(existing.data.role==='super_admin')return fail(res,403,'Super Admin access cannot be changed from this screen.');
      const removed=await db().from('admin_users').delete().eq('user_id',userId).select('user_id').maybeSingle();
      if(removed.error)throw removed.error;
      res.json({removed:true,user_id:userId});
    } catch(error){console.error('Administrator removal failed:',error.message);fail(res,503,'Could not remove administrator access.');}
  });

  function safePresentationBackground(value) {
    const background=String(value||'').trim();
    if (/^#[0-9a-f]{6}$/i.test(background)) return background;
    const approvedGradients=new Set([
      'linear-gradient(135deg,#0b1b36,#263f70)',
      'linear-gradient(135deg,#201044,#56318a)',
      'linear-gradient(135deg,#062d2a,#147d70)',
      'linear-gradient(135deg,#3b101d,#812d42)',
      'linear-gradient(135deg,#171923,#41485a)',
      'linear-gradient(135deg,#4a3510,#b68b2e)'
    ]);
    return approvedGradients.has(background) ? background : '#071329';
  }

  // Per-administrator notification centre. Notifications are derived from real
  // submissions; read state is stored per signed-in administrator in app_records.
  app.get('/api/admin/notifications', requireStorage, requireAdmin, async function(req,res) {
    try {
      const userId=String(req.identity.user.id||''),role=String(req.identity.admin.role||'');
      const read=await db().from('app_records').select('data').eq('collection','adminNotificationReads').eq('record_id',userId).maybeSingle();
      if(read.error)throw read.error;
      const readData=read.data&&read.data.data||{};
      const baselineAt=readData.baselineAt||new Date(Date.now()-24*60*60*1000).toISOString();
      const readIds=new Set(Array.isArray(readData.readIds)?readData.readIds:[]);
      if(!readData.baselineAt){
        const savedBaseline=await db().from('app_records').upsert({collection:'adminNotificationReads',record_id:userId,data:{readIds:Array.from(readIds),baselineAt:baselineAt},updated_at:new Date().toISOString()},{onConflict:'collection,record_id'});
        if(savedBaseline.error)throw savedBaseline.error;
      }
      const sources=[
        {collection:'contactMessages',type:'message',title:'New message from the public website',section:'messages',roles:['super_admin']},
        {collection:'prayers',type:'prayer',title:'New prayer request received',section:'prayers',roles:['super_admin','senior_pastor','junior_pastor']},
        {collection:'baptisms',type:'baptism',title:'New baptism request received',section:'baptisms',roles:['super_admin','senior_pastor','junior_pastor']},
        {collection:'members',type:'member',title:'New member registration received',section:'members',roles:['super_admin','senior_pastor','junior_pastor']},
        {collection:'announcements',type:'announcement',title:'Public announcement created',section:'announcements',roles:['super_admin','senior_pastor','media_admin']},
        {collection:'media',type:'media',title:'New item added to the media gallery',section:'media',roles:['super_admin','media_admin']},
        {collection:'events',type:'event',title:'New church event added',section:'events',roles:['super_admin','senior_pastor','junior_pastor']},
        {collection:'sermons',type:'sermon',title:'New sermon added',section:'sermons',roles:['super_admin','senior_pastor','media_admin']}
      ];
      const available=sources.filter(item=>item.roles.includes(role));
      const rows=await Promise.all(available.map(async source=>{
        const result=await db().from('app_records').select('record_id,data,created_at').eq('collection',source.collection).gt('created_at',baselineAt).order('created_at',{ascending:false}).limit(100);
        if(result.error)throw result.error;
        return (result.data||[]).map(row=>{
          const d=row.data||{},name=String(d.name||d.fullName||d.requesterName||d.memberName||'').trim();
          let detail='';
          if(source.type==='message')detail='From '+(name||d.email||'a website visitor')+(d.subject?' · Subject: '+String(d.subject):'')+(d.message?' — '+String(d.message):'');
          else if(source.type==='prayer')detail=(d.anonymous?'An anonymous visitor':(name||'A visitor'))+' submitted a prayer request'+(d.request?': '+String(d.request):'.')+' Please review it and update its prayer status when appropriate.';
          else if(source.type==='baptism')detail=(name||'A visitor')+' submitted a baptism booking'+(d.preferredDate?' for '+String(d.preferredDate):'')+'. Review the request and follow up with the person.';
          else if(source.type==='member')detail=(name||'A new applicant')+' submitted a membership application. Review the details and update the membership status when ready.';
          else if(source.type==='announcement')detail='“'+String(d.title||'Untitled announcement')+'”'+(d.published===false?' was saved as a draft.':' was added to the public announcements list.');
          else if(source.type==='event')detail='“'+String(d.title||'Untitled event')+'” was added to the church events list'+(d.date?' for '+String(d.date):'')+(d.location?' at '+String(d.location):'')+'. Review the event details.';
          else if(source.type==='sermon')detail='“'+String(d.title||'Untitled sermon')+'”'+(d.published===false?' was saved as a draft.':' was added to the sermon library.')+(d.preacher?' Preacher: '+String(d.preacher)+'.':'');
          else detail=String(d.title||d.alt||d.description||'A new gallery item was uploaded.')+' Review the item in Media Gallery.';
          return {id:source.type+':'+String(row.record_id),sourceId:String(row.record_id),type:source.type,title:source.title,message:detail.replace(/\s+/g,' ').trim().slice(0,320),actorName:String(d.createdBy||d.updatedBy||'').slice(0,120),createdAt:d.createdAt||row.created_at||null,section:source.section};
        });
      }));
      const audit=await db().from('admin_audit_logs').select('id,actor_name,actor_role,action,resource_type,resource_id,details,created_at').gt('created_at',baselineAt).order('created_at',{ascending:false}).limit(100);
      if(audit.error)throw audit.error;
      const actionText={
        'member.approved':'A member account was approved.',
        'member.suspended':'A member account was suspended.',
        'member.updated':'A member profile or membership record was updated.',
        'member.notification.sent':'A private message was saved to a member’s ICF inbox.',
        'member.deleted':'A member record was deleted.',
        'media.uploaded':'A new media file was uploaded.',
        'administrator.access.granted':'Administrator access was granted.',
        'administrator.access.revoked':'Administrator access was removed.',
        'giving.payment_settings.updated':'Church giving settings were updated.',
        'broadcast.session.started':'A worship broadcast was started.',
        'broadcast.session.ended':'A worship broadcast was ended.',
        'broadcast.recording.started':'A broadcast recording was started.',
        'broadcast.recording.stopped':'A broadcast recording was stopped.',
        'broadcast.overlay.updated':'The live broadcast display was updated.',
        'worship.hymn.created':'A hymn was added to the worship library.',
        'worship.hymn.deleted':'A hymn was removed from the worship library.',
        'broadcast.configuration.updated':'Worship broadcast settings were updated.'
      };
      const auditItems=(audit.data||[]).filter(row=>{
        const action=String(row.action||''),resource=String(row.resource_type||''),details=row.details||{};
        if(action==='church_record.updated'&&['announcements','media','events','sermons'].includes(String(details.collection||resource)))return false;
        if(['super_admin'].includes(role))return true;
        if(action==='member.notification.sent')return ['super_admin','senior_pastor'].includes(role);
        if(action.indexOf('member.')===0)return ['senior_pastor','junior_pastor'].includes(role);
        if(action==='media.uploaded')return role==='media_admin';
        if(action.indexOf('broadcast.')===0||action.indexOf('worship.hymn.')===0)return ['media_admin','worship_admin'].includes(role);
        if(resource==='announcements'||details.collection==='announcements')return ['senior_pastor','media_admin'].includes(role);
        return false;
      }).map(row=>{
        const action=String(row.action||'admin.action'),details=row.details||{},actor=String(row.actor_name||'An ICF administrator');
        let section='dashboard';
        if(action==='member.notification.sent')section='communications';
        else if(action.indexOf('member.')===0)section='members';
        else if(action==='media.uploaded')section='media';
        else if(action.indexOf('broadcast.')===0||action.indexOf('worship.hymn.')===0)section='livestream';
        else if(String(row.resource_type||'')==='announcements'||details.collection==='announcements')section='announcements';
        const label=actionText[action]||'An administrator made a change to the church website.';
        const who=String(details.memberName||details.title||details.resourceName||'').trim();
        return {id:'admin:'+String(row.id),sourceId:String(row.resource_id||''),type:'admin',title:label,message:who?label+' Related item: '+who:label,actorName:actor,createdAt:row.created_at||null,section:section};
      });
      const notifications=rows.flat().concat(auditItems).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||''))).slice(0,200).map(item=>Object.assign({},item,{read:readIds.has(item.id)}));
      res.set('Cache-Control','no-store, private');
      res.json({notifications:notifications,unreadCount:notifications.filter(item=>!item.read).length});
    } catch(error) {
      console.error('Admin notifications read failed:',error.message);
      fail(res,503,'Could not load notifications. Please refresh and try again.');
    }
  });
  // Private member messages are stored only in the authenticated member's inbox.
  app.get('/api/admin/member-notifications', requireStorage, requireAdmin, requireAdminPermission('manage_member_notifications'), async function(req,res) {
    try {
      const result=await db().from('app_records').select('record_id,data,created_at') .eq('collection','memberNotifications').eq('data->>type','direct_message').order('created_at',{ascending:false}).limit(100);
      if(result.error)throw result.error;
      const memberIds=Array.from(new Set((result.data||[]).map(row=>String((row.data||{}).memberId||'')).filter(Boolean)));
      const profiles=await Promise.all(memberIds.map(async id=>{
        const found=await db().from('app_records').select('data').eq('collection','members').eq('record_id',id).maybeSingle();
        if(found.error)throw found.error;
        const m=found.data&&found.data.data||{};
        return [id,{name:String(m.name||m.fullName||'ICF Member').slice(0,120),email:String(m.email||'').slice(0,180)}];
      }));
      const lookup=new Map(profiles);
      const notifications=(result.data||[]).map(row=>{
        const d=row.data||{},member=lookup.get(String(d.memberId||''))||{};
        return {id:String(row.record_id),memberId:String(d.memberId||''),memberName:member.name||'ICF Member',memberEmail:member.email||'',title:String(d.title||'Member update').slice(0,120),message:String(d.message||'').slice(0,1200),actorName:String(d.actorName||'ICF Administrator').slice(0,120),createdAt:d.createdAt||row.created_at||null,read:d.read===true,readAt:d.readAt||null};
      });
      res.set('Cache-Control','no-store, private');
      res.json({notifications:notifications});
    } catch(error) {
      console.error('Private member message history failed:',error.message);
      fail(res,503,'Could not load private member message history.');
    }
  });
  app.post('/api/admin/member-notifications', requireStorage, requireAdmin, requireAdminPermission('manage_member_notifications'), async function(req,res) {
    try {
      const body=req.body||{},memberId=String(body.memberId||'').trim(),title=String(body.title||'').trim(),message=String(body.message||'').trim(),requestId=String(body.requestId||'').trim();
      if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId))return fail(res,400,'This message request is invalid. Please refresh the form and try again.');
      if(!memberId||memberId.length>150)return fail(res,400,'Choose the member who should receive this message.');
      if(title.length<3||title.length>120)return fail(res,400,'Enter a clear subject between 3 and 120 characters.');
      if(message.length<10||message.length>1200)return fail(res,400,'Write a message between 10 and 1,200 characters so the member understands the update.');
      const found=await db().from('app_records').select('data').eq('collection','members').eq('record_id',memberId).maybeSingle();
      if(found.error)throw found.error;
      const member=found.data&&found.data.data;
      if(!member)return fail(res,404,'The selected member could not be found. Refresh the member list and try again.');
      if(!member.authUserId)return fail(res,409,'This member does not yet have a linked sign-in account, so a private inbox message cannot be delivered.');
      const noticeId=requestId,createdAt=new Date().toISOString(),ownerId=String(member.id||memberId);
      const existing=await db().from('app_records').select('data').eq('collection','memberNotifications').eq('record_id',noticeId).maybeSingle();
      if(existing.error)throw existing.error;
      if(existing.data&&existing.data.data){const prior=existing.data.data;if(String(prior.memberId)!==ownerId||prior.type!=='direct_message'||String(prior.title)!==title||String(prior.message)!==message)return fail(res,409,'This message request ID has already been used for different content. Refresh the form and try again.');res.set('Cache-Control','no-store, private');return res.status(200).json({saved:true,duplicate:true,notification:{id:noticeId,memberId:ownerId,memberName:String(member.name||member.fullName||'ICF Member').slice(0,120),title:title,createdAt:prior.createdAt||null},delivery:{memberInbox:'saved',email:'not_sent',push:'not_configured'}});}
      const notice={id:noticeId,memberId:ownerId,type:'direct_message',title:title,message:message,actorName:String(req.identity.admin.display_name||req.identity.user.email||'ICF Administrator').slice(0,120),createdAt:createdAt,read:false,channel:'member_inbox'};
      const saved=await db().from('app_records').insert({collection:'memberNotifications',record_id:noticeId,data:notice,updated_at:createdAt}).select('record_id').single();
      if(saved.error){if(saved.error.code==='23505'){const retry=await db().from('app_records').select('data').eq('collection','memberNotifications').eq('record_id',noticeId).maybeSingle();const prior=retry.data&&retry.data.data;if(prior&&String(prior.memberId)===ownerId&&prior.type==='direct_message'&&String(prior.title)===title&&String(prior.message)===message){res.set('Cache-Control','no-store, private');return res.status(200).json({saved:true,duplicate:true,notification:{id:noticeId,memberId:ownerId,memberName:String(member.name||member.fullName||'ICF Member').slice(0,120),title:title,createdAt:prior.createdAt||null},delivery:{memberInbox:'saved',email:'not_sent',push:'not_configured'}});}}throw saved.error;}
      res.set('Cache-Control','no-store, private');
      res.status(201).json({saved:true,notification:{id:noticeId,memberId:notice.memberId,memberName:String(member.name||member.fullName||'ICF Member').slice(0,120),title:title,createdAt:createdAt},delivery:{memberInbox:'saved',email:'not_sent',push:'not_configured'}});
    } catch(error) {
      console.error('Private member message send failed:',error.message);
      fail(res,503,'The private message could not be saved. Nothing has been confirmed as sent; please retry.');
    }
  });

  app.post('/api/admin/notifications/read', requireStorage, requireAdmin, async function(req,res) {
    try {
      const userId=String(req.identity.user.id||''), id=String((req.body||{}).id||'').slice(0,220);
      if(!id||! /^(message|prayer|baptism|member|announcement|media|event|sermon|admin):[A-Za-z0-9_-]{1,180}$/.test(id))return fail(res,400,'Invalid notification.');
      const current=await db().from('app_records').select('data').eq('collection','adminNotificationReads').eq('record_id',userId).maybeSingle();
      if(current.error)throw current.error;
      const ids=new Set(Array.isArray(current.data&&current.data.data&&current.data.data.readIds)?current.data.data.readIds:[]);
      ids.add(id);
      const saved=await db().from('app_records').upsert({collection:'adminNotificationReads',record_id:userId,data:{readIds:Array.from(ids).slice(-2000),baselineAt:(current.data&&current.data.data&&current.data.data.baselineAt)||new Date().toISOString()},updated_at:new Date().toISOString()},{onConflict:'collection,record_id'});
      if(saved.error)throw saved.error;
      res.set('Cache-Control','no-store, private');
      res.json({read:true,id:id});
    } catch(error) {
      console.error('Admin notification update failed:',error.message);
      fail(res,503,'Could not update notification.');
    }
  });

  app.get('/api/admin/records', requireStorage, requireAdmin, async function (req,res) {
    try {
      res.set('Cache-Control','no-store, private');
      const data = {};
      const allowedCollections = COLLECTIONS.filter(function (collection) { return canAccessCollection(req.identity.admin.role,collection,'read'); });
      const entries = await Promise.all(allowedCollections.map(async function (collection) {
        return [collection, await readCollection(collection)];
      }));
      entries.forEach(function (entry) { data[entry[0]] = entry[1]; });
      res.json(data);
    } catch (error) {
      console.error('Admin data read failed:',error.message);
      fail(res,503,'Could not load administration records.');
    }
  });
  app.get('/api/admin/records/:collection', requireStorage, requireAdmin, async function (req,res) {
    if (!validCollection(req.params.collection)) return fail(res,404,'Unknown record collection.');
    if (!canAccessCollection(req.identity.admin.role,req.params.collection,'read')) return fail(res,403,'Your administrator role cannot view this section.');
    try { res.set('Cache-Control','no-store, private'); res.json(await readCollection(req.params.collection)); }
    catch (error) { console.error('Collection read failed:',error.message); fail(res,503,'Could not load records.'); }
  });

  app.put('/api/admin/records/:collection/:recordId', requireStorage, requireAdmin, async function (req,res) {
    const collection=req.params.collection, recordId=String(req.params.recordId||'');
    if(!validCollection(collection))return fail(res,404,'Unknown record collection.');
    if(!canAccessCollection(req.identity.admin.role,collection,'write'))return fail(res,403,'Your administrator role cannot change this section.');
    if(!recordId||recordId.length>150)return fail(res,400,'Invalid record ID.');
    try{
      const record=normalizeRecord(req.body);
      if(record.id!==recordId)return fail(res,400,'Record ID does not match the URL.');
      if(collection==='members'){
        const atomic=await db().rpc('admin_update_member_with_notification',{
          p_member_id:recordId,
          p_member_data:record,
          p_actor_name:String(req.identity.admin.display_name||req.identity.user.email||'ICF Administrator').slice(0,120)
        });
        if(atomic.error)throw atomic.error;
        const result=atomic.data||{};
        res.set('Cache-Control','no-store, private');
        return res.json({record:result.record,memberNotificationCreated:result.memberNotificationCreated===true});
      }
      const saved=await db().from('app_records').upsert({collection:collection,record_id:recordId,data:record,updated_at:new Date().toISOString()},{onConflict:'collection,record_id'}).select('data').single();
      if(saved.error)throw saved.error;
      res.json({record:saved.data.data,memberNotificationCreated:false});
    }catch(error){console.error('Record save failed:',error.message);fail(res,503,'Could not save this record. Please retry.');}
  });
  app.post('/api/admin/members/:memberId/notifications/retry', requireStorage, requireAdmin, async function(req,res) {
    const memberId=String(req.params.memberId||'');
    if(!memberId||memberId.length>150)return fail(res,400,'Invalid member ID.');
    if(!canAccessCollection(req.identity.admin.role,'members','write'))return fail(res,403,'Your administrator role cannot manage members.');
    try{
      const delivered=await db().rpc('admin_deliver_pending_member_notification',{p_member_id:memberId});
      if(delivered.error)throw delivered.error;
      const result=delivered.data||{};
      if(result.found===false)return fail(res,404,'Member not found.');
      res.set('Cache-Control','no-store, private');
      res.json({delivered:result.delivered===true,pending:result.pending===true,member:result.member||null});
    }catch(error){
      console.error('Member notification retry failed:',error.message);
      fail(res,503,'The member notification is still pending. Please retry.');
    }
  });

  app.delete('/api/admin/records/:collection/:recordId', requireStorage, requireAdmin, async function (req,res) {
    const collection=req.params.collection, recordId=String(req.params.recordId||'');
    if(!validCollection(collection))return fail(res,404,'Unknown record collection.');
    if(!canAccessCollection(req.identity.admin.role,collection,'write'))return fail(res,403,'Your administrator role cannot change this section.');
    if(!recordId||recordId.length>150)return fail(res,400,'Invalid record ID.');
    try{
      const removed=await db().from('app_records').delete().eq('collection',collection).eq('record_id',recordId).select('record_id').maybeSingle();
      if(removed.error)throw removed.error;
      if(!removed.data)return fail(res,404,'Record not found.');
      res.json({deleted:true,id:recordId});
    }catch(error){console.error('Record delete failed:',error.message);fail(res,503,'Could not delete this record. Please retry.');}
  });

  // Whole-collection replacement is intentionally disabled. It can erase
  // records created by another administrator or a stale browser tab.
  app.put('/api/admin/records/:collection', requireStorage, requireAdmin, function (req,res) {
    if (!validCollection(req.params.collection)) return fail(res,404,'Unknown record collection.');
    if (!canAccessCollection(req.identity.admin.role,req.params.collection,'write')) return fail(res,403,'Your administrator role cannot edit this section.');
    return fail(res,409,'Whole-collection saves are disabled. Refresh the admin page and save individual records.');
  });

  function hasValidFileSignature(buffer,mime) {
    if (!Buffer.isBuffer(buffer)) return false;
    const starts = function (bytes) { return buffer.length >= bytes.length && bytes.every(function (byte,index) { return buffer[index] === byte; }); };
    const ascii = function (start,length) { return buffer.toString('ascii',start,start+length); };
    if (mime === 'image/jpeg') return starts([0xff,0xd8,0xff]);
    if (mime === 'image/png') return starts([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
    if (mime === 'image/gif') return ascii(0,6) === 'GIF87a' || ascii(0,6) === 'GIF89a';
    if (mime === 'image/webp') return ascii(0,4) === 'RIFF' && ascii(8,4) === 'WEBP';
    if (mime === 'application/pdf') return ascii(0,5) === '%PDF-';
    if (mime === 'audio/mpeg') return ascii(0,3) === 'ID3' || (buffer.length > 1 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
    if (mime === 'audio/wav') return ascii(0,4) === 'RIFF' && ascii(8,4) === 'WAVE';
    if (mime === 'audio/ogg') return ascii(0,4) === 'OggS';
    if (mime === 'audio/webm' || mime === 'video/webm') return starts([0x1a,0x45,0xdf,0xa3]);
    if (mime === 'audio/mp4' || mime === 'video/mp4') return ascii(4,4) === 'ftyp';
    if (mime === 'video/quicktime') return ascii(4,4) === 'ftyp' && ascii(8,4).startsWith('qt');
    return false;
  }
  const upload = multer({
    storage:multer.memoryStorage(), limits:{ fileSize:MAX_UPLOAD_BYTES, files:1 },
    fileFilter:function (req,file,callback) {
      const allowed = /^(image\/(jpeg|png|webp|gif)|application\/pdf|audio\/(mpeg|mp4|wav|ogg|webm)|video\/(mp4|webm|quicktime))$/i;
      if (!allowed.test(file.mimetype)) return callback(new Error('This file type is not allowed.'));
      callback(null,true);
    }
  });
  app.post('/api/admin/uploads', requireStorage, requireAdmin, requireAdminPermission('uploads'), upload.single('file'), async function (req,res) {
    try {
      if (!req.file) return fail(res,400,'Choose a file to upload.');
      if (!hasValidFileSignature(req.file.buffer,req.file.mimetype)) {
        return fail(res,400,'The file content does not match its declared file type. Please choose a valid image, document, audio, or video file.');
      }
      const bucket = String(req.query.bucket || PUBLIC_BUCKET);
      if (bucket !== PUBLIC_BUCKET && bucket !== PRIVATE_BUCKET) return fail(res,400,'Invalid storage bucket.');
      const ext = path.extname(req.file.originalname || '').toLowerCase().replace(/[^.a-z0-9]/g,'').slice(0,12);
      const objectPath = 'uploads/' + new Date().toISOString().slice(0,10) + '/' + crypto.randomUUID() + ext;
      const storage = db().storage.from(bucket);
      const result = await storage.upload(objectPath,req.file.buffer,{ contentType:req.file.mimetype, upsert:false, cacheControl:'3600' });
      if (result.error) throw result.error;
      if (bucket === PUBLIC_BUCKET) return res.status(201).json({
        bucket:bucket, path:objectPath, visibility:'public', url:storage.getPublicUrl(objectPath).data.publicUrl,
        name:req.file.originalname, contentType:req.file.mimetype, size:req.file.size
      });
      const signed = await storage.createSignedUrl(objectPath,3600);
      if (signed.error) throw signed.error;
      res.status(201).json({ bucket:bucket, path:objectPath, visibility:'private', url:signed.data.signedUrl, name:req.file.originalname, contentType:req.file.mimetype, size:req.file.size, expiresIn:3600 });
    } catch (error) {
      console.error('Upload failed:',error.message);
      fail(res,503,'Upload failed. Check that the Supabase Storage buckets exist and try again.');
    }
  });

function normalizedLiveKitUrl(){var raw=String(process.env.LIVEKIT_URL||'').trim();if(!raw)throw new Error('LIVEKIT_NOT_CONFIGURED');if(!/^https?:\/\//i.test(raw)&&!/^wss?:\/\//i.test(raw))raw='wss://'+raw;var u=new URL(raw);if(u.protocol==='https:')u.protocol='wss:';else if(u.protocol==='http:')u.protocol='ws:';if(!['wss:','ws:'].includes(u.protocol)||!u.hostname)throw new Error('LIVEKIT_URL_INVALID');u.pathname='';u.search='';u.hash='';return u.toString().replace(/\/$/,'');}
  function createBroadcastToken(room, identity, canPublish, canSubscribe) {
    const key=process.env.LIVEKIT_API_KEY||'', secret=process.env.LIVEKIT_API_SECRET||'', serverUrl=normalizedLiveKitUrl();
    if(!key||!secret||!serverUrl) throw new Error('LIVEKIT_NOT_CONFIGURED');
    const now=Math.floor(Date.now()/1000), enc=function(v){return Buffer.from(JSON.stringify(v)).toString('base64url');};
    const body=enc({alg:'HS256',typ:'JWT'})+'.'+enc({iss:key,sub:identity,name:identity,nbf:now-5,iat:now,exp:now+3600,video:{roomJoin:true,room:room,canPublish:!!canPublish,canSubscribe:canSubscribe!==false}});
    return {serverUrl:serverUrl,token:body+'.'+crypto.createHmac('sha256',secret).update(body).digest('base64url')};
  }
  function createEgressToken() {
    const key=process.env.LIVEKIT_API_KEY||'',secret=process.env.LIVEKIT_API_SECRET||'';
    if(!key||!secret)throw new Error('LIVEKIT_NOT_CONFIGURED');
    const now=Math.floor(Date.now()/1000),enc=function(v){return Buffer.from(JSON.stringify(v)).toString('base64url');};
    const body=enc({alg:'HS256',typ:'JWT'})+'.'+enc({iss:key,sub:'icf-egress-'+crypto.randomBytes(8).toString('hex'),nbf:now-5,iat:now,exp:now+300,video:{roomRecord:true}});
    return body+'.'+crypto.createHmac('sha256',secret).update(body).digest('base64url');
  }
  async function callLiveKitEgress(method,payload) {
    const wsUrl=normalizedLiveKitUrl(),apiUrl=wsUrl.replace(/^wss:/,'https:').replace(/^ws:/,'http:');
    const response=await fetch(apiUrl+'/twirp/livekit.Egress/'+method,{method:'POST',headers:{'Authorization':'Bearer '+createEgressToken(),'Content-Type':'application/json'},body:JSON.stringify(payload||{}),signal:AbortSignal.timeout(20000)});
    const body=await response.json().catch(function(){return {};});
    if(!response.ok)throw new Error((body&&body.msg)||('LiveKit Egress '+method+' returned HTTP '+response.status));
    return body;
  }
  async function verifyMp4Container(storageClient,bucket,key,contentLength) {
    const total=Number(contentLength);
    if(!(total>=32))throw new Error('The archive object is too small to be a valid MP4 file.');
    const {GetObjectCommand}=require('@aws-sdk/client-s3');
    async function readRange(start,end){
      const response=await storageClient.send(new GetObjectCommand({Bucket:bucket,Key:key,Range:'bytes='+start+'-'+end}));
      if(response.Body&&typeof response.Body.transformToByteArray==='function')return Buffer.from(await response.Body.transformToByteArray());
      if(response.Body&&typeof response.Body[Symbol.asyncIterator]==='function'){
        const chunks=[];let size=0;
        for await(const chunk of response.Body){const part=Buffer.from(chunk);chunks.push(part);size+=part.length;if(size>1048576)throw new Error('MP4 verification range exceeded its safety limit.');}
        return Buffer.concat(chunks);
      }
      return Buffer.from(response.Body||[]);
    }
    const sampleSize=Math.min(1048576,total);
    const head=await readRange(0,sampleSize-1);
    if(head.length<12||head.toString('ascii',4,8)!=='ftyp')throw new Error('The uploaded object does not have a valid MP4 file signature (ftyp). It will not be marked completed.');
    const boxSize=head.readUInt32BE(0);
    if(boxSize<16||boxSize>total)throw new Error('The uploaded MP4 has an invalid file-type box header.');
    const tailStart=Math.max(0,total-sampleSize);
    const tail=tailStart?await readRange(tailStart,total-1):head;
    const samples=Buffer.concat([head,tail]);
    if(samples.indexOf('moov')<0)throw new Error('The uploaded MP4 is missing its movie index (moov) box. It will not be marked completed.');
    if(samples.indexOf('mdat')<0)throw new Error('The uploaded MP4 is missing its media data (mdat) box. It will not be marked completed.');
    return {verified:true,majorBrand:head.toString('ascii',8,12),contentLength:total,hasMovieIndex:true,hasMediaData:true};
  }
  async function waitForEgressCompletion(egressId, timeoutMs) {
    const deadline=Date.now()+(timeoutMs||25000);
    while(Date.now()<deadline){
      const listed=await callLiveKitEgress('ListEgress',{egress_id:egressId});
      const info=(listed.items||[]).find(function(item){return item.egress_id===egressId;});
      if(info){
        if(info.status==='EGRESS_COMPLETE')return info;
        if(['EGRESS_FAILED','EGRESS_ABORTED','EGRESS_LIMIT_REACHED'].includes(info.status)){
          throw new Error(info.error||('LiveKit recording ended with '+info.status));
        }
      }
      await new Promise(function(resolve){setTimeout(resolve,1500);});
    }
    return null;
  }
  function b2RecordingConfig() {
    // Support the current Render B2_S3_* names and the legacy B2_* names.
    // Never log or return credential values from this configuration.
    const envValue=function(primary,legacy){return String(process.env[primary]||process.env[legacy]||'').trim();};
    const accessKey=envValue('B2_S3_ACCESS_KEY_ID','B2_KEY_ID');
    const secret=envValue('B2_S3_SECRET_ACCESS_KEY','B2_APPLICATION_KEY');
    const bucket=String(process.env.B2_BUCKET_NAME||'').trim();
    const region=envValue('B2_S3_REGION','B2_REGION');
    const endpoint=envValue('B2_S3_ENDPOINT','B2_ENDPOINT');
    const forcePathRaw=String(process.env.B2_S3_FORCE_PATH_STYLE||'true').trim().toLowerCase();
    const forcePathStyle=!['false','0','no','off'].includes(forcePathRaw);
    if(!accessKey||!secret||!bucket||!region||!endpoint)return null;
    let parsed;try{parsed=new URL(endpoint);}catch(_){return null;}
    if(parsed.protocol!=='https:'||!parsed.hostname.endsWith('backblazeb2.com'))return null;
    return {access_key:accessKey,secret:secret,bucket:bucket,region:region,endpoint:parsed.origin,force_path_style:forcePathStyle};
  }
  async function terminateLiveKitRoom(roomName) {
    if (!roomName) return false;
    const key=process.env.LIVEKIT_API_KEY||'',secret=process.env.LIVEKIT_API_SECRET||'';
    if (!key || !secret) return false;
    const wsUrl=normalizedLiveKitUrl(),apiUrl=wsUrl.replace(/^wss:/,'https:').replace(/^ws:/,'http:');
    const now=Math.floor(Date.now()/1000),enc=function(v){return Buffer.from(JSON.stringify(v)).toString('base64url');};
    const unsigned=enc({alg:'HS256',typ:'JWT'})+'.'+enc({iss:key,sub:'icf-room-ender-'+crypto.randomBytes(6).toString('hex'),nbf:now-5,iat:now,exp:now+60,video:{roomCreate:true}});
    const token=unsigned+'.'+crypto.createHmac('sha256',secret).update(unsigned).digest('base64url');
    const response=await fetch(apiUrl+'/twirp/livekit.RoomService/DeleteRoom',{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({room:roomName}),signal:AbortSignal.timeout(8000)});
    if(response.status===404)return true;
    if(!response.ok)throw new Error('LiveKit DeleteRoom returned HTTP '+response.status);
    return true;
  }
  app.get('/api/admin/broadcast/config',requireStorage,requireAdmin,requireAdminPermission('broadcast'),function(req,res){
    const configured=Boolean(process.env.LIVEKIT_URL&&process.env.LIVEKIT_API_KEY&&process.env.LIVEKIT_API_SECRET);let endpoint=null,urlValid=false,urlError=null;try{endpoint=normalizedLiveKitUrl();urlValid=true;}catch(e){urlError=e.message==='LIVEKIT_URL_INVALID'?'LIVEKIT_URL is not a valid URL.':null;}let host=null,protocol=null;if(endpoint){const u=new URL(endpoint);host=u.host;protocol=u.protocol;}res.json({provider:'LiveKit',configured:configured,urlValid:urlValid,host:host,protocol:protocol,error:urlError});
  });
  app.post('/api/admin/broadcast/connection-test',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const key=process.env.LIVEKIT_API_KEY||'',secret=process.env.LIVEKIT_API_SECRET||'';
      if(!key||!secret)throw new Error('LIVEKIT_NOT_CONFIGURED');
      const wsUrl=normalizedLiveKitUrl(),apiUrl=wsUrl.replace(/^wss:/,'https:').replace(/^ws:/,'http:');
      const now=Math.floor(Date.now()/1000),enc=function(v){return Buffer.from(JSON.stringify(v)).toString('base64url');};
      const unsigned=enc({alg:'HS256',typ:'JWT'})+'.'+enc({iss:key,sub:'icf-health-'+crypto.randomBytes(6).toString('hex'),nbf:now-5,iat:now,exp:now+60,video:{roomList:true}});
      const apiToken=unsigned+'.'+crypto.createHmac('sha256',secret).update(unsigned).digest('base64url');
      let health;
      try{
        health=await fetch(apiUrl+'/twirp/livekit.RoomService/ListRooms',{method:'POST',headers:{'Authorization':'Bearer '+apiToken,'Content-Type':'application/json'},body:JSON.stringify({names:[]}),signal:AbortSignal.timeout(8000)});
      }catch(networkError){const e=new Error('LIVEKIT_API_UNREACHABLE');e.cause=networkError;throw e;}
      if(health.status===401||health.status===403)throw new Error('LIVEKIT_CREDENTIALS_REJECTED');
      if(health.status===404)throw new Error('LIVEKIT_ENDPOINT_NOT_FOUND');
      if(!health.ok)throw new Error('LIVEKIT_API_HTTP_'+health.status);
      const identity='icf-signal-check-'+crypto.randomBytes(6).toString('hex');
      res.json(Object.assign(createBroadcastToken('icf-signal-check',identity,false),{providerApi:'passed',endpoint:new URL(wsUrl).host}));
    }catch(e){
      if(e.message==='LIVEKIT_NOT_CONFIGURED')return fail(res,503,'LiveKit credentials are missing. Check LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET in Render.');
      if(e.message==='LIVEKIT_URL_INVALID')return fail(res,503,'LIVEKIT_URL must be a valid wss:// LiveKit Cloud endpoint.');
      if(e.message==='LIVEKIT_CREDENTIALS_REJECTED')return fail(res,503,'LiveKit rejected the API credentials. Confirm LIVEKIT_API_KEY and LIVEKIT_API_SECRET belong to the same LiveKit project as LIVEKIT_URL.');
      if(e.message==='LIVEKIT_ENDPOINT_NOT_FOUND')return fail(res,503,'The LiveKit host was reached, but its RoomService API was not found. Check LIVEKIT_URL in Render.');
      if(e.message==='LIVEKIT_API_UNREACHABLE')return fail(res,503,'Render could not reach the LiveKit API. Check the LiveKit project endpoint and network availability.');
      if(e.message.indexOf('LIVEKIT_API_HTTP_')===0)return fail(res,503,'LiveKit RoomService returned '+e.message.replace('LIVEKIT_API_HTTP_','HTTP ')+'. Check the LiveKit project status.');
      console.error('LiveKit connection-test failed:',e.message);fail(res,503,'Could not prepare the LiveKit signal test.');
    }
  });
  app.get('/api/admin/broadcast/hymns',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const r=await db().from('worship_hymns').select('id,title,hymn_number,lyrics,created_at').order('created_at',{ascending:false}).limit(300);if(r.error)throw r.error;res.json({hymns:r.data||[]});}
    catch(e){console.error('Hymn library read failed:',e.message);fail(res,503,'Could not load the ICF hymnary.');}
  });
  app.post('/api/admin/broadcast/hymns',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const b=req.body||{},title=String(b.title||'').trim(),lyrics=String(b.lyrics||'').trim();if(title.length<2||title.length>180||!lyrics||lyrics.length>12000)return fail(res,400,'Enter a hymn title and lyrics (up to 12,000 characters).');
      const r=await db().from('worship_hymns').insert({title:title,hymn_number:String(b.hymnNumber||'').slice(0,80),lyrics:lyrics,created_by:req.identity.user.id}).select('id,title,hymn_number,lyrics,created_at').single();if(r.error)throw r.error;res.status(201).json({hymn:r.data});}
    catch(e){console.error('Hymn save failed:',e.message);fail(res,503,'Could not save this hymn.');}
  });
  app.delete('/api/admin/broadcast/hymns/:id',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const r=await db().from('worship_hymns').delete().eq('id',req.params.id).select('id').maybeSingle();if(r.error)throw r.error;if(!r.data)return fail(res,404,'Hymn not found.');res.json({deleted:true});}
    catch(e){console.error('Hymn delete failed:',e.message);fail(res,503,'Could not delete this hymn.');}
  });
  app.get('/api/admin/broadcast/sessions',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const r=await db().from('broadcast_sessions').select('*').order('created_at',{ascending:false}).limit(50);if(r.error)throw r.error;res.json({sessions:r.data||[]});}
    catch(e){console.error('Broadcast history read failed:',e.message);fail(res,503,'Could not load broadcast history.');}
  });
  app.post('/api/admin/broadcast/sessions',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const b=req.body||{},title=String(b.title||'').trim();if(title.length<3||title.length>180)return fail(res,400,'Enter a broadcast title between 3 and 180 characters.');
      const slug=crypto.randomBytes(9).toString('hex'),id=crypto.randomUUID();
      const row={id:id,slug:slug,title:title,description:String(b.description||'').slice(0,1200),room_name:'icf-'+slug,status:'draft',
        is_public:b.isPublic!==false,recording_enabled:b.recordingEnabled===true,recording_status:b.recordingEnabled===true?'pending':'not_requested',
        presentation_config:b.presentationConfig&&typeof b.presentationConfig==='object'?b.presentationConfig:null,
        logo_url:String(b.logoUrl||'').slice(0,1000)||null,logo_position:['top-left','top-right','bottom-left','bottom-right'].includes(b.logoPosition)?b.logoPosition:'top-left',
        overlay_text:String(b.overlayText||'').slice(0,500),scripture_reference:String(b.scriptureReference||'').slice(0,120),scripture_text:String(b.scriptureText||'').slice(0,1200),
        scheduled_at:b.scheduledAt||null,created_by:req.identity.user.id};
      const saved=await db().from('broadcast_sessions').insert(row).select('*').single();if(saved.error)throw saved.error;
      res.status(201).json({session:saved.data,shareUrl:'/live.html?slug='+encodeURIComponent(slug)});
    }catch(e){console.error('Broadcast draft save failed:',e.message);fail(res,503,'Could not save broadcast setup.');}
  });
  app.get('/api/admin/broadcast/monitor',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const slug=String(req.query.slug||'').trim();
      if(!slug)return fail(res,400,'Broadcast link is incomplete.');
      const r=await db().from('broadcast_sessions').select('id,slug,room_name,status,title,description,logo_url,logo_position,overlay_text,scripture_reference,scripture_text,presentation_config').eq('slug',slug).maybeSingle();
      if(r.error)throw r.error;
      if(!r.data||!['preparing','live'].includes(r.data.status))return fail(res,404,'This broadcast is not active.');
      res.set('Cache-Control','no-store');
      res.json({live:r.data.status==='live',session:r.data});
    }catch(e){console.error('Private programme monitor status failed:',e.message);fail(res,503,'Could not load the private programme monitor.');}
  });
  app.post('/api/admin/broadcast/monitor-token',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const slug=String((req.body||{}).slug||'').trim();
      if(!slug)return fail(res,400,'Broadcast link is incomplete.');
      const r=await db().from('broadcast_sessions').select('room_name,status').eq('slug',slug).maybeSingle();
      if(r.error)throw r.error;
      if(!r.data||!['preparing','live'].includes(r.data.status))return fail(res,404,'This broadcast is not active.');
      res.set('Cache-Control','no-store');
      res.json(createBroadcastToken(r.data.room_name,'icf-monitor-'+req.identity.user.id+'-'+crypto.randomBytes(4).toString('hex'),false,true));
    }catch(e){if(e.message==='LIVEKIT_NOT_CONFIGURED')return fail(res,503,'Live broadcasting is not connected yet.');if(e.message==='LIVEKIT_URL_INVALID')return fail(res,503,'LiveKit URL is invalid.');console.error('Private programme monitor token failed:',e.message);fail(res,503,'Could not connect the private programme monitor.');}
  });
  app.post('/api/admin/broadcast/sessions/:id/token',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const r=await db().from('broadcast_sessions').select('room_name').eq('id',req.params.id).maybeSingle();if(r.error)throw r.error;if(!r.data)return fail(res,404,'Broadcast session not found.');res.json(createBroadcastToken(r.data.room_name,'icf-admin-'+req.identity.user.id,true));}
    catch(e){if(e.message==='LIVEKIT_NOT_CONFIGURED')return fail(res,503,'Live broadcasting is not connected yet. Configure LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET in Render.');if(e.message==='LIVEKIT_URL_INVALID')return fail(res,503,'LIVEKIT_URL is invalid. Set it to your LiveKit Cloud server URL, for example wss://your-project.livekit.cloud.');console.error('Broadcast token failed:',e.message);fail(res,503,'Could not prepare secure broadcast credentials.');}
  });
  app.post('/api/admin/broadcast/sessions/:id/camera-token',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const r=await db().from('broadcast_sessions').select('room_name,status').eq('id',req.params.id).maybeSingle();if(r.error)throw r.error;if(!r.data)return fail(res,404,'Broadcast session not found.');if(!['preparing','live'].includes(r.data.status))return fail(res,409,'Start the broadcast before connecting a remote camera.');const cameraId=crypto.randomBytes(6).toString('hex');const requested=String((req.body||{}).cameraName||'').trim() .replace(/[<>]/g,' ').split(String.fromCharCode(10)).join(' ').split(String.fromCharCode(13)).join(' ').slice(0,48);const cameraName=requested||('Phone camera '+cameraId.slice(0,4).toUpperCase());const identity='icf-phone-'+cameraId;res.set('Cache-Control','no-store');res.json(Object.assign(createBroadcastToken(r.data.room_name,identity,true,false),{cameraId:cameraId,cameraName:cameraName,trackName:'icf-camera-'+cameraId+'::'+encodeURIComponent(cameraName)}));}
    catch(e){if(e.message==='LIVEKIT_NOT_CONFIGURED')return fail(res,503,'LiveKit is not configured.');if(e.message==='LIVEKIT_URL_INVALID')return fail(res,503,'LIVEKIT_URL must be a valid LiveKit WebSocket URL.');console.error('Remote camera token failed:',e.message);fail(res,503,'Could not connect the phone camera.');}
  });
  app.get('/api/admin/broadcast/sessions/:id/phone-presentation',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const r=await db().from('broadcast_sessions').select('id,status,logo_url,logo_position,overlay_text,scripture_reference,scripture_text,presentation_config').eq('id',req.params.id).maybeSingle();
      if(r.error)throw r.error;
      if(!r.data)return fail(res,404,'Broadcast session not found.');
      res.set('Cache-Control','no-store, no-cache, must-revalidate');
      res.json({presentation:r.data});
    }catch(e){console.error('Phone presentation lookup failed:',e.message);fail(res,503,'Could not sync the camera presentation.');}
  });
  app.post('/api/admin/broadcast/sessions/:id/start',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      if(!process.env.LIVEKIT_URL||!process.env.LIVEKIT_API_KEY||!process.env.LIVEKIT_API_SECRET)return fail(res,503,'LiveKit credentials are not configured.');
      const current=await db().from('broadcast_sessions').select('id').eq('id',req.params.id).maybeSingle();
      if(current.error)throw current.error;
      if(!current.data)return fail(res,404,'Broadcast session not found.');
      const now=new Date().toISOString();
      // Enforce one public live service at a time. Close abandoned older sessions
      // before publishing this session, and ask LiveKit to release each old room.
      const previous=await db().from('broadcast_sessions').select('id,room_name,ended_at')
        .eq('status','live').eq('is_public',true).neq('id',req.params.id);
      if(previous.error)throw previous.error;
      for(const old of previous.data||[]){
        const closed=await db().from('broadcast_sessions').update({
          status:'ended',ended_at:old.ended_at||now,updated_at:now
        }).eq('id',old.id).eq('status','live');
        if(closed.error)throw closed.error;
        try{await terminateLiveKitRoom(old.room_name);}
        catch(roomError){console.error('Previous broadcast room cleanup failed:',roomError.message);}
      }
      const r=await db().from('broadcast_sessions').update({
        status:'live',started_at:now,ended_at:null,updated_at:now
      }).eq('id',req.params.id).select('*').single();
      if(r.error)throw r.error;
      res.set('Cache-Control','no-store, no-cache, must-revalidate, proxy-revalidate');
      res.json({session:r.data});
    }catch(e){
      console.error('Broadcast publish update failed:',e.message);
      fail(res,503,'Could not publish the broadcast status.');
    }
  });
  app.patch('/api/admin/broadcast/sessions/:id/overlay',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const b=req.body||{},raw=b.presentationConfig||{},mode=['camera','overlay','slide','flyer','split','ticker'].includes(raw.mode)?raw.mode:'camera';
      const config={mode:mode,quality:['480p','720p','1080p'].includes(raw.quality)?raw.quality:'720p',orientation:raw.orientation==='portrait'?'portrait':'landscape',cameraLayout:['single','pip','split','grid'].includes(raw.cameraLayout)?raw.cameraLayout:'single',activeCamera:/^remote:[a-f0-9]{12}$/.test(String(raw.activeCamera||''))?raw.activeCamera:(raw.activeCamera==='camera2'?'camera2':'camera1'),background:safePresentationBackground(raw.background),
        textColor:/^#[0-9a-f]{6}$/i.test(String(raw.textColor||''))?raw.textColor:'#ffffff',
        fontSize:Math.max(18,Math.min(64,Number(raw.fontSize)||34)),textAlign:['left','center','right'].includes(raw.textAlign)?raw.textAlign:'center',bibleAlign:['left','center','right'].includes(raw.bibleAlign)?raw.bibleAlign:'center',slideHorizontal:['left','center','right'].includes(raw.slideHorizontal)?raw.slideHorizontal:'center',slideVertical:['top','middle','bottom'].includes(raw.slideVertical)?raw.slideVertical:'middle',slideScale:Math.max(60,Math.min(160,Number(raw.slideScale)||100)),bibleTextScale:Math.max(60,Math.min(160,Number(raw.bibleTextScale)||100)),
        welcomeMode:['static','scroll','fade'].includes(raw.welcomeMode)?raw.welcomeMode:'static',welcomeDuration:Math.max(3,Math.min(120,Number(raw.welcomeDuration)||12)),welcomeRepeat:Math.max(1,Math.min(30,Math.floor(Number(raw.welcomeRepeat)||1))),
        scroll:raw.scroll===true,scrollDuration:Math.max(3,Math.min(120,Number(raw.scrollDuration)||18)),scrollRepeat:Math.max(0,Math.min(30,Math.floor(Number(raw.scrollRepeat)||0))),flyerUrl:String(raw.flyerUrl||'').slice(0,1200),slideKind:['hymn','slide','bible'].includes(raw.slideKind)?raw.slideKind:'slide',slideTitle:String(raw.slideTitle||'').slice(0,180),
        slideBody:String(raw.slideBody||'').slice(0,3000),slideReference:String(raw.slideReference||'').slice(0,180),
        slides:Array.isArray(raw.slides)?raw.slides.slice(0,60).map(function(s){return {type:['camera','overlay','slide','flyer','split','ticker'].includes(s.type)?s.type:'slide',kind:['hymn','slide','bible'].includes(s.kind)?s.kind:'slide',
          title:String(s.title||'').slice(0,180),body:String(s.body||'').slice(0,3000),reference:String(s.reference||'').slice(0,180),
          background:safePresentationBackground(s.background),textColor:/^#[0-9a-f]{6}$/i.test(String(s.textColor||''))?s.textColor:'#ffffff',
          fontSize:Math.max(18,Math.min(64,Number(s.fontSize)||34)),textAlign:['left','center','right'].includes(s.textAlign)?s.textAlign:'center',slideHorizontal:['left','center','right'].includes(s.slideHorizontal)?s.slideHorizontal:'center',slideVertical:['top','middle','bottom'].includes(s.slideVertical)?s.slideVertical:'middle',slideScale:Math.max(60,Math.min(160,Number(s.slideScale)||100)),bibleTextScale:Math.max(60,Math.min(160,Number(s.bibleTextScale)||100)),
          scroll:s.scroll===true,scrollDuration:Math.max(3,Math.min(120,Number(s.scrollDuration)||18)),scrollRepeat:Math.max(0,Math.min(30,Math.floor(Number(s.scrollRepeat)||0))),welcomeMode:['static','scroll','fade'].includes(s.welcomeMode)?s.welcomeMode:'static',welcomeDuration:Math.max(3,Math.min(120,Number(s.welcomeDuration)||12)),welcomeRepeat:Math.max(1,Math.min(30,Math.floor(Number(s.welcomeRepeat)||1))),flyerUrl:String(s.flyerUrl||'').slice(0,1200)};}):[],slideIndex:Math.max(0,Math.min(59,Number(raw.slideIndex)||0))};
      const logoUrl=String(b.logoUrl||'').trim().slice(0,1000);const logoPosition=['top-left','top-right','bottom-left','bottom-right'].includes(b.logoPosition)?b.logoPosition:'top-left';
      const r=await db().from('broadcast_sessions').update({overlay_text:String(b.overlayText||'').slice(0,500),
        scripture_reference:String(b.scriptureReference||'').slice(0,180),scripture_text:String(b.scriptureText||'').slice(0,3000),
        logo_url:logoUrl||null,logo_position:logoPosition,presentation_config:config,recording_enabled:typeof b.recordingEnabled==='boolean'?b.recordingEnabled:undefined,updated_at:new Date().toISOString()}).eq('id',req.params.id).in('status',['draft','preparing','live']).select('id').maybeSingle();
      if(r.error)throw r.error;if(!r.data)return fail(res,404,'Broadcast session not found.');res.json({updated:true,presentationConfig:config});
    }catch(e){console.error('Broadcast presentation update failed:',e.message);fail(res,503,'Could not update the broadcast presentation.');}
  });
  app.get('/api/admin/broadcast/recording-readiness',requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    const b2=b2RecordingConfig();
    const storageConfigured=!!b2;
    const liveKitConfigured=!!(process.env.LIVEKIT_URL&&process.env.LIVEKIT_API_KEY&&process.env.LIVEKIT_API_SECRET);
    let storageReachable=false,storageError=null;
    if(b2){
      try{
        const {S3Client,HeadBucketCommand}=require('@aws-sdk/client-s3');
        const client=new S3Client({region:b2.region,endpoint:b2.endpoint,forcePathStyle:b2.force_path_style,credentials:{accessKeyId:b2.access_key,secretAccessKey:b2.secret},maxAttempts:2});
        await client.send(new HeadBucketCommand({Bucket:b2.bucket}));
        storageReachable=true;
      }catch(error){
        storageError=String(error&&error.name||'Storage connection failed').slice(0,100);
        console.error('B2 recording readiness check failed:',storageError);
      }
    }
    res.set('Cache-Control','no-store');
    res.json({ready:storageConfigured&&storageReachable&&liveKitConfigured,storageConfigured:storageConfigured,storageReachable:storageReachable,storageError:storageError,liveKitConfigured:liveKitConfigured});
  });
  app.get('/api/admin/broadcast/recordings',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const rows=await db().from('broadcast_recordings').select('id,broadcast_session_id,status,storage_path,mime_type,file_size_bytes,duration_seconds,error_message,started_at,ended_at').order('started_at',{ascending:false}).limit(50);
      if(rows.error)throw rows.error;
      const ids=Array.from(new Set((rows.data||[]).map(function(x){return x.broadcast_session_id;})));
      let titles={};
      if(ids.length){const sessions=await db().from('broadcast_sessions').select('id,title,slug').in('id',ids);if(sessions.error)throw sessions.error;(sessions.data||[]).forEach(function(x){titles[x.id]={title:x.title,slug:x.slug};});}
      res.set('Cache-Control','no-store');
      res.json({recordings:(rows.data||[]).map(function(x){return Object.assign({},x,{session:titles[x.broadcast_session_id]||{title:'ICF Service'}});})});
    }catch(e){console.error('Cloud archive listing failed:',e.message);fail(res,503,'Could not load the ICF cloud archive.');}
  });
  app.get('/api/admin/broadcast/recordings/:recordingId/download',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const found=await db().from('broadcast_recordings').select('id,status,storage_bucket,storage_path,mime_type').eq('id',req.params.recordingId).maybeSingle();
      if(found.error)throw found.error;
      if(!found.data)return fail(res,404,'Recording not found.');
      if(found.data.status!=='completed')return fail(res,409,'This recording is not ready to download.');
      const b2=b2RecordingConfig();if(!b2)return fail(res,503,'Cloud recording storage is not configured.');
      const {S3Client,GetObjectCommand,HeadObjectCommand}=require('@aws-sdk/client-s3');
      const {getSignedUrl}=require('@aws-sdk/s3-request-presigner');
      const client=new S3Client({region:b2.region,endpoint:b2.endpoint,forcePathStyle:b2.force_path_style,credentials:{accessKeyId:b2.access_key,secretAccessKey:b2.secret}});
      const archiveBucket=found.data.storage_bucket||b2.bucket;
      const objectHead=await client.send(new HeadObjectCommand({Bucket:archiveBucket,Key:found.data.storage_path}));
      if(!(Number(objectHead.ContentLength)>0))return fail(res,409,'The archive object is empty or incomplete. Use Check / recover MP4 before downloading.');
      await verifyMp4Container(client,archiveBucket,found.data.storage_path,objectHead.ContentLength);
      const filename=String(found.data.storage_path.split('/').pop()||'icf-service.mp4').replace(/[^a-zA-Z0-9._-]/g,'_');
      const command=new GetObjectCommand({Bucket:archiveBucket,Key:found.data.storage_path,ResponseContentType:found.data.mime_type||'video/mp4',ResponseContentDisposition:'attachment; filename="'+filename+'"'});
      const url=await getSignedUrl(client,command,{expiresIn:3600});
      res.set('Cache-Control','no-store, private');
      res.json({url:url,filename:filename,expiresIn:3600});
    }catch(e){console.error('Cloud recording download failed:',e.message);if(!res.headersSent)fail(res,503,'Could not download this recording from private cloud storage.');}
  });
  app.get('/api/admin/broadcast/sessions/:id/recordings',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const r=await db().from('broadcast_recordings').select('id,status,storage_path,mime_type,file_size_bytes,duration_seconds,error_message,started_at,ended_at,created_at').eq('broadcast_session_id',req.params.id).order('started_at',{ascending:false}).limit(20);
      if(r.error)throw r.error;
      res.set('Cache-Control','no-store');
      res.json({recordings:r.data||[]});
    }catch(e){console.error('Cloud recording history failed:',e.message);fail(res,503,'Could not load cloud recording history.');}
  });
  app.post('/api/admin/broadcast/sessions/:id/recording/start',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    let row=null,startedEgressId=null;
    try{
      const b2=b2RecordingConfig();
      if(!b2)return fail(res,503,'Cloud recording storage is not configured. Check B2_S3_ACCESS_KEY_ID, B2_S3_SECRET_ACCESS_KEY, B2_BUCKET_NAME, B2_S3_REGION and B2_S3_ENDPOINT in Render.');
      const sessionResult=await db().from('broadcast_sessions').select('id,slug,room_name,status,is_public').eq('id',req.params.id).maybeSingle();
      if(sessionResult.error)throw sessionResult.error;
      const current=sessionResult.data;
      if(!current||current.status!=='live'||!current.is_public)return fail(res,409,'Start a public broadcast before starting cloud recording.');
      const existing=await db().from('broadcast_recordings').select('id,status').eq('broadcast_session_id',current.id).in('status',['starting','active','stopping']).limit(1);
      if(existing.error)throw existing.error;
      if(existing.data&&existing.data.length)return fail(res,409,'A cloud recording is already running for this service.');
      const base=String(process.env.ICF_PUBLIC_URL||process.env.PUBLIC_SITE_URL||'https://icf-website.onrender.com').replace(/\/+$/,'');
      const publicUrl=new URL('/program-output.html',base);
      publicUrl.searchParams.set('slug',current.slug);
      publicUrl.searchParams.set('recording','1');
      const stamp=new Date().toISOString().replace(/[:.]/g,'-');
      const objectPath='icf-recordings/'+current.slug+'/'+stamp+'.mp4';
      const inserted=await db().from('broadcast_recordings').insert({
        broadcast_session_id:current.id,status:'starting',storage_bucket:b2.bucket,storage_path:objectPath,
        mime_type:'video/mp4',created_by:req.identity.user.id
      }).select('*').single();
      if(inserted.error)throw inserted.error;
      row=inserted.data;
      const egress=await callLiveKitEgress('StartWebEgress',{
        url:publicUrl.toString(),
        await_start_signal:true,
        file_outputs:[{file_type:1,filepath:objectPath,s3:b2}],
        preset:0
      });
      startedEgressId=egress.egress_id;
      const initialRecordingStatus=egress.status==='EGRESS_ACTIVE'?'active':'starting';
      const saved=await db().from('broadcast_recordings').update({
        egress_id:egress.egress_id,status:initialRecordingStatus,updated_at:new Date().toISOString()
      }).eq('id',row.id).select('id,status,storage_path,started_at').single();
      if(saved.error)throw saved.error;
      const sessionStatus=await db().from('broadcast_sessions').update({recording_status:'cloud_recording',updated_at:new Date().toISOString()}).eq('id',current.id);if(sessionStatus.error)throw sessionStatus.error;
      res.set('Cache-Control','no-store');
      res.status(201).json({recording:saved.data,egressStatus:egress.status,cloud:true});
    }catch(e){
      if(row)await db().from('broadcast_recordings').update({status:startedEgressId?'stopping':'failed',egress_id:startedEgressId||row.egress_id||null,error_message:String(e.message||'Cloud recording failed').slice(0,500),ended_at:startedEgressId?null:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',row.id).catch(function(){});
      console.error('Cloud recording start failed:',e.message);
      if(e.message==='LIVEKIT_NOT_CONFIGURED')return fail(res,503,'LiveKit is not configured.');
      fail(res,503,'Could not start cloud recording: '+String(e.message||'Unknown error').slice(0,220));
    }
  });
  app.post('/api/admin/broadcast/sessions/:id/recording/stop',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    let recoveryRow=null;
    try{
      const requestedRecordingId=String((req.body||{}).recordingId||'').trim();
      let recordingQuery=db().from('broadcast_recordings').select('*').eq('broadcast_session_id',req.params.id);
      if(requestedRecordingId)recordingQuery=recordingQuery.eq('id',requestedRecordingId);
      const allowedStatuses=requestedRecordingId?['starting','active','stopping','failed','completed']:['starting','active','stopping','completed'];
      const r=await recordingQuery.in('status',allowedStatuses).order('started_at',{ascending:false}).limit(1).maybeSingle();
      if(r.error)throw r.error;
      if(!r.data)return res.json({stopped:true,alreadyStopped:true});
      const row=r.data;recoveryRow=row;
      if(!row.egress_id)throw new Error('The cloud recording has no LiveKit Egress ID. Keep this record for administrator recovery.');
      if(row.status!=='stopping'){
        const marked=await db().from('broadcast_recordings').update({status:'stopping',updated_at:new Date().toISOString()}).eq('id',row.id);
        if(marked.error)throw marked.error;
      }
      // A previous StopEgress request may have failed after the row was marked
      // stopping. Re-check LiveKit on every retry and issue StopEgress again only
      // while the egress is still running; completed jobs proceed to B2 verify.
      const listed=await callLiveKitEgress('ListEgress',{egress_id:row.egress_id});
      const currentEgress=(listed.items||[]).find(function(item){return item.egress_id===row.egress_id;});
      if(!currentEgress)throw new Error('LiveKit has not returned this recording job yet. Keep the archive entry and retry recovery.');
      if(['EGRESS_STARTING','EGRESS_ACTIVE'].includes(currentEgress.status)){
        await callLiveKitEgress('StopEgress',{egress_id:row.egress_id});
      }
      const info=currentEgress.status==='EGRESS_COMPLETE'?currentEgress:await waitForEgressCompletion(row.egress_id,25000);
      if(!info){
        const pending=await db().from('broadcast_recordings').select('id,status,storage_path,started_at').eq('id',row.id).single();
        if(pending.error)throw pending.error;
        res.set('Cache-Control','no-store');
        return res.status(202).json({stopped:true,processing:true,recording:pending.data,message:'LiveKit is still finalizing the MP4. Keep the service open and retry Stop & Save shortly.'});
      }
      const file=Array.isArray(info.file_results)&&info.file_results[0]?info.file_results[0]:null;
      // Some LiveKit Egress responses omit file_results even after EGRESS_COMPLETE.
      // The authoritative success check is whether the expected object exists in B2.
      const b2=b2RecordingConfig();
      if(!b2)throw new Error('Backblaze recording storage is no longer configured.');
      const {S3Client,HeadObjectCommand}=require('@aws-sdk/client-s3');
      const storageClient=new S3Client({region:b2.region,endpoint:b2.endpoint,forcePathStyle:b2.force_path_style,credentials:{accessKeyId:b2.access_key,secretAccessKey:b2.secret}});
      const archiveBucket=row.storage_bucket||b2.bucket;
      let head=null,lastStorageError=null;
      for(let attempt=0;attempt<4;attempt++){
        try{head=await storageClient.send(new HeadObjectCommand({Bucket:archiveBucket,Key:row.storage_path}));break;}
        catch(storageError){lastStorageError=storageError;if(attempt<3)await new Promise(function(resolve){setTimeout(resolve,1500);});}
      }
      if(!head||!(Number(head.ContentLength)>0))throw new Error('LiveKit finished, but the MP4 is missing, empty or not yet verifiable in private storage: '+String(lastStorageError&&lastStorageError.message||'object not found'));
      const mp4Verification=await verifyMp4Container(storageClient,archiveBucket,row.storage_path,head.ContentLength);
      const completedAt=new Date();
      // LiveKit may omit file_results for a completed Web Egress. Prefer its
      // media duration when present; otherwise use the persisted recording
      // start/end timestamps so a successfully saved MP4 never stays pending.
      const liveKitDuration=file&&Number(file.duration)>0?Math.round(Number(file.duration)/1000000000):null;
      const elapsedDuration=row.started_at?Math.max(1,Math.round((completedAt.getTime()-new Date(row.started_at).getTime())/1000)):null;
      const durationSeconds=liveKitDuration||elapsedDuration;
      const updated=await db().from('broadcast_recordings').update({
        status:'completed',file_size_bytes:Number(head.ContentLength)||(file&&Number(file.size))||null,duration_seconds:durationSeconds,
        error_message:null,ended_at:completedAt.toISOString(),updated_at:completedAt.toISOString()
      }).eq('id',row.id).select('id,status,storage_path,file_size_bytes,duration_seconds,started_at,ended_at,error_message').single();
      if(updated.error)throw updated.error;
      const sessionStatus=await db().from('broadcast_sessions').update({recording_status:'cloud_saved',updated_at:new Date().toISOString()}).eq('id',row.broadcast_session_id);
      if(sessionStatus.error)throw sessionStatus.error;
      res.set('Cache-Control','no-store');
      res.json({stopped:true,recording:updated.data,egressStatus:info.status,storageVerified:true,mp4ContainerVerified:mp4Verification.verified,mp4MajorBrand:mp4Verification.majorBrand,fileMetadataAvailable:!!file});
    }catch(e){
      const failureMessage=String(e&&e.message||'Cloud recording finalization failed').slice(0,500),terminalEgressFailure=/EGRESS_(FAILED|ABORTED|LIMIT_REACHED)/i.test(failureMessage),updatedAt=new Date().toISOString();
      try{
        const savedFailure=await db().from('broadcast_recordings').update({status:terminalEgressFailure?'failed':'stopping',error_message:failureMessage,updated_at:updatedAt}).eq('id',recoveryRow&&recoveryRow.id||'__missing_recording__').in('status',['starting','active','stopping','failed']);
        if(savedFailure.error)console.error('Could not persist cloud recording finalization details:',savedFailure.error.message);
        if(terminalEgressFailure){const sessionFailure=await db().from('broadcast_sessions').update({recording_status:'failed',updated_at:updatedAt}).eq('id',recoveryRow&&recoveryRow.broadcast_session_id||'__missing_session__');if(sessionFailure.error)console.error('Could not update failed cloud recording session status:',sessionFailure.error.message);}
      }catch(persistError){console.error('Cloud recording failure state persistence failed:',persistError.message);}
      console.error('Cloud recording stop failed:',failureMessage);
      fail(res,503,terminalEgressFailure?'LiveKit reported a terminal recording failure. The failed attempt and reason have been saved in the archive.':'The MP4 is not verified yet. The recording remains available for a finalization retry; keep the service open and retry Stop & Save.');
    }
  });
  app.patch('/api/admin/broadcast/sessions/:id/recording',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{const status=['local_recording','downloaded','failed','not_requested'].includes((req.body||{}).status)?req.body.status:'failed';const r=await db().from('broadcast_sessions').update({recording_status:status,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('id').maybeSingle();if(r.error)throw r.error;if(!r.data)return fail(res,404,'Broadcast session not found.');res.json({updated:true,recordingStatus:status});}
    catch(e){console.error('Recording status update failed:',e.message);fail(res,503,'Could not update recording status.');}
  });
  app.post('/api/admin/broadcast/sessions/:id/end',requireStorage,requireAdmin,requireAdminPermission('broadcast'),async function(req,res){
    try{
      const existing=await db().from('broadcast_sessions').select('id,room_name,status,ended_at').eq('id',req.params.id).maybeSingle();
      if(existing.error)throw existing.error;
      if(!existing.data)return fail(res,404,'Broadcast session not found.');
      const endedAt=existing.data.ended_at||new Date().toISOString();
      const saved=await db().from('broadcast_sessions').update({status:'ended',ended_at:endedAt,updated_at:new Date().toISOString()}).eq('id',req.params.id).select('*').single();
      if(saved.error)throw saved.error;
      res.set('Cache-Control','no-store, no-cache, must-revalidate, proxy-revalidate');
      let roomTerminated=false,roomTerminationError=null;
      try{roomTerminated=await terminateLiveKitRoom(existing.data.room_name);}
      catch(roomError){roomTerminationError=roomError.message;console.error('LiveKit room termination failed after broadcast status closed:',roomError.message);}
      res.json({session:saved.data,ended:true,roomTerminated:roomTerminated,roomTerminationError:roomTerminationError});
    }catch(e){console.error('Broadcast end failed:',e.message);fail(res,503,'Could not confirm that the broadcast ended. Please retry End Service.');}
  });
};
