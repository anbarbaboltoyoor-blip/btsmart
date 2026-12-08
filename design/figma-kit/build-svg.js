#!/usr/bin/env node
/**
 * سازندهٔ آرت‌بوردهای قابل‌ویرایش برای فیگما.
 * خروجی‌ها SVG هستند: هر گروه یک لایه و هر متن یک لایهٔ متنی در Figma می‌شود
 * (قلم Vazirmatn در Figma موجود است، پس متن‌ها ویرایش‌پذیر می‌مانند).
 *
 * اجرا: node design/figma-kit/build-svg.js
 */
const fs = require('node:fs');
const path = require('node:path');

const OUT = path.join(__dirname, 'artboards');
fs.mkdirSync(OUT, { recursive: true });

const C = {
  brand: '#b40f23', brand600: '#9d0c1e', brand700: '#7d0918', brand50: '#fdf2f3', brand100: '#fbe3e6', brand200: '#f5c3ca',
  ink: '#171b22', ink2: '#343c48', muted: '#69717e', muted2: '#9aa1ac',
  line: '#e6e8ec', line2: '#d7dbe2', bg: '#f4f5f7', panel: '#ffffff', panel2: '#f9fafb', soft: '#eef0f3',
  green: '#0f7a4e', greenBg: '#e8f6ef', blue: '#2457a6', blueBg: '#edf3fd',
  amber: '#975f00', amberBg: '#fff4dc', purple: '#6b3fbf', purpleBg: '#f3eefc', red: '#b4232d', redBg: '#fdeef0',
  focus: '#47536b',
};
const F = 'Vazirmatn, Tahoma, sans-serif';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v) => Math.round(v * 100) / 100;

