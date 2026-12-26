'use strict';

// Server-enforced administrator capabilities. Ministry titles never grant access.
const ROLE_PERMISSIONS = Object.freeze({
  super_admin: Object.freeze(['*']),
  senior_pastor: Object.freeze(['members:read','members:write','prayers:read','prayers:write','baptisms:read','baptisms:write','events:read','events:write','sermons:read','sermons:write','announcements:read','announcements:write','manage_member_notifications']),
  junior_pastor: Object.freeze(['members:read','prayers:read','prayers:write','baptisms:read','baptisms:write','events:read']),
  media_admin: Object.freeze(['sermons:read','sermons:write','media:read','media:write','announcements:read','announcements:write','livestream:read','livestream:write','broadcast','uploads']),
  worship_admin: Object.freeze(['livestream:read','livestream:write','broadcast','hymns','uploads'])
});
function permissionsForRole(role) { return ROLE_PERMISSIONS[String(role || '').toLowerCase()] || []; }
function canUsePermission(role, permission) { const p=permissionsForRole(role); return p.includes('*') || p.includes(permission); }
function canAccessCollection(role, collection, action) { return canUsePermission(role,String(collection || '') + ':' + String(action || 'read')); }
module.exports = { ROLE_PERMISSIONS, permissionsForRole, canUsePermission, canAccessCollection };
