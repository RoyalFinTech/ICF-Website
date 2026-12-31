/* ══════════════════════════════════════════════
   ICF GAMBIA – FULL ADMIN MODULES v4.0
   Sermons · Media · Announcements · Email
   Livestream · Analytics · Settings
   All fully functional, localStorage persistent
══════════════════════════════════════════════ */

/* ── SERMONS MODULE ─────────────────────────── */
function adminSermonsHTML(){
  const sermons=DB.get('sermons',[]);
  const rows=sermons.map(s=>'<tr>'+
    '<td><div style="font-weight:700">'+s.title+'</div><div class="text-xs text-dim">'+s.preacher+'</div></td>'+
    '<td class="text-dim text-sm">'+s.category+'</td>'+
    '<td class="text-dim text-sm">'+fmtDate(s.date)+'</td>'+
    '<td><span class="badge '+(s.published?'badge-green':'badge-yellow')+'">'+(s.published?'Published':'Draft')+'</span></td>'+
    '<td style="display:flex;gap:5px;flex-wrap:wrap">'+
      (s.videoUrl?'<a href="'+s.videoUrl+'" target="_blank" class="btn btn-sm btn-outline">▶ Video</a>':'')+
      (s.audioUrl?'<a href="'+s.audioUrl+'" target="_blank" class="btn btn-sm btn-outline">🎵 Audio</a>':'')+
      '<button class="btn btn-sm '+(s.published?'btn-danger':'btn-success')+'" onclick="toggleSermonPublish(\''+s.id+'\')">'+
        (s.published?'Unpublish':'Publish')+'</button>'+
      '<button class="btn btn-sm btn-danger" onclick="deleteRecord(\'sermons\',\''+s.id+'\')">Del</button>'+
    '</td>'+
  '</tr>').join('');

  return '<div>'+
    '<div class="flex items-center justify-between flex-wrap gap-3" style="margin-bottom:20px">'+
      '<h2 class="section-title">📖 Sermons ('+sermons.length+')</h2>'+
      '<button class="btn btn-primary btn-sm" onclick="showAddSermonForm()">+ Add Sermon</button>'+
    '</div>'+
    '<div class="card" id="add-sermon-panel" style="display:none;margin-bottom:22px">'+
      '<div class="card-header"><div class="font-bold">📖 Add New Sermon</div></div>'+
      '<div class="card-body">'+
        '<div class="form-row"><div class="form-group"><label class="form-label">Title *</label><input class="form-input" id="serm-title" placeholder="Sermon title"/></div>'+
        '<div class="form-group"><label class="form-label">Preacher *</label><input class="form-input" id="serm-preacher" placeholder="Speaker name"/></div></div>'+
        '<div class="form-row"><div class="form-group"><label class="form-label">Date *</label><input class="form-input" type="date" id="serm-date"/></div>'+
        '<div class="form-group"><label class="form-label">Category</label><select class="form-select" id="serm-cat"><option value="sunday">Sunday Service</option><option value="wednesday">Wednesday Teaching</option><option value="special">Special Message</option><option value="series">Series</option><option value="other">Other</option></select></div></div>'+
        '<div class="form-group"><label class="form-label">Description</label><textarea class="form-textarea" id="serm-desc" rows="3" placeholder="Sermon description or notes..."></textarea></div>'+
        '<div class="form-row"><div class="form-group"><label class="form-label">Video URL <span>(YouTube / direct)</span></label><input class="form-input" id="serm-video" placeholder="https://youtube.com/watch?v=..."/></div>'+
        '<div class="form-group"><label class="form-label">Audio URL <span>(MP3 link)</span></label><input class="form-input" id="serm-audio" placeholder="https://..."/></div></div>'+
        '<div class="form-group"><label class="form-label">PDF Notes URL <span>(Optional)</span></label><input class="form-input" id="serm-pdf" placeholder="https://..."/></div>'+
        '<div style="display:flex;gap:10px;margin-top:6px">'+
          '<button class="btn btn-outline" onclick="hideAddSermonForm()">Cancel</button>'+
          '<button class="btn btn-outline-gold" onclick="saveSermon(false)">💾 Save as Draft</button>'+
          '<button class="btn btn-primary" onclick="saveSermon(true)">🚀 Save &amp; Publish</button>'+
        '</div>'+
      '</div>'+
    '</div>'+
    '<div class="table-wrap"><table>'+
      '<thead><tr><th>Sermon</th><th>Category</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead>'+
      '<tbody>'+rows+(sermons.length?'':'<tr><td colspan="5" style="text-align:center;padding:28px;color:var(--text-dim)">No sermons yet. Add your first sermon above.</td></tr>')+
      '</tbody></table></div>'+
  '</div>';
}
function showAddSermonForm(){const p=document.getElementById('add-sermon-panel');if(p)p.style.display='block'}
function hideAddSermonForm(){const p=document.getElementById('add-sermon-panel');if(p)p.style.display='none'}
async function saveSermon(publish){
  const title=(document.getElementById('serm-title')||{value:''}).value.trim();
  const preacher=(document.getElementById('serm-preacher')||{value:''}).value.trim();
  const date=(document.getElementById('serm-date')||{value:''}).value;
  if(!title){toast('Please enter a sermon title','','error');return}
  if(!preacher){toast('Please enter the preacher name','','error');return}
  if(!date){toast('Please select a date','','error');return}
  const sermon={id:uid(),title,preacher,date,category:(document.getElementById('serm-cat')||{value:'other'}).value,description:(document.getElementById('serm-desc')||{value:''}).value.trim(),videoUrl:(document.getElementById('serm-video')||{value:''}).value.trim(),audioUrl:(document.getElementById('serm-audio')||{value:''}).value.trim(),pdfUrl:(document.getElementById('serm-pdf')||{value:''}).value.trim(),published:publish,views:0,createdAt:new Date().toISOString()};
  const result=await DB.push('sermons',sermon);
  if(result&&result.ok===false)return;
  renderAdminSection('sermons');
  toast(publish?'Sermon published! 📖':'Sermon saved as draft','','success');
 }
async function toggleSermonPublish(id){
  const sermons=DB.get('sermons',[]),s=sermons.find(s=>s.id===id);
  if(s){s.published=!s.published;const result=await DB.set('sermons',sermons);if(result&&result.ok===false)return;renderAdminSection('sermons');toast(s.published?'Sermon published':'Sermon unpublished','','success')}
 }