function rect(x, y, w, h, o = {}) {
  const a = [
    `x="${n(x)}"`, `y="${n(y)}"`, `width="${n(w)}"`, `height="${n(h)}"`,
    o.r !== undefined ? `rx="${o.r}"` : '',
    `fill="${o.fill || C.panel}"`,
    o.stroke ? `stroke="${o.stroke}" stroke-width="${o.sw || 1}"` : '',
    o.opacity !== undefined ? `opacity="${o.opacity}"` : '',
    o.id ? `id="${o.id}"` : '',
  ].filter(Boolean).join(' ');
  return `<rect ${a}/>`;
}
function circle(cx, cy, r, o = {}) {
  return `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${o.fill || C.panel}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 1}"` : ''}${o.opacity !== undefined ? ` opacity="${o.opacity}"` : ''}/>`;
}
function text(x, y, str, o = {}) {
  const size = o.size || 14;
  // در SVG راست‌به‌چپ، start = لبهٔ راست و end = لبهٔ چپ است.
  const align = o.align || 'right';
  const anchor = align === 'right' ? 'start' : align === 'left' ? 'end' : 'middle';
  const a = [
    `x="${n(x)}"`, `y="${n(y)}"`,
    `font-family="${F}"`, `font-size="${size}"`,
    `font-weight="${o.weight || 400}"`,
    `fill="${o.fill || C.ink}"`,
    `text-anchor="${anchor}"`,
    `direction="rtl"`,
    o.opacity !== undefined ? `opacity="${o.opacity}"` : '',
    o.id ? `id="${o.id}"` : '',
    o.ls ? `letter-spacing="${o.ls}"` : '',
  ].filter(Boolean).join(' ');
  return `<text ${a}>${esc(str)}</text>`;
}

/* آیکون‌های خطی ساده (بدون ایموجی تا در Figma هم درست بیایند) */
function icon(name, cx, cy, s, color = '#fff') {
  const h = s / 2;
  const st = `fill="none" stroke="${color}" stroke-width="${(s / 12).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"`;
  const P = {
    person: `<circle cx="${cx}" cy="${cy - h * 0.45}" r="${h * 0.36}" ${st}/><path d="M${cx - h * 0.62} ${cy + h * 0.62} q0 -${h * 0.5} ${h * 0.62} -${h * 0.5} q${h * 0.62} 0 ${h * 0.62} ${h * 0.5}" ${st}/>`,
    phone: `<path d="M${cx - h * 0.55} ${cy - h * 0.6} l${h * 0.5} 0 0 ${h * 0.5} -${h * 0.25} ${h * 0.2} q${h * 0.35} ${h * 0.6} ${h * 0.85} ${h * 0.85} l${h * 0.2} -${h * 0.25} ${h * 0.5} 0 0 ${h * 0.5} q-${h * 0.9} ${h * 0.25} -${h * 1.85} -${h * 0.7} q-${h * 0.9} -${h * 0.9} -${h * 0.7} -${h * 1.6}z" ${st}/>`,
    swap: `<path d="M${cx - h * 0.6} ${cy - h * 0.25} L${cx + h * 0.55} ${cy - h * 0.25} M${cx + h * 0.22} ${cy - h * 0.55} L${cx + h * 0.55} ${cy - h * 0.25} L${cx + h * 0.22} ${cy + h * 0.05}" ${st}/><path d="M${cx + h * 0.6} ${cy + h * 0.35} L${cx - h * 0.55} ${cy + h * 0.35} M${cx - h * 0.22} ${cy + h * 0.05} L${cx - h * 0.55} ${cy + h * 0.35} L${cx - h * 0.22} ${cy + h * 0.65}" ${st}/>`,
    store: `<path d="M${cx - h * 0.7} ${cy - h * 0.1} L${cx - h * 0.7} ${cy + h * 0.62} L${cx + h * 0.7} ${cy + h * 0.62} L${cx + h * 0.7} ${cy - h * 0.1} Z" ${st}/><path d="M${cx - h * 0.8} ${cy - h * 0.1} L${cx - h * 0.55} ${cy - h * 0.62} L${cx + h * 0.55} ${cy - h * 0.62} L${cx + h * 0.8} ${cy - h * 0.1} Z" ${st}/>`,
    receipt: `<rect x="${cx - h * 0.5}" y="${cy - h * 0.65}" width="${h}" height="${h * 1.3}" rx="${h * 0.12}" ${st}/><path d="M${cx - h * 0.25} ${cy - h * 0.28} L${cx + h * 0.25} ${cy - h * 0.28} M${cx - h * 0.25} ${cy} L${cx + h * 0.25} ${cy} M${cx - h * 0.25} ${cy + h * 0.28} L${cx + h * 0.1} ${cy + h * 0.28}" ${st}/>`,
    calendar: `<rect x="${cx - h * 0.6}" y="${cy - h * 0.5}" width="${h * 1.2}" height="${h * 1.15}" rx="${h * 0.15}" ${st}/><path d="M${cx - h * 0.6} ${cy - h * 0.1} L${cx + h * 0.6} ${cy - h * 0.1} M${cx - h * 0.28} ${cy - h * 0.72} L${cx - h * 0.28} ${cy - h * 0.42} M${cx + h * 0.28} ${cy - h * 0.72} L${cx + h * 0.28} ${cy - h * 0.42}" ${st}/>`,
    box: `<path d="M${cx} ${cy - h * 0.62} L${cx + h * 0.68} ${cy - h * 0.25} L${cx + h * 0.68} ${cy + h * 0.3} L${cx} ${cy + h * 0.68} L${cx - h * 0.68} ${cy + h * 0.3} L${cx - h * 0.68} ${cy - h * 0.25} Z" ${st}/><path d="M${cx - h * 0.68} ${cy - h * 0.25} L${cx} ${cy + h * 0.12} L${cx + h * 0.68} ${cy - h * 0.25} M${cx} ${cy + h * 0.12} L${cx} ${cy + h * 0.68}" ${st}/>`,
    menu: `<path d="M${cx - h * 0.6} ${cy - h * 0.4} L${cx + h * 0.6} ${cy - h * 0.4} M${cx - h * 0.6} ${cy} L${cx + h * 0.6} ${cy} M${cx - h * 0.6} ${cy + h * 0.4} L${cx + h * 0.6} ${cy + h * 0.4}" ${st}/>`,
    lock: `<rect x="${cx - h * 0.55}" y="${cy - h * 0.05}" width="${h * 1.1}" height="${h * 0.8}" rx="${h * 0.18}" ${st}/><path d="M${cx - h * 0.32} ${cy - h * 0.05} L${cx - h * 0.32} ${cy - h * 0.42} q${h * 0.32} -${h * 0.42} ${h * 0.64} 0 L${cx + h * 0.32} ${cy - h * 0.05}" ${st}/>`,
    bell: `<path d="M${cx - h * 0.55} ${cy + h * 0.25} q${h * 0.2} -${h * 0.2} ${h * 0.2} -${h * 0.45} q0 -${h * 0.6} ${h * 0.35} -${h * 0.6} q${h * 0.35} 0 ${h * 0.35} ${h * 0.6} q0 ${h * 0.25} ${h * 0.2} ${h * 0.45}z" ${st}/><path d="M${cx - h * 0.18} ${cy + h * 0.5} q${h * 0.18} ${h * 0.25} ${h * 0.36} 0" ${st}/>`,
    user: `<circle cx="${cx}" cy="${cy - h * 0.35}" r="${h * 0.32}" ${st}/><path d="M${cx - h * 0.6} ${cy + h * 0.62} q0 -${h * 0.55} ${h * 0.6} -${h * 0.55} q${h * 0.6} 0 ${h * 0.6} ${h * 0.55}" ${st}/>`,
  };
  return `<g>${P[name] || ''}</g>`;
}

const g = (id, children, note) => `<g id="${id}"${note ? ` data-name="${esc(note)}"` : ''}>\n${children.filter(Boolean).join('\n')}\n</g>`;

function doc(w, h, body, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" direction="rtl">
<title>${esc(title)}</title>
<defs>
  <linearGradient id="railGrad" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#b40f23"/><stop offset="1" stop-color="#7d0918"/>
  </linearGradient>
  <linearGradient id="loginBg" x1="0" y1="0" x2="0.6" y2="1">
    <stop offset="0" stop-color="#b40f23"/><stop offset="1" stop-color="#8d0b1b"/>
  </linearGradient>
</defs>
${body}
</svg>`;
}
function write(name, w, h, body, title) {
  const file = path.join(OUT, name + '.svg');
  fs.writeFileSync(file, doc(w, h, body, title), 'utf8');
  console.log(`${name}.svg  ${w}×${h}  ${(fs.statSync(file).size / 1024).toFixed(1)}KB`);
}

