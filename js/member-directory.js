(function(){
'use strict';
function esc(v){return String(v||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
var memberNotificationPoll=null;
function clearMemberSession(){['icf_member_token','icf_member_token_expires_at','icf_member_refresh_token','icf_member_user'].forEach(function(k){localStorage.removeItem(k);});}
function refreshMemberSession(){
 var refreshToken=localStorage.getItem('icf_member_refresh_token')||'';
 if(!refreshToken)return Promise.reject(new Error('Your member session expired. Please sign in again.'));
 return fetch('/api/auth/member-refresh',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refreshToken:refreshToken})}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||'Your session expired.');return d;});}).then(function(d){
  localStorage.setItem('icf_member_token',d.access_token);localStorage.setItem('icf_member_refresh_token',d.refresh_token||refreshToken);localStorage.setItem('icf_member_token_expires_at',String(d.expires_at||''));if(d.user)localStorage.setItem('icf_member_user',JSON.stringify(d.user));window.dispatchEvent(new Event('icf:member-session-updated'));return d.access_token;
 }).catch(function(e){clearMemberSession();throw e;});
}
function api(path,options,retried){
 options=options||{};var token=localStorage.getItem('icf_member_token')||'',expiry=Number(localStorage.getItem('icf_member_token_expires_at')||0);
 var ready=expiry>0&&Date.now()/1000>=expiry-90?refreshMemberSession():Promise.resolve(token);
 return ready.then(function(activeToken){
  var requestOptions=Object.assign({},options,{headers:Object.assign({},options.headers||{},{Authorization:'Bearer '+activeToken})});
  return fetch('/api'+path,requestOptions).then(function(r){return r.json().then(function(d){
   if(!r.ok){if(r.status===401&&!retried)return refreshMemberSession().then(function(){return api(path,options,true);});if(r.status===401)clearMemberSession();throw new Error(d.error||'Request failed');}
   return d;
  });});
 });
}
window.renderMemberProfile=function(){
 var host=document.getElementById('member-profile-content');if(!host)return;
 host.innerHTML='<div class="card"><div class="card-body">Loading your profile…</div></div>';
 api('/member/profile').then(function(data){var m=data.member||{},roles=m.roles||[],country=window.ICFCountryData&&window.ICFCountryData.getCountry(m.nationalityCode),nationalityLabel=country?country.flag+' '+country.name:(m.nationality||'Not provided');
 host.innerHTML='<div class="card"><div class="card-body"><div class="flex items-center gap-3"><img class="member-profile-photo" src="'+esc(m.avatarUrl||'/icf-logo-transparent.png')+'" alt="Profile photo"/><div><h2>'+esc(m.name)+'</h2><p>'+esc(m.email)+'</p><span class="badge badge-green">'+esc(m.status)+'</span></div><button class="btn btn-outline btn-sm" style="margin-left:auto" onclick="doMemberLogout()">Sign out</button></div></div>'+
 '<section class="card member-notifications-card" style="margin:14px 0"><div class="card-body"><div id="member-notifications"><p class="member-notifications-empty">Loading your notifications…</p></div></div></section>'+
 '<div class="member-profile-nationality"><strong>Nationality</strong><span>'+esc(nationalityLabel)+'</span></div><div class="member-profile-nationality"><strong>Email verification</strong><span>'+(m.emailVerified===true?'Verified':'Not verified yet')+'</span></div><div class="form-group" style="margin-top:18px"><label class="form-label">Profile photo</label><input class="form-input" type="file" id="member-avatar-file" accept="image/jpeg,image/png,image/webp"/><small>Image up to 5 MB.</small><button class="btn btn-outline btn-sm" onclick="uploadMyMemberAvatar()">Upload photo</button></div>'+
 '<div class="form-row"><div class="form-group"><label class="form-label">Phone</label><input class="form-input" id="member-profile-phone" value="'+esc(m.phone)+'"/></div><div class="form-group"><label class="form-label">Address</label><input class="form-input" id="member-profile-address" value="'+esc(m.address)+'"/></div></div>'+
 '<div class="form-group"><label class="form-label">Short biography</label><textarea class="form-textarea" id="member-profile-bio" maxlength="500">'+esc(m.bio)+'</textarea></div>'+
 '<div class="member-directory-optin"><label><input type="checkbox" id="member-public-profile" '+(m.publicProfileConsent&&m.directoryVisible?'checked':'')+'/> <strong>Show my profile in the public ICF member directory</strong></label><p class="text-xs text-dim">Only approved members who opt in can appear. Your name, photo, short biography and assigned roles will be visible publicly.</p></div><p><button class="btn btn-primary" onclick="saveMyMemberProfile()">Save profile & directory preference</button></p></div></div>'+
 '<div class="card" style="margin-top:14px"><div class="card-header"><strong>My Church Roles & Ministry Teams</strong></div><div class="card-body">'+roles.map(function(r){return '<span class="member-profile-role">'+esc(r.name)+'</span>';}).join('')+'<p class="text-xs text-dim">Your church roles are assigned by an ICF administrator.</p></div></div>';
  window.loadMemberNotifications();
  if(memberNotificationPoll)window.clearInterval(memberNotificationPoll);
  memberNotificationPoll=window.setInterval(window.loadMemberNotifications,30000);
 }).catch(function(e){
  host.innerHTML='<div class="icf-error-card"><strong>Member profile unavailable</strong>'+esc(e.message)+'</div>'+
   '<section class="card member-notifications-card" style="margin:14px 0"><div class="card-body"><div id="member-notifications"><p class="member-notifications-empty">Checking your account notifications…</p></div></div></section>';
  // Existing valid sessions can still retrieve a suspension/status notice even
  // though profile editing and other approved-member features are blocked.
  window.loadMemberNotifications();
  if(memberNotificationPoll)window.clearInterval(memberNotificationPoll);
  memberNotificationPoll=window.setInterval(window.loadMemberNotifications,30000);
 });
};
window.loadMemberNotifications=function(){
 var host=document.getElementById('member-notifications');if(!host)return;
 api('/member/notifications').then(function(data){
  var items=Array.isArray(data.notifications)?data.notifications:[],unread=Number(data.unreadCount)||0;
  host.innerHTML='';
  var head=document.createElement('div');head.className='member-notifications-head';
  var title=document.createElement('div'),h=document.createElement('h3'),sub=document.createElement('p'),count=document.createElement('span');
  h.textContent='Messages & Account Updates';sub.textContent='Official private updates from ICF Gambia. Open each message to read it, then mark it as read.';
  count.className='member-notification-count';count.textContent=unread>99?'99+':String(unread);count.setAttribute('aria-label',unread+' unread notifications');
  title.appendChild(h);title.appendChild(sub);head.appendChild(title);head.appendChild(count);host.appendChild(head);
  if(!items.length){var empty=document.createElement('p');empty.className='member-notifications-empty';empty.textContent='You have no notifications yet.';host.appendChild(empty);return;}
  items.forEach(function(item){
   var article=document.createElement('article');article.className='member-notification-item '+(item.read?'is-read':'is-unread');
   var body=document.createElement('div'),strong=document.createElement('strong'),kind=document.createElement('small'),message=document.createElement('p'),date=document.createElement('small'),actor=document.createElement('small');
   strong.textContent=item.title;kind.textContent=item.type==='direct_message'?'Private message from the church':'Membership or account update';kind.className='member-notification-kind';message.textContent=item.message;message.style.whiteSpace='pre-wrap';date.textContent=item.createdAt?new Date(item.createdAt).toLocaleString():'';actor.textContent='Sent by '+String(item.actorName||'ICF Gambia Administration');
   body.appendChild(strong);body.appendChild(kind);body.appendChild(message);body.appendChild(date);body.appendChild(actor);article.appendChild(body);
   if(!item.read){var button=document.createElement('button');button.type='button';button.className='btn btn-outline btn-sm';button.textContent='Mark as read';button.addEventListener('click',function(){window.markMemberNotificationRead(item.id);});article.appendChild(button);}
   host.appendChild(article);
  });
 }).catch(function(error){host.textContent='Notifications are temporarily unavailable. '+error.message;});
};
window.markMemberNotificationRead=function(id){
 api('/member/notifications/read',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:id})}).then(function(){window.loadMemberNotifications();}).catch(function(error){if(window.toast)toast('Notification not updated',error.message,'error');});
};