/* ── MEDIA GALLERY MODULE ───────────────────── */
function adminMediaSafeUrl(value){
  try{
    const parsed=new URL(String(value||''),window.location.origin);
    if(parsed.username||parsed.password)return '';
    if(parsed.protocol==='https:'||(parsed.protocol==='http:'&&parsed.origin===window.location.origin))return parsed.href;
  }catch(_e){}
  return '';
}
function adminMediaHTML(){
  const media=DB.get('media',[]);
  const cats=['All','Worship','Events','Community','Youth','Other'];
  const cards=media.map(m=>{
    const safeUrl=adminMediaSafeUrl(m.url);
    const title=escH(m.title||'Untitled media');
    const category=escH(m.category||'Other');
    const id=escH(JSON.stringify(String(m.id||'')));
    return '<div class="card" style="overflow:hidden">'+
      '<div style="background:var(--bg2);height:140px;display:flex;align-items:center;justify-content:center;font-size:3rem;position:relative;overflow:hidden">'+
        (safeUrl?(m.type==='image'||!m.type?'<img src="'+escH(safeUrl)+'" alt="'+title+'" style="width:100%;height:100%;object-fit:cover" onerror="this.style.display=\'none\'"/>':'<span style="font-size:2rem">'+({video:'▶ Video',document:'📄 PDF',audio:'🎵 Audio'}[m.type]||'🎙️ Media')+'</span>'):'📁')+
      '</div>'+
      '<div class="card-body" style="padding:12px 14px">'+
        '<div class="font-bold text-sm" style="margin-bottom:4px">'+title+'</div>'+
        '<div class="text-xs text-dim" style="margin-bottom:10px">'+category+' · '+fmtDate(m.createdAt)+'</div>'+
        '<div style="display:flex;gap:6px">'+
          (safeUrl?'<a href="'+escH(safeUrl)+'" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline">👁 View</a>':'')+
          '<button class="btn btn-sm btn-danger" onclick="deleteRecord(\'media\','+id+')">Delete</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  }).join('');

  return '<div>'+
    '<div class="flex items-center justify-between flex-wrap gap-3" style="margin-bottom:20px">'+
      '<h2 class="section-title">📷 Media Gallery ('+media.length+')</h2>'+
      '<button class="btn btn-primary btn-sm" onclick="showAddMediaForm()">+ Add Media</button>'+
    '</div>'+
    '<div class="card" id="add-media-panel" style="display:none;margin-bottom:22px">'+
      '<div class="card-header"><div class="font-bold">📷 Add Media Item</div></div>'+
      '<div class="card-body">'+
        '<div class="form-row">'+
          '<div class="form-group"><label class="form-label">Title *</label><input class="form-input" id="med-title" maxlength="160" placeholder="Image or video title"/></div>'+
          '<div class="form-group"><label class="form-label">Category</label><select class="form-select" id="med-cat"><option value="Worship">Worship</option><option value="Events">Events</option><option value="Community">Community</option><option value="Youth">Youth</option><option value="Other">Other</option></select></div>'+
        '</div>'+
        '<div class="form-group"><label class="form-label">Library section</label><select class="form-select" id="med-library-type"><option value="gallery">📷 Media Gallery — Photos</option><option value="church-video">🎥 Church Videos</option><option value="document">📄 Documents &amp; Handbooks</option><option value="worship-broadcast">🎙️ Worship &amp; Broadcast</option></select></div>'+
        '<div class="form-group"><label class="form-label">Choose file <span>(Images, MP4/WebM video, PDF or audio · up to 15 MB)</span></label><input class="form-input" id="med-file" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm"/></div>'+
        '<div class="form-group"><label class="form-label">Or media URL <span>(HTTPS link)</span></label><input class="form-input" id="med-url" type="url" placeholder="https://..."/></div>'+
        '<div class="form-group"><label class="form-label">Media format</label><select class="form-select" id="med-type"><option value="image">🖼️ Image</option><option value="video">🎥 Video</option><option value="document">📄 PDF / Document</option><option value="audio">🎵 Audio</option></select></div>'+
        '<div class="form-group"><label class="form-label">Description <span>(Optional)</span></label><textarea class="form-textarea" id="med-desc" rows="2" maxlength="1200" placeholder="Caption or description..."></textarea></div>'+
        '<div style="display:flex;gap:10px;margin-top:6px">'+
          '<button class="btn btn-outline" onclick="hideAddMediaForm()">Cancel</button>'+
          '<button class="btn btn-primary" id="med-save" onclick="saveMedia()">📷 Add to Gallery</button>'+
        '</div>'+
      '</div>'+
    '</div>'+
    (media.length?'<div class="grid-3">'+cards+'</div>':'<div class="empty-state"><div class="empty-state-emoji">📷</div><h3>No media yet</h3><p>Add your first image or video link above.</p></div>')+
  '</div>';
}
function showAddMediaForm(){const p=document.getElementById('add-media-panel');if(p)p.style.display='block'}
function hideAddMediaForm(){const p=document.getElementById('add-media-panel');if(p)p.style.display='none'}
async function saveMedia(){
  const title=(document.getElementById('med-title')||{value:''}).value.trim();
  const urlInput=document.getElementById('med-url');
  const fileInput=document.getElementById('med-file');
  const type=(document.getElementById('med-type')||{value:'image'}).value;
  const file=fileInput&&fileInput.files&&fileInput.files[0];
  let url=(urlInput||{value:''}).value.trim();
  let uploadedAsset=null;
  const button=document.getElementById('med-save');
  if(!title){toast('Please enter a title','','error');return}
  const libraryType=(document.getElementById('med-library-type')||{value:'gallery'}).value;
  const allowedTypes={gallery:['image'],'church-video':['video'],document:['document'],'worship-broadcast':['video','audio','document','image']};
  if(!(allowedTypes[libraryType]||[]).includes(type)){toast('Choose a media format that matches the selected library section.','','error');return}
  if(!file&&!url){toast('Choose a file or enter a secure HTTPS URL.','','error');return}
  if(!file&&!adminMediaSafeUrl(url)){toast('Enter a valid HTTPS media URL.','','error');return}
  if(file&&file.size>15*1024*1024){toast('Files must be 15 MB or smaller.','','error');return}
  const mimeTypes={image:['image/jpeg','image/png','image/webp'],video:['video/mp4','video/webm'],document:['application/pdf'],audio:['audio/mpeg','audio/mp4','audio/wav','audio/ogg','audio/webm']};
  if(file&&!(mimeTypes[type]||[]).includes(String(file.type||'').toLowerCase())){toast('The selected file does not match the chosen media format.','','error');return}
  if(button){button.disabled=true;button.textContent=file?'Uploading file…':'Saving…'}
  try{
    if(file){
      const form=new FormData();form.append('file',file);
      if(typeof window.ICFAdminRequest!=='function')throw new Error('The secure upload service is not ready. Refresh the page and try again.');
      const uploaded=await window.ICFAdminRequest('/admin/uploads',{method:'POST',body:form});
      uploadedAsset=uploaded&&typeof uploaded==='object'?uploaded:null;
      url=uploadedAsset&&uploadedAsset.url?uploadedAsset.url:'';
      if(!url||!adminMediaSafeUrl(url))throw new Error('The uploaded image URL could not be verified.');

    }
    const result=await DB.push('media',{id:uid(),title,url,storageBucket:uploadedAsset&&uploadedAsset.bucket||'',storagePath:uploadedAsset&&uploadedAsset.path||'',visibility:uploadedAsset&&uploadedAsset.visibility==='private'?'private':'public',category:(document.getElementById('med-cat')||{value:'Other'}).value,libraryType,type,contentType:file?file.type:'',description:(document.getElementById('med-desc')||{value:''}).value.trim(),createdAt:new Date().toISOString()});
    if(result&&result.ok===false)return;
    renderAdminSection('media');
    toast('Media saved to '+({gallery:'Media Gallery','church-video':'Church Videos',document:'Documents & Handbooks','worship-broadcast':'Worship & Broadcast'}[libraryType]||'Media Library'),'','success');
  }catch(error){toast('Media could not be saved',error.message||'Please try again.','error');}
  finally{if(button){button.disabled=false;button.textContent='📷 Add to Gallery';}}
}

/* ── ANNOUNCEMENTS MODULE ───────────────────── */
function adminAnnouncementsHTML(){
  const announcements=DB.get('announcements',[]);
  const prioBadge=p=>({high:'badge-rose',medium:'badge-yellow',low:'badge-gray'}[p]||'badge-gray');

  return '<div>'+
    '<div class="flex items-center justify-between flex-wrap gap-3" style="margin-bottom:20px">'+
      '<h2 class="section-title">📢 Announcements ('+announcements.length+')</h2>'+
      '<button class="btn btn-primary btn-sm" onclick="showAddAnnouncementForm()">+ New Announcement</button>'+
    '</div>'+
    '<div class="card" id="add-ann-panel" style="display:none;margin-bottom:22px">'+
      '<div class="card-header"><div class="font-bold">📢 Create Announcement</div></div>'+
      '<div class="card-body">'+
        '<div class="form-group"><label class="form-label">Title *</label><input class="form-input" id="ann-title" placeholder="Announcement title"/></div>'+
        '<div class="form-group"><label class="form-label">Content *</label><textarea class="form-textarea" id="ann-content" rows="4" placeholder="Full announcement content..."></textarea></div>'+
        '<div class="form-row">'+
          '<div class="form-group"><label class="form-label">Priority</label><select class="form-select" id="ann-priority"><option value="high">🔴 High</option><option value="medium" selected>🟡 Medium</option><option value="low">🟢 Low</option></select></div>'+
          '<div class="form-group"><label class="form-label">Expiry Date <span>(Optional)</span></label><input class="form-input" type="date" id="ann-expiry"/></div>'+
        '</div>'+
        '<div style="display:flex;gap:10px;margin-top:6px">'+
          '<button class="btn btn-outline" onclick="hideAddAnnouncementForm()">Cancel</button>'+
          '<button class="btn btn-primary" onclick="saveAnnouncement()">📢 Publish Announcement</button>'+
        '</div>'+
      '</div>'+
    '</div>'+
    '<div style="display:flex;flex-direction:column;gap:14px">'+
      announcements.map(a=>'<div class="card">'+
        '<div class="card-header">'+
          '<div class="flex items-center justify-between flex-wrap gap-2">'+
            '<div class="flex items-center gap-2"><span class="badge '+prioBadge(a.priority)+'">'+a.priority+' priority</span>'+
            (a.expiry&&new Date(a.expiry)<new Date()?'<span class="badge badge-gray">Expired</span>':'<span class="badge badge-green">Active</span>')+
            '</div>'+
            '<div style="display:flex;gap:6px">'+
              '<button class="btn btn-sm btn-danger" onclick="deleteRecord(\'announcements\',\''+a.id+'\')">Delete</button>'+
            '</div>'+
          '</div>'+
          '<div style="font-weight:700;margin-top:9px;font-size:1rem">'+adminEscapeHtml(a.title)+'</div>'+
          '<div class="text-xs text-dim">Published '+fmtDate(a.createdAt)+(a.expiry?' · Expires '+fmtDate(a.expiry):' · No expiry')+'</div>'+
        '</div>'+
        '<div class="card-body"><p class="text-dim text-sm" style="line-height:1.7;white-space:pre-wrap">'+adminEscapeHtml(a.content)+'</p></div>'+
      '</div>').join('')+
      (announcements.length?'':'<div class="empty-state"><div class="empty-state-emoji">📢</div><h3>No announcements yet</h3><p>Create your first announcement above.</p></div>')+
    '</div>'+
  '</div>';
}
function showAddAnnouncementForm(){const p=document.getElementById('add-ann-panel');if(p)p.style.display='block'}
function hideAddAnnouncementForm(){const p=document.getElementById('add-ann-panel');if(p)p.style.display='none'}
async function saveAnnouncement(){
  const title=(document.getElementById('ann-title')||{value:''}).value.trim(),content=(document.getElementById('ann-content')||{value:''}).value.trim();
  if(!title){toast('Please enter a title','','error');return}
  if(!content){toast('Please enter the announcement content','','error');return}
  const result=await DB.push('announcements',{id:uid(),title,content,priority:(document.getElementById('ann-priority')||{value:'medium'}).value,expiry:(document.getElementById('ann-expiry')||{value:''}).value||'',createdAt:new Date().toISOString()});
  if(result&&result.ok===false)return;
  renderAdminSection('announcements');
  toast('Announcement published 📢','It is now visible on the website.','success');
 }

/* ── CHURCH COMMUNICATIONS CENTRE ───────────── */
function adminCommunicationsHTML(){
  const members=DB.get('members',[]).filter(function(m){return m&&m.authUserId;}).slice().sort(function(a,b){return String(a.name||a.fullName||'').localeCompare(String(b.name||b.fullName||''));});
  const announcements=DB.get('announcements',[]).slice().sort(function(a,b){return String(b.createdAt||'').localeCompare(String(a.createdAt||''));});
  const options=members.map(function(m){return '<option value="'+adminEscapeHtml(m.id)+'">'+adminEscapeHtml(m.name||m.fullName||m.email||'ICF Member')+' · '+adminEscapeHtml(m.status||'unknown')+'</option>';}).join('');
  const cards=announcements.slice(0,10).map(function(a){
    const state=a.published===false?'Draft':(a.publishAt&&new Date(a.publishAt)>new Date()?'Scheduled':(a.expiry&&new Date(a.expiry)<new Date()?'Expired':'Published'));
    return '<article class="card"><div class="card-body"><div class="flex items-center justify-between flex-wrap gap-2"><strong>'+adminEscapeHtml(a.title||'Untitled notice')+'</strong><span class="badge '+(state==='Published'?'badge-green':'badge-yellow')+'">'+state+'</span></div><p class="text-sm text-dim" style="white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0">'+adminEscapeHtml(a.content||'')+'</p><small class="text-xs text-dim">'+adminEscapeHtml(a.category||'Church update')+' · '+adminEscapeHtml(a.createdAt?fmtDate(a.createdAt):'Date unavailable')+'</small></div></article>';
  }).join('');
  return '<div><div class="admin-section-head"><div><h2 class="section-title">💬 Communications Centre</h2><p class="text-sm text-dim">Send clear updates to the public website or a private message to one member’s ICF inbox.</p></div></div>'+
  '<div class="grid-2" style="align-items:start;margin-top:16px">'+
  '<section class="card"><div class="card-header"><strong>📢 Public website announcement</strong><p class="text-xs text-dim">Everyone visiting the public ICF website can see published announcements.</p></div><div class="card-body">'+
  '<div class="form-group"><label class="form-label" for="comm-public-title">Headline *</label><input class="form-input" id="comm-public-title" maxlength="120" placeholder="Example: Sunday worship service update"/></div>'+
  '<div class="form-group"><label class="form-label" for="comm-public-content">Message for the congregation *</label><textarea class="form-textarea" id="comm-public-content" rows="6" maxlength="3000" placeholder="Explain what is happening, who it concerns, the date or time, and what members or visitors should do next."></textarea><small class="text-xs text-dim">Use simple, respectful language. Include dates, times and contact details when relevant.</small></div>'+
  '<div class="form-row"><div class="form-group"><label class="form-label">Notice type</label><select class="form-select" id="comm-public-category"><option>General church update</option><option>Service information</option><option>Event announcement</option><option>Urgent notice</option><option>Pastoral message</option></select></div><div class="form-group"><label class="form-label">Importance</label><select class="form-select" id="comm-public-priority"><option value="low">General</option><option value="medium" selected>Important</option><option value="high">Urgent</option></select></div></div>'+
  '<div class="form-row"><div class="form-group"><label class="form-label">Publish from (optional)</label><input class="form-input" type="datetime-local" id="comm-public-publish-at"/><small class="text-xs text-dim">Leave blank to publish immediately.</small></div><div class="form-group"><label class="form-label">Hide after (optional)</label><input class="form-input" type="date" id="comm-public-expiry"/></div></div>'+
  '<div class="form-group"><label class="form-label">Publication status</label><select class="form-select" id="comm-public-state"><option value="published">Publish / schedule on public website</option><option value="draft">Save as draft (not public)</option></select></div>'+
  '<button class="btn btn-primary btn-full" type="button" onclick="saveCommunicationsAnnouncement()">Save announcement</button><p class="text-xs text-dim" style="margin-top:9px">Success is shown only after the server confirms the save.</p></div></section>'+
  '<section class="card"><div class="card-header"><strong>👤 Private message to one member</strong><p class="text-xs text-dim">Only the selected member can read this in their signed-in ICF account.</p></div><div class="card-body">'+
  '<div class="form-group"><label class="form-label" for="comm-member-id">Choose member *</label><select class="form-select" id="comm-member-id"><option value="">Select a member with an ICF sign-in account</option>'+options+'</select><small class="text-xs text-dim">Members without a linked sign-in account cannot receive private inbox messages.</small></div>'+
  '<div class="form-group"><label class="form-label">Subject *</label><input class="form-input" id="comm-member-title" maxlength="120" placeholder="Example: Update about your membership application"/></div>'+
  '<div class="form-group"><label class="form-label">Message *</label><textarea class="form-textarea" id="comm-member-message" rows="6" maxlength="1200" placeholder="Address the member respectfully. Explain the update and what they should do next, if anything."></textarea><small class="text-xs text-dim">10–1,200 characters. Avoid unnecessary sensitive information.</small></div>'+
  '<button class="btn btn-blue btn-full" type="button" onclick="sendCommunicationsMemberMessage()" '+(members.length?'':'disabled')+'>Send to member inbox</button><p class="text-xs text-dim" style="margin-top:9px">This is an in-app message only. It does not send email or SMS.</p></div></section></div>'+
  '<section style="margin-top:22px"><h3 class="section-title" style="font-size:1.1rem;margin-bottom:12px">Recent public announcements</h3><div class="grid-2">'+(cards||'<div class="empty-state"><p>No announcements have been created yet.</p></div>')+'</div></section>'+
  '<section style="margin-top:22px"><div class="flex items-center justify-between flex-wrap gap-2"><h3 class="section-title" style="font-size:1.1rem">Recent private member messages</h3><button type="button" class="btn btn-outline btn-sm" onclick="loadMemberMessageHistory()">Refresh history</button></div><div id="comm-member-history" class="grid-2" style="margin-top:12px"><p class="text-sm text-dim">Loading message history…</p></div></section></div>';
}
async function saveCommunicationsAnnouncement(){
  const el=function(id){return document.getElementById(id);};
  const title=String(el('comm-public-title').value||'').trim(),content=String(el('comm-public-content').value||'').trim();
  if(title.length<3||title.length>120){toast('Headline needs attention','Enter a headline between 3 and 120 characters.','error');return;}
  if(content.length<10||content.length>3000){toast('Announcement needs more detail','Write a clear message between 10 and 3,000 characters.','error');return;}
  const raw=String(el('comm-public-publish-at').value||''),expiry=String(el('comm-public-expiry').value||''),published=el('comm-public-state').value==='published';
  let publishAt='';if(raw){const date=new Date(raw);if(isNaN(date.getTime())){toast('Invalid publish date','Choose a valid publication date and time.','error');return;}publishAt=date.toISOString();}
  if(expiry&&publishAt&&new Date(expiry+'T23:59:59')<new Date(publishAt)){toast('Check the dates','Expiry must be after publication.','error');return;}
  const user=JSON.parse(_store.getItem('icf_admin_user')||'{}');
  const item={id:uid(),title:title,content:content,category:el('comm-public-category').value,priority:el('comm-public-priority').value,published:published,publishAt:publishAt,expiry:expiry,createdAt:new Date().toISOString(),createdBy:user.name||'ICF Administrator'};
  const result=await DB.push('announcements',item);if(result&&result.ok===false)return;
  toast(published?'Announcement saved':'Draft saved',published?(publishAt&&new Date(publishAt)>new Date()?'The announcement is scheduled and will appear at the selected time.':'The announcement is now public.'):'The draft is saved and is not visible to the public.','success');
  renderAdminSection('communications');
}
var pendingMemberMessageRequestId='',pendingMemberMessageFingerprint='';
async function sendCommunicationsMemberMessage(){
  const el=function(id){return document.getElementById(id);};
  const memberId=String(el('comm-member-id').value||''),title=String(el('comm-member-title').value||'').trim(),message=String(el('comm-member-message').value||'').trim();
  if(!memberId){toast('Choose a member','Select the ICF member who should receive this message.','error');return;}
  if(title.length<3||title.length>120){toast('Subject needs attention','Enter a subject between 3 and 120 characters.','error');return;}
  if(message.length<10||message.length>1200){toast('Message needs more detail','Write a message between 10 and 1,200 characters.','error');return;}
  const fingerprint=memberId+'|'+title+'|'+message;if(fingerprint!==pendingMemberMessageFingerprint||!pendingMemberMessageRequestId){pendingMemberMessageFingerprint=fingerprint;pendingMemberMessageRequestId=window.crypto&&window.crypto.randomUUID?window.crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16);});}
  const button=document.querySelector('button[onclick="sendCommunicationsMemberMessage()"]');if(button){button.disabled=true;button.textContent='Saving to member inbox…';}
  try{
    const result=await window.ICFAdminRequest('/admin/member-notifications',{method:'POST',body:{memberId:memberId,title:title,message:message,requestId:pendingMemberMessageRequestId}},20000);
    if(!result||result.saved!==true||!result.notification)throw new Error('The server did not confirm that the member inbox message was saved.');
    el('comm-member-title').value='';el('comm-member-message').value='';pendingMemberMessageRequestId='';pendingMemberMessageFingerprint='';
    toast('Message saved to member inbox','The member can read this private message after signing in. No email or SMS was sent.','success');
    window.loadMemberMessageHistory();
  }catch(error){toast('Message not sent',error.message||'The message was not confirmed as saved. Please retry.','error');}
  finally{if(button){button.disabled=false;button.textContent='Send to member inbox';}}
}
window.loadMemberMessageHistory=async function(){
  const host=document.getElementById('comm-member-history');if(!host)return;
  host.textContent='Loading private member message history…';
  try{
    const result=await window.ICFAdminRequest('/admin/member-notifications',{method:'GET'},20000),items=Array.isArray(result.notifications)?result.notifications:[];
    host.innerHTML=items.length?items.slice(0,30).map(function(n){return '<article class="card"><div class="card-body"><div class="flex items-center justify-between flex-wrap gap-2"><strong>'+adminEscapeHtml(n.title)+'</strong><span class="badge '+(n.read?'badge-green':'badge-yellow')+'">'+(n.read?'Read by member':'Unread')+'</span></div><p class="text-sm text-dim" style="margin:7px 0">To: '+adminEscapeHtml(n.memberName)+' '+(n.memberEmail?'· '+adminEscapeHtml(n.memberEmail):'')+'</p><p class="text-sm" style="white-space:pre-wrap;overflow-wrap:anywhere">'+adminEscapeHtml(n.message)+'</p><small class="text-xs text-dim">Sent to inbox by '+adminEscapeHtml(n.actorName)+' · '+adminEscapeHtml(n.createdAt?new Date(n.createdAt).toLocaleString():'Date unavailable')+'</small></div></article>';}).join(''):'<div class="empty-state"><p>No private member messages have been sent yet.</p></div>';
  }catch(error){host.textContent='Message history could not be loaded. '+(error.message||'Please retry.');}
};