/* ---------- قطعات مشترک ---------- */
const NAV = ['داشبورد', 'حضوری', 'غیرحضوری', 'فروشگاه', 'تسویه', 'پخش', 'در جریان', 'سفارش آتی', 'سوابق', 'مشتریان', 'محصولات', 'گزارش'];

function rail(x, w, h, active = 0, role = 'فروش') {
  const cx = x + w / 2;
  const parts = [rect(x, 0, w, h, { fill: 'url(#railGrad)' })];
  // نشان برند
  parts.push(g('rail-brand', [
    circle(cx, 54, 30, { fill: C.panel, opacity: 0.14 }),
    circle(cx, 54, 26, { fill: C.panel }),
    text(cx, 65, 'ب', { size: 30, weight: 800, fill: C.brand, align: 'center' }),
    text(cx, 106, 'بابل طیور', { size: 16, weight: 700, fill: '#fff', align: 'center' }),
    text(cx, 126, 'سامانهٔ یکپارچهٔ عملیات', { size: 11.5, fill: '#fff', align: 'center', opacity: 0.8 }),
  ], 'نشان و نام برند'));
  // کارت تاریخ
  parts.push(g('rail-datetime', [
    rect(x + 20, 146, w - 40, 62, { r: 14, fill: '#ffffff', opacity: 0.13 }),
    text(x + w - 34, 172, 'سه‌شنبه', { size: 12.5, fill: '#fff', opacity: 0.85 }),
    text(x + w - 34, 196, '۱۴۰۵/۰۹/۱۷', { size: 12.5, fill: '#fff', opacity: 0.85 }),
    text(x + 34, 186, '۰۸:۳۹', { size: 26, weight: 700, fill: '#fff', align: 'left' }),
  ], 'ساعت و تاریخ شمسی'));
  // منو
  const NAVICON = ['store', 'user', 'phone', 'store', 'receipt', 'box', 'swap', 'calendar', 'calendar', 'user', 'box', 'receipt'];
  const items = NAV.map((label, i) => {
    const y = 232 + i * 44;
    const on = i === active;
    const right = x + w - 16;
    return g('nav-' + i, [
      on ? rect(x + 12, y, w - 24, 38, { r: 12, fill: C.panel }) : null,
      rect(x + w - 36, y + 7, 24, 24, { r: 8, fill: on ? C.brand50 : '#ffffff', opacity: on ? 1 : 0.14 }),
      icon(NAVICON[i], x + w - 24, y + 19, 14, on ? C.brand : '#ffffff'),
      text(x + w - 48, y + 25, label, { size: 13.5, weight: on ? 700 : 500, fill: on ? C.brand : '#ffffff', opacity: on ? 1 : 0.92 }),
      !on ? text(right, y + 25, '', { size: 13 }) : null,
    ], 'منو — ' + label);
  });
  parts.push(g('rail-nav', [text(x + w - 34, 220, role, { size: 11.5, fill: '#fff', opacity: 0.65 })].concat(items), 'منوی ناوبری'));
  parts.push(g('rail-art', [
    circle(x + w * 0.45, h - 40, 120, { fill: '#fff', opacity: 0.05 }),
    circle(x + w * 0.45, h - 40, 78, { fill: '#fff', opacity: 0.05 }),
  ], 'بافت تزئینی'));
  return parts;
}

