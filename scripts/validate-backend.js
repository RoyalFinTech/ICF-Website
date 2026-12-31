'use strict';
const registerAuthRoutes = require('../routes/auth');
const registerPublicRoutes = require('../routes/public');
const registerAdminRoutes = require('../routes/admin');
const { canAccessCollection } = require('../lib/admin-permissions');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');
const seen = [];
const app = {};
['get','post','put','patch','delete'].forEach(function (method) {
  app[method] = function (route) { seen.push(method.toUpperCase() + ' ' + route); };
});
function middleware(_req, _res, next) { if (next) next(); }
function fakeMulter() { return { single: function () { return middleware; } }; }
fakeMulter.memoryStorage = function () { return {}; };
const base = { fail:function(){}, requireStorage:middleware, canAccessCollection:canAccessCollection };
registerAuthRoutes(app, Object.assign({},base,{loginLimit:middleware,publicLimit:middleware,authClient:function(){},db:function(){},insertRecord:function(){},crypto:crypto}));
registerPublicRoutes(app, Object.assign({},base,{PUBLIC_COLLECTIONS:[],readCollection:function(){},PUBLIC_SUBMISSIONS:new Set(),publicLimit:middleware,publicRecord:function(){},insertRecord:function(){},authClient:function(){},db:function(){},multer:fakeMulter,crypto:crypto,PUBLIC_BUCKET:'public-test'}));
registerAdminRoutes(app, Object.assign({},base,{requireAdmin:middleware,requireAdminPermission:function(){return middleware;},COLLECTIONS:[],readCollection:function(){},validCollection:function(){return true;},replaceCollection:function(){},multer:fakeMulter,MAX_UPLOAD_BYTES:15*1024*1024,path:path,crypto:crypto,PUBLIC_BUCKET:'public-test',PRIVATE_BUCKET:'private-test',db:function(){},canAccessCollection:canAccessCollection}));
const required=['GET /api/public/auth-config','POST /api/auth/password-reset-request','POST /api/auth/password-reset-complete','POST /api/auth/resend-confirmation','POST /api/auth/login','POST /api/auth/member-login','POST /api/public/member-signup','GET /api/public-directory','GET /api/member/profile','PUT /api/member/profile','POST /api/member/avatar','GET /api/public-directory','GET /api/member/profile','PUT /api/member/profile','POST /api/member/avatar','GET /api/public-data','POST /api/public/:collection','GET /api/admin/notifications','POST /api/admin/notifications/read','GET /api/admin/member-notifications','POST /api/admin/member-notifications','GET /api/admin/records','GET /api/admin/records/:collection','PUT /api/admin/records/:collection','PUT /api/admin/records/:collection/:recordId','DELETE /api/admin/records/:collection/:recordId','POST /api/admin/uploads','GET /api/admin/broadcast/config','GET /api/admin/broadcast/hymns','POST /api/admin/broadcast/hymns','DELETE /api/admin/broadcast/hymns/:id','GET /api/admin/broadcast/sessions','POST /api/admin/broadcast/sessions','GET /api/admin/broadcast/recording-readiness','GET /api/admin/broadcast/sessions/:id/phone-presentation','POST /api/admin/broadcast/sessions/:id/token','POST /api/admin/broadcast/sessions/:id/start','PATCH /api/admin/broadcast/sessions/:id/overlay','POST /api/admin/broadcast/sessions/:id/end','PATCH /api/admin/broadcast/sessions/:id/recording','GET /api/admin/broadcast/sessions/:id/recordings','POST /api/admin/broadcast/sessions/:id/recording/start','POST /api/admin/broadcast/sessions/:id/recording/stop','GET /api/admin/broadcast/recordings','GET /api/admin/broadcast/recordings/:recordingId/download','GET /api/public/live','POST /api/public/live/token','GET /api/public/giving-settings','GET /api/admin/giving-settings','PUT /api/admin/giving-settings'];
for (const route of required) if (!seen.includes(route)) throw new Error('Backend route not registered: ' + route);