/* ── EMAIL NOTIFICATIONS MODULE ─────────────── */
function adminNewsletterHTML(){
  const history=DB.get('emailHistory',[]);
  const members=DB.get('members',[]).filter(m=>m.status==='approved'&&m.email);

  return '<div>'+
    '<h2 class="section-title" style="margin-bottom:20px">📧 Email Drafts — not sent</h2>'+
    '<div class="grid-2" style="margin-bottom:24px">'+
      '<div class="card">'+
        '<div class="card-header"><div class="font-bold">✉️ Prepare an email draft</div></div>'+
        '<div class="card-body">'+
          '<div class="form-group"><label class="form-label">Recipients</label>'+
            '<select class="form-select" id="em-recipients">'+
              '<option value="all">📋 All Members ('+members.length+' with email)</option>'+
              '<option value="approved">✅ Approved Members Only</option>'+
              '<option value="test">🧪 Test (Admin only)</option>'+
            '</select></div>'+
          '<div class="form-group"><label class="form-label">Template</label>'+
            '<select class="form-select" id="em-template" onchange="loadEmailTemplate(this.value)">'+
              '<option value="custom">✍️ Custom Message</option>'+
              '<option value="event">📅 Event Reminder</option>'+
              '<option value="prayer">🙏 Prayer Update</option>'+
              '<option value="bulletin">📰 Weekly Bulletin</option>'+
              '<option value="welcome">👋 Welcome Message</option>'+
            '</select></div>'+
          '<div class="form-group"><label class="form-label">Subject *</label><input class="form-input" id="em-subject" placeholder="Email subject"/></div>'+
          '<div class="form-group"><label class="form-label">Message *</label><textarea class="form-textarea" id="em-body" rows="7" placeholder="Write your message here..."></textarea></div>'+
          '<button class="btn btn-blue btn-full" onclick="sendEmail()">💾 Save Email Draft</button>'+
        '</div>'+
      '</div>'+
      '<div>'+
        '<div class="card" style="margin-bottom:14px">'+
          '<div class="card-header"><div class="font-bold">📊 Email Stats</div></div>'+
          '<div class="card-body" style="display:flex;flex-direction:column;gap:10px">'+
            '<div class="flex items-center justify-between"><span class="text-dim text-sm">Drafts Saved</span><strong>'+history.length+'</strong></div>'+
            '<div class="flex items-center justify-between"><span class="text-dim text-sm">Members with Email</span><strong>'+members.length+'</strong></div>'+
          '</div>'+
        '</div>'+
        '<div class="card">'+
          '<div class="card-header"><div class="font-bold">📜 Saved drafts</div></div>'+
          '<div style="max-height:280px;overflow-y:auto">'+
            (history.length?history.map(h=>'<div style="padding:11px 16px;border-bottom:1px solid var(--border2)">'+
              '<div class="font-semibold text-sm">'+h.subject+'</div>'+
              '<div class="text-xs text-dim">'+fmtDate(h.savedAt||h.sentAt)+' · Draft · Audience: '+h.recipients+' · '+h.count+' matching members</div>'+
            '</div>').join(''):
            '<div style="padding:22px;text-align:center;color:var(--text-muted);font-size:13px">No email drafts saved yet</div>')+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}
function loadEmailTemplate(tpl){
  const templates={
    event:{subject:'📅 Upcoming ICF Event – Don\'t Miss Out!',body:'Dear Church Family,\n\nWe are excited to announce an upcoming event at ICF Solution Centre.\n\nPlease check our website for full details and join us for a time of fellowship and worship.\n\nGod bless you,\nICF Gambia Team'},
    prayer:{subject:'🙏 Prayer Update from ICF Gambia',body:'Dear Prayer Partner,\n\nThank you for your faithful prayers. We have exciting prayer testimonies to share.\n\nContinue standing in faith as we believe God together.\n\nIn His service,\nICF Prayer Team'},
    bulletin:{subject:'📰 ICF Weekly Bulletin',body:'Dear ICF Family,\n\nHere is your weekly bulletin:\n\n📅 SUNDAY SERVICE: 10:00 AM – 12:00 Noon\n📖 WEDNESDAY DISCIPLESHIP: 6:00 PM – 7:00 PM\n🙏 FRIDAY PRAYER: 6:00 PM – 8:00 PM\n\nMay God bless you richly this week!\n\nICF Solution Centre'},
    welcome:{subject:'👋 Welcome to ICF Gambia!',body:'Dear New Member,\n\nWelcome to the ICF Gambia family! We are so glad you have joined us.\n\nYour registration has been received and is pending approval. We will contact you soon.\n\nService Times:\n• Sunday: 10:00 AM – 12:00 Noon\n• Wednesday: 6:00 PM – 7:00 PM\n• Friday: 6:00 PM – 8:00 PM\n\nGod bless you!\nPastor Mrs. Cecilia Romano'},
    custom:{subject:'',body:''}
  };
  const t=templates[tpl]||templates.custom;
  const s=document.getElementById('em-subject');if(s)s.value=t.subject;
  const b=document.getElementById('em-body');if(b)b.value=t.body;
}
async function sendEmail(){
  const subject=(document.getElementById('em-subject')||{value:''}).value.trim();
  const body=(document.getElementById('em-body')||{value:''}).value.trim();
  const recip=(document.getElementById('em-recipients')||{value:'all'}).value;
  if(!subject){toast('Please enter a subject','','error');return}
  if(!body){toast('Please enter a message','','error');return}
  const members=DB.get('members',[]);
  const count=recip==='test'?1:members.filter(m=>m.email&&(recip==='all'||m.status==='approved')).length;
  const history=DB.get('emailHistory',[]);
  history.unshift({id:uid(),subject,body,recipients:recip,count,status:'draft',savedAt:new Date().toISOString()});
  const result=await DB.set('emailHistory',history);
  if(result&&result.ok===false)return;
  renderAdminSection('newsletter');
  toast('Email draft saved','No email was sent. Connect an approved email delivery provider before sending messages to members.','info');
}