function header(w, title, sub) {
  return g('header', [
    rect(0, 0, w, 72, { fill: C.panel }),
    rect(0, 71, w, 1, { fill: C.line }),
    rect(w - 4, 16, 4, 40, { r: 2, fill: C.brand }),
    text(w - 24, 40, title, { size: 21, weight: 700, fill: C.ink }),
    text(w - 24, 60, sub, { size: 12.5, fill: C.muted }),
    // دکمه‌های سمت چپ
    g('header-actions', [
      rect(22, 18, 96, 36, { r: 12, fill: C.panel, stroke: C.line2 }),
      text(88, 41, 'خروج', { size: 12.5, weight: 600, fill: C.ink2 }),
      circle(148, 36, 18, { fill: C.panel2, stroke: C.line2 }),
      icon('lock', 148, 36, 18, C.ink2),
      circle(192, 36, 18, { fill: C.panel2, stroke: C.line2 }),
      icon('bell', 192, 36, 18, C.ink2),
      circle(203, 22, 9, { fill: C.brand }),
      text(203, 26, '۱', { size: 11, weight: 700, fill: '#fff', align: 'center' }),
    ], 'ابزارهای سرصفحه'),
  ], 'سرصفحه');
}

function card(x, y, w, h, o) {
  const right = x + w - 16;
  const trackW = w - 32;
  const fillW = trackW * o.pct;
  return g('card-' + o.key, [
    rect(x, y, w, h, { r: 16, fill: C.panel, stroke: C.line }),
    rect(x + 12, y + 12, 32, 28, { r: 8, fill: o.tint }),
    text(x + 28, y + 32, o.num, { size: 11.5, weight: 700, fill: o.color, align: 'center' }),
    rect(right - 56, y + 12, 56, 56, { r: 16, fill: o.color }),
    icon(o.icon, right - 28, y + 40, 26),
    text(right, y + 104, o.title, { size: 15.5, weight: 700, fill: C.ink2 }),
    text(right, y + 150, o.value, { size: o.valueSize || 26, weight: 700, fill: C.ink }),
    rect(x + 16, y + 174, trackW, 6, { r: 3, fill: C.soft }),
    rect(right - fillW, y + 174, fillW, 6, { r: 3, fill: o.color }),
    circle(right - 3, y + 177, 5, { fill: o.color }),
    text(right, y + 206, o.cta, { size: 13, weight: 600, fill: o.color }),
    text(x + 20, y + 206, '←', { size: 14, weight: 700, fill: o.color, align: 'center' }),
  ], 'کارت ' + o.title);
}

function pill(x, y, label, color, bg) {
  const w = Math.max(64, label.length * 6.4 + 24);
  return g('pill-' + label, [
    rect(x - w, y, w, 24, { r: 12, fill: bg }),
    text(x - 12, y + 16.5, label, { size: 11.5, weight: 600, fill: color }),
  ], 'پیل وضعیت — ' + label);
}

/* ---------- ۱) ورود ---------- */
{
  const W = 1440, H = 900;
  const body = [
    rect(0, 0, W, H, { fill: 'url(#loginBg)' }),
    circle(120, 120, 210, { fill: '#fff', opacity: 0.04 }),
    circle(1290, 470, 190, { fill: '#fff', opacity: 0.05 }),
    circle(300, 840, 150, { fill: '#fff', opacity: 0.04 }),
    g('brand-block', [
      circle(W / 2, 98, 44, { fill: C.panel }),
      circle(W / 2, 98, 36, { fill: C.brand }),
      text(W / 2, 110, 'ب', { size: 38, weight: 800, fill: '#fff', align: 'center' }),
      text(W / 2, 186, 'کشتارگاه صنعتی بابل طیور', { size: 21, weight: 700, fill: '#fff', align: 'center' }),
      rect(W / 2 - 100, 208, 200, 30, { r: 15, fill: '#ffffff', opacity: 0.16 }),
      text(W / 2 - 10, 228, 'سامانهٔ یکپارچهٔ عملیات', { size: 12, fill: '#fff', align: 'center' }),
      circle(W / 2 + 82, 223, 4, { fill: '#3ddc97' }),
    ], 'نشان و عنوان'),
    g('login-card', [
      rect(506, 296, 428, 400, { r: 20, fill: '#ffffff', opacity: 0.13, stroke: '#ffffff' }),
      text(910, 344, 'خوش آمدید', { size: 26, weight: 700, fill: '#fff' }),
      text(910, 374, 'برای ورود، حساب کاربری واحد خود را وارد کنید.', { size: 12.5, fill: '#fff', opacity: 0.9 }),
      text(910, 424, 'نام کاربری', { size: 12.5, weight: 600, fill: '#fff' }),
      rect(534, 436, 372, 50, { r: 12, fill: C.panel }),
      icon('user', 880, 461, 17, C.muted2),
      text(858, 467, 'نام کاربری', { size: 13, fill: C.muted2 }),
      text(910, 506, 'رمز عبور', { size: 12.5, weight: 600, fill: '#fff' }),
      rect(534, 518, 372, 50, { r: 12, fill: C.panel }),
      icon('lock', 880, 543, 17, C.muted2),
      text(856, 549, 'رمز عبور', { size: 13, fill: C.muted2 }),
      icon('lock', 560, 543, 15, C.brand600),
      rect(534, 602, 372, 50, { r: 12, fill: C.panel }),
      text(736, 634, 'ورود', { size: 15.5, weight: 700, fill: C.brand, align: 'center' }),
      text(694, 634, '←', { size: 15, weight: 700, fill: C.brand, align: 'center' }),
    ], 'کارت ورود'),
    g('login-footer', [
      rect(W / 2 - 150, 846, 300, 32, { r: 16, fill: '#ffffff', opacity: 0.14 }),
      text(W / 2, 866, 'تهیه شده توسط واحد انفورماتیک بابل طیور • نسخهٔ ۱.۱.۳۵', { size: 12, fill: '#fff', align: 'center' }),
    ], 'پانویس نسخه'),
  ];
  write('A1-login', W, H, body.join('\n'), 'ورود — ۱۴۴۰×۹۰۰');
}

