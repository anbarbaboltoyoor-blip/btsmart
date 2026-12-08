// Exports the real rendered screens as vector PDFs (+PNGs) for import into Figma.
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const path = require('node:path');

const BASE = 'http://127.0.0.1:3080';
const PASS = 'Demo!2345';
const OUT = process.env.OUT || require('node:path').join(__dirname, 'captures');

const USERS = { admin: 'admin', gate: 'gate1', sales: 'sales1', warehouse: 'wh1', store: 'store1', dispatch: 'dispatch1' };
const DESKTOP = { width: 1440, height: 900 };
const TABLET = { width: 834, height: 1112 };
const MOBILE = { width: 390, height: 844 };

// role, size, cartable/page selector, extra action, file name
const screens = [
  { name: '01-login', size: DESKTOP, role: null },
  { name: '02-admin-dashboard', size: DESKTOP, role: 'admin' },
  { name: '03-sales-dashboard', size: DESKTOP, role: 'sales' },
  { name: '04-store-registered', size: DESKTOP, role: 'store', sel: '[data-cartable="registered"]' },
  { name: '05-gate-entry', size: DESKTOP, role: 'gate' },
  { name: '06-warehouse-incoming', size: DESKTOP, role: 'warehouse', sel: '[data-cartable="incoming"]' },
  { name: '07-admin-orders-history', size: DESKTOP, role: 'admin', sel: '[data-page="orders-history"]' },
  { name: '08-password-modal', size: DESKTOP, role: 'sales', act: 'pass' },
  { name: '09-notifications-popover', size: DESKTOP, role: 'sales', act: 'bell' },
  { name: '10-tablet-sales-dashboard', size: TABLET, role: 'sales' },
  { name: '11-mobile-sales-dashboard', size: MOBILE, role: 'sales' },
  { name: '12-mobile-drawer', size: MOBILE, role: 'sales', act: 'drawer' },
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage', '--font-render-hinting=none'] });
  const made = [];
  for (const s of screens) {
    const ctx = await browser.newContext({ viewport: s.size, deviceScaleFactor: 2, locale: 'fa-IR' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    if (s.role) {
      const res = await ctx.request.post(BASE + '/api/login', { data: { username: USERS[s.role] || s.role, password: PASS, replaceSession: true } });
      if (res.status() !== 200) throw new Error(`login ${s.role} → ${res.status()}`);
      await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#appView:not(.hidden)', { timeout: 15000 });
      await page.waitForTimeout(900);
      if (s.sel) { await page.click(s.sel); await page.waitForTimeout(700); }
      if (s.act === 'drawer') { await page.click('#railToggleBtn'); await page.waitForTimeout(600); }
      if (s.act === 'pass') { await page.evaluate(() => document.querySelector('.header-pass')?.click()); await page.waitForSelector('#passwordModal:not(.hidden), #modal:not(.hidden)', { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(600); }
      if (s.act === 'bell') { await page.evaluate(() => document.querySelector('#bell')?.click()); await page.waitForTimeout(700); }
    }
    await page.emulateMedia({ media: 'screen' });
    const w = `${s.size.width}px`, h = `${s.size.height}px`;
    const pdf = path.join(OUT, s.name + '.pdf');
    await page.pdf({ path: pdf, width: w, height: h, printBackground: true, pageRanges: '1', margin: { top: 0, right: 0, bottom: 0, left: 0 }, preferCSSPageSize: false });
    const png = path.join(OUT, 'preview', s.name + '.png');
    fs.mkdirSync(path.dirname(png), { recursive: true });
    await page.screenshot({ path: png, animations: 'disabled' });
    made.push(`${s.name}  ${(fs.statSync(pdf).size / 1024).toFixed(0)}KB`);
    await ctx.close();
  }
  console.log(made.join('\n'));
  await browser.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
