'use strict';
// گیت نسخه‌بندی یکپارچه: هر تغییری که یکی از مقصدهای نسخه را عقب بیندازد، همین‌جا
// در `npm test` شکست می‌خورد (علاوه بر job جداگانهٔ CI).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {readVersion,plan,bundleIssue}=require('../scripts/version');
const {version,assertAllPinned}=require('./helpers/asset-pins');

test('the only version source is RELEASE_VERSION.txt and every target follows it',()=>{
 assert.match(readVersion(),/^\d+\.\d+\.\d+$/,'شمارهٔ نسخه باید قالب 1.2.3 داشته باشد');
 assert.equal(version,readVersion());
 const issues=plan(version).map(issue=>`${issue.file} (${issue.why})`);
 assert.deepEqual(issues,[],'این مقصدها با شمارهٔ یکتا هم‌خوان نیستند؛ `node scripts/version.js` را اجرا کنید: '+issues.join(' , '));
 assert.equal(bundleIssue(),null,'باندل‌های public با ui-src هم‌خوان نیستند؛ `npm run build:ui` را اجرا کنید');
});

test('no second version identity is baked into the UI or the data layer',()=>{
 // هویت داخلی ۳۷.x حذف شده است: نه در صفحهٔ اصلی و نه در متای داده نباید باقی بماند.
 const index=read('public/index.html');
 assertAllPinned(index,'public/index.html');
 assert.doesNotMatch(index,/\?v=37\./,'کلید نسخهٔ ۳۷.x نباید در صفحهٔ اصلی باقی بماند');
 assert.doesNotMatch(read('lib/store.js'),/version:\s*'\d+\.\d+\.\d+'/,'متای داده باید از lib/version.js خوانده شود، نه عدد ثابت');
 assert.match(read('lib/store.js'),/appVersion\.read\(\)/);
});

test('release note and changelog entry exist for the current version',()=>{
 assert.ok(fs.existsSync(path.join(root,`RELEASE-${version}-fa.md`)),`RELEASE-${version}-fa.md لازم است`);
 assert.ok(read('CHANGELOG.md').includes(`نسخهٔ انتشار ${version}`),`مدخل «نسخهٔ انتشار ${version}» در CHANGELOG.md لازم است`);
});

test('the version script is wired into package.json and CI',()=>{
 const pkg=JSON.parse(read('package.json'));
 assert.equal(pkg.scripts['version:check'],'node scripts/version.js --check');
 assert.equal(pkg.scripts['version:sync'],'node scripts/version.js');
 const ci=read('.github/workflows/ci.yml');
 assert.ok(ci.includes('node scripts/version.js --check'),'job بک‌اند CI باید بررسی نسخه را اجرا کند');
});