/* ---------- ۲) داشبورد فروش ---------- */
{
  const W = 1440, H = 900, RAIL = 240;
  const contentW = W - RAIL;
  const cards = [
    { key: 'onsite', num: '۰۱', title: 'ورودی حضوری', value: '۰', pct: 0.18, color: C.brand, tint: C.brand50, icon: 'person', cta: 'مشاهدهٔ ورودی حضوری' },
    { key: 'remote', num: '۰۲', title: 'سفارش غیرحضوری', value: '۰', pct: 0.22, color: C.blue, tint: C.blueBg, icon: 'phone', cta: 'مشاهدهٔ سفارش غیرحضوری' },
    { key: 'progress', num: '۰۳', title: 'در جریان', value: '۲', pct: 0.55, color: C.amber, tint: C.amberBg, icon: 'swap', cta: 'مشاهدهٔ در جریان' },
    { key: 'stores', num: '۰۴', title: 'فروشگاه‌ها', value: '۱', pct: 0.42, color: C.brand, tint: C.brand50, icon: 'store', cta: 'مشاهدهٔ فروشگاه‌ها' },
    { key: 'ready', num: '۰۵', title: 'آمادهٔ تسویه', value: '۱', pct: 0.4, color: C.green, tint: C.greenBg, icon: 'receipt', cta: 'مشاهدهٔ آمادهٔ تسویه' },
    { key: 'today', num: '۰۶', title: 'روزهای آتی', value: '۱', pct: 0.3, color: C.blue, tint: C.blueBg, icon: 'calendar', cta: 'مشاهدهٔ روزهای آتی' },
    { key: 'sales', num: '۰۷', title: 'فروش روز', value: '۱۷٬۶۷۰٬۰۰۰ ریال', valueSize: 21, pct: 0.62, color: C.green, tint: C.greenBg, icon: 'receipt', cta: 'تفکیک محصولات' },
    { key: 'order', num: '۰۸', title: 'سفارش روز', value: '۲۹۱ کیلوگرم', valueSize: 21, pct: 0.48, color: C.blue, tint: C.blueBg, icon: 'box', cta: 'تفکیک محصولات' },
  ];
  const cw = 268, ch = 224, gap = 20;
  const startRight = contentW - 24;
  const parts = [
    rect(0, 0, W, H, { fill: C.bg }),
    ...rail(contentW, RAIL, H, 0, 'فروش'),
    header(contentW, 'داشبورد فروش', 'نمای خلاصهٔ کارتابل فروش'),
    g('cards', cards.map((c, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = startRight - (col + 1) * cw - col * gap;
      const y = 104 + row * (ch + gap);
      return card(x, y, cw, ch, c);
    }), 'شبکهٔ کارت‌های داشبورد'),
  ];
  write('A2-sales-dashboard', W, H, parts.join('\n'), 'داشبورد فروش — ۱۴۴۰×۹۰۰');
}

