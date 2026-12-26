'use strict';
const fs = require('node:fs');
const path = require('node:path');
const buildHomepage = require('./build-homepage');
const ROOT = path.resolve(__dirname, '..');
const html = buildHomepage();
const checkedIn = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const royalFinTechLink = 'https://royalfintechwebsite.onrender.com/royal_fintech_website.html';
if ((html.split(royalFinTechLink).length - 1) !== 2) throw new Error('Expected clickable RoyalFinTech credits in the public footer and Admin Portal.');
if (!html.includes('target="_blank" rel="noopener noreferrer"')) throw new Error('RoyalFinTech credit links must open safely in a new tab.');
if (html !== checkedIn) throw new Error('index.html is stale. Run npm run build:site and commit the generated file.');
const homeTemplate = fs.readFileSync(path.join(ROOT, 'views/pages/home.html'), 'utf8');
if (/<button\\b[^>]*\\bhref=/i.test(homeTemplate)) throw new Error('Homepage buttons must not use invalid href attributes; use anchors for navigation or buttons for actions.');
const requiredPages = ['home','about','services','events','prayers','baptisms','contact','giving','login','signup','admin-login','admin-portal','sermons','gallery','announcements','membership','workers','member-profile','church-directory','password-reset','email-confirmed'];
for (const page of requiredPages) if (!html.includes('id="page-' + page + '"')) throw new Error('Missing page: ' + page);
for (const asset of ['favicon.png','css/site.css','js/hero-slider.js','js/splash.js','js/app.js','js/admin-modules.js','js/api-bridge.js','js/ui-repair.js','js/country-data.js','js/nationality-picker.js','js/member-directory.js','js/worship-studio.js','js/worship-viewer.js','live.html','congregation-output.html','camera.html','js/camera-join.js','js/live-status.js','icf-logo-transparent.png','church-worship-service.jpg','church-mummy-prayer.jpg','church-baptism-group.jpg','membership-statement.pdf','workers-manual.pdf']) {
  if (!fs.existsSync(path.join(ROOT, asset))) throw new Error('Missing homepage asset: ' + asset);
}

const apiBridgeSource = fs.readFileSync(path.join(ROOT, 'js/api-bridge.js'), 'utf8');
const cameraClientSource = fs.readFileSync(path.join(ROOT, 'js/camera-join.js'), 'utf8');
const worshipStudioSource = fs.readFileSync(path.join(ROOT, 'js/worship-studio.js'), 'utf8');
const worshipViewerSource = fs.readFileSync(path.join(ROOT, 'js/worship-viewer.js'), 'utf8');
const outputHtml = fs.readFileSync(path.join(ROOT, 'program-output.html'), 'utf8');
if (!worshipViewerSource.includes("grid.style.gridTemplateColumns='repeat('+gridColumns+',minmax(0,1fr))'") || !worshipViewerSource.includes("v.style.width='50%'") || !outputHtml.includes('stage[data-camera-layout=split] #live-remote-cameras') || !outputHtml.includes('stage[data-camera-layout=grid] .live-remote-camera-tile')) throw new Error('Public broadcast split/grid layouts must compose the main camera and remote phone feeds without full-screen overlap.');
if (outputHtml.includes('\\n.stage[data-camera-layout=split]') || !outputHtml.includes('}\n.stage[data-camera-layout=split]')) throw new Error('Programme output split/grid CSS rules must be separated by real stylesheet newlines, not literal escape text.');

