'use strict';
// تنها منبع شمارهٔ نسخهٔ سامانه: RELEASE_VERSION.txt
// هیچ شمارهٔ نسخهٔ دیگری در کد hardcode نمی‌شود؛ تست‌ها و اسکریپت‌ها هم از همین‌جا می‌خوانند.
const fs = require('node:fs');
const path = require('node:path');

const FILE = path.join(__dirname, '..', 'RELEASE_VERSION.txt');
const PATTERN = /^\d+\.\d+\.\d+$/;

function read() {
  const version = fs.readFileSync(FILE, 'utf8').trim();
  if (!PATTERN.test(version)) throw new Error(`RELEASE_VERSION.txt نامعتبر است: «${version}» (قالب درست: 1.2.3)`);
  return version;
}

module.exports = { read, FILE, PATTERN };
