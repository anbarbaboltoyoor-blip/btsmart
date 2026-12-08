#!/usr/bin/env node
'use strict';
// ---------------------------------------------------------------------------
// نسخه‌بندی یکپارچه: تنها منبع شمارهٔ نسخه، فایل RELEASE_VERSION.txt است.
//
//   node scripts/version.js                 همهٔ مقصدها را از همان یک شماره همگام می‌کند
//   node scripts/version.js --check         فقط بررسی می‌کند (گیت CI؛ اختلاف = خطا)
//   node scripts/version.js --bump patch    شماره را بالا می‌برد (patch|minor|major) و همگام می‌کند
//
// مقصدهای تولیدشده:
//   VERSION.txt (آینه) • package.json • meta داده (از lib/version.js)
//   public/index.html + صفحات چاپ (برچسب نسخه و کلید کش ?v= همهٔ فایل‌های محلی)
//   کلیدهای کش داخل قالب‌های چاپ در ui-src • باندل‌های public/app.js و public/ui2.js
//   عنوان نصب‌کننده و فایل BabolToyor-Setup.cmd (بازتولید بایت‌به‌بایت)
//   نام بسته‌ها در راهنماها و مستند استقرار و README
// ---------------------------------------------------------------------------
const fs = require('node:fs');
const path = require('node:path');
const { build: buildInstaller } = require('../windows-installer/build-single-file');
const { build: buildUi } = require('./build-ui');

const ROOT = path.join(__dirname, '..');
const VERSION_FILE = path.join(ROOT, 'RELEASE_VERSION.txt');
const SEMVER = /^\d+\.\d+\.\d+$/;

const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function readVersion() {
  const version = fs.readFileSync(VERSION_FILE, 'utf8').trim();
  if (!SEMVER.test(version)) throw new Error(`RELEASE_VERSION.txt نامعتبر است: «${version}» — قالب درست مانند 1.1.36`);
  return version;
}

const faDigits = (text) => String(text).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replace(/\./g, '٫');

// همهٔ ارجاع‌های محلی CSS/JS در HTML باید کلید کش برابر نسخهٔ جاری داشته باشند.
const PIN_HTML = /((?:href|src)=")(\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:css|js))(?:\?v=[^"]*)?(")/g;
const pinAssets = (html, version) => html.replace(PIN_HTML, (_, open, file, close) => `${open}${file}?v=${version}${close}`);

// کلیدهای کشی که داخل رشته‌های قالب چاپ در ui-src نوشته شده‌اند.
const PIN_UI_SRC = /(\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:css|js))\?v=[0-9A-Za-z._-]+/g;
const pinUiSource = (source, version) => source.replace(PIN_UI_SRC, (_, file) => `${file}?v=${version}`);