const broadcastRoutesSource = fs.readFileSync(path.join(ROOT, 'routes/admin.js'), 'utf8');
const approvedThemeBackgrounds = [
  'linear-gradient(135deg,#0b1b36,#263f70)',
  'linear-gradient(135deg,#201044,#56318a)',
  'linear-gradient(135deg,#062d2a,#147d70)',
  'linear-gradient(135deg,#3b101d,#812d42)',
  'linear-gradient(135deg,#171923,#41485a)',
  'linear-gradient(135deg,#4a3510,#b68b2e)'
];
if (!broadcastRoutesSource.includes('function safePresentationBackground(value)') || !broadcastRoutesSource.includes('background:safePresentationBackground(raw.background)') || !broadcastRoutesSource.includes('background:safePresentationBackground(s.background)') || approvedThemeBackgrounds.some(function (theme) { return !broadcastRoutesSource.includes(theme); })) throw new Error('Approved Bible gradient themes must survive both broadcast and saved-slide validation.');
const tvControlSource = fs.readFileSync(path.join(ROOT, 'tv-control.html'), 'utf8');
const congregationOutputSource = fs.readFileSync(path.join(ROOT, 'congregation-output.html'), 'utf8');
for (const [name, source] of [['phone camera client',cameraClientSource],['worship studio client',worshipStudioSource],['public worship viewer',worshipViewerSource],['broadcast admin routes',broadcastRoutesSource]]) {
  try { new Function(source); } catch (error) { throw new Error(name + ' contains a JavaScript syntax error: ' + error.message); }
}
const worshipStudioTemplate = fs.readFileSync(path.join(ROOT, 'js/worship-studio.js'), 'utf8');
const adminPortalTemplate = fs.readFileSync(path.join(ROOT, 'views/pages/admin-portal.html'), 'utf8');
if (!adminPortalTemplate.includes('Worship Broadcast</button>') || !worshipStudioTemplate.includes('Worship Broadcast Studio</h2>') || worshipStudioTemplate.includes('Worship &amp; Broadcast Studio</h2>')) throw new Error('Admin navigation and studio heading must use the approved Worship Broadcast naming.');
if (!worshipStudioTemplate.includes("var allowed=['image/jpeg','image/png','image/webp']") || !worshipStudioTemplate.includes('The uploaded image URL could not be opened') || !worshipStudioTemplate.includes('15 MB or smaller')) throw new Error('Worship Studio logo and flyer uploads must validate image type, size and successful image loading before publishing.');
if (!broadcastRoutesSource.includes("recording_status:'cloud_recording'")) throw new Error('Cloud recording must use the allowed broadcast_sessions cloud_recording status enum.');
if (!broadcastRoutesSource.includes("let recoveryRow=null") || !broadcastRoutesSource.includes(".eq('id',row.broadcast_session_id)") || !broadcastRoutesSource.includes("recoveryRow&&recoveryRow.id") || !broadcastRoutesSource.includes("recoveryRow&&recoveryRow.broadcast_session_id")) throw new Error('Archive recovery must persist recording and session status against the original database row IDs, not the recovery URL placeholder.');
if (!broadcastRoutesSource.includes("samples.indexOf('moov')<0") || !broadcastRoutesSource.includes("samples.indexOf('mdat')<0") || !broadcastRoutesSource.includes('hasMovieIndex:true,hasMediaData:true')) throw new Error('Cloud recording completion must verify MP4 movie-index and media-data boxes, not only the ftyp signature.');
if (!broadcastRoutesSource.includes("recordingQuery.eq('id',requestedRecordingId)") || !broadcastRoutesSource.includes("['starting','active','stopping','failed']") || !broadcastRoutesSource.includes('HeadObjectCommand({Bucket:archiveBucket,Key:found.data.storage_path})') || !broadcastRoutesSource.includes('Number(objectHead.ContentLength)>0')) throw new Error('Archive recovery must target a recording independently of live session state and verify non-empty B2 objects before download.');
if (!worshipStudioSource.includes("['starting','active','stopping','failed'].includes(r.status)") || !worshipStudioSource.includes("{recordingId:retry.dataset.cloudRetry}")) throw new Error('Every recoverable archive entry must expose a recording-ID-based recovery action, including ended services.');
if (!broadcastRoutesSource.includes("const archiveBucket=row.storage_bucket||b2.bucket") || !broadcastRoutesSource.includes("HeadObjectCommand({Bucket:archiveBucket,Key:row.storage_path})")) throw new Error('Cloud archive recovery must fall back to the configured bucket for legacy recording rows.');
if (!broadcastRoutesSource.includes('async function verifyMp4Container(storageClient,bucket,key,contentLength)') || !broadcastRoutesSource.includes("head.toString('ascii',4,8)!=='ftyp'") || !broadcastRoutesSource.includes('verifyMp4Container(storageClient,archiveBucket,row.storage_path,head.ContentLength)') || !broadcastRoutesSource.includes('mp4ContainerVerified:mp4Verification.verified') || !broadcastRoutesSource.includes('verifyMp4Container(client,archiveBucket,found.data.storage_path,objectHead.ContentLength)')) throw new Error('Cloud recording completion and downloads must verify the stored MP4 container signature, not just a non-empty object.');
if (!broadcastRoutesSource.includes("const archiveBucket=found.data.storage_bucket||b2.bucket") || !broadcastRoutesSource.includes("GetObjectCommand({Bucket:archiveBucket,Key:found.data.storage_path")) throw new Error('Cloud archive download must use the same resolved bucket for verification and signed MP4 retrieval.');
if (!broadcastRoutesSource.includes(".in('status',['starting','active','stopping','failed'])")) throw new Error('Archive recovery must preserve retry diagnostics when a previously failed egress is retried.');
if (!broadcastRoutesSource.includes('terminalEgressFailure=/EGRESS_(FAILED|ABORTED|LIMIT_REACHED)/i.test(failureMessage)') || !broadcastRoutesSource.includes("status:terminalEgressFailure?'failed':'stopping'") || !broadcastRoutesSource.includes("recording_status:'failed'") || !broadcastRoutesSource.includes("callLiveKitEgress('ListEgress',{egress_id:row.egress_id})") || !broadcastRoutesSource.includes("callLiveKitEgress('StopEgress',{egress_id:row.egress_id})") || !broadcastRoutesSource.includes("status:startedEgressId?'stopping':'failed'")) throw new Error('Cloud recording finalization must persist schema-valid failures, preserve orphaned egress IDs, and retry StopEgress after transient failures.');
if (worshipStudioTemplate.includes('ws-recording') || worshipStudioTemplate.includes('automaticRecordingError') || worshipStudioTemplate.includes('Start cloud recording automatically') || !worshipStudioTemplate.includes('Manual cloud recording only.') || !worshipStudioTemplate.includes('recordingEnabled:false') || !worshipStudioTemplate.includes('function startCloudRecording()') || !worshipStudioTemplate.includes('function stopCloudRecording()') || !worshipStudioTemplate.includes('The MP4 is still processing.') || !worshipStudioTemplate.includes("button.textContent='⏳ Finalizing recording…'") || !worshipStudioTemplate.includes('The broadcast remains live so recording finalization can finish.') || !worshipStudioTemplate.includes('The broadcast remains live to protect the recording.') || !worshipStudioTemplate.includes('The broadcast remains live until the archive is checked and the recording state is reconciled.') || !worshipStudioTemplate.includes("if(result.alreadyStopped){msg(") || !worshipStudioTemplate.includes("await loadCloudArchive();return false;}") || !worshipStudioTemplate.includes("msg('Closing the public broadcast and disconnecting all live participants…'")) throw new Error('Worship Studio must use manual-only cloud recording, verified archive downloads, and keep the live room open until cloud recording finalization is confirmed.');
const cameraPage = fs.readFileSync(path.join(ROOT, 'camera.html'), 'utf8');
const livePage = fs.readFileSync(path.join(ROOT, 'live.html'), 'utf8');
const congregationOutput = fs.readFileSync(path.join(ROOT, 'congregation-output.html'), 'utf8');
if (!worshipStudioSource.includes('PREVIEW · OPERATOR ONLY') || !worshipStudioSource.includes('PROGRAM · WHAT VIEWERS SEE') || !worshipStudioSource.includes('ws-open-display') || !congregationOutput.includes("searchParams.set('monitor','1')") || !congregationOutput.includes('requestFullscreen')) throw new Error('Dual-screen Studio and HDMI congregation output are incomplete.');
if (!cameraPage.includes('id="phone-preview"') || !cameraPage.includes('id="camera-drawer"') || !cameraPage.includes('id="login-phone"') || !cameraPage.includes('viewport-fit=cover')) throw new Error('The full-screen phone camera interface or sign-in drawer is incomplete.');
if (!cameraClientSource.includes("window.addEventListener('storage'") || !cameraClientSource.includes("window.open(loginUrl") || !cameraClientSource.includes("credentials.trackName")) throw new Error('Phone QR sign-in and automatic remote camera pairing are incomplete.');
if (!worshipStudioSource.includes('ws-phone-qr-image') || !worshipStudioSource.includes('refreshRemoteRoster') || !worshipStudioSource.includes('addRemoteCamera') || !worshipStudioSource.includes("value='remote:'")) throw new Error('Studio QR pairing and remote camera roster are incomplete.');
if (!worshipViewerSource.includes('live-remote-cameras') || !worshipViewerSource.includes('addRemoteCamera')) throw new Error('Public live viewer cannot display multiple remote phone cameras.');
if (!livePage.includes('id="live-remote-cameras"')) throw new Error('Public live page is missing the multi-camera stage container.');
if (!broadcastRoutesSource.includes("trackName:'icf-camera-'+cameraId+'::'") || !broadcastRoutesSource.includes("canSubscribe:canSubscribe!==false")) throw new Error('Server camera identities or scoped publish-only permissions are incomplete.');
const stylesSource = fs.readFileSync(path.join(ROOT, 'css/site.css'), 'utf8');
if (!worshipStudioSource.includes('ws-program-iframe') || !worshipStudioSource.includes('ws-monitor-pair') || !stylesSource.includes('.ws-monitor-pair')) throw new Error('Operator preview and live programme monitor are incomplete.');
if (!broadcastRoutesSource.includes("/api/admin/broadcast/monitor-token") || !broadcastRoutesSource.includes("'icf-monitor-'" ) || !worshipViewerSource.includes("endpoint='/api/admin/broadcast/monitor-token'")) throw new Error('Private operator programme monitor must use an authenticated subscribe-only token.');
const livePlayerSource = livePage;
const phoneOrientationFeatures = ['screen.orientation','orientationchange','captureStream(24)','currentAngle','deviceorientation',"bitrate:1600000,label:'720p balanced'"];
if (!cameraClientSource.includes("bitrate:850000,label:'540p data saver'") || !cameraClientSource.includes("ctx.filter='brightness('+brightness+') contrast('+contrast+')'")) throw new Error('Phone camera must use bandwidth-conscious 720p/540p profiles and skip unnecessary canvas filtering.');
if (!worshipViewerSource.includes('adaptiveStream:!recordingMode')) throw new Error('Live viewers must adapt subscription quality while the recording path remains full quality.');
if (phoneOrientationFeatures.some(function (feature) { return !cameraClientSource.includes(feature); })) throw new Error('Phone camera landscape compositor or HD publish settings are incomplete.');
if (!worshipStudioSource.includes('additional.push') || !worshipStudioSource.includes('Cloud recording')) throw new Error('Programme recorder is missing multi-camera composition.');
if (!worshipStudioSource.includes("lx=logoPosition.indexOf('right')>=0?1280-50-lw:50,ly=logoPosition.indexOf('bottom')>=0?720-50-lh:50") || !worshipStudioSource.includes('function fillPresentationBackground(value)') || !worshipStudioSource.includes("ctx.textAlign=horizontal;var tx=") || worshipStudioSource.includes("function wrap(text,x,y,maxWidth,lineHeight,maxLines){ctx.textAlign='center'")) throw new Error('Local programme recorder must keep the ICF logo inside the 720p canvas, preserve slide alignment and render approved gradient backgrounds.');
if (!worshipStudioSource.includes('logoUrl:p.logoUrl') || !broadcastRoutesSource.includes('logo_url:logoUrl')) throw new Error('Live presentation updates do not persist ICF logo branding.');
if (!stylesSource.includes('#ws-stage .worship-overlay-logo{z-index:20!important}') || !livePlayerSource.includes('.logo{position:absolute;z-index:20;') || !livePlayerSource.includes('.overlay{position:absolute;z-index:19;')) throw new Error('ICF logo and presentation text must render above remote video layers.');
if (!worshipStudioSource.includes("if(secondary&&secondStream&&secondary!==primaryVideo)additional.push({video:secondary,name:'Local camera 2'})")) throw new Error('Programme recording must retain the local secondary camera without duplicating the selected primary source.');
if (!worshipStudioSource.includes("var primaryRemoteId=active.indexOf('remote:')===0?active.slice(7):''") || !worshipStudioSource.includes("(active==='camera2'?secondary:main)") || !worshipStudioSource.includes("if(!primaryVideo||primaryVideo.readyState<2||!primaryVideo.videoWidth){primaryVideo=main;primaryName='Camera 1';}") || !worshipStudioSource.includes('if(currentLayout===\'single\')fit(primaryVideo,0,0,1280,720)') || !worshipStudioSource.includes('if(item.video!==primaryVideo)additional.push(item)')) throw new Error('Programme recording must follow the live selected spotlight camera on every frame and fall back safely when it disconnects.');
const serverSource = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
if (!serverSource.includes("app.use(['/live.html','/camera.html']") || !serverSource.includes("Cache-Control','no-store, no-cache, must-revalidate")) throw new Error('Remote camera and live player HTML must not be served from a stale browser cache.');
if (!cameraPage.includes('id="phone-brand-logo"') || !cameraPage.includes('id="phone-brand-welcome"') || !cameraPage.includes('id="phone-brand-scripture"')) throw new Error('Paired phone camera must preview the current ICF logo, welcome text and scripture.');
if (!cameraPage.includes('id="zoom-in"') || !cameraPage.includes('id="phone-brightness"') || !cameraPage.includes('id="phone-contrast"')) throw new Error('Phone camera zoom, brightness and contrast controls are incomplete.');
if (!cameraPage.includes('id="frame-up"') || !cameraPage.includes('id="frame-left"') || !cameraPage.includes('id="frame-reset"') || !cameraClientSource.includes('function moveFrame(')) throw new Error('Phone camera framing-position controls are incomplete.');
if (!cameraClientSource.includes("window.addEventListener('deviceorientation'") || !cameraClientSource.includes('sensorLandscape') || !cameraClientSource.includes('phone-presentation')) throw new Error('Phone camera motion-sensor rotation or live branding sync is incomplete.');
if (!cameraPage.includes('id="phone-stream-quality"') || !cameraPage.includes('720p · Clearer picture') || !cameraPage.includes('540p · Data saver') || !cameraClientSource.includes("quality==='540p'?{width:960,height:540,bitrate:850000,label:'540p data saver'}:{width:1280,height:720,bitrate:1600000,label:'720p balanced'}") || !cameraClientSource.includes('outputCanvas.width=profile.width') || !cameraClientSource.includes('outputCanvas.height=profile.height') || !cameraClientSource.includes('captureStream(24)') || !cameraClientSource.includes('publishOptions.videoEncoding.maxBitrate=phoneProfile().bitrate')) throw new Error('Phone camera must offer selectable 720p balanced and 540p data-saver publishing profiles at 24fps.');
if (!broadcastRoutesSource.includes('/phone-presentation')) throw new Error('Paired phones cannot retrieve the live ICF presentation layer.');
if (!broadcastRoutesSource.includes("welcomeMode:['static','scroll','fade']") || !broadcastRoutesSource.includes('welcomeRepeat:') || !broadcastRoutesSource.includes('scrollRepeat:') || !broadcastRoutesSource.includes('bibleAlign:')) throw new Error('Broadcast API is not persisting the complete presentation animation and Bible alignment settings.');
if (!worshipStudioSource.includes('ws-welcome-repeat') || !worshipStudioSource.includes('ws-scroll-duration') || !worshipStudioSource.includes('icf-studio-slide-scroll')) throw new Error('Worship Studio scrolling controls and preview animation are incomplete.');
if (!worshipViewerSource.includes('welcomeRepeat') || !worshipViewerSource.includes('slide-scroll-repeat') || !livePage.includes('.overlay[data-behavior=scroll] span') || !livePage.includes('.live-slide-text.scroll span')) throw new Error('Public live output is not applying configured scrolling animation.');
if (!worshipStudioSource.includes("stream:'icf-program-av'")) throw new Error('Studio microphone and camera tracks must share a LiveKit stream for synchronization.');
if (!worshipStudioSource.includes('ws-hymn-end') || !worshipStudioSource.includes("c.slideKind==='hymn'") || !worshipStudioSource.includes('ws-hymn-layout')) throw new Error('Worship Studio hymn publishing, layout, or end-display controls are incomplete.');
if (!worshipViewerSource.includes('live-hymn-heading') || !worshipViewerSource.includes('hymn-layout') || !worshipViewerSource.includes('hasSecondary') || !livePage.includes('.live-slide-text.hymn-layout')) throw new Error('Public live hymn layout or empty picture-in-picture suppression is incomplete.');
if (!broadcastRoutesSource.includes('scrollDuration:Math.max(3,Math.min(120,Number(s.scrollDuration)||18))') || !broadcastRoutesSource.includes('slideHorizontal:[\'left\',\'center\',\'right\'].includes(s.slideHorizontal)') || !worshipStudioSource.includes('slideHorizontal:c.slideHorizontal') || !worshipStudioSource.includes('welcomeRepeat:c.welcomeRepeat')) throw new Error('Saved presentation screens must retain text placement, sizing and animation settings.');
if (!worshipStudioSource.includes("putScreen('',item.text,ref,mode,mode==='slide'?(val('ws-bible-theme')||'#071329'):null,'bible')") || !worshipViewerSource.includes("c.slideKind==='bible'?(c.bibleAlign||'center')")) throw new Error('KJV passages must retain Bible styling and independent alignment in the live output.');
if (!worshipStudioSource.includes("c.slideKind==='hymn'?(c.slideHorizontal||'center'):(c.textAlign||'center')") || !worshipViewerSource.includes("c.slideKind==='hymn'?(c.slideHorizontal||'center'):(c.textAlign||'center')")) throw new Error('Ordinary slide alignment must honour the visible left, centre and right control.');
if (!broadcastRoutesSource.includes("slideKind:['hymn','slide','bible'].includes(raw.slideKind)?raw.slideKind:'slide'") || !broadcastRoutesSource.includes('bibleTextScale:Math.max(60,Math.min(160,Number(raw.bibleTextScale)||100))')) throw new Error('Broadcast API must persist hymn and Bible slide kinds plus independent Bible text scaling.');
if (!worshipStudioSource.includes("name:'icf-camera-main',stream:'icf-program-av'") || !worshipStudioSource.includes("name:'icf-microphone',stream:'icf-program-av'")) throw new Error('Studio camera and microphone must share a LiveKit stream to preserve audio/video synchronization.');
if (!stylesSource.includes('.worship-studio .worship-live-actions') || !stylesSource.includes('.worship-studio-grid{grid-template-columns:minmax(0,1fr)') || !stylesSource.includes('.worship-studio .worship-device-row')) throw new Error('Worship Studio mobile touch controls are not responsive or scoped to the actual Studio root.');
if (!worshipStudioSource.includes('function queueStudioReconnect()') || !worshipStudioSource.includes('function reconnectStudioRoom()') || !worshipStudioSource.includes('RoomEvent.Reconnecting') || !worshipStudioSource.includes('RoomEvent.Reconnected')) throw new Error('Worship Studio automatic live-room recovery is incomplete.');
if (!cameraClientSource.includes('error.retryable=r.status===408||r.status===429||r.status>=500') || !cameraClientSource.includes('var retryable=!!(e&&(e.retryable||e instanceof TypeError||room))')) throw new Error('Phone camera must retry transient network failures without looping on permanent permission or session errors.');
if (!cameraClientSource.includes('function scheduleReconnect(reason)') || !cameraClientSource.includes('RoomEvent.Reconnecting') || !cameraClientSource.includes('RoomEvent.Reconnected') || !cameraClientSource.includes("window.addEventListener('online'")) throw new Error('Phone camera automatic reconnection and network recovery are incomplete.');
if (!worshipViewerSource.includes('var room=null,slug=') || !worshipViewerSource.includes('RoomEvent.Reconnecting') || !worshipViewerSource.includes('RoomEvent.Reconnected') || !worshipViewerSource.includes('connecting=false')) throw new Error('Public live viewer reconnect handling is incomplete.');



