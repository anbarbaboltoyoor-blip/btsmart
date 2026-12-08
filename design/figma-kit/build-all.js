#!/usr/bin/env node
/**
 * همهٔ آرت‌بوردها را در یک فایل SVG واحد کنار هم می‌گذارد،
 * تا کاربر فقط یک فایل را داخل Figma رها کند.
 * اجرا: node design/figma-kit/build-all.js
 */
const fs = require('node:fs');
const path = require('node:path');

const DIR = path.join(__dirname, 'artboards');
const OUT = path.join(__dirname, 'all-boards.svg');

const files = [
  ['A1-login.svg', '۱) صفحهٔ ورود'],
  ['A2-sales-dashboard.svg', '۲) داشبورد فروش'],
  ['A3-orders-table.svg', '۳) کارتابل سفارش‌ها'],
  ['A4-mobile-dashboard.svg', '۴) نمای موبایل'],
  ['A5-components.svg', '۵) کتابخانهٔ کامپوننت'],
];

const TOP = 120;      // نوار عنوان
const GAP = 56;       // فاصلهٔ بین بوردها
const LABEL = 40;     // ارتفاع برچسب هر بورد
const PAD = 40;       // حاشیهٔ کناری

let y = TOP;
const groups = [];
const W = 1440;
let maxW = 0;

for (const [file, label] of files) {
  const svg = fs.readFileSync(path.join(DIR, file), 'utf8');
  const [, w, h] = svg.match(/width="(\d+)" height="(\d+)"/).map(Number);
  const body = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'));
  const inner = body.replace(/<defs>[\s\S]*?<\/defs>/, '').replace(/<title>[\s\S]*?<\/title>/, '');
  const id = file.replace('.svg', '').toLowerCase();
  maxW = Math.max(maxW, w);
  // بوردهای باریک (موبایل) وسط‌چین می‌شوند
  const x = w < 800 ? Math.round((W - w) / 2) : W - PAD - w;
  groups.push(
    `<g id="${id}" data-name="${label}">\n` +
    `<text x="${W - PAD}" y="${y - 14}" font-family="Vazirmatn, Tahoma, sans-serif" font-size="17" font-weight="700" fill="#343c48" text-anchor="start" direction="rtl">${label}</text>\n` +
    `<rect x="${x - 1}" y="${y - 1}" width="${w + 2}" height="${h + 2}" rx="20" fill="none" stroke="#d7dbe2"/>\n` +
    `<g transform="translate(${x}, ${y})">\n${inner}\n</g>\n</g>`
  );
  y += LABEL + h + GAP;
}

const H = y + 20;

const head = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" direction="rtl">
<title>کیت طراحی بابل طیور ۱.۱.۳۵ — همهٔ نماها</title>
<defs>
  <linearGradient id="railGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b40f23"/><stop offset="1" stop-color="#7d0918"/></linearGradient>
  <linearGradient id="loginBg" x1="0" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="#b40f23"/><stop offset="1" stop-color="#8d0b1b"/></linearGradient>
</defs>
<rect x="0" y="0" width="${W}" height="${H}" fill="#ffffff"/>
<text x="${W - PAD}" y="56" font-family="Vazirmatn, Tahoma, sans-serif" font-size="30" font-weight="800" fill="#171b22" text-anchor="start" direction="rtl">کیت طراحی رابط — سامانهٔ عملیات بابل طیور</text>
<text x="${W - PAD}" y="86" font-family="Vazirmatn, Tahoma, sans-serif" font-size="14" fill="#69717e" text-anchor="start" direction="rtl">نسخهٔ ۱.۱.۳۵ • قلم Vazirmatn • راست‌به‌چپ • ۱۴۴۰ / ۸۳۴ / ۳۹۰</text>
<rect x="0" y="${TOP - 26}" width="${W}" height="1" fill="#e6e8ec"/>
`;

fs.writeFileSync(OUT, head + groups.join('\n') + '\n</svg>\n', 'utf8');
console.log(`all-boards.svg  ${W}×${H}  ${(fs.statSync(OUT).size / 1024).toFixed(1)}KB  (${files.length} بورد)`);
