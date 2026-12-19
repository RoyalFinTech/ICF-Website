'use strict';
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const { gzipSync } = require('node:zlib');

const required = ['SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','S3_ENDPOINT','S3_BUCKET','S3_ACCESS_KEY_ID','S3_SECRET_ACCESS_KEY'];
const missing = required.filter(function (key) { return !process.env[key]; });
if (missing.length) { console.error('Missing backup configuration: ' + missing.join(', ')); process.exit(1); }
const supabase = createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
const s3 = new S3Client({
  endpoint:process.env.S3_ENDPOINT, region:process.env.S3_REGION || 'auto',
  forcePathStyle:String(process.env.S3_FORCE_PATH_STYLE || 'true') === 'true',
  credentials:{accessKeyId:process.env.S3_ACCESS_KEY_ID,secretAccessKey:process.env.S3_SECRET_ACCESS_KEY}
});
const bucket = process.env.S3_BUCKET;
const runId = new Date().toISOString().replace(/[:.]/g,'-');
const DEDICATED_TABLES = ['broadcast_sessions','broadcast_assets','broadcast_recordings','worship_hymns','admin_audit_logs'];
async function put(key,body,type,encoding) {
  const params = {Bucket:bucket,Key:key,Body:body,ContentType:type || 'application/octet-stream'};
  if (encoding) params.ContentEncoding = encoding;
  await s3.send(new PutObjectCommand(params));
}
async function readAllRows(table,orderColumn) {
  const rows = []; let offset = 0;
  while (true) {
    const result = await supabase.from(table).select('*').order(orderColumn || 'created_at',{ascending:true}).range(offset,offset+999);
    if (result.error) throw new Error('Could not back up table ' + table + ': ' + result.error.message);
    rows.push.apply(rows,result.data || []);
    if (!result.data || result.data.length < 1000) break;
    offset += 1000;
  }
  return rows;
}
async function backupRecords() {
  const rows = await readAllRows('app_records','collection');
  const admins = await readAllRows('admin_users');
  const compressed = gzipSync(Buffer.from(JSON.stringify({
    backupVersion:2,createdAt:new Date().toISOString(),records:rows,adminUsers:admins
  }),'utf8'));
  await put('icf-gambia/' + runId + '/database-records.json.gz',compressed,'application/gzip','gzip');
  const dedicated = {};
  for (const table of DEDICATED_TABLES) dedicated[table] = await readAllRows(table);
  const dedicatedCompressed = gzipSync(Buffer.from(JSON.stringify({
    backupVersion:1,createdAt:new Date().toISOString(),tables:dedicated
  }),'utf8'));
  await put('icf-gambia/' + runId + '/dedicated-tables.json.gz',dedicatedCompressed,'application/gzip','gzip');
  const counts = Object.keys(dedicated).map(function (name) { return name + '=' + dedicated[name].length; });
  console.log('Exported ' + rows.length + ' application records, ' + admins.length + ' administrator roles, and dedicated tables (' + counts.join(', ') + ').');
}
async function backupFolder(storageBucket,prefix) {
  let offset = 0;
  while (true) {
    const listed = await supabase.storage.from(storageBucket).list(prefix,{limit:100,offset:offset,sortBy:{column:'name',order:'asc'}});
    if (listed.error) throw new Error('Could not list storage bucket ' + storageBucket + ': ' + listed.error.message);
    const items = listed.data || [];
    for (const item of items) {
      const full = prefix ? prefix + '/' + item.name : item.name;
      if (!item.id && !item.metadata) await backupFolder(storageBucket,full);
      else {
        const download = await supabase.storage.from(storageBucket).download(full);
        if (download.error) throw new Error('Could not download ' + storageBucket + '/' + full + ': ' + download.error.message);
        const bytes = Buffer.from(await download.data.arrayBuffer());
        await put('icf-gambia/' + runId + '/storage/' + storageBucket + '/' + full,bytes,item.metadata && item.metadata.mimetype || 'application/octet-stream');
      }
    }
    if (items.length < 100) break;
    offset += items.length;
  }
}
async function main() {
  await backupRecords();
  const listed = await supabase.storage.listBuckets();
  if (listed.error) throw new Error('Could not enumerate Supabase Storage buckets: ' + listed.error.message);
  const buckets = (listed.data || []).map(function (item) { return item.name; }).filter(Boolean).sort();
  for (const name of buckets) await backupFolder(name,'');
  const manifest = {
    backupVersion:2,createdAt:new Date().toISOString(),buckets:buckets,
    databaseFiles:['database-records.json.gz','dedicated-tables.json.gz'],
    includes:['app_records','admin_users',...DEDICATED_TABLES,'all Supabase Storage objects']
  };
  await put('icf-gambia/' + runId + '/backup-manifest.json',Buffer.from(JSON.stringify(manifest,null,2)),'application/json');
  console.log('Backup finished: icf-gambia/' + runId + '/; buckets: ' + (buckets.join(', ') || 'none'));
}
main().catch(function (error) { console.error('Backup failed:',error.message); process.exit(1); });