const RELEASE_LABEL = /(<span id="releaseVersion"[^>]*>)[\d.]+(<\/span>)/;
// نشانگر ساخت داخل باندل رابط هم باید همان شمارهٔ یکتا باشد.
const UI_BUILD = /(window\.BT_UI_BUILD\s*=\s*')[^']*(')/;

// جملهٔ قدیمی README دربارهٔ «شمارهٔ داخلی مستقل» با توضیح نسخه‌بندی یکپارچه جایگزین می‌شود.
const OLD_README_NOTE = /شمارهٔ انتشار عمومی در `RELEASE_VERSION\.txt` است\. شمارهٔ داخلی سازگاری `[\d.]+` و پین‌های فایل‌های ظاهری مستقل از شمارهٔ انتشار عمومی هستند\./;
const README_NOTE = 'شمارهٔ نسخه تنها در `RELEASE_VERSION.txt` نگهداری می‌شود و `package.json`، `VERSION.txt`، برچسب نسخه در رابط، نام فایل‌های نصب‌کننده و کلید کش همهٔ فایل‌های محلی از همان یک عدد ساخته می‌شوند (`node scripts/version.js`).';

function readme(text, version) {
  let out = text
    .replace(/^(# سامانهٔ هوشمند بابل طیور — نسخهٔ انتشار )[^\n]+$/m, (_, head) => `${head}${faDigits(version)}`)
    .replace(/RELEASE-\d+\.\d+\.\d+-fa\.md/g, `RELEASE-${version}-fa.md`)
    .replace(/دریافت نسخهٔ \d+\.\d+\.\d+/g, `دریافت نسخهٔ ${version}`);
  if (OLD_README_NOTE.test(out)) out = out.replace(OLD_README_NOTE, README_NOTE);
  else if (out.includes('شمارهٔ نسخه تنها در `RELEASE_VERSION.txt`')) out = out.replace(/شمارهٔ نسخه تنها در `RELEASE_VERSION\.txt`[^\n]*?`node scripts\/version\.js`\)\./, README_NOTE);
  return out;
}

function deploymentGuide(text, version) {
  return text
    .replace(/(# نصب و استقرار روی Windows Server 2025 \(نسخهٔ انتشار عمومی )[\d.]+(\))/, (_, head, tail) => `${head}${version}${tail}`)
    .replace(/BabolToyor-App-[\d.]+-bootstrap\.zip/g, `BabolToyor-App-${version}-bootstrap.zip`)
    .replace(/نسخهٔ [\d.]+ در Google Drive/g, `نسخهٔ ${version} در Google Drive`);
}

function installGuide(text, version) {
  return text
    .replace(/BabolToyor-Windows-Setup-[\d.]+\.zip/g, `BabolToyor-Windows-Setup-${version}.zip`)
    .replace(/BabolToyor-Setup-[\d.]+\.cmd/g, `BabolToyor-Setup-${version}.cmd`);
}

function installerScript(text, version) {
  return text.replace(/(Babol Toyor )\d+\.\d+\.\d+( - Windows Server 2025 one-click setup)/, (_, head, tail) => `${head}${version}${tail}`);
}

// فایل‌هایی که متنشان از شمارهٔ نسخه ساخته می‌شود.
function textTargets(version) {
  const targets = [
    { file: 'VERSION.txt', why: 'آینهٔ شمارهٔ نسخه (تولیدشده)', fn: () => `${version}\n` },
    { file: 'package.json', why: 'version در package.json', fn: (s) => s.replace(/("version"\s*:\s*")[^"]*(")/, (_, head, tail) => `${head}${version}${tail}`) },
    { file: 'public/index.html', why: 'برچسب نسخه و کلید کش فایل‌های ظاهری', fn: (s) => pinAssets(s, version).replace(RELEASE_LABEL, (_, head, tail) => `${head}${version}${tail}`) },
    { file: 'public/invoice-print.html', why: 'کلید کش صفحهٔ چاپ فاکتور', fn: (s) => pinAssets(s, version) },
    { file: 'public/store-service-print.html', why: 'کلید کش صفحهٔ چاپ سرویس فروشگاه', fn: (s) => pinAssets(s, version) },
    { file: 'README.md', why: 'عنوان، یادداشت نسخه و پیوند دریافت', fn: (s) => readme(s, version) },
    { file: 'docs/deployment-windows-server-2025.md', why: 'عنوان و نام بستهٔ استقرار', fn: (s) => deploymentGuide(s, version) },
    { file: 'windows-installer/INSTALL-STEPS-fa.md', why: 'نام بسته‌های راهنمای نصب', fn: (s) => installGuide(s, version) },
    { file: 'windows-installer/INSTALL-STEPS-fa.html', why: 'نام بسته‌های راهنمای نصب (نسخهٔ چاپی)', fn: (s) => installGuide(s, version) },
    { file: 'windows-installer/Install-BabolToyor.ps1', why: 'عنوان نصب‌کننده', fn: (s) => installerScript(s, version) },
  ];
  for (const folder of ['ui-src/app', 'ui-src/ui2']) {
    for (const name of fs.readdirSync(path.join(ROOT, folder)).sort()) {
      if (!name.endsWith('.js')) continue;
      const file = `${folder}/${name}`;
      targets.push({ file, why: 'کلید کش قالب چاپ / نشانگر ساخت', fn: (s) => pinUiSource(s, version).replace(UI_BUILD, (_, head, tail) => `${head}${version}${tail}`) });
    }
  }
  return targets;
}

// فایل‌های متنی؛ خالص و بدون نوشتن.
function textIssues(version) {
  const issues = [];
  for (const target of textTargets(version)) {
    const before = read(target.file);
    const after = target.fn(before);
    if (before !== after) issues.push({ file: target.file, why: target.why, write: () => fs.writeFileSync(path.join(ROOT, target.file), after) });
  }
  return issues;
}

// فایل .cmd از PS1 ساخته می‌شود و باید بایت‌به‌بایت همان خروجی باشد.
// این بررسی باید پس از نوشتن PS1 انجام شود، وگرنه .cmd از متن کهنه ساخته می‌شود.
function cmdIssue() {
  const expected = buildInstaller({ write: false }).buffer;
  const actual = fs.readFileSync(path.join(ROOT, 'windows-installer/BabolToyor-Setup.cmd'));
  if (actual.equals(expected)) return null;
  return {
    file: 'windows-installer/BabolToyor-Setup.cmd',
    why: 'بازتولید از Install-BabolToyor.ps1',
    write: () => fs.writeFileSync(path.join(ROOT, 'windows-installer/BabolToyor-Setup.cmd'), expected),
  };
}

function plan(version) {
  const command = cmdIssue();
  return command ? [...textIssues(version), command] : textIssues(version);
}

function bundleIssue() {
  try { buildUi({ check: true }); return null; }
  catch (error) { return error.message; }
}

function ensureReleaseNotes(version) {
  const problems = [];
  const note = path.join(ROOT, `RELEASE-${version}-fa.md`);
  if (!fs.existsSync(note)) problems.push(`یادداشت نسخه پیدا نشد: RELEASE-${version}-fa.md`);
  const changelog = read('CHANGELOG.md');
  if (!changelog.includes(`نسخهٔ انتشار ${version}`)) problems.push(`مدخل CHANGELOG برای نسخهٔ ${version} نیست.`);
  return problems;
}

function report(issues, extra) {
  for (const issue of issues) console.log(`  ✗ ${issue.file} — ${issue.why}`);
  for (const problem of extra) console.log(`  ✗ ${problem}`);
}

function sync(version) {
  const issues = textIssues(version);
  for (const issue of issues) issue.write();
  // .cmd پس از به‌روزرسانی PS1 بازتولید می‌شود تا عنوانش با نسخهٔ جدید یکی باشد.
  const command = cmdIssue();
  if (command) { command.write(); issues.push(command); }
  let bundles = bundleIssue();
  if (bundles) { buildUi(); bundles = bundleIssue(); }
  const problems = ensureReleaseNotes(version).filter((p) => p.startsWith('مدخل'));
  if (issues.length || bundles) {
    console.log(`همگام‌سازی نسخهٔ ${version}:`);
    if (issues.length) report(issues, []);
    if (bundles) console.log(`  ✗ باندل‌های رابط بازسازی شدند (${bundles})`);
  } else {
    console.log(`نسخهٔ ${version} در همهٔ مقصدها یکسان است؛ تغییری لازم نبود.`);
  }
  for (const problem of problems) console.log(`  ! ${problem}`);
  return true;
}

function check(version) {
  const issues = plan(version);
  const bundle = bundleIssue();
  const problems = ensureReleaseNotes(version);
  if (!issues.length && !bundle && !problems.length) {
    console.log(`نسخه‌بندی یکپارچه سالم است: ${version} (${textTargets(version).length} فایل متنی + نصب‌کننده + باندل‌ها)`);
    return true;
  }
  console.error(`نسخه‌بندی یکپارچه ناسازگار است (${version}):`);
  report(issues, problems);
  if (bundle) console.error(`  ✗ باندل‌های رابط با ui-src هم‌خوان نیستند: ${bundle}`);
  console.error('اصلاح: node scripts/version.js');
  return false;
}

function bump(kind) {
  const current = readVersion();
  const [major, minor, patch] = current.split('.').map(Number);
  const next = kind === 'major' ? `${major + 1}.0.0` : kind === 'minor' ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
  fs.writeFileSync(VERSION_FILE, `${next}\n`);
  console.log(`نسخه: ${current} → ${next}`);
  return next;
}

function main(argv) {
  const args = argv.slice(2);
  const bumpIndex = args.indexOf('--bump');
  if (bumpIndex >= 0) {
    const kind = args[bumpIndex + 1];
    if (!['patch', 'minor', 'major'].includes(kind)) throw new Error('--bump به یکی از patch|minor|major نیاز دارد.');
    const next = bump(kind);
    sync(next);
    return;
  }
  const version = readVersion();
  if (args.includes('--check')) { if (!check(version)) process.exitCode = 1; return; }
  sync(version);
}

if (require.main === module) {
  try { main(process.argv); } catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = { readVersion, plan, check, sync, bundleIssue, pinAssets, pinUiSource };