if (html.includes('data:image/png;base64,')) throw new Error('A large embedded PNG remains in the homepage HTML.');
if (!/\/css\/site\.css\?v=\d{8}-\d+/.test(html)) throw new Error('External stylesheet is not linked or cache-busted.');
const themeAdminSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const themeBridgeSource = fs.readFileSync(path.join(ROOT, 'js/api-bridge.js'), 'utf8');
const themeNavSource = fs.readFileSync(path.join(ROOT, 'views/layout/navigation.html'), 'utf8');
if (!themeAdminSource.includes('Gratitude for 2026 and Greater Expectation in 2027') || !themeAdminSource.includes('1 Thessalonians 5:18') || !themeAdminSource.includes('icf-theme-description')) throw new Error('December theme heading, scripture or editable homepage write-up is missing.');
if (!themeAdminSource.includes('icf-theme-poster-file') || !themeAdminSource.includes('/admin/uploads?bucket=church-public') || !themeAdminSource.includes('uploaded.url')) throw new Error('Theme poster upload is not connected to secure public media storage.');
if (!themeAdminSource.includes('const pending=DB.set(\"siteSettings\"') || themeAdminSource.includes('previewIcfThemeSettings(){saveIcfThemeSettings();}')) throw new Error('Ribbon toggle must save once and preview controls must not trigger hidden publishes.');
if (!themeAdminSource.includes('toggleIcfThemeRibbon(false)') || !themeAdminSource.includes('toggleIcfThemeRibbon(true)') || !themeAdminSource.includes('s.enabled===false')) throw new Error('Top scrolling ribbon enable/disable controls are incomplete.');
if (!themeAdminSource.includes('posterOnly:true') || !themeAdminSource.includes('icf-theme-poster-only') || !themeAdminSource.includes('poster-only')) throw new Error('Full-poster display mode and duplicate overlay control are missing.');
if (!themeAdminSource.includes('heroEnabled') || !themeAdminSource.includes('description') || !themeAdminSource.includes('icf-theme-ticker')) throw new Error('Theme slider text and visibility controls are incomplete.');
if (!themeBridgeSource.includes("},45000)") || !themeBridgeSource.includes("ICF_REQUEST_TIMEOUT") || !themeBridgeSource.includes("},60000)") && !themeBridgeSource.includes("timeoutMs")) throw new Error('Admin saves must have a sufficient request timeout and report timeout errors clearly.');
if (!themeBridgeSource.includes('window.ICFAdminRequest = request') || !themeBridgeSource.includes('return sync(key,value)') || !themeBridgeSource.includes('return {ok:false,error:error}') || !themeBridgeSource.includes('Queue the entire read-diff-write cycle')) throw new Error('Admin theme publishing must await serialized authenticated record-level saves.');
if (!themeBridgeSource.includes('Capture an immutable point-in-time snapshot before waiting in the queue') || !themeBridgeSource.includes('next = cloneRecords(next).filter')) throw new Error('Queued admin persistence must snapshot record data before waiting so later UI mutations cannot change an in-flight save.');
if (!themeNavSource.includes('DECEMBER THEME: GRATITUDE FOR 2026')) throw new Error('Static top ribbon fallback still displays the previous month.');
if (!/worship-studio\.js\?v=\d{8}-\d+/.test(html)) throw new Error('Worship Studio client script is not linked or cache-busted.');
if (!html.includes('/favicon.png')) throw new Error('External favicon is not linked.');
if (!html.includes('class="nav-shortcuts"') || !html.includes('class="nav-auth-login"') || !html.includes('class="nav-auth-signup"')) throw new Error('Responsive quick navigation or visible login/signup actions are missing.');
const pickerSource = fs.readFileSync(path.join(ROOT, 'js/nationality-picker.js'), 'utf8');
new Function(pickerSource);
if (!pickerSource.includes('getAll()') || !pickerSource.includes('getPhoneCountries()') || !pickerSource.includes('nationality-search-status') || !pickerSource.includes('selectedDialCode') || !pickerSource.includes('event.stopPropagation()') || !pickerSource.includes('data-name=') || !pickerSource.includes('data-dial=')) throw new Error('Dedicated nationality picker must isolate the legacy search listener and retain searchable result attributes.');
const countryData = require('../js/country-data');
const countries = countryData.getAll();
if (countries.length !== 249 || countries.some(function (country) { return !country.code || !country.name || !country.flag || !country.region; })) throw new Error('The full country and flag catalogue is incomplete.');
const phoneCountries = countryData.getPhoneCountries();
if (phoneCountries.length < 240 || !countryData.getCountry('GM').dialCode || countryData.getCountry('NG').dialCode !== '+234' || countryData.getCountry('US').dialCode !== '+1') throw new Error('International calling-code coverage is incomplete or required country mappings are wrong.');
if (!countryData.getCountry('GM') || countryData.getCountry('GM').name !== 'The Gambia' || !countryData.getCountry('NG') || !countryData.getCountry('US')) throw new Error('Required nationality country records are missing.');