const adminRouteSource = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
const notificationUiSource = fs.readFileSync(path.join(__dirname, '..', 'js/app.js'), 'utf8');
const notificationPortalSource = fs.readFileSync(path.join(__dirname, '..', 'views/pages/admin-portal.html'), 'utf8');
if (!notificationUiSource.includes('Notifications could not be refreshed') ||
     !notificationUiSource.includes('Refreshing notifications…') ||
     !notificationUiSource.includes('seen.push(updateId)') || !notificationUiSource.includes("updateType==='member'") ||
     notificationUiSource.includes('localStorage.setItem(storageKey,JSON.stringify(items.map(function(x){return x.id})))')) throw new Error('Notification bells must show refresh errors and mark public updates read individually, not on opening.');
if (!notificationPortalSource.includes('id="icf-notification-bell"') ||
    !notificationPortalSource.includes('id="icf-notification-count"') ||
    !notificationUiSource.includes("ICFAdminRequest('/admin/notifications'") ||
    !notificationUiSource.includes("ICFAdminRequest('/admin/notifications/read'") ||
    !notificationUiSource.includes('setInterval(refreshIcfNotifications,30000)') ||
    !notificationUiSource.includes("badge.style.display=count?'inline-block':'none'")) throw new Error('Admin notification bell must poll, show unread counts, list notifications and persist read state.');
if (!notificationUiSource.includes("sections={message:'messages',prayer:'prayers',baptism:'baptisms',member:'members',announcement:'announcements',media:'media',event:'events',sermon:'sermons'}") || !notificationUiSource.includes('const actor=n.actorName')) throw new Error('Opening an admin notification must navigate to its section and explain who performed the action.');
if (!adminRouteSource.includes("requireAdminPermission('manage_member_notifications')") || !adminRouteSource.includes("collection:'memberNotifications'") || !adminRouteSource.includes('This member does not yet have a linked sign-in account') || !adminRouteSource.includes('Nothing has been confirmed as sent')) throw new Error('Private member messaging must be permission-gated, account-linked, and report delivery honestly.');
if (!adminRouteSource.includes('New item added to the media gallery') || !adminRouteSource.includes('New prayer request received') || !adminRouteSource.includes('Public announcement created') || !adminRouteSource.includes('New church event added') || !adminRouteSource.includes('New sermon added') || !adminRouteSource.includes('admin_audit_logs')) throw new Error('Admin notification feed must cover church requests, announcements, media, and administrator activity.');
const commsUiSource = fs.readFileSync(path.join(__dirname, '..', 'js/admin-modules.js'), 'utf8');
if (!commsUiSource.includes('Communications Centre') || !commsUiSource.includes('saveCommunicationsAnnouncement') || !commsUiSource.includes('sendCommunicationsMemberMessage') || !commsUiSource.includes('pendingMemberMessageRequestId') || !adminRouteSource.includes('requestId') || !adminRouteSource.includes('saved:true,duplicate:true') || !commsUiSource.includes('This is an in-app message only. It does not send email or SMS.')) throw new Error('Admin communications centre must support clear public announcements and retry-safe private member inbox messages without implying email or SMS delivery.');
if (!notificationUiSource.includes("fetch('/api/member/notifications'") || !notificationUiSource.includes("fetch('/api/member/notifications/read'") || !notificationUiSource.includes("icf:member-session-updated")) throw new Error('Public notification bell must include the signed-in member inbox and refresh after session changes.');
const publicAnnouncementsSource = fs.readFileSync(path.join(__dirname, '..', 'routes/public.js'), 'utf8');
if (!publicAnnouncementsSource.includes('item.published!==false') || !publicAnnouncementsSource.includes('publishAt<=now')) throw new Error('Draft and future-scheduled announcements must not be exposed to public visitors.');

if (!adminRouteSource.includes("callLiveKitEgress('ListEgress'") || !adminRouteSource.includes('HeadObjectCommand') || !adminRouteSource.includes("status:'completed'")) throw new Error('Cloud recording completion must be confirmed by LiveKit and verified in private storage.');
if (adminRouteSource.includes("if(!file)throw new Error('LiveKit completed without reporting an MP4 file result.')")) throw new Error('Cloud recording must verify the Backblaze object even when LiveKit omits optional file metadata.');
const serverSource = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
const auditEvents = ['broadcast.session.started','broadcast.session.ended','broadcast.recording.started','broadcast.recording.stopped','broadcast.overlay.updated','member.notification.sent','worship.hymn.created','worship.hymn.deleted'];
if (!auditEvents.every(function (event) { return serverSource.includes(event); })) throw new Error('Broadcast, recording, overlay, and worship mutations must have distinct audit event types.');