/* ---------- ۳) جدول سفارش‌ها ---------- */
{
  const W = 1440, H = 900, RAIL = 240;
  const contentW = W - RAIL;
  const rows = [
    ['۱۰۲۴', 'فروشگاه امید', 'حضوری', '۱۷٬۶۷۰٬۰۰۰', 'در جریان', C.blue, C.blueBg],
    ['۱۰۲۳', 'فروشگاه نور', 'غیرحضوری', '۹٬۲۴۰٬۰۰۰', 'در انتظار', C.amber, C.amberBg],
    ['۱۰۲۲', 'پخش مرکزی', 'غلط‌گیر', '۴٬۵۰۰٬۰۰۰', 'تحویل شد', C.green, C.greenBg],
    ['۱۰۲۱', 'فروشگاه آفتاب', 'حضوری', '۱۲٬۳۰۰٬۰۰۰', 'ارجاع‌شده', C.purple, C.purpleBg],
    ['۱۰۲۰', 'فروشگاه پارس', 'غیرحضوری', '۸٬۹۰۰٬۰۰۰', 'لغو شد', C.red, C.redBg],
    ['۱۰۱۹', 'فروشگاه امید', 'حضوری', '۱۵٬۲۵۰٬۰۰۰', 'تحویل شد', C.green, C.greenBg],
  ];
  const tableRight = contentW - 24, tableW = contentW - 48;
  const cols = { id: tableRight - 12, customer: tableRight - 150, type: tableRight - 340, amount: tableRight - 480, status: tableRight - 700, act: 40 };
  const headerRow = g('table-head', [
    rect(tableRight - tableW, 268, tableW, 44, { r: 12, fill: C.panel2, stroke: C.line }),
    text(cols.id, 296, 'شماره', { size: 11.5, weight: 600, fill: C.ink2 }),
    text(cols.customer, 296, 'مشتری', { size: 11.5, weight: 600, fill: C.ink2 }),
    text(cols.type, 296, 'نوع', { size: 11.5, weight: 600, fill: C.ink2 }),
    text(cols.amount, 296, 'مبلغ (ریال)', { size: 11.5, weight: 600, fill: C.ink2 }),
    text(cols.status, 296, 'وضعیت', { size: 11.5, weight: 600, fill: C.ink2 }),
    text(tableRight - tableW + 24, 296, 'عملیات', { size: 11.5, weight: 600, fill: C.ink2, align: 'left' }),
  ], 'سرستون جدول');
  const bodyRows = rows.map((r, i) => {
    const y = 312 + i * 56;
    return g('row-' + r[0], [
      rect(tableRight - tableW, y, tableW, 56, { fill: i % 2 ? C.panel2 : C.panel }),
      rect(tableRight - tableW, y + 55, tableW, 1, { fill: C.line }),
      text(cols.id, y + 34, r[0], { size: 13, weight: 600, fill: C.ink }),
      text(cols.customer, y + 34, r[1], { size: 13, fill: C.ink2 }),
      text(cols.type, y + 34, r[2], { size: 13, fill: C.muted }),
      text(cols.amount, y + 34, r[3], { size: 13, weight: 600, fill: C.ink }),
      pill(cols.status - 4, y + 16, r[4], r[5], r[6]),
      rect(tableRight - tableW + 16, y + 16, 64, 26, { r: 8, fill: C.panel, stroke: C.line2 }),
      text(tableRight - tableW + 48, y + 34, 'جزئیات', { size: 11.5, fill: C.ink2, align: 'center' }),
    ], 'سطر سفارش ' + r[0]);
  });
  const parts = [
    rect(0, 0, W, H, { fill: C.bg }),
    ...rail(contentW, RAIL, H, 0, 'فروش'),
    header(contentW, 'سفارش‌های ثبت‌شده', 'کارتابل فروش • پیگیری سفارش‌های فروشگاه‌ها'),
    g('toolbar', [
      rect(tableRight - tableW, 104, tableW, 60, { r: 16, fill: C.panel, stroke: C.line }),
      rect(824, 120, 336, 40, { r: 12, fill: C.soft }),
      text(1144, 145, 'جست‌وجوی مشتری، شمارهٔ سفارش…', { size: 12.5, fill: C.muted2 }),
      rect(658, 120, 150, 40, { r: 12, fill: C.panel, stroke: C.line2 }),
      text(792, 145, 'همهٔ وضعیت‌ها', { size: 12.5, fill: C.ink2 }),
      rect(492, 120, 150, 40, { r: 12, fill: C.panel, stroke: C.line2 }),
      text(626, 145, 'همهٔ انواع', { size: 12.5, fill: C.ink2 }),
      rect(40, 120, 132, 40, { r: 12, fill: C.brand }),
      text(106, 145, 'خروجی اکسل', { size: 12.5, weight: 600, fill: '#fff', align: 'center' }),
    ], 'نوار ابزار و جست‌وجو'),
    headerRow,
    g('table-body', bodyRows, 'سطرهای جدول'),
    g('table-footer', [
      rect(tableRight - tableW, 664, tableW, 44, { r: 12, fill: C.panel2, stroke: C.line }),
      text(tableRight - 12, 692, '۶ سفارش • جمع مبلغ: ۶۸٬۸۶۰٬۰۰۰ ریال', { size: 12.5, fill: C.ink2 }),
    ], 'پانویس جدول'),
  ];
  write('A3-orders-table', W, H, parts.join('\n'), 'جدول سفارش‌ها — ۱۴۴۰×۹۰۰');
}