const signupHtml = fs.readFileSync(path.join(ROOT, 'views/pages/signup.html'), 'utf8');
const loginHtml = fs.readFileSync(path.join(ROOT, 'views/pages/login.html'), 'utf8');
const authActionsHtml = fs.readFileSync(path.join(ROOT, 'views/pages/auth-actions.html'), 'utf8');
const authBridgeSource = fs.readFileSync(path.join(ROOT, 'js/api-bridge.js'), 'utf8');
const appRouterSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
if (!authActionsHtml.includes('id="page-password-reset"') || !authActionsHtml.includes('id="page-email-confirmed"')) throw new Error('Password recovery or email confirmation page is missing.');
if (!loginHtml.includes('openIcfPasswordReset') || !loginHtml.includes('resendIcfSignupConfirmation')) throw new Error('Member login must expose password recovery and confirmation resend.');
if (!authBridgeSource.includes('password-reset-complete') || !authBridgeSource.includes('password-reset-request') || !authBridgeSource.includes('resend-confirmation')) throw new Error('Browser password recovery and confirmation resend flows are not connected.');
if (!appRouterSource.includes("callbackType==='recovery'?'password-reset'") || !appRouterSource.includes('history.replaceState')) throw new Error('Auth callback routing must safely consume and clear recovery tokens.');
if (!signupHtml.includes('id="su-website"') || !signupHtml.includes('id="icf-turnstile"')) throw new Error('Signup honeypot or Turnstile widget mount is missing.');
const signupAuthSource = fs.readFileSync(path.join(ROOT, 'routes/auth.js'), 'utf8');
const countryAppSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const signupBridgeSource = fs.readFileSync(path.join(ROOT, 'js/api-bridge.js'), 'utf8');
if (!signupHtml.includes('id="su-nationality-code"') || !signupHtml.includes('id="dd-nationality-search"') || !signupHtml.includes('id="list-nationality"') || !signupHtml.includes('id="nat-display-nationality"')) throw new Error('Signup Android-safe searchable nationality list controls are missing.');
if (!loginHtml.includes('type="email"') || !loginHtml.includes('id="login-email"')) throw new Error('Member login must collect an email address.');
if (!signupAuthSource.includes("countryData.getCountry(nationalityCode)") || !signupAuthSource.includes("nationality:country.name, nationalityCode:country.code")) throw new Error('Signup API must validate and persist the canonical nationality and ISO code.');
if (!signupAuthSource.includes("member.status !== 'approved'")) throw new Error('Member login must enforce administrator approval.');
if (!countryAppSource.includes('window.ICFCountryData.getAll()') || !countryAppSource.includes("renderCountryList(nationalityList, 'nationality', 'nationality')") || !countryAppSource.includes("filterCountries(id,q,id === 'phone' ? 'phone' : 'nationality')") || !signupBridgeSource.includes('MEMBER_SIGNUP_BUSY')) throw new Error('Android-safe searchable nationality list or signup submit protection is missing.');
const studioSource = fs.readFileSync(path.join(ROOT, 'js/worship-studio.js'), 'utf8');
const viewerSource = fs.readFileSync(path.join(ROOT, 'js/worship-viewer.js'), 'utf8');
const adminSource = fs.readFileSync(path.join(ROOT, 'routes/admin.js'), 'utf8');
if (!adminSource.includes("await_start_signal:true") || !viewerSource.includes("recordingMode=new URLSearchParams(location.search).get('recording')==='1'") || !viewerSource.includes("console.log('START_RECORDING')") || !viewerSource.includes('markRecordingVideoReady(el)')) throw new Error('Cloud Web Egress must wait for the programme page to attach and receive a video frame before recording begins.');
if (!viewerSource.includes('function recordingOutputVisualReady()') || !viewerSource.includes("stage.dataset.activeCamera||'camera1'") || !viewerSource.includes('selected.video.readyState<2') || !viewerSource.includes('videos.every(function(el)')) throw new Error('Cloud Web Egress must wait for all visible programme feeds and the selected remote phone camera to render frames before recording begins.');
if (!adminSource.includes("const initialRecordingStatus=egress.status==='EGRESS_ACTIVE'?'active':'starting';") || !adminSource.includes('status:initialRecordingStatus')) throw new Error('Cloud recording must remain visibly starting until LiveKit confirms that Egress is active.');
if (!adminSource.includes(".select('*').eq('broadcast_session_id',req.params.id)") || !adminSource.includes("if(requestedRecordingId)recordingQuery=recordingQuery.eq('id',requestedRecordingId)")) throw new Error('Cloud recording recovery must scope any requested recording ID to the broadcast session in the route URL.');
if (!adminSource.includes("const allowedStatuses=requestedRecordingId?['starting','active','stopping','failed','completed']:['starting','active','stopping','completed'];")) throw new Error('Cloud Stop & Save retries must reprocess a completed recording to repair a failed broadcast-session status update.');
const archiveStudioSource = fs.readFileSync(path.join(ROOT, 'js/worship-studio.js'), 'utf8');
if (!archiveStudioSource.includes('data-cloud-session=') || !archiveStudioSource.includes("encodeURIComponent(retry.dataset.cloudSession)") || archiveStudioSource.includes("sessions/archive-recovery/recording/stop")) throw new Error('Cloud archive recovery must submit the real owning broadcast session ID with the selected recording ID.');

