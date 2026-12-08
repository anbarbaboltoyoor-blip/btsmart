'use strict';
// قرارداد نسخه‌بندی یکپارچه برای تست‌ها:
// هر ارجاع محلی CSS/JS باید کلید کش برابر شمارهٔ نسخهٔ جاری (RELEASE_VERSION.txt) داشته باشد.
// هیچ تستی نباید شمارهٔ نسخه را دستی تکرار کند؛ منبع همه، همین ماژول است.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..', '..');
const version = fs.readFileSync(path.join(root, 'RELEASE_VERSION.txt'), 'utf8').trim();

function pin(asset) {
  return `/${asset}?v=${version}`;
}

function assertPinned(html, asset, message) {
  assert.ok(String(html).includes(pin(asset)), message || `${asset} باید با کلید کش نسخهٔ ${version} بارگذاری شود (${pin(asset)})`);
}

// همهٔ ارجاع‌های محلی CSS/JS یک سند باید کلید کش نسخهٔ جاری داشته باشند (بدون کلید یا با کلید کهنه = خطا).
function assertAllPinned(html, label = 'سند') {
  const refs = [...String(html).matchAll(/(?:href|src)="(\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.(?:css|js))(?:\?v=([^"]*))?"/g)];
  const stale = refs
    .filter(([, , value]) => value !== version)
    .map(([, asset, value]) => `${asset} → ${value === undefined ? 'بدون کلید کش' : value}`);
  assert.deepEqual(stale, [], `${label}: کلید کش این فایل‌ها با نسخهٔ ${version} یکسان نیست: ${stale.join(' | ')}`);
  return refs.length;
}

module.exports = { version, pin, assertPinned, assertAllPinned };