if (!serverSource.includes("app.use('/api/admin', function (req, res, next)") ||
    !serverSource.includes("app.get('/api/admin/audit', requireStorage, requireAdmin, requireAdminPermission('manage_admins')") ||
    !serverSource.includes("from('admin_audit_logs').insert") ||
    !serverSource.includes("from('admin_audit_logs')")) {
  throw new Error('Administrator mutations must be audited and the audit feed must be Super Admin-only.');
}
const auditUiSource = fs.readFileSync(path.join(__dirname, '..', 'js/admin-modules.js'), 'utf8');
if (!auditUiSource.includes('Administrator Audit Trail') || !auditUiSource.includes("ICFAdminRequest('/admin/audit?limit=50'")) {
  throw new Error('Super Admin dashboard must expose the protected administrator audit trail.');
}


const authRouteSource = fs.readFileSync(path.join(__dirname, '..', 'routes/auth.js'), 'utf8');
if (!authRouteSource.includes("auth.resetPasswordForEmail(email,{redirectTo:publicSiteUrl()})") ||
    !authRouteSource.includes("auth.auth.setSession({access_token:accessToken,refresh_token:refreshToken})") ||
    !authRouteSource.includes("auth.auth.updateUser({password:password})")) throw new Error('Password reset email and completion endpoints are incomplete.');
if (!authRouteSource.includes("auth.resend({type:'signup'") || !authRouteSource.includes('emailRedirectTo:publicSiteUrl()')) throw new Error('Signup confirmation resend flow is missing.');
if (!authRouteSource.includes('verifyTurnstile(body.captchaToken)') || !authRouteSource.includes("result.action === 'icf_member_signup'")) throw new Error('Server-side Turnstile token validation is missing.');
if (!authRouteSource.includes("body.companyWebsite") || !authRouteSource.includes("signupLimit||publicLimit")) throw new Error('Signup honeypot or dedicated rate limit is missing.');
if (!serverSource.includes('https://challenges.cloudflare.com')) throw new Error('CSP must allow the Turnstile widget and Siteverify.');

if (!serverSource.includes("scriptSrc:[\"'self'\",'https://cdn.jsdelivr.net','https://challenges.cloudflare.com']") ||
    !serverSource.includes("scriptSrcAttr:[\"'unsafe-inline'\"]") ||
    !serverSource.includes("connectSrc:[\"'self'\",SUPABASE_URL,'https://nominatim.openstreetmap.org','https://bible-api.com','https://challenges.cloudflare.com'") ||
    !serverSource.includes("frameSrc:[\"'self'\",'https://challenges.cloudflare.com'")) {
  throw new Error('CSP must explicitly allow the original CDN plus Turnstile script, connect and frame origins without broadening inline scripts.');
}

if (serverSource.includes('const URL =') ||
    !serverSource.includes('const SUPABASE_URL =') ||
    !serverSource.includes('const endpoint = new URL(value)') ||
    !serverSource.includes('...liveKitConnectSrc')) {
  throw new Error('LiveKit CSP must use the native URL constructor and include the configured LiveKit host allowlist.');
}