new Function(studioSource);
new Function(viewerSource);
new Function(fs.readFileSync(path.join(ROOT, 'js/camera-join.js'), 'utf8'));
if (!tvControlSource.includes("send('SOUND_TOGGLE')") || !congregationOutputSource.includes('function setTvAudio(enabled,fromGesture)') || !congregationOutputSource.includes('tvAudioUnlocked')) throw new Error('Laptop TV sound control must toggle audio after one local TV gesture.');
const studioElementIds = new Set(Array.from(studioSource.matchAll(/id="([^"]+)"/g), function (match) { return match[1]; }));
for (const feature of ["ws-phone-copy","ws-onair-camera","ws-scroll-test","ws-bible-query","ws-bible-book","ws-bible-chapter","ws-bible-verse","ws-bible-prev","ws-bible-next","ws-bible-publish","ws-camera-2","ws-flyer-file","ws-color","ws-quality","ws-frame","ws-hymn-title","ws-hymn-lyrics","ws-hymn-prev","ws-hymn-next","ws-hymn-add","ws-hymn-publish","ws-go-live","ws-end-live"]) if (!studioElementIds.has(feature)) throw new Error('Worship Studio element missing: ' + feature);
if (!studioSource.includes('/admin/broadcast/connection-test')) throw new Error('LiveKit browser signal diagnostic is missing.');
for (const feature of ["ws-welcome-mode","ws-welcome-duration","ws-bible-theme","ws-bible-clear","ws-bible-text-down","ws-bible-text-up","ws-hymn-text-down","ws-hymn-text-up"]) if (!studioElementIds.has(feature)) throw new Error("Presentation control missing: " + feature);
const bibleControlsAt=worshipStudioTemplate.indexOf('id="ws-bible-text-down"'); const bibleReadingAt=worshipStudioTemplate.indexOf('id="ws-bible-reading"'); if (bibleControlsAt<0 || bibleReadingAt<0 || bibleControlsAt>bibleReadingAt) throw new Error("Bible text controls must appear before the passage preview.");
for (const handler of ["bind('ws-bible-text-down'","bind('ws-bible-text-up'","bind('ws-hymn-text-down'","bind('ws-hymn-text-up'","id+'-value'"]) if (!worshipStudioTemplate.includes(handler)) throw new Error("Text size control handler missing: "+handler);
const worshipCss=fs.readFileSync(path.join(ROOT,'css/site.css'),'utf8'); if (!worshipCss.includes("Persistent, high-visibility Bible and hymn typography controls")) throw new Error("Persistent Bible/hymn controls visibility styles are missing.");
if (!studioSource.includes("function fitPresentationText") || !studioSource.includes("activeScreenBackground")) throw new Error("Studio adaptive typography or theme background support is missing.");
for (const feature of ["ws-hymn-query","ws-hymn-results","ws-hymn-library","ws-hymn-save"]) if (!studioElementIds.has(feature)) throw new Error('Searchable hymn library control missing: ' + feature);
if (!studioSource.includes("var BUILTIN_HYMNS") || !studioSource.includes("function renderHymnResults") || !studioSource.includes("function publishHymn")) throw new Error('Offline searchable hymn catalogue or stanza publishing is missing.');
if (!studioSource.includes("All other ground is sinking sand") || !studioSource.includes("Rock of Ages")) throw new Error('Required classic hymn search text is missing.');

if (!viewerSource.includes('presentation_config')) throw new Error('Public viewer presentation configuration is missing.');
if (!studioSource.includes("Closing the public broadcast") || !studioSource.includes("result.ended") || studioSource.indexOf("'/admin/broadcast/sessions/'+ending.id+'/end'") > studioSource.indexOf("if(room){try{await room.disconnect();}",studioSource.indexOf('serverConfirmed=!!result.ended'))) throw new Error('Studio must confirm server-side end before local LiveKit disconnect.');
if (!adminSource.includes('terminateLiveKitRoom') || !adminSource.includes('livekit.RoomService/DeleteRoom') && adminSource.includes('video:{roomCreate:true}') || !adminSource.includes('ended:true')) throw new Error('Server broadcast shutdown must terminate the LiveKit room and confirm offline status.');
if (!viewerSource.includes('function goOffline') || !viewerSource.includes("cache:'no-store'") || !viewerSource.includes("ICF broadcast ended")) throw new Error('Public viewer must clear video and bypass cache when a service ends.');
if (!viewerSource.includes("track.detach(video)") || !viewerSource.includes("video.srcObject=null") || !viewerSource.includes("track.detach().forEach(function(node)")) throw new Error('Programme viewer must detach ended main/secondary video and audio tracks to prevent stale frames or duplicate audio after camera changes.');

if (!viewerSource.includes('function fitTextSize') || !viewerSource.includes('welcomeMode') || !viewerSource.includes('welcomeDuration')) throw new Error('Public viewer responsive text or welcome display settings are missing.');
const liveHtml = fs.readFileSync(path.join(ROOT, 'live.html'), 'utf8');
const publicRoutes = fs.readFileSync(path.join(ROOT, 'routes/public.js'), 'utf8');
if (!apiBridgeSource.includes('function installPublicDataRefresh()') || !apiBridgeSource.includes("window.addEventListener('focus',refreshPublicDataIfNeeded)") || !apiBridgeSource.includes("document.addEventListener('visibilitychange'") || !apiBridgeSource.includes('window.setInterval(refreshPublicDataIfNeeded,60000)')) throw new Error('Public website must refresh published content when an already-open device regains focus, becomes visible, or remains open.');
if (!apiBridgeSource.includes('function refreshViews(includeAdmin)') || !apiBridgeSource.includes('refreshViews(refreshAdmin === true)') || !apiBridgeSource.includes('hydrate(data,false)') || !apiBridgeSource.includes('hydrate(data,true)')) throw new Error('Background public refresh must not re-render and disrupt an administrator editing the admin dashboard.');
const themeAppSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
if (!publicRoutes.includes("project(theme,['enabled','heroEnabled','posterOnly','theme','month','verse','description','ticker','slide1','slide2','slide3'])") || !themeAppSource.includes('function icfApplyThemeSettings()') || !themeAppSource.includes('icfHeroStart();icfApplyThemeSettings();')) throw new Error('Published homepage theme and poster images must be returned by the public API and applied by the homepage renderer.');

if (!publicRoutes.includes(".not('started_at','is',null)") || !publicRoutes.includes("r.data.status!=='live'||r.data.ended_at")) throw new Error('Public broadcast status must be based on the latest started service, including ended sessions.');
if (!adminSource.includes("const previous=await db().from('broadcast_sessions')") || !adminSource.includes("Previous broadcast room cleanup failed")) throw new Error('Starting a new broadcast must close abandoned older live sessions.');

const signupPageSource = fs.readFileSync(path.join(ROOT, 'views/pages/signup.html'), 'utf8');
const nationalityPickerSource = fs.readFileSync(path.join(ROOT, 'js/nationality-picker.js'), 'utf8');
if (!signupPageSource.includes('id="nationality-toggle"') || !signupPageSource.includes('id="pw-req-length"') || !nationalityPickerSource.includes("dropdown.hidden=!opening")) throw new Error('Signup nationality picker must open on demand and password guidance must match the 12-character policy.');
const memberDirectorySource = fs.readFileSync(path.join(ROOT, 'js/member-directory.js'), 'utf8');
const appSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const adminModulesSource = fs.readFileSync(path.join(ROOT, 'js/admin-modules.js'), 'utf8');
if (!adminModulesSource.includes('function adminMediaSafeUrl(value)') || !adminModulesSource.includes("window.ICFAdminRequest('/admin/uploads'") || !adminModulesSource.includes('id="med-file"') || !adminModulesSource.includes('escH(safeUrl)')) throw new Error('Media Gallery must support secure image uploads, HTTPS URL validation and escaped media rendering.');
if (!adminModulesSource.includes("escH(String(c||''))") || !adminModulesSource.includes('safeUrl?') || !adminModulesSource.includes('rel="noopener noreferrer"')) throw new Error('Gallery filters, stored media links and new-tab media actions must be escaped and safely isolated.');
if (!adminModulesSource.includes("const videos=allMedia.filter(m=>m.type==='video'") || !adminModulesSource.includes("const documents=allMedia.filter(m=>m.type==='document'") || !adminModulesSource.includes('church-videos-grid') || !adminModulesSource.includes('church-documents-grid') || !publicRoutes.includes("'type','libraryType','contentType','description'")) throw new Error('Media library must render church videos and documents in their own public sections and expose only approved media metadata.');

if (!publicRoutes.includes("app.get('/api/public-directory'") || !memberDirectorySource.includes('renderPublicDirectory') || !html.includes('id="page-church-directory"') || !html.includes("navigate('church-directory')")) throw new Error('Public leadership directory route or renderer is missing.');
if (!publicRoutes.includes("readCollection('churchRoles')") || !publicRoutes.includes('activeRoles.get(String(role.id||\'\'))') || !publicRoutes.includes("m.publicProfileConsent===true&&m.directoryVisible===true")) throw new Error('Public directory must filter to approved opt-in members and currently active approved church roles.');
if (html.includes('id="icf-public-directory"') || !html.includes('id="page-church-directory"') || !html.includes("navigate('church-directory')")) throw new Error('Public directory must be a standalone hamburger-menu page, not a homepage section.');
if ((html.match(/<a class="module-card[^>]*href="#/g) || []).length !== 8) throw new Error('All eight homepage ministry cards must have real href targets for keyboard and assistive-technology access.');
if (!worshipStudioSource.includes("await req('/admin/broadcast/sessions/'+session.id+'/overlay','PATCH',{overlayText:saved.overlayText") || !worshipStudioSource.includes('Image uploaded and saved to this broadcast session')) throw new Error('Worship Studio image uploads must persist the uploaded URL to an existing broadcast session.');
if (!appSource.includes('function saveMemberChurchRoles') || !appSource.includes('member.directoryVisible=Boolean')) throw new Error('Admin church-role assignment and public visibility controls are missing.');
const serverAuthorizationSource = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const permissionSource = fs.readFileSync(path.join(ROOT, 'lib/admin-permissions.js'), 'utf8');
if (!serverAuthorizationSource.includes('permissionsForRole(roleName)') || !serverAuthorizationSource.includes('requireAdminPermission') || !permissionSource.includes('super_admin: Object.freeze([\'*\'])')) throw new Error('Admin API must enforce the explicit role permission matrix with Super Admin as the only full-access role.');
if (!permissionSource.includes('senior_pastor') || !permissionSource.includes('junior_pastor') || !permissionSource.includes('media_admin') || !permissionSource.includes('worship_admin')) throw new Error('Scoped administrator roles are missing.');
if (!adminModulesSource.includes('window.assignIcfAdministrator') || !adminModulesSource.includes('/admin/administrators')) throw new Error('Super Admin administrator appointment interface is missing.');
if (!appSource.includes('ADMIN_SECTION_ACCESS') || !appSource.includes('adminCanOpenSection')) throw new Error('Admin dashboard navigation must respect assigned roles.');
const persistenceSafetySource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const settingsSafetySource = fs.readFileSync(path.join(ROOT, 'js/admin-modules.js'), 'utf8');
if (!persistenceSafetySource.includes("Bulk data clearing is disabled") || persistenceSafetySource.includes("['prayers','baptisms','events','members','seeded'].forEach(k=>DB.remove(k))")) throw new Error('Clear All Data must not delete cloud-backed church collections.');
if (settingsSafetySource.includes('onclick="clearAllData()"') || !settingsSafetySource.includes('Reset All Data (Disabled)')) throw new Error('Admin Danger Zone must keep bulk clearing disabled and non-interactive.');
if (!apiBridgeSource.includes('return sync(key,next).then(function (saved) { return saved.ok===false ? saved : item; });') || !apiBridgeSource.includes("return {ok:false,error:error};")) throw new Error('DB.push must return one server-confirmed save result and surface public submission failures.');
const adminMutationSource = fs.readFileSync(path.join(ROOT, 'js/admin-modules.js'), 'utf8');
for (const signature of ['async function sendEmail()', 'async function saveLivestreamConfig()', 'async function startLivestream()', 'async function stopLivestream()', 'window.icfAddChurchRole=async function()', 'window.icfUpdateMemberRoles=async function(id,control)', 'window.icfSetMemberPublic=async function(id,visible)', 'window.icfMarkMemberEmailVerified=async function(id)']) {
  if (!adminMutationSource.includes(signature)) throw new Error('Admin mutation must await persistence: ' + signature);
}
for (const signature of ['async function submitPrayerForm()', 'async function submitBaptismForm()', 'async function submitAddMemberForm()', 'async function submitAddEventForm()']) {
  if (!appSource.includes(signature)) throw new Error('Public/admin submission must await persistence: ' + signature);
}
if (!appSource.includes('async function saveMemberChurchRoles') || !appSource.includes("const result=await DB.set('members',members)") || !appSource.includes('async function updatePrayerStatus') || !appSource.includes('async function updateBaptismStatus') || !appSource.includes('async function updateMemberStatus') || !appSource.includes('async function deleteRecord') || !appSource.includes('async function saveAdminNote')) throw new Error('Admin member, prayer, baptism, delete and note actions must await server-confirmed persistence before success feedback.');
if (!adminModulesSource.includes('async function saveSermon') || !adminModulesSource.includes('async function toggleSermonPublish') || !adminModulesSource.includes('async function saveMedia') || !adminModulesSource.includes('async function saveAnnouncement')) throw new Error('Sermon, media and announcement actions must await server-confirmed persistence.');
if (!themeBridgeSource.includes('Re-read the server') || !themeBridgeSource.includes('originalSet(collection,cloneRecords(records))')) throw new Error('Failed admin saves must reconcile against the latest server-confirmed snapshot.');

if (!publicRoutes.includes('/api/public/bible/kjv/:book')) throw new Error('Complete KJV Bible endpoint is missing.');
if (!studioSource.includes('kjvBooks=') || !studioSource.includes('function stepKJV')) throw new Error('Complete KJV book and verse navigation is missing.');
if (!studioSource.includes("putScreen('',item.text,ref,mode") || !studioSource.includes("function publishKJV")) throw new Error('Live Bible verse navigation must update the published slide automatically.');
const cameraHtml = fs.readFileSync(path.join(ROOT, 'camera.html'), 'utf8');
const cameraSource = fs.readFileSync(path.join(ROOT, 'js/camera-join.js'), 'utf8');
new Function(cameraSource);
if (!cameraHtml.includes('id=\"connect-phone\"') || !cameraHtml.includes('id=\"disconnect-phone\"')) throw new Error('Phone camera page controls are missing.');
for (const id of ['live-slide','live-slide-reference','live-flyer','live-video-secondary']) if (!liveHtml.includes('id=\"' + id + '\"')) throw new Error('Public live viewer element missing: ' + id);
if (Buffer.byteLength(html, 'utf8') > 200 * 1024) throw new Error('Generated homepage exceeds the 200 KB HTML budget.');
const contactFormSource = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
const publicRouteSource = fs.readFileSync(path.join(ROOT, 'routes/public.js'), 'utf8');
if (!contactFormSource.includes("fetch('/api/public/contactMessages'") || !contactFormSource.includes('await response.json()') || !contactFormSource.includes("if(!response.ok)throw new Error") || !contactFormSource.includes("submitContactForm.pending")) throw new Error('Contact form must persist messages through the public API and report server failures without clearing the form.');
if ((publicRouteSource.split("app.get('/api/public/live'").length - 1) !== 1) throw new Error('Public live status must have exactly one authoritative route.');
if (!publicRouteSource.includes("return res.status(200).json({live:false,session:null})") || !publicRouteSource.includes("if(slug)q=q.eq('slug',slug)")) throw new Error('Public live status must support slug-specific lookup and a clean offline response.');
process.stdout.write('Homepage validated: ' + requiredPages.length + ' pages, ' + Buffer.byteLength(html, 'utf8') + ' HTML bytes.\n');

const givingPageSource = fs.readFileSync(path.join(ROOT, 'views/pages/giving.html'), 'utf8');
if (!givingPageSource.includes('id="page-giving"') ||
    !givingPageSource.includes('Tithes') ||
    !givingPageSource.includes('Offerings') ||
    !givingPageSource.includes('Church Building Fund') ||
    !givingPageSource.includes('Special Projects &amp; Missions') ||
    !givingPageSource.includes('giving-illustration') ||
    !givingPageSource.includes('Awaiting official details') ||
    !givingPageSource.includes('No payment is being collected through this page')) {
  throw new Error('The public Giving page must include its giving categories, 3D illustrations and safe pending-payment messaging.');
}

const givingAdminTemplate = fs.readFileSync(path.join(ROOT, 'views/pages/admin-portal.html'), 'utf8');
const givingAdminUi = fs.readFileSync(path.join(ROOT, 'js/admin-modules.js'), 'utf8');
const givingApp = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');
if (!givingAdminTemplate.includes('data-section="giving"') ||
    !givingAdminUi.includes('function adminGivingSettingsHTML()') ||
    !givingAdminUi.includes('Official account name') ||
    !givingAdminUi.includes('Approved Wave number') ||
    !givingAdminUi.includes('Save private draft') ||
    !givingAdminUi.includes('Save &amp; publish approved details') ||
    !givingApp.includes("giving:['super_admin']")) throw new Error('Super Admin Giving & Finance management UI is incomplete or not access-scoped.');