/* ---------- ۴) موبایل ---------- */
{
  const W = 390, H = 844;
  const parts = [
    rect(0, 0, W, H, { fill: C.bg }),
    g('mobile-header', [
      rect(0, 0, W, 64, { fill: C.panel }),
      rect(0, 63, W, 1, { fill: C.line }),
      rect(W - 56, 14, 40, 40, { r: 12, fill: C.panel, stroke: C.line2 }),
      icon('menu', W - 36, 34, 20, C.ink2),
      text(W - 76, 33, 'داشبورد فروش', { size: 15.5, weight: 700 }),
      text(W - 76, 51, 'کارشناس فروش', { size: 11.5, fill: C.muted }),
      circle(54, 34, 20, { fill: C.panel2, stroke: C.line2 }),
      icon('bell', 54, 34, 20, C.ink2),
      circle(65, 20, 9, { fill: C.brand }),
      text(65, 24, '۱', { size: 11, weight: 700, fill: '#fff', align: 'center' }),
      circle(102, 34, 20, { fill: C.panel2, stroke: C.line2 }),
      icon('lock', 102, 34, 20, C.ink2),
    ], 'سرصفحهٔ موبایل'),
  ];
  const cw = W - 24, ch = 224;
  const cards = [
    { key: 'm-onsite', num: '۰۱', title: 'ورودی حضوری', value: '۰', pct: 0.18, color: C.brand, tint: C.brand50, icon: 'person', cta: 'مشاهدهٔ ورودی حضوری' },
    { key: 'm-progress', num: '۰۳', title: 'در جریان', value: '۲', pct: 0.55, color: C.amber, tint: C.amberBg, icon: 'swap', cta: 'مشاهدهٔ در جریان' },
    { key: 'm-sales', num: '۰۷', title: 'فروش روز', value: '۱۷٬۶۷۰٬۰۰۰ ریال', valueSize: 18, pct: 0.62, color: C.green, tint: C.greenBg, icon: 'receipt', cta: 'تفکیک محصولات' },
  ];
  parts.push(g('mobile-cards', cards.map((c, i) => card(W - 12 - cw, 84 + i * (ch + 16), cw, ch, c)), 'کارت‌های موبایل'));
  write('A4-mobile-dashboard', W, H, parts.join('\n'), 'داشبورد موبایل — ۳۹۰×۸۴۴');
}