const countryData = require('../js/country-data');
if (countryData.count() !== 249 || !countryData.getCountry('GM') || !countryData.getCountry('NG')) throw new Error('Country data module must include the full ISO country list and flags.');
const signupAuthSource = fs.readFileSync(path.join(__dirname, '..', 'routes/auth.js'), 'utf8');
if (!signupAuthSource.includes("countryData.getCountry(nationalityCode)") || !signupAuthSource.includes("nationality:country.name")) throw new Error('Server-side nationality validation and canonical persistence are missing.');
if (!signupAuthSource.includes("member.status !== 'approved'")) throw new Error('Member login is missing the approval gate.');
if (!signupAuthSource.includes('emailFeatureConfiguration().verificationRequired && member.emailVerified !== true')) throw new Error('Future email verification must block approved members until their email is verified.');
if (!signupAuthSource.includes("emailFeatures.verificationRequired && member.emailVerified!==true")) throw new Error('Member refresh must enforce the same email verification requirement as login.');
if (!signupAuthSource.includes("emailFeatures.verificationRequired && member.emailVerificationStatus==='pending' && refreshed.data.user.email_confirmed_at")) throw new Error('Member refresh must persist confirmed email status before issuing a renewed session.');
if (!signupAuthSource.includes("emailVerificationStatus:member.emailVerificationStatus||'unknown'")) throw new Error('Member refresh response must return the current email verification state.');
const publicAuthSource = fs.readFileSync(path.join(__dirname, '..', 'routes/public.js'), 'utf8');
const adminBroadcastSource = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
const adminRouteDeclarations = Array.from(adminBroadcastSource.matchAll(/app\.(?:get|post|put|patch|delete)\(\s*['"][^'"]+['"]\s*,([\s\S]*?)(?=\n\s*app\.(?:get|post|put|patch|delete)\(|$)/g));
if (!adminRouteDeclarations.length || adminRouteDeclarations.some(function (match) { return !/requireAdmin/.test(match[1].slice(0,220)); })) throw new Error('Every admin API route must enforce the server-side administrator middleware.');
const permissionSource = fs.readFileSync(path.join(__dirname, '..', 'lib/admin-permissions.js'), 'utf8');
if (!serverSource.includes('permissionsForRole(roleName)') || !serverSource.includes('requireAdminPermission') || !permissionSource.includes("super_admin: Object.freeze(['*'])")) throw new Error('Admin API must enforce the role matrix with Super Admin as the only full-access role.');
if (!permissionSource.includes('senior_pastor') || !permissionSource.includes('junior_pastor') || !permissionSource.includes('media_admin') || !permissionSource.includes('worship_admin')) throw new Error('Scoped administrator roles are missing.');
if (!adminBroadcastSource.includes("requireAdminPermission('manage_admins')") || !adminBroadcastSource.includes("requireAdminPermission('broadcast')")) throw new Error('Administrator appointment and broadcast operations must have explicit permission gates.');
if (!publicAuthSource.includes("Membership status, roles, approval and Auth identity are admin-controlled.")) throw new Error('Member self-service profile must not be able to change approval or church roles.');
if (!publicAuthSource.includes("process.env.ICF_EMAIL_VERIFICATION_REQUIRED") || !publicAuthSource.includes("checked.data.user.email_confirmed_at")) throw new Error('Existing member access tokens must not bypass the configured email verification requirement.');
if (!publicAuthSource.includes("m.status==='approved'&&m.publicProfileConsent===true&&m.directoryVisible===true")) throw new Error('Public leadership directory must require approval, profile consent, and admin visibility.');
if (!publicAuthSource.includes('item.publicShareConsent === true') || !serverSource.includes('publicShareConsent:source.publicShareConsent === true')) throw new Error('Prayer and baptism details must require explicit publication consent.');
if (!publicAuthSource.includes('Never publish private-bucket assets') || !publicAuthSource.includes('visibility !== \'private\'') || !publicAuthSource.includes('signedObjectUrl')) throw new Error('Public media must exclude private assets and expiring signed storage URLs.');
if (publicAuthSource.includes("let signedObjectUrl = parsed.pathname") || !publicAuthSource.includes("let signedObjectUrl = false;") || !publicAuthSource.includes("catch (_) { signedObjectUrl = true; }")) throw new Error('Signed media URL detection must safely parse each URL and fail closed.');
if (!fs.readFileSync(path.join(__dirname, '..', 'js/admin-modules.js'), 'utf8').includes('storageBucket:uploadedAsset&&uploadedAsset.bucket')) throw new Error('Admin media uploads must persist their storage bucket and object path metadata.');
if (!publicAuthSource.includes('item.published === true') || !publicAuthSource.includes("project(item,['id','category','title','preacher','date','description','videoUrl','audioUrl','pdfUrl','published'])")) throw new Error('Only explicitly published sermons and their public fields may be returned.');
if (!publicAuthSource.includes("project(item,['id','priority','title','createdAt','publishAt','expiry','content','published','category'])") || !publicAuthSource.includes("project(theme,['enabled','heroEnabled','posterOnly','theme','month','verse','description','ticker','slide1','slide2','slide3'])")) throw new Error('Public announcements and theme settings must use explicit field allowlists.');
if (!publicAuthSource.includes("['youtube.com','www.youtube.com','youtu.be','www.youtu.be']") || !publicAuthSource.includes("return { id:item.id, active:item.active === true, youtubeUrl:youtubeUrl")) throw new Error('Public livestream data must expose only validated viewer-safe fields.');
if (!adminRouteSource.includes('PRIVATE_BUCKET, normalizeRecord, db') || !serverSource.includes('normalizeRecord: normalizeRecord')) throw new Error('Admin record updates must receive the server record normalizer.');
if (!adminBroadcastSource.includes("app.get('/api/admin/broadcast/sessions/:id/phone-presentation',requireStorage,requireAdmin") ||
    !adminBroadcastSource.includes("app.post('/api/admin/broadcast/sessions/:id/token',requireStorage,requireAdmin") ||
    !adminBroadcastSource.includes("app.get('/api/admin/broadcast/config',requireStorage,requireAdmin")) throw new Error('Broadcast publishing credentials and configuration must remain admin-protected.');
if (!publicAuthSource.includes("canPublish:false,canSubscribe:true")) throw new Error('Public LiveKit viewer token must be read-only.');

process.stdout.write('Backend routes registered: ' + required.length + '.\n');

const broadcastRoutes = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
if (!/presentation_config:config/.test(broadcastRoutes)) throw new Error('Broadcast presentation settings must be persisted.');

const hymnRoutes = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
if (!hymnRoutes.includes("from('worship_hymns')")) throw new Error('Protected ICF hymn library routes are missing.');

const permissions = require('../lib/admin-permissions');
if (!permissions.canUsePermission('super_admin','manage_admins')) throw new Error('Super Admin must retain full privileges.');
if (permissions.canUsePermission('senior_pastor','manage_admins')) throw new Error('Senior Pastor must not appoint administrators.');
if (!permissions.canAccessCollection('senior_pastor','members','write')) throw new Error('Senior Pastor must manage members.');
if (permissions.canAccessCollection('junior_pastor','siteSettings','write')) throw new Error('Junior Pastor must not change system settings.');
if (!permissions.canUsePermission('media_admin','broadcast')) throw new Error('Media Admin must access broadcast tools.');
if (permissions.canUsePermission('admin','manage_admins')) throw new Error('Legacy admin role must fail closed.');

if (!adminBroadcastSource.includes("requireAdminPermission('manage_giving')") ||
    !adminBroadcastSource.includes("eq('record_id','givingPaymentSettings')") ||
    !adminBroadcastSource.includes("published:s.published===true") ||
    !adminBroadcastSource.includes('valid HTTPS URL')) throw new Error('Giving payment settings must be stored privately, validated and restricted to the Super Admin permission.');
if (permissions.canUsePermission('super_admin','manage_giving') !== true ||
    permissions.canUsePermission('senior_pastor','manage_giving') ||
    permissions.canUsePermission('junior_pastor','manage_giving') ||
    permissions.canUsePermission('media_admin','manage_giving') ||
    permissions.canUsePermission('worship_admin','manage_giving')) throw new Error('Only Super Admin may view or change church giving payment settings.');
if (!publicAuthSource.includes("app.get('/api/public/giving-settings'") ||
    !publicAuthSource.includes("if(!s||s.published!==true)return res.json({published:false,methods:[]})") ||
    !publicAuthSource.includes("['bankName','accountName','accountNumber','branch','swift','currency','instructions']")) throw new Error('Public giving endpoint must return only allowlisted payment fields after explicit publication.');
const givingAdminSource = fs.readFileSync(path.join(__dirname, '..', 'js/admin-modules.js'), 'utf8');
const givingAppSource = fs.readFileSync(path.join(__dirname, '..', 'js/app.js'), 'utf8');
if (!givingAdminSource.includes('saveIcfGivingSettings(false)') ||
    !givingAdminSource.includes('saveIcfGivingSettings(true)') ||
    !givingAdminSource.includes('unpublishIcfGivingSettings') ||
    !givingAdminSource.includes("ICFAdminRequest('/admin/giving-settings'") ||
    !givingAppSource.includes("giving:['super_admin']")) throw new Error('Giving finance controls must provide private draft, explicit publication and Super Admin-only navigation.');


const adminNotificationSource = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
if (!adminNotificationSource.includes('Date.now()-24*60*60*1000') || !adminNotificationSource.includes("app.get('/api/admin/notifications'")) throw new Error('First-time admin notification views must include recent submissions rather than suppressing them at the first visit.');

const memberNotificationSource = fs.readFileSync(path.join(__dirname, '..', 'routes/public.js'), 'utf8');
const memberAdminSource = fs.readFileSync(path.join(__dirname, '..', 'routes/admin.js'), 'utf8');
const memberUiSource = fs.readFileSync(path.join(__dirname, '..', 'js/member-directory.js'), 'utf8');
const memberAdminUiSource = fs.readFileSync(path.join(__dirname, '..', 'js/app.js'), 'utf8');
const memberSchemaSource = fs.readFileSync(path.join(__dirname, '..', 'supabase/schema.sql'), 'utf8');
const memberSchemaMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261226120000_allow_private_member_notifications.sql'), 'utf8');
const collectionDeclaration = (serverSource.split('const COLLECTIONS = [')[1] || '').split('];')[0];
if (!memberSchemaSource.includes("'memberNotifications'") || !memberSchemaMigration.includes("'memberNotifications'")) throw new Error('The database schema and migration must allow private member notification records.');
if (collectionDeclaration.includes('memberNotifications')) throw new Error('Private member notifications must not be exposed through general administrator collection reads.');
if (!memberNotificationSource.includes("app.get('/api/member/notifications'") ||
    !memberNotificationSource.includes("app.post('/api/member/notifications/read'") ||
    !memberNotificationSource.includes("authClient().auth.getUser(token)")) throw new Error('Member notification endpoints must authenticate the Supabase user.');
if (!memberNotificationSource.includes("eq('data->>memberId',String(identity.member.id))") ||
    !memberNotificationSource.includes("String(data.memberId)!==String(identity.member.id)")) throw new Error('Member notifications must be isolated to the authenticated member.');
const atomicMemberMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase/migrations/20261226130000_atomic_member_notifications.sql'), 'utf8');
if (!memberAdminSource.includes("rpc('admin_update_member_with_notification'") ||
    !memberAdminSource.includes("rpc('admin_deliver_pending_member_notification'") ||
    !atomicMemberMigration.includes('for update') ||
    !atomicMemberMigration.includes('admin_update_member_with_notification') ||
    !atomicMemberMigration.includes('admin_deliver_pending_member_notification') ||
    !atomicMemberMigration.includes('on conflict (collection,record_id) do nothing') ||
    !atomicMemberMigration.includes('revoke all on function')) throw new Error('Member status changes and pending notification retries must be serialized and idempotent in PostgreSQL.');
if (!memberAdminSource.includes("/api/admin/members/:memberId/notifications/retry") ||
    !memberAdminUiSource.includes("Retry notice") ||
    !memberAdminUiSource.includes("retryMemberNotification") ||
    !fs.readFileSync(path.join(__dirname, '..', 'js/api-bridge.js'), 'utf8').includes("Re-read the server")) {
  throw new Error('Pending member notifications must be visible, retryable and reconciled against the server after a failed save.');
}
if (!memberUiSource.includes("api('/member/notifications')") ||
    !memberUiSource.includes('markMemberNotificationRead')) throw new Error('Member profile must display notifications and support marking them read.');
const publicBellSource = fs.readFileSync(path.join(__dirname, '..', 'js/app.js'), 'utf8');
if (!publicBellSource.includes('privateSessionToken=null') ||
    !publicBellSource.includes('if(token!==privateSessionToken){privateSessionToken=token;privateRecords=[];privateLoadError=false;paint()}')) throw new Error('The public notification bell must clear cached private messages whenever the signed-in member session changes.');
if (!publicBellSource.includes('privateLoadVersion=0') ||
    !publicBellSource.includes('version!==privateLoadVersion||token!==privateSessionToken') ||
    !publicBellSource.includes("token!==(localStorage.getItem('icf_member_token')||'')")) throw new Error('Late private inbox responses must be discarded after a member session changes.');
