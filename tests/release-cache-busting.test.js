'use strict';
// قرارداد نسخه‌بندی یکپارچه: تنها یک شمارهٔ نسخه وجود دارد و کلید کش همهٔ فایل‌های
// محلی (CSS/JS) در همهٔ سندها — صفحهٔ اصلی، صفحات چاپ و قالب‌های چاپ داخل باندل —
// دقیقاً همان شماره است. دیگر هیچ پین دستیِ جداگانه‌ای نگه‌داری نمی‌شود.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const {version:APP_VERSION,pin,assertPinned,assertAllPinned}=require('./helpers/asset-pins');

test('every local stylesheet and script on both page shells uses the single version key',()=>{
 const index=read('public/index.html');
 const pinnedCount=assertAllPinned(index,'public/index.html');
 assert.equal(pinnedCount,27,'صفحهٔ اصلی باید همهٔ ۲۷ ارجاع محلی CSS/JS را پین کند');
 // فایل‌هایی که پیش‌تر پین نداشتند هم باید کلید بگیرند تا تغییرشان بلافاصله دیده شود.
 for(const asset of ['styles.css','mobile.css','responsive.css','transport-resources.css','persian-print-digits.js','signature-pad.js','connection-status.js','transport-resources.js'])
  assertPinned(index,asset,`${asset} قبال کلید کش نداشت و باید مثل بقیه با نسخهٔ ${APP_VERSION} بارگذاری شود`);
 for(const asset of ['app.js','ui2.js','admin-ui.js','dispatch-ui.js','customers-ui.js','audit-fa.js','product-excel.js','theme.css','design.css','compatibility.css','bt-table.css','warehouse-document.css','invoice-compact.css','form-layout.css','fonts.css','print-rows.css','store-document-group.js','print-frame.js','ui-polish.js'])
  assertPinned(index,asset);
 assert.match(read('lib/http.js'),/Cache-Control': entry\.file\.endsWith\('\.png'\) \? 'public, max-age=86400' : 'no-cache'/,'non-image static files must still revalidate even with a stable URL');
});

test('print shells load their own assets with the same single version key',()=>{
 const invoice=read('public/invoice-print.html');
 assertAllPinned(invoice,'public/invoice-print.html');
 assertPinned(invoice,'design.css');assertPinned(invoice,'invoice-compact.css');assertPinned(invoice,'print-rows.css');
 const service=read('public/store-service-print.html');
 assertAllPinned(service,'public/store-service-print.html');
 assertPinned(service,'store-service-print.js');assertPinned(service,'store-service-print.css');assertPinned(service,'store-document-group.js');
});

test('print templates inside the UI bundle and its source use the same key as the served stylesheets',()=>{
 // قالب چاپ داخل iframe جدا از صفحهٔ اصلی بارگذاری می‌شود؛ کلید کهنه همان‌جا
 // باعث می‌شد تغییر اندازهٔ متن سربرگ سند چاپی دیده نشود.
 for(const [label,source] of [['public/ui2.js',read('public/ui2.js')],['ui-src/ui2/05-warehouse.js',read('ui-src/ui2/05-warehouse.js')],['ui-src/ui2/08-transport-invoices.js',read('ui-src/ui2/08-transport-invoices.js')]]){
  const pinned=[...source.matchAll(/(\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:css|js))\?v=([0-9A-Za-z._-]+)/g)];
  assert.ok(pinned.length>0,`${label} باید دست‌کم یک قالب چاپ با کلید کش داشته باشد`);
  for(const [,asset,key] of pinned) assert.equal(key,APP_VERSION,`${label}: کلید کش ${asset} باید ${APP_VERSION} باشد، نه ${key}`);
 }
 const ui2=read('public/ui2.js');
 assertPinned(ui2,'warehouse-document.css');
 assertPinned(ui2,'invoice-compact.css');
 assert.doesNotMatch(ui2,/\?v=37\./,'کلید نسخهٔ قدیمی ۳۷.x نباید باقی بماند');
});

test('no stale per-file pin survives anywhere in the tree',()=>{
 const files=['public/index.html','public/invoice-print.html','public/store-service-print.html'];
 for(const file of files){
  const text=read(file);
  const keys=[...text.matchAll(/(?:href|src)="\/[^"?]+\?v=([^"]+)"/g)].map(m=>m[1]);
  for(const key of keys) assert.equal(key,APP_VERSION,`${file}: کلید کش ${key} با نسخهٔ ${APP_VERSION} یکسان نیست`);
 }
});