/* ---------- ۵) کتابخانهٔ کامپوننت ---------- */
{
  const W = 1440, H = 1120;
  const right = W - 48;
  const parts = [
    rect(0, 0, W, H, { fill: C.bg }),
    g('title', [
      text(right, 72, 'کتابخانهٔ کامپوننت — بابل طیور ۱.۱.۳۵', { size: 26, weight: 700 }),
      text(right, 100, 'دکمه‌ها، فیلدها، پیل‌های وضعیت، نشان‌ها، سطر جدول، حالت خالی و اعلان', { size: 12.5, fill: C.muted }),
    ], 'عنوان'),
  ];

  const section = (y, label) => g('section-' + label, [
    rect(24, y, W - 48, 1, { fill: C.line }),
    text(right, y - 12, label, { size: 17, weight: 700 }),
  ], 'بخش ' + label);

  // دکمه‌ها
  parts.push(section(160, 'دکمه‌ها'));
  const btns = [
    ['ثبت سفارش', C.brand, '#fff', 0, null],
    ['انصراف', C.panel, C.ink2, 1, C.line2],
    ['لغو سفارش', C.redBg, C.red, 1, '#f6cdd3'],
    ['در حال ذخیره…', C.soft, C.muted2, 0, null],
  ];
  let bx = right;
  btns.forEach(([label, bg, fg, stroke, strokeColor], i) => {
    const w = 150;
    bx -= w + 16;
    parts.push(g('btn-' + i, [
      rect(bx, 182, w, 46, { r: 12, fill: bg, stroke: strokeColor || undefined }),
      text(bx + w / 2, 211, label, { size: 13.5, weight: 600, fill: fg, align: 'center' }),
    ], 'دکمه — ' + label));
  });

  // فیلدها
  parts.push(section(300, 'فیلدهای ورودی'));
  const fields = [
    ['نام فروشگاه', 'فروشگاه امید', null, null],
    ['مبلغ (ریال)', '۱۷٬۶۷۰٬۰۰۰', C.focus, 'حالت فوکوس — حلقهٔ خاکستری‌آبی'],
    ['شمارهٔ پلاک', '۱۲ ب ۳۴۵', C.red, 'حالت خطا'],
    ['نام مشتری', 'غیرفعال', C.line2, null],
  ];
  let fx = right;
  fields.forEach(([label, value, ring, note], i) => {
    const w = 300;
    fx -= w + 24;
    parts.push(g('field-' + i, [
      text(fx + w, 346, label, { size: 12.5, weight: 600, fill: C.muted }),
      rect(fx, 356, w, 48, { r: 12, fill: C.panel, stroke: ring || C.line2, sw: ring === C.focus ? 2 : 1 }),
      text(fx + w - 16, 386, value, { size: 13, fill: i === 3 ? C.muted2 : C.ink }),
      note ? text(fx + w, 424, note, { size: 11.5, fill: ring === C.red ? C.red : C.muted }) : null,
    ], 'فیلد — ' + label));
  });

  // پیل‌ها
  parts.push(section(480, 'پیل‌های وضعیت'));
  const pills = [
    ['تحویل شد', C.green, C.greenBg], ['در جریان', C.blue, C.blueBg], ['در انتظار', C.amber, C.amberBg],
    ['ارجاع‌شده', C.purple, C.purpleBg], ['لغو شد', C.red, C.redBg], ['پیش‌نویس', C.muted, C.soft],
  ];
  let px = right;
  pills.forEach(([label, c, bg]) => {
    const w = label.length * 7 + 28;
    px -= w + 14;
    parts.push(g('pill-lib-' + label, [
      rect(px, 500, w, 26, { r: 13, fill: bg }),
      text(px + w / 2, 518, label, { size: 11.5, weight: 600, fill: c, align: 'center' }),
    ], 'پیل — ' + label));
  });

  // نشان‌ها
  parts.push(section(590, 'نشان و شمارنده'));
  parts.push(g('badges', [
    rect(right - 32, 610, 32, 28, { r: 8, fill: C.brand50 }),
    text(right - 16, 630, '۰۱', { size: 11.5, weight: 700, fill: C.brand, align: 'center' }),
    circle(right - 80, 624, 11, { fill: C.brand }),
    text(right - 80, 628, '۳', { size: 11, weight: 700, fill: '#fff', align: 'center' }),
    rect(right - 200, 610, 96, 28, { r: 14, fill: C.greenBg }),
    text(right - 152, 629, '۰ فعال', { size: 11.5, weight: 600, fill: C.green, align: 'center' }),
  ], 'نشان‌ها'));

  // سطر جدول
  parts.push(section(700, 'سطر جدول و کارت'));
  parts.push(g('sample-row', [
    rect(44, 726, W - 92, 56, { r: 12, fill: C.panel, stroke: C.line }),
    text(right - 60, 760, '۱۰۲۴', { size: 13, weight: 600 }),
    text(right - 200, 760, 'فروشگاه امید', { size: 13, fill: C.ink2 }),
    text(right - 360, 760, 'حضوری', { size: 13, fill: C.muted }),
    text(right - 520, 760, '۱۷٬۶۷۰٬۰۰۰', { size: 13, weight: 600 }),
    pill(right - 700, 741, 'در جریان', C.blue, C.blueBg),
    rect(76, 741, 72, 26, { r: 8, fill: C.panel, stroke: C.line2 }),
    text(112, 759, 'جزئیات', { size: 11.5, fill: C.ink2, align: 'center' }),
  ], 'سطر نمونهٔ جدول'));

  // حالت خالی + اعلان
  parts.push(section(830, 'حالت خالی و اعلان'));
  parts.push(g('empty-state', [
    rect(44, 856, 620, 176, { r: 16, fill: C.panel, stroke: C.line }),
    circle(354, 912, 26, { fill: C.soft }),
    icon('receipt', 354, 912, 26, C.muted),
    text(354, 966, 'یک سفارش را از فهرست انتخاب کنید', { size: 15.5, weight: 700, align: 'center' }),
    text(354, 992, 'جزئیات سفارش، اقلام و روند تحویل این‌جا نمایش داده می‌شود.', { size: 12.5, fill: C.muted, align: 'center' }),
  ], 'حالت خالی پنل'));
  parts.push(g('notification-item', [
    rect(700, 856, W - 748, 84, { r: 14, fill: C.panel, stroke: C.line }),
    rect(724, 872, 52, 52, { r: 14, fill: C.amberBg }),
    text(750, 906, '!', { size: 22, weight: 700, fill: C.amber, align: 'center' }),
    circle(750, 894, 0, { fill: C.amberBg }),
    text(W - 96, 890, 'سفارش جدید فروشگاه نور', { size: 14, weight: 600 }),
    text(W - 96, 912, '۱۰ دقیقه پیش • کارتابل فروش', { size: 11.5, fill: C.muted }),
    text(W - 96, 934, 'مشاهدهٔ سفارش ←', { size: 12, weight: 600, fill: C.brand }),
  ], 'آیتم اعلان'));

  parts.push(g('tokens-note', [
    rect(44, 1048, W - 88, 44, { r: 12, fill: C.panel2, stroke: C.line2 }),
    text(right - 16, 1076, 'قاعده‌ها: RTL کامل • بدون سرریز افقی • هدف لمسی ۴۴px (موبایل) و ۴۰px (تبلت) • ارقام فارسی • کنتراست حداقل ۴٫۵:۱', { size: 12, fill: C.muted }),
  ], 'یادداشت قاعده‌ها'));

  write('A5-components', W, H, parts.join('\n'), 'کتابخانهٔ کامپوننت — ۱۴۴۰×۱۱۲۰');
}