/* ── LIVESTREAM MODULE ──────────────────────── */
function adminLivestreamHTML(){return window.adminWorshipStudioHTML?window.adminWorshipStudioHTML():'<p>Worship Studio is loading…</p>';}
function legacyAdminLivestreamHTML(){
  const ls=DB.get('livestream',{active:false,title:'',youtubeUrl:'',facebookUrl:'',description:'',scheduledAt:''});

  return '<div>'+
    '<h2 class="section-title" style="margin-bottom:20px">🎥 Livestream Manager</h2>'+
    '<div class="grid-2">'+
      '<div>'+
        '<div class="card" style="margin-bottom:16px;border-color:'+(ls.active?'rgba(22,163,74,0.4)':'var(--border2)')+'">'+
          '<div class="card-header">'+
            '<div class="flex items-center gap-2">'+
              '<div style="width:10px;height:10px;border-radius:50%;background:'+(ls.active?'var(--green)':'var(--text-muted)')+(ls.active?';animation:pulse 1.5s infinite':'')+'"></div>'+
              '<div class="font-bold">'+(ls.active?'🔴 LIVE NOW':'⚫ Stream Offline')+'</div>'+
            '</div>'+
          '</div>'+
          '<div class="card-body">'+
            (ls.active&&ls.youtubeUrl?'<div style="position:relative;padding-bottom:56.25%;height:0;margin-bottom:14px"><iframe src="'+ls.youtubeUrl.replace('watch?v=','embed/')+'" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;border-radius:8px" allowfullscreen></iframe></div>':'<div style="background:var(--bg2);border-radius:8px;height:160px;display:flex;align-items:center;justify-content:center;font-size:2.5rem;margin-bottom:14px">🎥</div>')+
            (ls.active?'<div class="font-bold" style="margin-bottom:4px">'+ls.title+'</div><div class="text-dim text-sm">'+ls.description+'</div>':'<p class="text-dim text-sm">No active stream. Configure and start a stream below.</p>')+
          '</div>'+
          (ls.active?'<div class="card-header"><button class="btn btn-danger btn-full" onclick="stopLivestream()">⏹ Stop Stream</button></div>':'')+
        '</div>'+
      '</div>'+
      '<div class="card">'+
        '<div class="card-header"><div class="font-bold">⚙️ Configure Stream</div></div>'+
        '<div class="card-body">'+
          '<div class="form-group"><label class="form-label">Stream Title *</label><input class="form-input" id="ls-title" value="'+escH(ls.title||'')+'" placeholder="E.g. Sunday Worship Service – Live"/></div>'+
          '<div class="form-group"><label class="form-label">YouTube URL</label><input class="form-input" id="ls-youtube" value="'+escH(ls.youtubeUrl||'')+'" placeholder="https://youtube.com/watch?v=..."/></div>'+
          '<div class="form-group"><label class="form-label">Facebook URL</label><input class="form-input" id="ls-facebook" value="'+escH(ls.facebookUrl||'')+'" placeholder="https://facebook.com/..."/></div>'+
          '<div class="form-group"><label class="form-label">Description</label><textarea class="form-textarea" id="ls-desc" rows="3" placeholder="What is this stream about?">'+escH(ls.description||'')+'</textarea></div>'+
          '<div class="form-group"><label class="form-label">Scheduled Time <span>(Optional)</span></label><input class="form-input" type="datetime-local" id="ls-schedule" value="'+escH(ls.scheduledAt||'')+'"/></div>'+
          '<div style="display:flex;gap:10px;margin-top:6px">'+
            '<button class="btn btn-outline" onclick="saveLivestreamConfig()">💾 Save Config</button>'+
            '<button class="btn btn-primary" onclick="startLivestream()">🔴 Go Live</button>'+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>'+
    '<div class="card" style="margin-top:16px">'+
      '<div class="card-header"><div class="font-bold">📋 Stream Instructions</div></div>'+
      '<div class="card-body text-sm text-dim" style="display:flex;flex-direction:column;gap:7px">'+
        '<div>1. Start your stream on YouTube or Facebook Studio first.</div>'+
        '<div>2. Copy the live stream URL and paste it above.</div>'+
        '<div>3. Click "Go Live" — the stream will appear on the website homepage instantly.</div>'+
        '<div>4. Click "Stop Stream" when the service ends to remove it from the website.</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}
function escH(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
async function saveLivestreamConfig(){
  const ls=DB.get('livestream',{});
  ls.title=(document.getElementById('ls-title')||{value:''}).value.trim();
  ls.youtubeUrl=(document.getElementById('ls-youtube')||{value:''}).value.trim();
  ls.facebookUrl=(document.getElementById('ls-facebook')||{value:''}).value.trim();
  ls.description=(document.getElementById('ls-desc')||{value:''}).value.trim();
  ls.scheduledAt=(document.getElementById('ls-schedule')||{value:''}).value;
  const result=await DB.set('livestream',ls);
  if(result&&result.ok===false)return false;
  toast('Stream configuration saved','','success');
  return true;
}
async function startLivestream(){
  const saved=await saveLivestreamConfig();
  if(saved===false)return;
  const ls=DB.get('livestream',{});
  if(!ls.title){toast('Please enter a stream title','','error');return}
  ls.active=true;ls.startedAt=new Date().toISOString();
  const result=await DB.set('livestream',ls);
  if(result&&result.ok===false)return;
  renderAdminSection('livestream');
  toast('Stream is now LIVE 🔴','It is visible on the website homepage.','success');
}
async function stopLivestream(){
  const ls=DB.get('livestream',{});
  ls.active=false;ls.startedAt='';
  DB.set('livestream',ls);
  renderAdminSection('livestream');
  toast('Stream stopped','Removed from public website.','info');
}

/* ── ANALYTICS MODULE ───────────────────────── */
function adminAnalyticsHTML(){
  const prayers=DB.get('prayers',[]);
  const baptisms=DB.get('baptisms',[]);
  const events=DB.get('events',[]);
  const members=DB.get('members',[]);
  const sermons=DB.get('sermons',[]);
  const media=DB.get('media',[]);
  const announcements=DB.get('announcements',[]);
  const approved=members.filter(m=>m.status==='approved').length;
  const pending=members.filter(m=>m.status==='pending').length;
  const answered=prayers.filter(p=>p.status==='answered').length;
  const pubSermons=sermons.filter(s=>s.published).length;

  // Build simple bar chart using CSS
  const maxVal=Math.max(members.length,prayers.length,baptisms.length,events.length,sermons.length,1);
  function bar(label,val,color){
    const pct=Math.round((val/maxVal)*100);
    return '<div style="margin-bottom:16px">'+
      '<div class="flex items-center justify-between" style="margin-bottom:5px">'+
        '<span class="text-sm font-semibold">'+label+'</span>'+
        '<span class="text-sm font-bold">'+val+'</span>'+
      '</div>'+
      '<div style="background:var(--border2);border-radius:999px;height:10px;overflow:hidden">'+
        '<div style="height:100%;width:'+pct+'%;background:'+color+';border-radius:999px;transition:width .6s ease"></div>'+
      '</div>'+
    '</div>';
  }

  // Weekly activity (last 7 days)
  const now=Date.now();
  const weekMs=7*24*60*60*1000;
  const recentPrayers=prayers.filter(p=>now-new Date(p.createdAt).getTime()<weekMs).length;
  const recentMembers=members.filter(m=>now-new Date(m.joinedAt).getTime()<weekMs).length;
  const recentBaptisms=baptisms.filter(b=>now-new Date(b.createdAt).getTime()<weekMs).length;

  return '<div>'+
    '<h2 class="section-title" style="margin-bottom:20px">📊 Analytics &amp; Insights</h2>'+
    '<div class="admin-stats" style="margin-bottom:24px">'+
      '<div class="admin-stat"><div class="admin-stat-value">'+members.length+'</div><div class="admin-stat-label">👥 Total Members</div></div>'+
      '<div class="admin-stat" style="border-color:rgba(22,163,74,0.3)"><div class="admin-stat-value" style="color:var(--green)">'+approved+'</div><div class="admin-stat-label">✅ Active Members</div></div>'+
      '<div class="admin-stat" style="border-color:rgba(217,119,6,0.3)"><div class="admin-stat-value" style="color:var(--amber)">'+pending+'</div><div class="admin-stat-label">⏳ Pending Approval</div></div>'+
      '<div class="admin-stat"><div class="admin-stat-value">'+prayers.length+'</div><div class="admin-stat-label">🙏 Total Prayers</div></div>'+
      '<div class="admin-stat" style="border-color:rgba(22,163,74,0.3)"><div class="admin-stat-value" style="color:var(--green)">'+answered+'</div><div class="admin-stat-label">✅ Answered Prayers</div></div>'+
      '<div class="admin-stat"><div class="admin-stat-value">'+baptisms.length+'</div><div class="admin-stat-label">💧 Baptism Bookings</div></div>'+
      '<div class="admin-stat"><div class="admin-stat-value">'+events.length+'</div><div class="admin-stat-label">📅 Events Created</div></div>'+
      '<div class="admin-stat"><div class="admin-stat-value">'+pubSermons+'</div><div class="admin-stat-label">📖 Published Sermons</div></div>'+
    '</div>'+
    '<div class="grid-2">'+
      '<div class="card">'+
        '<div class="card-header"><div class="font-bold">📈 Ministry Overview</div></div>'+
        '<div class="card-body">'+
          bar('👥 Members',members.length,'var(--blue-g)')+
          bar('🙏 Prayer Requests',prayers.length,'var(--rose)')+
          bar('💧 Baptisms',baptisms.length,'var(--cyan)')+
          bar('📅 Events',events.length,'var(--amber)')+
          bar('📖 Sermons',sermons.length,'var(--purple)')+
          bar('📷 Media Items',media.length,'var(--green)')+
        '</div>'+
      '</div>'+
      '<div>'+
        '<div class="card" style="margin-bottom:14px">'+
          '<div class="card-header"><div class="font-bold">⚡ This Week (Last 7 Days)</div></div>'+
          '<div class="card-body" style="display:flex;flex-direction:column;gap:12px">'+
            '<div class="flex items-center justify-between"><span class="text-dim">New Members</span><span class="badge badge-green">+'+recentMembers+'</span></div>'+
            '<div class="flex items-center justify-between"><span class="text-dim">Prayer Requests</span><span class="badge badge-rose">+'+recentPrayers+'</span></div>'+
            '<div class="flex items-center justify-between"><span class="text-dim">Baptism Bookings</span><span class="badge badge-blue">+'+recentBaptisms+'</span></div>'+
          '</div>'+
        '</div>'+
        '<div class="card">'+
          '<div class="card-header"><div class="font-bold">📋 Content Summary</div></div>'+
          '<div class="card-body" style="display:flex;flex-direction:column;gap:10px">'+
            '<div class="flex items-center justify-between text-sm"><span class="text-dim">Announcements</span><strong>'+announcements.length+'</strong></div>'+
            '<div class="flex items-center justify-between text-sm"><span class="text-dim">Media Gallery Items</span><strong>'+media.length+'</strong></div>'+
            '<div class="flex items-center justify-between text-sm"><span class="text-dim">Total Sermons</span><strong>'+sermons.length+'</strong></div>'+
            '<div class="flex items-center justify-between text-sm"><span class="text-dim">Published Sermons</span><strong>'+pubSermons+'</strong></div>'+
            '<div class="flex items-center justify-between text-sm"><span class="text-dim">Upcoming Events</span><strong>'+events.filter(e=>new Date(e.date)>new Date()).length+'</strong></div>'+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>';
}

/* ── FULL SETTINGS MODULE ───────────────────── */
function adminSettingsHTMLFull(){
  const settings=DB.get('siteSettings',{
    churchName:'International Christian Fellowship',
    branch:'Solution Centre',
    address:'Mariama Kunda, Kombo North, The Gambia',
    phone:'+220 9526987',
    email:'info@icfgambia.org',
    welcomeMsg:'Welcome and thank you for your visit today. We are delighted to have you visit International Christian Fellowship Solution Centre.',
    themeMode:'dark'
  });
  const admins=DB.get('members',[]).filter(m=>m.role==='admin');

  return '<div>'+
    '<h2 class="section-title" style="margin-bottom:22px">⚙️ Settings</h2>'+

    /* Church Info */
    '<div class="card" style="max-width:680px;margin-bottom:18px">'+
      '<div class="card-header"><div class="font-bold">🏛️ Church Information</div></div>'+
      '<div class="card-body">'+
        '<div class="form-row">'+
          '<div class="form-group"><label class="form-label">Church Name</label><input class="form-input" id="cfg-name" value="'+escH(settings.churchName)+'"/></div>'+
          '<div class="form-group"><label class="form-label">Branch Name</label><input class="form-input" id="cfg-branch" value="'+escH(settings.branch)+'"/></div>'+
        '</div>'+
        '<div class="form-group"><label class="form-label">Address</label><input class="form-input" id="cfg-address" value="'+escH(settings.address)+'"/></div>'+
        '<div class="form-row">'+
          '<div class="form-group"><label class="form-label">Phone</label><input class="form-input" id="cfg-phone" value="'+escH(settings.phone)+'"/></div>'+
          '<div class="form-group"><label class="form-label">Email</label><input class="form-input" id="cfg-email" value="'+escH(settings.email)+'"/></div>'+
        '</div>'+
        '<div class="form-group"><label class="form-label">Welcome Message</label><textarea class="form-textarea" id="cfg-welcome" rows="3">'+escH(settings.welcomeMsg)+'</textarea></div>'+
        '<button class="btn btn-primary" onclick="saveChurchSettings()">💾 Save Church Info</button>'+
      '</div>'+
    '</div>'+

    /* Theme Settings */
    '<div class="card" style="max-width:680px;margin-bottom:18px">'+
      '<div class="card-header"><div class="font-bold">🎨 Theme Settings</div></div>'+
      '<div class="card-body">'+
        '<div class="form-group"><label class="form-label">Website Theme</label>'+
          '<div style="display:flex;gap:10px;margin-top:6px">'+
            '<button class="btn '+(document.body.getAttribute('data-theme')==='light'?'btn-primary':'btn-outline')+'" onclick="applyTheme(\'light\')">☀️ Light Mode</button>'+
            '<button class="btn '+(document.body.getAttribute('data-theme')==='dark'?'btn-primary':'btn-outline')+'" onclick="applyTheme(\'dark\')">🌙 Dark Mode</button>'+
          '</div>'+
        '</div>'+
        '<p class="text-dim text-sm">Theme preference is saved and applied immediately across the entire website.</p>'+
      '</div>'+
    '</div>'+

    /* Admin Management */
    '<div class="card" style="max-width:680px;margin-bottom:18px">'+
      '<div class="card-header"><div class="font-bold">👤 Admin Management</div></div>'+
      '<div class="card-body">'+
        '<p class="text-dim text-sm" style="margin-bottom:14px">Current admin accounts:</p>'+
        '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:16px">'+
          admins.map(a=>'<div class="flex items-center justify-between" style="background:var(--bg2);padding:10px 14px;border-radius:8px">'+
            '<div><div class="font-semibold text-sm">'+a.name+'</div><div class="text-xs text-dim">'+a.email+'</div></div>'+
            '<span class="badge badge-gold">Admin</span>'+
          '</div>').join('')+
          (!admins.length?'<p class="text-dim text-sm">No admin accounts found.</p>':'')+
        '</div>'+
        '<div class="sep"></div>'+
        '<p class="text-dim text-sm" style="margin-bottom:10px">Default login credentials:</p>'+
        '<p class="text-sm">Administrator email: the account configured in Supabase.</p>'+
        '<p class="text-sm" style="margin-top:5px">Password: set securely in Supabase Authentication.</p>'+
      '</div>'+
    '</div>'+

    /* Danger Zone */
    '<div class="card" style="max-width:680px;border-color:rgba(220,38,38,0.25)">'+
      '<div class="card-header"><div class="font-bold text-sm" style="color:var(--red)">⚠️ Danger Zone</div></div>'+
      '<div class="card-body">'+
        '<p class="text-dim text-sm" style="margin-bottom:14px">Bulk clearing is disabled because this admin portal is connected to cloud-backed church records. Delete individual records only when necessary.</p>'+
        '<button class="btn btn-danger" disabled aria-disabled="true" title="Bulk clearing is disabled to protect cloud records">🗑️ Reset All Data (Disabled)</button>'+
      '</div>'+
    '</div>'+
  '</div>';
}
function saveChurchSettings(){
  const s=DB.get('siteSettings',{});
  s.churchName=(document.getElementById('cfg-name')||{value:''}).value.trim()||s.churchName;
  s.branch=(document.getElementById('cfg-branch')||{value:''}).value.trim()||s.branch;
  s.address=(document.getElementById('cfg-address')||{value:''}).value.trim()||s.address;
  s.phone=(document.getElementById('cfg-phone')||{value:''}).value.trim()||s.phone;
  s.email=(document.getElementById('cfg-email')||{value:''}).value.trim()||s.email;
  s.welcomeMsg=(document.getElementById('cfg-welcome')||{value:''}).value.trim()||s.welcomeMsg;
  DB.set('siteSettings',s);
  toast('Church settings saved ✅','Changes reflected across the website.','success');
}
function applyTheme(mode){
  document.body.setAttribute('data-theme',mode);
  _store.setItem('icf_theme',mode);
  const btn=document.getElementById('theme-btn');
  if(btn)btn.textContent=mode==='dark'?'☀️':'🌙';
  renderAdminSection('settings');
  toast('Theme set to '+(mode==='dark'?'Dark':'Light')+' Mode','','success');
}

/* ── PUBLIC PAGES FOR SYNCED DATA ───────────── */
function renderSermons(){
  const sermons=DB.get('sermons',[]).filter(s=>s.published);
  const grid=document.getElementById('sermons-grid');
  if(!grid)return;
  if(!sermons.length){
    grid.innerHTML='<div class="empty-state"><div class="empty-state-emoji">📖</div><h3>No sermons yet</h3><p>Check back soon for uploaded sermons.</p></div>';
    return;
  }
  const catBadge=c=>({sunday:'badge-gold',wednesday:'badge-blue',special:'badge-rose',series:'badge-purple',other:'badge-gray'}[c]||'badge-gray');
  grid.innerHTML=sermons.map(s=>'<div class="card">'+
    '<div class="card-body">'+
      '<div style="display:flex;align-items:flex-start;gap:14px">'+
        '<div style="font-size:2.2rem;flex-shrink:0">📖</div>'+
        '<div style="flex:1">'+
          '<span class="badge '+catBadge(s.category)+'" style="margin-bottom:8px;display:inline-flex">'+s.category+'</span>'+
          '<div class="font-bold" style="font-size:1.02rem;margin-bottom:4px">'+s.title+'</div>'+
          '<div class="text-dim text-sm" style="margin-bottom:6px">🎤 '+s.preacher+' &nbsp;·&nbsp; 📅 '+fmtDate(s.date)+'</div>'+
          (s.description?'<p class="text-dim text-sm" style="line-height:1.6;margin-bottom:10px">'+s.description+'</p>':'')+
          '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
            (s.videoUrl?'<a href="'+s.videoUrl+'" target="_blank" class="btn btn-sm btn-outline-rose">▶ Watch</a>':'')+
            (s.audioUrl?'<a href="'+s.audioUrl+'" target="_blank" class="btn btn-sm btn-outline-gold">🎵 Listen</a>':'')+
            (s.pdfUrl?'<a href="'+s.pdfUrl+'" target="_blank" class="btn btn-sm btn-outline">📄 Notes</a>':'')+
          '</div>'+
        '</div>'+
      '</div>'+
    '</div>'+
  '</div>').join('');
}

let galleryActiveFilter='All';
function renderGalleryFilters(media){
  const bar=document.getElementById('gallery-filters');
  if(!bar)return;
  const cats=['All',...Array.from(new Set(media.map(m=>m.category))).sort()];
  bar.innerHTML=cats.map(c=>{
    const active=c===galleryActiveFilter;
    return '<button class="badge '+(active?'badge-gold':'badge-gray')+'" style="cursor:pointer;border:1px solid;padding:6px 13px;font-size:12px" onclick="setGalleryFilter('+escH(JSON.stringify(String(c||'')))+')">'+escH(String(c||''))+'</button>';
  }).join('');
}
function setGalleryFilter(c){galleryActiveFilter=c;renderGallery();}
function renderGallery(){
  const allMedia=DB.get('media',[]);
  const photos=allMedia.filter(m=>(m.type==='image'||!m.type)&&(!m.libraryType||m.libraryType==='gallery'));
  const videos=allMedia.filter(m=>m.type==='video'&&(m.libraryType==='church-video'||m.libraryType==='worship-broadcast'));
  const documents=allMedia.filter(m=>m.type==='document'&&(m.libraryType==='document'||m.libraryType==='worship-broadcast'));
  const grid=document.getElementById('gallery-grid');
  if(grid){
    renderGalleryFilters(photos);
    const filtered=galleryActiveFilter==='All'?photos:photos.filter(m=>m.category===galleryActiveFilter);
    if(!filtered.length)grid.innerHTML='<div class="empty-state"><div class="empty-state-emoji">📷</div><h3>No photos yet</h3><p>Check back soon for ministry photos.</p></div>';
    else grid.innerHTML=filtered.map(m=>{
      const safeUrl=adminMediaSafeUrl(m.url),id=escH(JSON.stringify(String(m.id||''))),title=escH(m.title||'Gallery photo'),category=escH(m.category||'Other'),eventLabel=m.eventLabel?' · '+escH(m.eventLabel):'';
      return '<div class="card" style="overflow:hidden;cursor:pointer" onclick="openLightbox('+id+')"><div style="height:190px;background:var(--bg2);overflow:hidden;display:flex;align-items:center;justify-content:center">'+(safeUrl?'<img src="'+escH(safeUrl)+'" alt="'+title+'" style="width:100%;height:100%;object-fit:cover" onerror="this.parentElement.innerHTML=\'📷\'" loading="lazy"/>':'<span style="font-size:2.5rem">📷</span>')+'</div><div style="padding:10px 14px"><div class="font-semibold text-sm">'+title+'</div><div class="text-xs text-dim">'+category+eventLabel+'</div></div></div>';
    }).join('');
  }
  const videoGrid=document.getElementById('church-videos-grid');
  if(videoGrid)videoGrid.innerHTML=videos.length?videos.map(m=>{
    const url=adminMediaSafeUrl(m.url),title=escH(m.title||'Church video'),desc=escH(m.description||''),isPlayable=/\.(mp4|webm)(?:[?#]|$)/i.test(String(url||''))||/^video\//i.test(String(m.contentType||''));
    return '<article class="card"><div class="card-body">'+(url&&isPlayable?'<video controls preload="metadata" playsinline style="width:100%;max-height:320px;background:#000;border-radius:10px" src="'+escH(url)+'"></video>': '<div style="font-size:2rem;margin-bottom:10px">🎥</div><a class="btn btn-sm btn-outline-rose" href="'+(url?escH(url):'#')+'" target="_blank" rel="noopener noreferrer">▶ Watch video</a>')+'<h3 style="margin:12px 0 4px">'+title+'</h3>'+(desc?'<p class="text-sm text-dim">'+desc+'</p>':'')+'</div></article>';
  }).join(''):'<div class="empty-state"><div class="empty-state-emoji">🎥</div><h3>No church videos yet</h3><p>Videos shared by ICF will appear here.</p></div>';
  const documentGrid=document.getElementById('church-documents-grid');
  if(documentGrid)documentGrid.innerHTML=documents.length?documents.map(m=>{
    const url=adminMediaSafeUrl(m.url),title=escH(m.title||'Church document'),desc=escH(m.description||''),category=escH(m.category||'Church resource');
    return '<article class="card"><div class="card-body"><div style="font-size:2rem">📄</div><h3 style="margin:10px 0 4px">'+title+'</h3><div class="text-xs text-dim">'+category+'</div>'+(desc?'<p class="text-sm text-dim" style="margin:8px 0">'+desc+'</p>':'')+(url?'<a class="btn btn-sm btn-outline" href="'+escH(url)+'" target="_blank" rel="noopener noreferrer">Open / Download</a>':'')+'</div></article>';
  }).join(''):'<div class="empty-state"><div class="empty-state-emoji">📄</div><h3>No documents yet</h3><p>Church documents and handbooks will appear here.</p></div>';
}
function openLightbox(id){
  const media=DB.get('media',[]);
  const m=media.find(x=>x.id===id);
  if(!m)return;
  const safeUrl=adminMediaSafeUrl(m.url);
  const existing=document.getElementById('lightbox-overlay');
  if(existing)existing.remove();
  const div=document.createElement('div');
  div.id='lightbox-overlay';
  div.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px';
  div.onclick=function(e){if(e.target===div)div.remove()};
  div.innerHTML='<div style="max-width:860px;width:100%;text-align:center">'+
    '<button onclick="document.getElementById(\'lightbox-overlay\').remove()" style="position:fixed;top:20px;right:24px;background:none;border:none;color:#fff;font-size:2rem;cursor:pointer">✕</button>'+
    (safeUrl?(m.type==='video'?'<a href="'+escH(safeUrl)+'" target="_blank" rel="noopener noreferrer" class="btn btn-primary">▶ Watch video</a>':'<img src="'+escH(safeUrl)+'" alt="'+escH(m.alt||m.title||'Gallery photo')+'" style="max-width:100%;max-height:80vh;border-radius:10px;object-fit:contain" onerror="this.style.display=\'none\'"/>'):'<div style="font-size:5rem">📷</div>')+
    '<div style="color:#fff;margin-top:14px;font-weight:600">'+escH(m.title||'')+'</div>'+
    (m.eventLabel?'<div style="color:var(--gold);font-size:11.5px;margin-top:4px;font-weight:600">'+escH(m.eventLabel)+'</div>':'')+
    (m.description?'<div style="color:rgba(255,255,255,0.65);font-size:13px;margin-top:6px;max-width:640px;margin-left:auto;margin-right:auto">'+escH(m.description)+'</div>':'')+
  '</div>';
  document.body.appendChild(div);
}

function renderAnnouncements(){
  const announcements=DB.get('announcements',[]).filter(a=>!a.expiry||new Date(a.expiry)>=new Date()).slice().sort((a,b)=>new Date(b.createdAt||0)-new Date(a.createdAt||0));
  const grid=document.getElementById('announcements-grid');
  if(!grid)return;
  if(!announcements.length){
    grid.innerHTML='<div class="empty-state"><div class="empty-state-emoji">📢</div><h3>No announcements</h3><p>Check back soon for updates from the church.</p></div>';
    return;
  }
  const prioBadge=p=>({high:'badge-rose',medium:'badge-yellow',low:'badge-green'}[p]||'badge-gray');
  grid.innerHTML=announcements.map(a=>'<div class="card">'+
    '<div class="card-header">'+
      '<div class="flex items-center gap-2" style="margin-bottom:8px"><span class="badge '+prioBadge(a.priority)+'">'+a.priority+'</span></div>'+
      '<div class="font-bold" style="font-size:1rem">'+a.title+'</div>'+
      '<div class="text-xs text-dim">'+fmtDate(a.createdAt)+(a.expiry?' · Expires '+fmtDate(a.expiry):' · No expiry')+'</div>'+
    '</div>'+
    '<div class="card-body"><p class="text-dim text-sm" style="line-height:1.7">'+a.content+'</p></div>'+
  '</div>').join('');
}

function renderLivestreamWidget(){
  const ls=DB.get('livestream',{active:false});
  const widget=document.getElementById('livestream-widget');
  if(!widget)return;
  if(ls.active&&ls.youtubeUrl){
    widget.style.display='block';
    widget.innerHTML='<div class="card" style="margin-bottom:24px;border-color:rgba(239,68,68,0.4)">'+
      '<div class="card-header" style="display:flex;align-items:center;gap:10px">'+
        '<div style="width:10px;height:10px;border-radius:50%;background:#ef4444;animation:pulse 1.5s infinite"></div>'+
        '<div class="font-bold">🔴 LIVE – '+ls.title+'</div>'+
      '</div>'+
      '<div style="position:relative;padding-bottom:56.25%;height:0">'+
        '<iframe src="'+ls.youtubeUrl.replace('watch?v=','embed/')+'" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0" allowfullscreen></iframe>'+
      '</div>'+
      (ls.description?'<div style="padding:12px 16px;color:var(--text-dim);font-size:13px">'+ls.description+'</div>':'')+
    '</div>';
  } else {
    widget.style.display='none';
  }
}


/* ── Fade-in-on-scroll enhancement (additive, safe no-op if no .fade-in-up elements exist) ── */
document.addEventListener('DOMContentLoaded', function(){
  var targets = document.querySelectorAll('.fade-in-up');
  if(!targets.length || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, {threshold:0.12});
  targets.forEach(function(el){ io.observe(el); });
});

/* ══════════════════════════════════════════════════════════
   MEMBERSHIP & WORKER'S MANUAL — in-page PDF viewer helpers
   (previously lived on standalone membership.html/workers.html;
   now part of this single-page app)
   ══════════════════════════════════════════════════════════ */
function openFullscreenPDF(frameId){
  var frame = document.getElementById(frameId);
  if(!frame) return;
  var req = frame.requestFullscreen || frame.webkitRequestFullscreen || frame.msRequestFullscreen;
  var fallbackToNewTab = function(){
    window.open(frame.getAttribute('src'), '_blank', 'noopener');
  };
  if(document.fullscreenEnabled === false || !req){
    // Fullscreen is disabled by the embedding context (e.g. a sandboxed preview
    // iframe without allow="fullscreen") or unsupported by this browser.
    fallbackToNewTab();
    return;
  }
  try{
    var result = req.call(frame);
    if(result && typeof result.catch === 'function'){
      result.catch(fallbackToNewTab); // request was rejected by the browser/embedder — fall back
    }
  }catch(e){
    fallbackToNewTab();
  }
}

function sharePDF(url, title){
  var absoluteUrl = url;
  try{
    absoluteUrl = new URL(url, document.baseURI || window.location.href).href;
  }catch(e){
    // Embedding context has no usable base URL (sandboxed preview iframe, webview, etc.)
    // Fall back to the plain relative path — still shareable/copyable, just not resolved
    // to an absolute address in that context.
    absoluteUrl = url;
  }
  if(navigator.share){
    navigator.share({ title: title, url: absoluteUrl }).catch(function(){ /* user cancelled */ });
    return;
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(absoluteUrl).then(function(){
      showPdfToast('Link copied to clipboard');
    }).catch(function(){ showPdfToast(absoluteUrl); });
  } else {
    showPdfToast(absoluteUrl);
  }
}

function showPdfToast(message){
  var toast = document.getElementById('pdfToast');
  if(!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showPdfToast._t);
  showPdfToast._t = setTimeout(function(){ toast.classList.remove('show'); }, 2800);
}

/* Fallback message if a PDF iframe fails to render inline */
function watchPdfFrame(frameId, fallbackId){
  var frame = document.getElementById(frameId);
  var fallback = document.getElementById(fallbackId);
  if(!frame || !fallback) return;
  var loaded = false;
  frame.addEventListener('load', function(){ loaded = true; });
  setTimeout(function(){ if(!loaded) fallback.style.display = 'block'; }, 4000);
}
document.addEventListener('DOMContentLoaded', function(){
  watchPdfFrame('membershipPdfFrame','membershipPdfFallback');
  watchPdfFrame('workersPdfFrame','workersPdfFallback');

  var targets = document.querySelectorAll('.fade-in-up');
  if(targets.length && 'IntersectionObserver' in window){
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(entry){
        if(entry.isIntersecting){ entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
      });
    }, {threshold:0.1});
    targets.forEach(function(el){ io.observe(el); });
  } else {
    targets.forEach(function(el){ el.classList.add('is-visible'); });
  }
});


function icfEscapeHtml(value){
  return String(value == null ? '' : value).replace(/[&<>"']/g,function(ch){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];
  });
}
function adminContactMessagesHTML(){
  const messages=DB.get('contactMessages',[]);
  const count=messages.length;
  if(!count){
    return '<div><h2 class="section-title" style="margin-bottom:20px">✉️ Contact Messages (0)</h2>'+
      '<div class="empty-state"><div class="empty-state-emoji">✉️</div><h3>No contact messages yet</h3><p>Messages sent through the public contact form will appear here.</p></div></div>';
  }
  const cards=messages.map(function(m){
    const id=icfEscapeHtml(m.id);
    const status=String(m.status || 'new');
    const isResolved=status==='resolved';
    return '<div class="card" style="margin-bottom:14px"><div class="card-header">'+
      '<div class="flex items-center justify-between flex-wrap gap-2"><div class="font-bold">'+icfEscapeHtml(m.subject || 'Website enquiry')+'</div>'+
      '<span class="badge '+(isResolved?'badge-green':'badge-yellow')+'">'+icfEscapeHtml(status)+'</span></div>'+
      '<div class="text-sm text-dim" style="margin-top:7px">'+icfEscapeHtml(m.name)+' · '+icfEscapeHtml(m.email)+
      (m.phone?' · '+icfEscapeHtml(m.phone):'')+'</div><div class="text-xs text-dim" style="margin-top:4px">'+icfEscapeHtml(m.createdAt || '')+'</div></div>'+
      '<div class="card-body"><p style="white-space:pre-wrap;overflow-wrap:anywhere">'+icfEscapeHtml(m.message)+'</p>'+
      '<div class="flex gap-2" style="margin-top:14px"><button class="btn btn-sm btn-outline" onclick="updateContactMessageStatus(\''+id+'\',\''+(isResolved?'new':'resolved')+'\')">'+(isResolved?'Reopen':'Mark resolved')+'</button></div></div></div>';
  }).join('');
  return '<div><h2 class="section-title" style="margin-bottom:20px">✉️ Contact Messages ('+count+')</h2>'+cards+'</div>';
}
function updateContactMessageStatus(id,status){
  const messages=DB.get('contactMessages',[]);
  const item=messages.find(function(m){return String(m.id)===String(id);});
  if(!item)return;
  item.status=status;
  DB.set('contactMessages',messages);
  renderAdminSection('messages');
  toast(status==='resolved'?'Message marked resolved':'Message reopened','','success');
}
window.adminContactMessagesHTML=adminContactMessagesHTML;
window.updateContactMessageStatus=updateContactMessageStatus;


/* Admin-only, branded, print-ready church records report. Browser print -> Save as PDF. */
window.exportChurchRecords = function () {
  var names=['members','prayers','baptisms','contactMessages','events','sermons','media','announcements','emailHistory','livestream'];
  var hidden=/^(id|user_?id|password|token|secret|access_?token|refresh_?token|avatar|photo|image|url|file_?path|storage_?path)$/i;
  function esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function nice(v){return String(v||'').replace(/([A-Z])/g,' $1').replace(/[_-]/g,' ').replace(/^./,function(c){return c.toUpperCase();});}
  function human(v,depth){
    if(v===null||v===undefined||v==='')return '';
    if(typeof v==='boolean')return v?'Yes':'No';
    if(Array.isArray(v))return v.map(function(x){return human(x,depth+1);}).filter(Boolean).join(', ');
    if(typeof v==='object'){
      if(depth>2)return '[details omitted]';
      return Object.keys(v).filter(function(k){return !hidden.test(k)&&v[k]!==null&&v[k]!=='';}).map(function(k){return nice(k)+': '+human(v[k],depth+1);}).join(' · ');
    }
    var s=String(v).replace(/\s+/g,' ').trim();
    if(/^[\[{].*[\]}]$/.test(s)){try{return human(JSON.parse(s),depth+1);}catch(_){}}
    return s;
  }
  function dateOf(r){var v=r&&(r.createdAt||r.created_at||r.submittedAt||r.joinedAt||r.date||r.updatedAt||r.updated_at);if(!v)return '—';var d=new Date(v);return isNaN(d.getTime())?human(v,0):d.toLocaleString();}
  var total=0,sections=[];
  names.forEach(function(name){
    var rows=DB.get(name,[]);if(!Array.isArray(rows))rows=rows==null?[]:[rows];if(!rows.length)return;total+=rows.length;
    var body=rows.map(function(r){
      r=r&&typeof r==='object'?r:{value:r};
      var heading=r.name||r.fullName||r.requesterName||r.title||r.subject||r.email||r.eventName||'Church record';
      var excluded=/^(id|createdAt|created_at|updatedAt|updated_at|joinedAt|date|avatar|photo|image|url)$/i;
      var details=Object.keys(r).filter(function(k){return !hidden.test(k)&&!excluded.test(k)&&r[k]!==undefined&&r[k]!==null&&r[k]!=='';})
        .map(function(k){return '<div class="detail"><b>'+esc(nice(k))+':</b> '+esc(human(r[k],0))+'</div>';}).join('');
      return '<tr><td class="record">'+esc(human(heading,0))+'</td><td>'+esc(dateOf(r))+'</td><td>'+ (details||'<span class="muted">No additional details</span>')+'</td></tr>';
    }).join('');
    sections.push('<section><h2>'+esc(nice(name))+' <small>'+rows.length+' records</small></h2><table><thead><tr><th>Record / Person</th><th>Date received</th><th>Record details</th></tr></thead><tbody>'+body+'</tbody></table></section>');
  });
  var stamp=new Date().toLocaleString();
  var doc='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ICF Gambia — Church Records Report</title><style>'+
  '@page{size:A4 landscape;margin:13mm}*{box-sizing:border-box}body{font:9pt Arial,sans-serif;color:#18243a;margin:0}header{display:flex;align-items:center;gap:16px;border-bottom:4px solid #c49a43;padding:0 0 13px;margin:0 0 16px}header img{width:74px;height:74px;object-fit:contain}h1{font:700 22pt Georgia,serif;color:#102747;margin:0 0 5px}.muted{color:#667085;font-size:8pt}.meta{margin-left:auto;text-align:right;white-space:nowrap}.report-summary{padding:10px 12px;background:#f3f5f8;border-left:4px solid #c49a43;margin:0 0 18px;font-size:9pt}section{margin:0 0 19px;break-inside:auto}h2{font-size:12pt;color:#102747;border-left:4px solid #c49a43;padding:6px 9px;margin:0 0 8px;background:#f4f6f9}h2 small{font:normal 8pt Arial;color:#667085;margin-left:6px}table{width:100%;border-collapse:collapse;table-layout:fixed}thead{display:table-header-group}th{background:#102747;color:#fff;text-align:left;padding:8px;font-size:8pt}td{padding:7px 8px;border-bottom:1px solid #e2e6ed;vertical-align:top;overflow-wrap:anywhere;font-size:8pt;line-height:1.45}tbody tr:nth-child(even){background:#f7f8fa}th:first-child{width:19%}th:nth-child(2){width:15%}.record{font-weight:700;color:#102747}.detail{margin:0 0 3px}.detail b{color:#334155}tr{break-inside:avoid}footer{border-top:1px solid #dce2eb;padding-top:8px;margin-top:20px;color:#667085;font-size:7.5pt;display:flex;justify-content:space-between;gap:12px}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}'+
  '</style></head><body><header><img src="/icf-logo-transparent.png" alt="ICF logo"><div><h1>ICF Gambia</h1><strong>Church Administration · Records Report</strong><div class="muted">International Christian Fellowship – Solution Centre · The Crusaders</div><div class="muted">Mariama Kunda, Kombo North, The Gambia · “It’s All About Jesus.”</div></div><div class="meta muted">GENERATED<br><strong>'+esc(stamp)+'</strong></div></header><div class="report-summary"><strong>'+total+'</strong> records across <strong>'+sections.length+'</strong> collections &nbsp;·&nbsp; Confidential — for authorised church administration only</div>'+(sections.length?sections.join(''):'<p>No church records were available for this report.</p>')+'<footer><span>ICF Gambia · Solution Centre</span><span>Powered by RoyalFinTech · Confidential church administration report</span></footer></body></html>';
  var win=window.open('','_blank');if(!win){toast('Allow pop-ups','Enable pop-ups for this website to prepare the PDF report.','warning');return;}
  win.document.open();win.document.write(doc);win.document.close();
  var printStarted=false;
  var printWhenReady=function(){
    if(printStarted||win.closed)return;
    printStarted=true;
    var images=Array.prototype.slice.call(win.document.images||[]);
    Promise.all(images.map(function(img){if(img.complete)return Promise.resolve();return new Promise(function(resolve){img.onload=img.onerror=resolve;});}))
      .then(function(){if(!win.closed){win.focus();win.print();}})
      .catch(function(){if(!win.closed){win.focus();win.print();}});
  };
  win.addEventListener('load',printWhenReady,{once:true});
  win.setTimeout(printWhenReady,1200);
  toast('ICF PDF report prepared','In the print window, select “Save as PDF”.','success');
};

window.adminMembersHTML=function(){
 var members=DB.get('members',[]),catalog=(DB.get('churchRoles',[])[0]||{}).items||[],active=catalog.filter(function(x){return x.active!==false;});
 var rows=members.map(function(m){
  var assigned=Array.isArray(m.roles)?m.roles:[];
  var checks=active.map(function(role){var yes=assigned.some(function(x){return x.id===role.id;});return '<label><input type="checkbox" value="'+escH(role.id)+'" '+(yes?'checked':'')+' onchange="icfUpdateMemberRoles(\''+escH(m.id)+'\',this)"/> '+escH(role.name)+' <small>'+(role.type==='office'?'Office':'Team')+'</small></label>';}).join('');
  var emailState=m.emailVerified===true?'Email verified':(m.emailVerificationStatus==='pending'?'⚠ Awaiting email confirmation':(m.emailVerificationStatus==='not_verified_email_delivery_pending'?'⚠ Unverified — delivery not configured':'Email status not recorded'));
  var emailVerificationAction=m.emailVerified===true?'':'<button type="button" class="btn btn-sm btn-outline" onclick="icfMarkMemberEmailVerified(\''+escH(m.id)+'\')">Mark verified</button>';
  return '<tr><td><div class="member-admin-person">'+(m.avatarUrl?'<img src="'+escH(m.avatarUrl)+'" alt="" width="42" height="42"/>':'👤')+'<div><strong>'+escH(m.name||'')+'</strong><div class="text-xs text-dim">'+escH(m.email||'')+'</div><div class="text-xs text-dim">'+emailState+'</div>'+emailVerificationAction+'</div></div></td><td>'+escH(m.phone||'—')+'</td><td>'+escH(m.address||'—')+'</td>'+
  '<td><details><summary>Assign roles ('+assigned.length+')</summary><div class="member-role-options" data-member-roles="'+escH(m.id)+'">'+checks+'</div></details><label class="member-public-toggle"><input type="checkbox" '+(m.directoryVisible===true?'checked':'')+' '+(m.publicProfileConsent===true?'':'disabled title="Member consent is required"')+' onchange="icfSetMemberPublic(\''+escH(m.id)+'\',this.checked)"/> Show in public directory</label></td>'+
  '<td><select onchange="updateMemberStatus(\''+escH(m.id)+'\',this.value)"><option value="pending" '+(m.status==='pending'?'selected':'')+'>Pending</option><option value="approved" '+(m.status==='approved'?'selected':'')+'>Approved</option><option value="suspended" '+(m.status==='suspended'?'selected':'')+'>Suspended</option></select></td></tr>';
 }).join('');
 var roleRows=catalog.map(function(role){return '<div class="flex items-center justify-between gap-2" style="padding:7px;border-bottom:1px solid var(--border2)"><span>'+escH(role.name)+' <small class="text-dim">'+(role.type==='office'?'Office':'Team')+'</small></span><span><button class="btn btn-sm btn-outline" onclick="icfToggleChurchRole(\''+escH(role.id)+'\')">'+(role.active===false?'Activate':'Deactivate')+'</button><button class="btn btn-sm btn-danger" onclick="icfDeleteChurchRole(\''+escH(role.id)+'\')">×</button></span></div>';}).join('');
 return '<div><div class="flex items-center justify-between flex-wrap gap-2"><h2 class="section-title">👥 Membership & Ministry Assignments ('+members.length+')</h2><div class="flex gap-2 flex-wrap"><select class="filter-select" onchange="filterMembersTable(this.value)"><option value="all">All Status</option><option value="pending">Pending</option><option value="approved">Approved</option><option value="suspended">Suspended</option></select><button class="btn btn-outline btn-sm" onclick="exportMembers()">Export CSV</button><button class="btn btn-primary btn-sm" onclick="openAddMemberModal()">＋ Add Member</button></div></div><p class="text-sm text-dim" style="margin:8px 0 14px">Approve applications, assign church offices and ministry teams, and control public directory publication. Members must give their own consent. New applications are accepted before email delivery is configured, so check contact details with the applicant before approval or public listing. Church appointments do not grant admin portal access.</p>'+
 '<div class="card" style="margin-bottom:16px"><div class="card-header"><strong>Manage church roles and teams</strong></div><div class="card-body"><div class="form-row"><div class="form-group"><label class="form-label">New role / team</label><input class="form-input" id="icf-new-role" placeholder="e.g. Assistant Choir Director"/></div><div class="form-group"><label class="form-label">Category</label><select class="form-select" id="icf-new-role-type"><option value="office">Church office / leadership</option><option value="ministry">Ministry / service team</option></select></div></div><button class="btn btn-primary btn-sm" onclick="icfAddChurchRole()">＋ Add role or team</button><div style="margin-top:12px">'+roleRows+'</div></div></div>'+
 '<div class="table-wrap"><table id="members-table"><thead><tr><th>Member</th><th>Phone</th><th>Address</th><th>Church roles / visibility</th><th>Membership approval</th></tr></thead><tbody>'+rows+(members.length?'':'<tr><td colspan="5">No member applications yet.</td></tr>')+'</tbody></table></div></div>';
};
async function icfSaveRoleCatalog(items){var records=DB.get('churchRoles',[]),record=records[0]||{id:'default-ministry-roles'};record.items=items;var result=await DB.set('churchRoles',[record]);if(result&&result.ok===false)return false;renderAdminSection('members');return true;}
window.icfAddChurchRole=async function(){var input=document.getElementById('icf-new-role'),type=document.getElementById('icf-new-role-type'),name=(input&&input.value||'').trim();if(name.length<2){toast('Enter a role or team name','','error');return;}var items=(DB.get('churchRoles',[])[0]||{}).items||[];if(items.some(function(x){return x.name.toLowerCase()===name.toLowerCase();})){toast('Role already exists','','info');return;}items.push({id:'role-'+uid(),name:name.slice(0,100),type:type&&type.value==='office'?'office':'ministry',active:true});if(await icfSaveRoleCatalog(items))toast('Church role added','','success');};
window.icfToggleChurchRole=async function(id){var items=(DB.get('churchRoles',[])[0]||{}).items||[];items.forEach(function(x){if(x.id===id)x.active=x.active===false;});await icfSaveRoleCatalog(items);};
window.icfDeleteChurchRole=async function(id){if(!confirm('Remove this role from the available catalogue? Existing assignments remain until edited.'))return;var items=(DB.get('churchRoles',[])[0]||{}).items||[];await icfSaveRoleCatalog(items.filter(function(x){return x.id!==id;}));};
window.icfUpdateMemberRoles=async function(id,control){var wrap=control.closest('[data-member-roles]');if(!wrap)return;var ids=Array.from(wrap.querySelectorAll('input:checked')).map(function(x){return x.value;}),catalog=(DB.get('churchRoles',[])[0]||{}).items||[],roles=catalog.filter(function(x){return ids.indexOf(x.id)!==-1;}).map(function(x){return {id:x.id,name:x.name,type:x.type};}),members=DB.get('members',[]),member=members.find(function(x){return x.id===id;});if(member){member.roles=roles;var result=await DB.set('members',members);if(result&&result.ok===false)return;toast('Member roles updated','','success');}};
window.icfSetMemberPublic=async function(id,visible){var members=DB.get('members',[]),member=members.find(function(x){return x.id===id;});if(member){member.directoryVisible=!!visible;var result=await DB.set('members',members);if(result&&result.ok===false)return;toast('Directory visibility updated','','success');}};
window.icfMarkMemberEmailVerified=async function(id){var members=DB.get('members',[]),member=members.find(function(x){return String(x.id)===String(id);});if(!member){toast('Member not found','','error');return;}if(member.emailVerified===true){toast('Email already verified','','info');return;}var method=prompt('How did you independently confirm that this member controls '+(member.email||'this email address')+'? Enter EMAIL_REPLY or SECURE_EXTERNAL_CHECK.');method=String(method||'').trim().toUpperCase();if(['EMAIL_REPLY','SECURE_EXTERNAL_CHECK'].indexOf(method)<0){toast('Verification not recorded','Choose an approved verification method.','warning');return;}var note=prompt('Record a short note describing the verification evidence (at least 8 characters).');note=String(note||'').trim();if(note.length<8){toast('Verification not recorded','A short evidence note is required.','warning');return;}if(!confirm('Record this email address as verified? Only continue after confirming the member controls the address.'))return;member.emailVerified=true;member.emailVerificationStatus='verified_manual';member.emailVerificationMethod=method;member.emailVerificationNote=note.slice(0,300);member.emailVerifiedAt=new Date().toISOString();var result=await DB.set('members',members);if(result&&result.ok===false)return;renderAdminSection('members');toast('Email verification recorded','The admin attestation has been saved.','success');};


/* ── SUPER ADMIN: GIVING & FINANCE ──────────── */
function adminGivingSettingsHTML(){
  function field(id,label,value,type){return '<div class="form-group"><label class="form-label" for="'+id+'">'+label+'</label><input class="form-input" id="'+id+'" type="'+(type||'text')+'" value="'+escH(value||'')+'" autocomplete="off"></div>';}
  function toggle(id,label){return '<label class="giving-admin-toggle"><input type="checkbox" id="'+id+'"><span>'+label+'</span></label>';}
  return '<section class="giving-admin"><h2 class="section-title">💛 Giving &amp; Finance</h2><p class="text-dim">Manage official ICF Gambia giving channels. Draft details remain private. Publishing makes only enabled payment methods visible on the public Giving page.</p>'+
    '<div class="giving-admin-alert"><strong>🔐 Super Admin control</strong><span>Never enter personal payment details. Use only bank accounts, mobile money numbers and payment links formally approved by ICF leadership.</span></div>'+
    '<div class="card giving-admin-card"><div class="card-header"><strong>🏦 Bank Transfer</strong>'+toggle('give-bank-enabled','Enable this method')+'</div><div class="card-body"><div class="form-row">'+field('give-bank-name','Bank name','')+field('give-bank-account-name','Official account name','')+'</div><div class="form-row">'+field('give-bank-number','Account number','')+field('give-bank-currency','Currency (3-letter code)','GMD')+'</div><div class="form-row">'+field('give-bank-branch','Branch (optional)','')+field('give-bank-swift','SWIFT / BIC (optional)','')+'</div><div class="form-group"><label class="form-label" for="give-bank-instructions">Additional instructions (optional)</label><textarea class="form-textarea" id="give-bank-instructions" rows="2"></textarea></div></div></div>'+
    '<div class="card giving-admin-card"><div class="card-header"><strong>📱 Wave Mobile Money</strong>'+toggle('give-wave-enabled','Enable this method')+'</div><div class="card-body"><div class="form-row">'+field('give-wave-account-name','Official Wave account name','')+field('give-wave-phone','Approved Wave number','','tel')+'</div></div></div>'+
    '<div class="card giving-admin-card"><div class="card-header"><strong>🌍 International Giving</strong>'+toggle('give-international-enabled','Enable this method')+'</div><div class="card-body"><div class="form-group"><label class="form-label" for="give-international-instructions">International payment instructions</label><textarea class="form-textarea" id="give-international-instructions" rows="3" placeholder="Enter only approved instructions for supporters abroad"></textarea></div></div></div>'+
    '<div class="card giving-admin-card"><div class="card-header"><strong>💳 Card Payments</strong>'+toggle('give-card-enabled','Enable this method')+'</div><div class="card-body">'+field('give-card-url','Approved secure checkout URL (HTTPS)','','url')+'<p class="text-xs text-dim">This accepts an existing approved provider checkout link. It does not create or process card payments itself.</p></div></div>'+
    '<div class="card giving-admin-card"><div class="card-header"><strong>🅿️ PayPal</strong>'+toggle('give-paypal-enabled','Enable this method')+'</div><div class="card-body">'+field('give-paypal-url','Official PayPal donation / checkout URL (HTTPS)','','url')+'</div></div>'+
    '<div class="card giving-admin-publish"><div class="giving-admin-publish-head"><div><strong>Public visibility</strong><p class="text-dim">Keep payment details private while waiting for official account numbers and payment instructions.</p><p id="give-publish-state" class="text-xs text-dim">Checking publication status…</p></div><span class="badge badge-yellow">Explicit publish confirmation required</span></div><div class="giving-admin-actions"><button class="btn btn-outline" type="button" onclick="saveIcfGivingSettings(false)">Save private draft</button><button class="btn btn-primary" type="button" onclick="saveIcfGivingSettings(true)">Save &amp; publish approved details</button><button class="btn btn-sm btn-outline" type="button" onclick="unpublishIcfGivingSettings()">Unpublish all details</button></div><p id="give-admin-status" class="text-xs text-dim" role="status" aria-live="polite">Loading the current secure configuration…</p></div></section>';
}
window.loadAdminGivingSettings=async function(){
  const status=document.getElementById('give-admin-status');if(!status)return;
  try{const r=await window.ICFAdminRequest('/admin/giving-settings');const s=r.settings||{},b=s.bank||{},w=s.wave||{},i=s.international||{},c=s.card||{},p=s.paypal||{};
    const set=function(id,value){const el=document.getElementById(id);if(el)el.value=value||'';},check=function(id,value){const el=document.getElementById(id);if(el)el.checked=value===true;};
    set('give-bank-name',b.bankName);set('give-bank-account-name',b.accountName);set('give-bank-number',b.accountNumber);set('give-bank-currency',b.currency||'GMD');set('give-bank-branch',b.branch);set('give-bank-swift',b.swift);set('give-bank-instructions',b.instructions);set('give-wave-account-name',w.accountName);set('give-wave-phone',w.phone);set('give-international-instructions',i.instructions);set('give-card-url',c.checkoutUrl);set('give-paypal-url',p.checkoutUrl);
    check('give-bank-enabled',b.enabled);check('give-wave-enabled',w.enabled);check('give-international-enabled',i.enabled);check('give-card-enabled',c.enabled);check('give-paypal-enabled',p.enabled);
    status.textContent=s.published?'Published payment methods are currently visible on the public Giving page.':'Private draft only. No payment details are being shown publicly.';const publishState=document.getElementById('give-publish-state');if(publishState)publishState.textContent=s.published?'Status: Published':'Status: Not published';
  }catch(e){status.textContent=e.message||'Could not load giving settings.';status.classList.add('text-error');}
};
window.saveIcfGivingSettings=async function(publish){
  const val=function(id){const el=document.getElementById(id);return el?el.value.trim():'';},yes=function(id){const el=document.getElementById(id);return !!(el&&el.checked);};
  const status=document.getElementById('give-admin-status');if(publish&&!confirm('Publish these enabled payment details on the public ICF Giving page? Confirm that every account number, account name and payment link has been officially approved by church leadership.'))return;
  const body={published:publish===true,bank:{enabled:yes('give-bank-enabled'),bankName:val('give-bank-name'),accountName:val('give-bank-account-name'),accountNumber:val('give-bank-number'),currency:val('give-bank-currency'),branch:val('give-bank-branch'),swift:val('give-bank-swift'),instructions:val('give-bank-instructions')},wave:{enabled:yes('give-wave-enabled'),accountName:val('give-wave-account-name'),phone:val('give-wave-phone')},international:{enabled:yes('give-international-enabled'),instructions:val('give-international-instructions')},card:{enabled:yes('give-card-enabled'),checkoutUrl:val('give-card-url')},paypal:{enabled:yes('give-paypal-enabled'),checkoutUrl:val('give-paypal-url')}};
  if(status)status.textContent='Saving securely…';
  try{const r=await window.ICFAdminRequest('/admin/giving-settings',{method:'PUT',body:body},45000);const publishState=document.getElementById('give-publish-state');if(publishState)publishState.textContent=publish?'Status: Published':'Status: Not published';if(status)status.textContent=publish?'Published successfully. Enabled payment methods are now visible on the public Giving page.':'Draft saved privately. Nothing has been published.';toast(publish?'Giving details published':'Private giving draft saved',publish?'The public Giving page now shows the approved methods.':'No payment details were made public.','success');}
  catch(e){if(status)status.textContent=e.message||'The settings could not be saved.';toast('Giving settings not saved',e.message||'Please retry.','error');}
};
window.unpublishIcfGivingSettings=async function(){if(!confirm('Immediately hide all payment details from the public Giving page?'))return;await window.saveIcfGivingSettings(false);};
function appendGivingText(parent,label,value){if(!value)return;const row=document.createElement('div');row.className='giving-public-detail';const strong=document.createElement('strong');strong.textContent=label;const span=document.createElement('span');span.textContent=value;row.append(strong,span);parent.appendChild(row);}
window.loadPublicGivingSettings=async function(){
  const host=document.getElementById('giving-methods');if(!host)return;
  try{const response=await fetch('/api/public/giving-settings',{headers:{Accept:'application/json'},cache:'no-store'});if(!response.ok)throw new Error('Payment information unavailable');const data=await response.json();if(data.published!==true||!Array.isArray(data.methods)||!data.methods.length)return;
    host.replaceChildren();const icons={bank:'🏦',wave:'📱',international:'🌍',card:'💳',paypal:'🅿️'};
    data.methods.forEach(function(method){const card=document.createElement('article');card.className='giving-method giving-method-published';const icon=document.createElement('span');icon.className='giving-method-icon';icon.textContent=icons[method.type]||'💛';const body=document.createElement('div');body.className='giving-public-method-body';const heading=document.createElement('strong');heading.textContent=method.label||'Giving method';body.appendChild(heading);const details=method.details||{};
      if(method.type==='bank'){appendGivingText(body,'Bank',details.bankName);appendGivingText(body,'Account name',details.accountName);appendGivingText(body,'Account number',details.accountNumber);appendGivingText(body,'Currency',details.currency);appendGivingText(body,'Branch',details.branch);appendGivingText(body,'SWIFT / BIC',details.swift);appendGivingText(body,'Instructions',details.instructions);}
      if(method.type==='wave'){appendGivingText(body,'Account name',details.accountName);appendGivingText(body,'Wave number',details.phone);}
      if(method.type==='international')appendGivingText(body,'Instructions',details.instructions);
      if(method.type==='card'||method.type==='paypal'){const link=document.createElement('a');link.href=details.checkoutUrl;link.target='_blank';link.rel='noopener noreferrer';link.textContent=method.type==='paypal'?'Open official PayPal giving page':'Open secure card payment page';body.appendChild(link);}
      if(details.accountNumber||details.phone){const value=details.accountNumber||details.phone;const copy=document.createElement('button');copy.type='button';copy.className='btn btn-sm btn-outline giving-copy-button';copy.textContent='Copy '+(details.accountNumber?'account number':'number');copy.addEventListener('click',function(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(value).then(function(){toast('Copied','Payment detail copied.','success');}).catch(function(){toast('Copy unavailable','Please copy the number manually.','info');});else toast('Copy unavailable','Please copy the number manually.','info');});body.appendChild(copy);}
      card.append(icon,body);host.appendChild(card);
    });
    const pill=document.querySelector('.giving-pending-pill');if(pill){pill.textContent='Official details published';pill.classList.add('giving-published-pill');}
    const note=document.querySelector('.giving-security-note');if(note)note.textContent='For your security, use only the official payment information displayed above. If any detail appears different, confirm it with ICF Gambia before making a contribution.';
  }catch(e){console.warn('Public giving information could not be refreshed:',e.message);}
};

/* ── SUPER ADMIN: ADMINISTRATOR ACCESS ───────── */
function adminAdministratorsHTML(){
  var members=DB.get('members',[]).filter(function(m){return m.status==='approved'&&m.authUserId;});
  var options=members.map(function(m){return '<option value="'+escH(m.id)+'">'+escH(m.name||m.fullName||m.email||'Approved member')+' — '+escH(m.email||'')+'</option>';}).join('');
  return '<section><h2 class="section-title">🛡️ Administrator Access</h2><p class="text-dim">Only Super Admin can grant or remove administrator access. Approved members use their existing email and password to sign in.</p>'+
    '<div class="admin-card" style="padding:18px;margin:18px 0"><h3>Grant administrator access</h3><div class="form-group"><label class="form-label">Approved member</label><select id="icf-admin-member" class="form-select"><option value="">Choose an approved member</option>'+options+'</select></div>'+
    '<div class="form-group"><label class="form-label">Administrator role</label><select id="icf-admin-role" class="form-select"><option value="senior_pastor">Senior Pastor</option><option value="junior_pastor">Junior Pastor</option><option value="media_admin">Media Administrator</option><option value="worship_admin">Worship Administrator</option></select></div>'+
    '<button class="btn btn-primary" type="button" onclick="assignIcfAdministrator()">Grant access</button></div>'+
    '<div class="admin-card" style="padding:18px"><h3>Current administrators</h3><div id="icf-admin-list"><div class="spinner"></div></div></div>'+
    '<div class="admin-card" style="padding:18px;margin-top:18px"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><h3>Administrator Audit Trail</h3><button class="btn btn-sm btn-outline" type="button" onclick="loadAdminAudit()">Refresh activity</button></div><p class="text-dim">Recent administrator approvals, access changes, record edits, uploads and broadcast actions.</p><div id="icf-admin-audit"><div class="spinner"></div></div></div></section>';
}
window.loadAdminAdministrators=async function(){
  var host=document.getElementById('icf-admin-list');if(!host)return;
  try{
    var result=await window.ICFAdminRequest('/admin/administrators',{},30000);
    var rows=result.administrators||[];
    if(!rows.length){host.innerHTML='<p class="text-dim">No administrator accounts found.</p>';return;}
    host.innerHTML='<div class="table-wrap"><table class="admin-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Action</th></tr></thead><tbody>'+
      rows.map(function(row){
        var protectedRole=row.role==='super_admin';
        var action=protectedRole?'<span class="text-dim">Protected</span>':'<button class="btn btn-sm btn-outline" type="button" onclick="removeIcfAdministrator(\''+escH(row.user_id)+'\')">Remove access</button>';
        return '<tr><td>'+escH(row.display_name||'ICF Administrator')+'</td><td>'+escH(row.email||'—')+'</td><td>'+escH(String(row.role||'').replace(/_/g,' '))+'</td><td>'+action+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }catch(error){host.innerHTML='<p class="text-error">'+escH(error.message||'Could not load administrators.')+'</p>';}
  await window.loadAdminAudit();
};
window.loadAdminAudit=async function(){
  var host=document.getElementById('icf-admin-audit');if(!host)return;
  host.innerHTML='<div class="spinner"></div>';
  try{
    var result=await window.ICFAdminRequest('/admin/audit?limit=50',{},30000),rows=result.entries||[];
    if(!rows.length){host.innerHTML='<p class="text-dim">No administrator activity has been recorded yet.</p>';return;}
    host.innerHTML='<div class="table-wrap"><table class="admin-table"><thead><tr><th>Date / Time</th><th>Administrator</th><th>Role</th><th>Action</th><th>Area / Record</th></tr></thead><tbody>'+
      rows.map(function(row){
        var date=row.created_at?new Date(row.created_at).toLocaleString():'—';
        var action=String(row.action||'admin.action').replace(/[._]/g,' ');
        var resource=String(row.resource_type||'')+(row.resource_id?' · '+String(row.resource_id).slice(0,18):'');
        return '<tr><td>'+escH(date)+'</td><td>'+escH(row.actor_name||row.actor_email||'Administrator')+'<br><small>'+escH(row.actor_email||'')+'</small></td><td>'+escH(String(row.actor_role||'').replace(/_/g,' '))+'</td><td>'+escH(action)+'</td><td>'+escH(resource)+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }catch(error){host.innerHTML='<p class="text-error">'+escH(error.message||'Could not load audit activity.')+'</p>';}
};
window.assignIcfAdministrator=async function(){
  var member=document.getElementById('icf-admin-member'),role=document.getElementById('icf-admin-role');
  if(!member||!member.value){toast('Choose a member','Select an approved member first.','warning');return;}
  if(!confirm('Grant '+role.value.replace(/_/g,' ')+' administrator access to this approved member?'))return;
  try{
    await window.ICFAdminRequest('/admin/administrators',{method:'POST',body:{memberId:member.value,role:role.value}},30000);
    toast('Administrator access granted','The member can now sign in with their existing account.','success');
    member.value='';await window.loadAdminAdministrators();
  }catch(error){toast('Could not grant access',error.message||'Please try again.','error');}
};
window.removeIcfAdministrator=async function(userId){
  if(!confirm('Remove this person’s administrator access? Their ordinary member account will remain active.'))return;
  try{
    await window.ICFAdminRequest('/admin/administrators/'+encodeURIComponent(userId),{method:'DELETE'},30000);
    toast('Access removed','The member account has not been deleted.','success');
    await window.loadAdminAdministrators();
  }catch(error){toast('Could not remove access',error.message||'Please try again.','error');}
};