window.saveMyMemberProfile=function(){
 var data={phone:document.getElementById('member-profile-phone').value.trim(),address:document.getElementById('member-profile-address').value.trim(),bio:document.getElementById('member-profile-bio').value.trim(),publicProfileConsent:document.getElementById('member-public-profile').checked};
 api('/member/profile',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}).then(function(){if(window.toast)toast('Profile saved','','success');window.renderMemberProfile();}).catch(function(e){if(window.toast)toast('Save failed',e.message,'error');});
};
window.uploadMyMemberAvatar=function(){
 var input=document.getElementById('member-avatar-file'),file=input&&input.files&&input.files[0];if(!file){if(window.toast)toast('Choose a photo first','','error');return;}
 if(file.size>5*1024*1024){if(window.toast)toast('Photo too large','Maximum size is 5 MB.','error');return;}
 var form=new FormData();form.append('file',file);
 api('/member/avatar',{method:'POST',body:form}).then(function(result){var photo=document.querySelector('.member-profile-photo');if(photo&&result.member&&result.member.avatarUrl){photo.src=result.member.avatarUrl;photo.onerror=function(){this.onerror=null;this.src='/icf-logo-transparent.png';};}if(window.toast)toast('Photo updated','Your uploaded profile photo is now saved.','success');window.renderMemberProfile();}).catch(function(e){if(window.toast)toast('Upload failed',e.message,'error');});
};
window.renderPublicDirectory=function(){
 var host=document.getElementById('icf-public-directory-grid');if(!host)return;
 fetch('/api/public-directory').then(function(r){if(!r.ok)throw new Error('Unavailable');return r.json();}).then(function(data){
 var people=data.members||[];if(!people.length){host.innerHTML='<div class="empty-state"><p>Our directory will appear here as members approve their profiles and choose to be listed.</p></div>';return;}
 host.innerHTML=people.map(function(m){return '<article class="public-person-card">'+(m.avatarUrl?'<img src="'+esc(m.avatarUrl)+'" alt="'+esc(m.name)+'"/>':'<div class="public-person-avatar">👤</div>')+'<h3>'+esc(m.name)+'</h3>'+(m.bio?'<p>'+esc(m.bio)+'</p>':'')+'<div>'+((m.roles&&m.roles.length)?m.roles.map(function(r){return '<span class="public-person-role">'+esc(r.name)+'</span>';}).join(''):'<span class="public-person-role">Member</span>')+'</div></article>';}).join('');
 }).catch(function(){host.innerHTML='<div class="empty-state"><p>Our directory is temporarily unavailable.</p></div>';});
};
})();