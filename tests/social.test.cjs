const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mapDirectoryIdentity, mapFriendship, relationshipState, parseVisibility } = require('../src/lib/social.ts');
const { drivePhotoUrl, drivePhotoSource } = require('../src/lib/drive-photo.ts');
const { mapCarStats } = require('../src/lib/car-stats.ts');
const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const row = { id:a,user_low:a,user_high:b,requester_id:a,state:'pending',created_at:'2026-10-01T12:00:00Z',accepted_at:null };
test('directory requires explicit visibility and access and omits private fields', () => {
  const value = { user_id:a,username:'Jules',display_name:null,journal_visibility:'family_only',can_view_journal:false,favorite_daily_id:b,average_rpm:9000 };
  const identity = mapDirectoryIdentity(value);
  assert.equal(identity.canViewJournal,false); assert.equal(identity.journalVisibility,'family_only');
  assert.equal(Object.hasOwn(identity,'favorite_daily_id'),false); assert.equal(Object.hasOwn(identity,'average_rpm'),false);
  for (const bad of [{...value,journal_visibility:'friends'},{...value,can_view_journal:'false'},{...value,journal_visibility:null}]) assert.throws(()=>mapDirectoryIdentity(bad));
  assert.equal(parseVisibility('public'),'public'); assert.throws(()=>parseVisibility(undefined));
});
test('friendship distinguishes incoming/outgoing and requires acceptance and membership', () => {
  const pending = mapFriendship(row);
  assert.equal(relationshipState(pending,a),'outgoing'); assert.equal(relationshipState(pending,b),'incoming');
  assert.equal(relationshipState(null,a),'none');
  assert.equal(relationshipState(mapFriendship({...row,state:'accepted',accepted_at:'2026-10-01T12:01:00Z'}),a),'family');
  assert.throws(()=>relationshipState(pending,'unrelated'));
  for (const bad of [{...row,state:'accepted'},{...row,requester_id:'unrelated'},{...row,user_low:b,user_high:a},{...row,state:'other'},{...row,accepted_at:'bad'}]) assert.throws(()=>mapFriendship(bad));
});
test('photos require a session and canonical authenticated same-project references', () => {
  const origin='https://cubd.supabase.co', reference=`drive-photos/${a}/photo.jpg`;
  const uri=`${origin}/storage/v1/object/authenticated/${reference}`;
  assert.equal(drivePhotoUrl(reference,origin),uri);
  assert.deepEqual(drivePhotoSource(reference,origin,'test-token','public-key'),{uri,headers:{Authorization:'Bearer test-token',apikey:'public-key'}});
  assert.equal(drivePhotoSource(reference,origin,undefined),null);
  assert.equal(drivePhotoUrl(`${origin}/storage/v1/object/public/${reference}`,origin),uri);
  for (const bad of ['https://other.supabase.co/storage/v1/object/public/'+reference,`drive-photos/${a}/../photo.jpg`,`${reference}?token=bad`,'https://images.example/photo.jpg','other-bucket/photo.jpg']) assert.equal(drivePhotoUrl(bad,origin),null);
});
test('public aggregates preserve zero and empty scores and reject malformed statistics', () => {
  assert.deepEqual(mapCarStats({total_drives:0,drivers:0,average_rpm:null}),{averageRPM:null,drivers:0,drives:0});
  assert.equal(mapCarStats({total_drives:2,drivers:1,average_rpm:0}).averageRPM,0);
  for (const bad of [{total_drives:1,drivers:2,average_rpm:9000},{total_drives:0,drivers:0,average_rpm:0},{total_drives:1,drivers:1,average_rpm:10001},{total_drives:1,drivers:1,average_rpm:null}]) assert.throws(()=>mapCarStats(bad));
});
