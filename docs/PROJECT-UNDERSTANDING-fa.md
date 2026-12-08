# شناخت کامل پروژه — سامانهٔ عملیات بابل طیور

> سند مرجعِ کاری برای «اصلاح هر بخش». این سند از روی **کد واقعی** همین مخزن نوشته شده است، نه از روی مستندات قدیمی؛ هرجا مستندات با کد اختلاف داشته باشد در بخش ۱۳ صریح آمده است.
>
> مبنای بررسی: انتشار عمومی `1.1.35` — هویت داخلی `37.6.0` — ۷۵۰ فایل در گیت، ۹۴۷ تست.
> وضعیت سنجیده‌شده در این محیط: `npm test` → **۸۴۲ pass / ۰ fail / ۱۰۵ skip** (تست‌های مرورگری بدون Chromium رد می‌شوند)، `npm run check:ui` سبز، `python3 scripts/update-checksums.py --check` سبز، اجرای واقعی `node server.js` و ورود/گیت تغییررمز تست شد.

---

## ۱) پروژه چیست

سامانهٔ وب یکپارچهٔ کشتارگاه صنعتی بابل طیور برای کل چرخهٔ روزانه:

ثبت ورود در نگهبانی ← سفارش در فروش (حضوری / تلفنی / فروشگاهی) ← آماده‌سازی و توزین در انبار ← سرویس‌های ارسال و تخصیص راننده ← تحویل راننده ← تسویهٔ مالی ← کنترل خروج در نگهبانی؛ به‌همراه باسکول (PU 850)، گزارش‌ها، بکاپ، HTTPS خودکار و مدیریت کاربران/محصولات/قیمت‌ها.

| موضوع | واقعیت کد |
|---|---|
| زبان | JavaScript خالص سمت سرور (CommonJS) + HTML/CSS/JS وانیلا سمت کلاینت |
| وابستگی | **صفر** — `npm install` لازم نیست؛ SQLite داخل خود Node (`node:sqlite`) |
| Node | `package.json: engines >=22.13.0`؛ CI روی `22.22.3` |
| ورود | `server.js` — `node server.js` |
| پورت/هاست | `PORT=3080`، `HOST=0.0.0.0` |
| داده | SQLite در `DATA_DIR/baboltoyoor.db` (WAL، `synchronous=FULL`) |
| فرانت | RTL فارسی، بدون فریم‌ورک، بدون inline script (CSP سخت) |
| حجم | `lib` ۸۶ فایل/۶٫۸k خط، `lib/routes` ۳۱ فایل/۵٫۷k خط، `ui-src` ۱۹ بخش/۸٫۵k خط، ۸٫۸k خط CSS، ۳۴۳ فایل تست |

---

## ۲) اجرا، پیکربندی، ابزارها

```sh
node server.js            # اجرا
npm run dev               # اجرا با --watch
npm test                  # ۹۴۷ تست (بدون وابستگی)
npm run build:ui          # ساخت public/app.js و public/ui2.js از ui-src
npm run check:ui          # تأیید اینکه باندل‌های ساخته‌شده با سورس یکی‌اند (گیت CI)
```

**متغیرهای محیطی (`lib/config.js` + `lib/load-env.js`):**

| متغیر | پیش‌فرض | کار |
|---|---|---|
| `PORT` / `HOST` | 3080 / 0.0.0.0 | شنود |
| `DATA_DIR` | `./data` | پوشهٔ دیتابیس، قفل، تنظیمات بکاپ |
| `SQLITE_FILE` | `DATA_DIR/baboltoyoor.db` | مسیر دلخواه فایل SQL |
| `ADMIN_INITIAL_PASSWORD` | تصادفی | رمز اولیهٔ `admin` (یک‌بار در کنسول چاپ می‌شود) |
| `COOKIE_SECURE` / `TRUST_PROXY` | false | پشت HTTPS / پشت Nginx |
| `LOGIN_MAX_ATTEMPTS` | 5 (قفل ۱۵ دقیقه) | ضد Brute-force |
| `BODY_LIMIT_BYTES` | 3MB | سقف بدنه |
| `BT_TIME_ZONE` | — | منطقهٔ زمانی سرور (روز کاری ۱۷:۰۰) |
| `WEIGHBRIDGE_*` | — | توکن/شبیه‌ساز/حدها/شمارهٔ باسکول |
| `BT_ENABLE_PARTIAL_STORE_ORDER` | روشن | خاموش‌کردن «سفارش جزئی فروشگاه» |

`lib/load-env.js` فایل `.env` را **بدون eval/درون‌یابی** می‌خواند و محیط صریح بر `.env` اولویت دارد.

**ابزارهای خط فرمان (`scripts/`):** `sql-query.js` (فقط SELECT/PRAGMA/WITH/EXPLAIN)، `backup-db.js` (VACUUM INTO)، `encrypted-backup.js` (scrypt + AES-256-GCM)، `offsite-backup.js`، `restore-drill.js`، `check-service.js` (پایش + Webhook)، `migrate-integrity.js` (قیود اختیاری)، `benchmark-order-search.js`، `load-test.js`، `build-ui.js`، `update-checksums.py`، `weighbridge-bridge.js` (پل سریال به HTTP).

---

## ۳) معماری سرور — مسیر یک درخواست

```
server.js
  ├ acquireLock()            قفل تک‌نمونه‌ای DATA_DIR/.lock (PID زنده)
  ├ store.init()             open SQLite → schema → migrate(db.json) → seed(admin)
  ├ تعمیرهای یک‌باره در تراکنش: legacy-phone-business-day / store-transport.reconcileConfirmed
  ├ createHandler()          lib/http.js
  └ http.createServer(tlsManager.httpHandler(req,res,appHandler))
        └ handleApi:
           1) store.refresh()            بازخوانی از SQL اگر PRAGMA data_version تغییر کرده
           2) matchRoute(method, path)   ۲۴۸ مسیر ثبت‌شده در lib/routes/*
           3) session از کوکی sid        (auth پیش‌فرض true)
           4) mustChangePassword → ۴۰۳ به‌جز مسیرهای مجاز رمز
           5) requireRole(...)          admin همیشه مجاز (superuser)
           6) readBody()                فقط application/json + سقف ۳MB
           7) Idempotency-Key            هش متعارف بدنه + جدول idempotency (TTL ۲۴h) → replay
           8) atomicRoute → transport-transaction.request(execute)
                                         BEGIN IMMEDIATE … COMMIT  برای هر نوشتن
           9) هندلر → {status, body, headers} | stream
          10) send(): هدرهای امنیتی + no-store + requestId در خطاها
```

نکات معماری که در اصلاحات نباید شکسته شوند:

- **مسیر atomic باید همگام (sync) باشد**؛ در تراکنش SQLite نباید `await` باشد (`http.js` صریح خطا می‌دهد).
- **Idempotency** برای نوشتن‌ها با هدر کلاینت؛ تکرار با بدنهٔ متفاوت → `409 IDEMPOTENCY_CONFLICT`.
- **همهٔ خطاها** به شکل `{error, code?, requestId}` برمی‌گردند؛ خطای ۵۰۰ پیام داخلی افشا نمی‌کند.
- **فایل‌های استاتیک Allowlist** هستند (`STATIC` در `lib/http.js`)؛ هر فایل جدید در `public/` باید به این نقشه اضافه شود وگرنه ۴۰۴ می‌گیرد.

---

## ۴) مدل داده

- **۱۹ جدول موجودیتی** + `meta`، `counters`، `settings`، `schema_info` + دو جدول سرویس تجمیعی فروشگاه (`stock_service_drafts`، `stock_service_draft_members`).
  `roles, users, customers, drivers, dispatch_returns, store_transfers, store_branches, payment_devices, visits, orders, order_items, payments, notifications, products, price_list, audit, vehicles, weigh_trips, idempotency`
- هر رکورد هم ستون‌های ایندکس‌دار واقعی دارد (مثل `orders.order_no`, `orders.status`) و هم ستون `payload` (JSON کامل رکورد) → «شکل کامل داده» حفظ می‌شود و مهاجرت/بکاپ ساده است.
- **فاز ۲:** `store.refresh()` هر درخواست با `PRAGMA data_version` بررسی می‌کند آیا اتصال دیگری commit کرده است.
- **فاز ۳:** `lib/live-collections.js` نمای درون‌حافظه را Proxy می‌کند؛ `push/splice/Object.assign/...` همان لحظه `INSERT … ON CONFLICT DO UPDATE` یا `DELETE` می‌زند. `sql.save()` فقط diff می‌نویسد (هیچ جدولی کامل پاک و بازنویسی نمی‌شود).
- **Audit زنجیره‌ای:** هر رویداد `prevHash` دارد؛ `store.verifyAuditChain()` در استارت بررسی و تعمیرهای خودکار در صورت زنجیرهٔ نامعتبر رد می‌شوند. **۱۳۱ نوع رویداد** ممیزی در کد ثبت می‌شود (`CREATE_ORDER`, `WAREHOUSE_FINALIZE`, `DISPATCH_SALES_FINALIZE`, `SETTLEMENT_CANCELLATION_*`, `WB_*`, `BACKUP_*`, `TLS_CERTIFICATE_REQUESTED`, …).
- **مهاجرت:** اگر SQL خالی و `DATA_DIR/db.json` موجود باشد، یک‌بار migrate و فایل قدیمی به `db.json.migrated-<ts>` بایگانی می‌شود.
- **قفل/تراکنش:** `acquireLock()` + `transport-transaction` (BEGIN IMMEDIATE / COMMIT / ROLLBACK، `isActive()` برای جلوگیری از تراکنش تودرتو).

---

## ۵) نقش‌ها و کارتابل‌ها (۷ نقش)

`admin` مدیر سیستم • `gate` نگهبانی • `sales` فروش • `warehouse` انبار • `store` فروشگاه • `dispatch` واحد پخش • `driver` راننده

منوی ریل در `renderNav()` (**`ui-src/app/08-sales-cache-navigation.js`**) تعریف شده است:

| کارتابل | بخش‌های منو |
|---|---|
| نگهبانی | ورود • در انتظار • خروج • پخش • سوابق • گزارش |
| فروش | داشبورد • حضوری • غیرحضوری • فروشگاه • تسویه • پخش • درجریان • سفارش آتی • سوابق • مشتریان • محصولات • گزارش |
| انبار | داشبورد • ورودی • تحویل • فروشگاه • اصلاح سند • مرجوعی • سوابق • گزارش |
| ترابری | داشبورد • رانندگان و خودروها • خودروهای پخش • سفارشات • گزارشات |
| فروشگاه | داشبورد • سفارش کلی (+ سفارشات جزئی) • ثبت‌شده • جابجایی • تحویل • گزارشات |
| راننده | کارتابل راننده • گزارش‌ها |
| مدیر | داشبورد مدیر + ورود به ۵ کارتابل + گزارش‌ها، مشتریان، کاربران، شعب فروشگاه، دستگاه‌های پوز، سوابق کامل سفارش‌ها، سوابق فعالیت، پشتیبان‌گیری/بازیابی، تنظیمات سیستم |

- مدیر با `app.adminActiveRole` داخل کارتابل هر نقش می‌رود و منوی همان نقش را می‌بیند.
- نویسنده‌های مجاز سمت سرور: `roles: [...]` روی هر مسیر؛ `admin` همیشه مجاز است.
- `driver` ورود مستقل ندارد (legacy): `legacy-driver-access.allowed()` و کد خطای `DRIVER_LOGIN_RETIRED`.

---

## ۶) چرخهٔ سفارش و ماشین وضعیت‌ها

**وضعیت سفارش (سرور + `STATUS` در `ui-src/app/01-core-calendars.js`):**

`STORE_PENDING_SALES` → `APPROVED/SCHEDULED_REMOTE` → `WAITING_SALES`/`PICKUP_PRESENT` → `WAREHOUSE_PENDING` → `WAREHOUSE_PREPARING` → `SETTLEMENT_PENDING` → `SETTLED` → `EXITED`
و شاخه‌ها: `OUT_OF_STOCK`, `RETURNED_TO_SALES`, `RETURNED_TO_STORE`, `CANCELLED`, `CANCELLED_EXIT_PENDING`, `CANCEL_RETURN_PENDING`, `DELIVERED`.

**پخش (`order.dispatch.status` — `lib/dispatch.js`):**

`PENDING_ASSIGN` → `ASSIGNED` → `DRIVER_EXIT_REPORTED` → `IN_TRANSIT` → `DELIVERED` → `SALES_FINALIZED` (و `CLOSED` تاریخی).

**مرجوعی (`dispatch_returns`):** `AT_SALES` → (فروش ارجاع می‌دهد) `AT_WAREHOUSE` → (انبار دریافت می‌کند) `RECEIVED`.

**سرویس‌های فروشگاه (`lib/store-runs.js`)** — هر قلم: `AWAITING_R1` → `IN_SHIPPING` → `MOVED_R2` → `COMPLETED` / `CLOSED_SHORT`.
وضعیت کلی سفارش: `AWAITING_R1` / `IN_PROGRESS` / `AWAITING_R2` / `COMPLETED` / `CLOSED_SHORT`.
نوع سفارش فروشگاه: `BULK` (دو سرویس، پیش‌فرض تاریخی) و `PARTIAL` (یک سرویس، با `storePurpose` = `CUSTOMER`|`STOCK`).

---

## ۷) قواعد کسب‌وکار قطعی (خلاصهٔ اجراییِ سند کاربر)

### چرخه و لغو
- فروش تا پیش از ثبت تحویل/سند/پرداخت می‌تواند لغو کند؛ لغو داده حذف نمی‌کند (سوابق/پرداخت می‌مانند)؛ مراجعهٔ باز برای «خروج بدون کالا» در صف نگهبانی می‌ماند.
- سفارش فروشگاهی که کار انبارش تمام شد نباید در کارتابل انبار بماند (پایان خودکار کار انبار، v37.35).
- سفارش ورودی فروشگاه تا پیش از تأیید فروش **قابل ویرایش** است (مقدار/قلم/حذف/افزودن).
- کارتابل فروش برای هر سرویس فقط وزن همان سرویس را نشان می‌دهد (سرویس دوم = ماندهٔ دوم).

### انبار و وزن
- وزن کامل → سرویس اول؛ وزن ناقص → فقط مقدار ثبت‌شده؛ وزن صفر → انتقال قلم به سرویس دوم.
- «پایان روز» فقط وقتی همهٔ ارسال‌ها پاسخ فروش را گرفته‌اند؛ قلم حل‌نشده بدون تصمیم بسته نمی‌شود.
- سند انبار و «تحویل فیزیکی» جدا از «تحویل مشتری/امضا/پرداخت» است.

### روز کاری ۱۷:۰۰ (قطعی)
- `lib/business-day.js`: رویداد در ساعت **≥۱۷:۰۰** به روز کاری بعد می‌رود؛ محاسبه با تقویم (نه +۲۴ ساعت) تا DST/پایان ماه درست بماند.
- `eventDay(value, activatedAt)`: رویدادهای پیش از فعال‌سازی قاعدهٔ روز کاری، تقویمی می‌مانند.
- `scheduledDay` / `newOrderDueDay` / `orderScheduledDay`: موعد سفارش آتی بر اساس **زمان انتخاب** دسته‌بندی می‌شود، نه زمان وقوع.
- ساعت مرجع، سرور است (`GET /api/server-time`, `no-store`)؛ کلاینت هر ۵ دقیقه و هنگام بازگشت به تب اختلاف را اصلاح می‌کند.

### تحویل راننده / ترابری
- مرجوعی و کسری **داخل همان لیست محصولات تحویلی** فرم تحویل است، نه بخش جدا.
- مبلغ پرداخت راننده باید با فاکتور تأییدشده (پس از تخفیف/افزودنی/مرجوعی) بخواند؛ کسری وزن فقط گزارشی است.
- راننده در کارتابل ترابری ساخته نمی‌شود؛ هنگام ساخت «کاربر راننده» رکورد راننده هم ساخته/وصل می‌شود.
- سند هر سرویس فقط از نهایی‌کردن همان سرویس صادر می‌شود؛ اقلام دو سرویس هرگز در یک فاکتور جمع نمی‌شوند.

### تسویه
- مبلغ پیش‌فرض تراکنش اول = کل فاکتور؛ بعدی = مانده تا جمع دقیقاً برابر فاکتور شود؛ امضا ۷۸px.
- بیعانه/استرداد مسیر مستقل دارد؛ لغو سفارش وجه را جابجا نمی‌کند.
- بن پرسنل/اهدائی/مصرفی با تنظیم مدیر؛ فاکتور صفر هم ثبت می‌شود.

### نگهبانی
- فرم ثبت ورود فیلد «محله» ندارد (بقیهٔ جاها دست‌نخورده)؛ بعد از ثبت موفق فرم کامل خالی می‌شود.
- «در انتظار اقدام فروش» منوی مستقل است.

### UI
- «جلوی هر اطلاعات برچسبش نوشته شود»؛ کارت‌های فهرستی تک‌خطی و کم‌ارتفاع.
- موبایل ≤۶۴۰px ریل کشویی، تبلت ۶۴۱–۱۰۲۴ ریل آیکونی ۶۸px؛ **هیچ اسکرول افقی در هیچ عرضی**.
- دکمه‌های اصلی گرادیان قرمز با shineِ داخل دکمه (`overflow:hidden`).

---

## ۸) نقشهٔ API (۲۴۸ مسیر)

| ماژول (`lib/routes/`) | تعداد | دامنه |
|---|---|---|
| `orders.js` | ۴۹ | سفارش، فروشگاه، انبار، اقلام، تسویه، خروج، مراجعه |
| `admin.js` | ۱۶ | کاربران، محصولات، قیمت‌ها، پوز، Audit، سند تسویه |
| `core.js` | ۱۶ | داشبورد، اعلان‌ها، کاتالوگ/جستجو، مراجعه، گزارش‌ها |
| `dispatch.js` | ۱۹ | تخصیص راننده، خروج/تحویل/نهایی‌سازی، مرجوعی، سوابق راننده |
| `store-runs.js` | ۱۵ | وزن/سرویس/پلمپ/ارسال/تکمیل/پایان روز اسناد فروشگاه |
| `store-weight-corrections.js` | ۱۲ | درخواست و بررسی اصلاح وزن سرویس فروشگاه |
| `pickup.js` | ۱۰ | گردش «تحویل حضوری/مراجعه» (ویژگی `pickupStaging`) |
| `transport-shipments.js` | ۱۰ | فاکتور حمل، خروج، بستن، دریافت فروشگاه |
| `admin-ext.js` | ۹ | رانندگان، حذف مشتری/محصول، گزارش‌ساز |
| `auth.js` | ۸ | login/logout/me/password/server-time/health/حضور تب |
| `document-edits.js` | ۸ | اصلاح سند پس از صدور/تسویه + بازبینی |
| `customers.js` | ۸ | CRUD مشتری، ادغام، تلفن تکراری |
| `weighbridge.js` | ۸ | خواندن/توزین/سفر/تنظیمات فیش باسکول |
| `transport-resources.js` | ۷ | راننده/خودرو/ناوگان ترابری |
| `resources.js` | ۶ | خودرو و شعب فروشگاه |
| `sales-history.js` | ۶ | تاریخچه، آمار روزانه، سوابق مدیر |
| `product-price-groups.js` | ۶ | گروه قیمتی و اعمال |
| `backups.js` | ۶ | لیست/ساخت/دانلود/بازیابی/زمان‌بندی |
| `customer-debts.js` | ۳ | بدهی مشتری و رسید |
| `settlement-cancellations.js` | ۳ | درخواست/تأیید لغو تسویه |
| `store-transfers.js` | ۳ | جابجایی بین شعب |
| `transport-plans.js` | ۳ | برنامهٔ ارسال و تخصیص |
| `unit-reports.js` | ۳ | گزارش‌ساز هر واحد |
| `store-order-additions.js` | ۳ | درخواست افزودنی سفارش فروشگاه |
| `customer-order-additions.js` | ۲ | افزودنی سفارش مشتری |
| `sales-print-notes.js` | ۲ | متن/نمایش توضیحات چاپی هر سند |
| `store-cancellation-requests.js` | ۲ | لغو سفارش فروشگاه |
| `store-stock-consolidation.js` | ۲ | پیش‌نمایش تجمیع موجودی |
| `tls.js` | ۲ | وضعیت/درخواست HTTPS |
| `fingerprint.js` | ۱ | ثبت اثر انگشت |

الگوها: `route/get/post` برای خواندن و `atomicRoute` برای نوشتن؛ نقش‌ها با `roles: [...]`؛ پاسخ‌ها همیشه JSON.

---

## ۹) فرانت‌اند

**دو باندل، ساخته‌شده از بخش‌های مرتب (`ui-src/manifest.json`):**

| باندل | بخش‌ها |
|---|---|
| `public/app.js` (۶۱۱KB) | 01-core-calendars، 02-shell-gate، 03-legacy-sales-admin، 04-session-notifications، 05-sales-store، 06-warehouse-documents، 07-dashboard-history، 08-sales-cache-navigation، 09-settlement، 10-weighbridge-history |
| `public/ui2.js` (۵۲۱KB) | 01-sales-orders، 02-invoice-edits، 03-delivery، 04-gate، 05-warehouse، 06-store-services، 07-dashboard-reports، 08-transport-invoices، 09-store-transfers |

- ساخت **بایت‌به‌بایت الحاق** است (بدون wrapper/minify) تا hoisting و overrideها مثل اسکریپت‌های کلاسیک بماند. `npm run check:ui` در CI اجباری است ⇒ **هر تغییر در `ui-src` باید با `npm run build:ui` در `public/` منعکس شود**.
- فایل‌های کلاینتِ جدا از باندل: `admin-ui.js`, `customers-ui.js`, `dispatch-ui.js`, `ui-polish.js`, `audit-fa.js`, `product-excel.js`, `transport-resources.js`, `signature-pad.js`, `connection-status.js`, `print-frame.js`, `persian-print-digits.js`, `store-document-group.js` + صفحات چاپ (`invoice-print.html`, `store-service-print.html`).
- CSS با ترتیب مشخص و نسخه‌دار در `index.html`: `styles → design → mobile → theme → form-layout → invoice-compact → warehouse-document → fonts → compatibility → transport-resources → responsive → bt-table → print-rows`. اصلاحات جدید معمولاً بلوک نسخه‌دار در `compatibility.css`.
- هستهٔ کلاینت: `api()` با Idempotency خودکار و جلوگیری از ارسال دوباره، `toast`, `openModal`, `esc`, `qty`, `money`, `serverNow()`, `STATUS`, `ROLE`, `renderNav()`.
- CSP: `script-src 'self'` — **inline script، `eval`، `new Function` ممنوع**؛ تست مرورگری هم `eval` را رد می‌کند.

---

## ۱۰) امنیت (نباید تضعیف شود)

- هش رمز `scrypt` (N=16384) + مقایسهٔ timing-safe + **هش ساختگی** برای یکسان‌سازی زمان پاسخ + سقف ۴ بررسی هم‌زمان (`AUTH_BUSY`).
- نشست: `sid` با `HttpOnly; SameSite=Strict; Path=/`، بدون انقضا؛ نگهداری در حافظه؛ مالکیت تب‌ها (`presence`/`leave`)؛ ورود دوم با `409 SESSION_ACTIVE` و امکان `replaceSession`؛ بستن همهٔ تب‌ها = پایان نشست؛ ری‌استارت = خروج همه.
- قفل ورود ۵ تلاش / ۱۵ دقیقه (به‌ازای IP+username) + محدودیت نرخ درخواست ورود.
- الزام `Content-Type: application/json` برای همهٔ نوشتن‌ها (دفاع CSRF بدون توکن) + سقف بدنه + هدرهای امنیتی کامل (CSP, nosniff, DENY frame, no-referrer, COOP/CORP).
- Allowlist فایل استاتیک + بررسی `startsWith(base+sep)`؛ هیچ سرو فایل دلخواهی وجود ندارد.
- لاگ ساخت‌یافته با redaction کلیدهای حساس (`password|token|signature|secret|cookie|fingerprint`).
- `mustChangePassword` در سرور اعمال می‌شود (نه فقط UI) و مسیرهای مجاز هنگام تغییر رمز محدودند.
- HTTPS: `tls-manager` با ACME HTTP-01، گواهی/کلید بیرون بستهٔ برنامه، اعتبارسنجی دامنه/کلید/گواهی، فایل‌های خصوصی با ACL ویندوز.

---

## ۱۱) تست و CI

- `npm test` = `node --require ./tests/helpers/install-catalog-fixture.js --test` → **۳۴۳ فایل، ۹۴۷ تست**، ۱۰۵ skip بدون مرورگر.
- ماهیت تست‌ها: API واقعی روی سرور محلی با `DATA_DIR` موقت (`tests/helpers`), قراردادهای CSS/HTML با regex، تست‌های مرورگری (`*browser*.test.js` با `BT_CHROMIUM_PATH`).
- CI سه job: **backend** (`update-checksums --check` + `check:ui` + `npm test`)، **browser** (Chromium تزریق‌شده از `@sparticuz/chromium` + `--test-concurrency=1`)، **windows-installer** (پارس PowerShell + تست نصب‌کننده).
- قاعدهٔ پروژه: هر تغییر رفتار ⇒ تست قراردادی جدید؛ هر تغییر JS ⇒ `node --check`.

---

## ۱۲) نسخه‌ها و انتشار — **یکپارچه‌شده**

**یک شماره** وجود دارد و بقیه از آن ساخته می‌شوند (پیاده‌سازی: `lib/version.js` + `scripts/version.js`؛ راهنما: `docs/versioning-fa.md`).

| مقصد | مقدار فعلی | چطور هم‌خوان می‌ماند |
|---|---|---|
| منبع یکتا `RELEASE_VERSION.txt` | `1.1.35` | تنها جای دستی |
| `VERSION.txt` / `package.json` / `meta.version` | همان | تولید خودکار (متای داده از `lib/version.js`) |
| برچسب نسخه در `index.html` | همان | تولید خودکار |
| کلید کش همهٔ ۲۷ ارجاع محلی CSS/JS (+ صفحات چاپ و قالب‌های چاپ) | `?v=1.1.35` | `pinAssets` / `pinUiSource` |
| `window.BT_UI_BUILD` | همان | تولید خودکار + بازسازی باندل |
| عنوان نصب‌کننده + `BabolToyor-Setup.cmd` + نام بسته‌ها در راهنماها | همان | تولید خودکار / بازتولید بایت‌به‌بایت |

- گیت‌ها: `node scripts/version.js --check` (job بک‌اند CI)، `tests/version-single-source.test.js` (داخل `npm test`)، `tests/release-cache-busting.test.js` (کلید کش یکسان)، `tests/release-version.test.js` (یادداشت نسخه/نصب‌کننده/README).
- `SHA256SUMS.txt` از **همهٔ فایل‌های گیت** (به‌جز خودش) ساخته می‌شود: `python3 scripts/update-checksums.py` (و `--check` در CI).
- روال انتشار جدید: تغییر + تست → `node scripts/version.js --bump patch` → نوشتن `RELEASE-<v>-fa.md` و مدخل CHANGELOG → تأیید مرورگر → `update-checksums.py` → `--check`. **بخش ۱۰ سند مرجع همچنان در مخزن بریده شده است (بخش ۱۳، بند ۱).**

---

## ۱۳) یافته‌های بررسی (اختلاف/ریسک) — با شاهد

| # | شدت | یافته | شاهد |
|---|---|---|---|
| ۱ | بالا | **سند مرجع پروژه ناقص است**؛ متن در میانهٔ گام ۷ فرآیند انتشار قطع شده و بخش‌های بعدی از بین رفته است | `docs/PROJECT-PROMPT-fa.md:192` → `...[truncated 3885 chars]` |
| ۲ | بالا | همان سند از کد عقب است: «نسخهٔ مبنا ۳۷٫۴۳٫۰»، «Node ≥۲۲٫۵»، «۴۳۴ تست / ۷۶ فایل»، «۱۷ جدول موجودیتی» | کد: `RELEASE_VERSION.txt=1.1.35`، `engines >=22.13.0`، ۹۵۳ تست/۳۴۴ فایل، ۱۹+۴+۲ جدول (بخش‌های نسخه در همان سند اصلاح شد) |
| ۳ | متوسط | سند به فایل‌هایی ارجاع می‌دهد که وجود ندارند (`lib/catalog.js`) یا ساختارشان عوض شده (`public/app.js` اکنون از `ui-src` ساخته می‌شود) | `ls lib/catalog.js` → MISS؛ `ui-src/manifest.json` |
| ۴ | ~~متوسط~~ **حل شد** | سه هویت نسخه (`1.1.35` / `37.6.0` / پین `37.50.0.67`) با نسخه‌بندی یکپارچه جایگزین شد: یک عدد منبع و بقیه تولیدشده | `scripts/version.js`، `lib/version.js`، `docs/versioning-fa.md`، تست `version-single-source` |
| ۵ | کم | سرو فایل استاتیک همگام است (`fs.readFileSync` در هر درخواست)؛ با فایل‌های بزرگ (`logo-with-text.png` ≈۱٫۱MB، `app.js` ≈۶۱۱KB) در هم‌زمانی بالا گلوگاه event-loop است | `lib/http.js serveStatic` |
| ۶ | کم | داده‌ها هنوز در حافظه آینه می‌شوند و `Proxy` سراسری باقی است؛ گزارش‌ها کامل به SQL منتقل نشده‌اند (خودِ مستندات هم آن را «کار باقی‌مانده» می‌شناسد) | `docs/remaining-work-fa.md` بند «موارد نیازمند مرحلهٔ بعد» |
| ۷ | کم | نشست‌ها در حافظه‌اند ⇒ هر ری‌استارت همه را خارج می‌کند (رفتار مستندشده، اما در آپدیت‌های روزانه باید به کاربر اطلاع داده شود) | `lib/security.js:58` |

---

## ۱۴) نقشهٔ «برای اصلاح X کجا را دست بزنم»

| نوع تغییر | فایل‌های اصلی | نکته/تست |
|---|---|---|
| قانون چرخهٔ سفارش، اقلام، تسویه، لغو | `lib/routes/orders.js` (۱۵۵۴ خط) + `lib/domain.js` | تست‌های `orders-*.test.js`، `settlement-*` |
| پخش، راننده، مرجوعی | `lib/dispatch.js` + `lib/routes/dispatch.js` | `dispatch-*`, `transport-*` |
| سرویس‌های فروشگاه، وزن دو مرحله‌ای | `lib/store-runs.js`, `lib/routes/store-runs.js` | `store-runs*.test.js` |
| اصلاح وزن/سند پس از صدور | `lib/routes/store-weight-corrections.js`, `lib/routes/document-edits.js` | `store-weight-*`, `document-edit-*` |
| روز کاری ۱۷:۰۰ / موعد | `lib/business-day.js`, `lib/shipping-deadline.js` | `business-day*.test.js` |
| انبار (ورودی/آماده‌سازی/وزن/سند) | `ui-src/ui2/05-warehouse.js`, `ui-src/app/06-warehouse-documents.js`, `lib/warehouse-*.js` | سپس `npm run build:ui` + تست‌های `warehouse-*` |
| نگهبانی (ورود/خروج/پخش) | `ui-src/ui2/04-gate.js`, `ui-src/app/02-shell-gate.js`, `lib/routes/core.js` | `gate-*` |
| فروش (حضوری/غیرحضوری/درجریان/آتی) | `ui-src/ui2/01-sales-orders.js`, `ui-src/ui2/03-delivery.js`, `lib/routes/orders.js` | `sales-*` |
| تسویه و فاکتور | `ui-src/app/09-settlement.js`, `ui-src/ui2/02-invoice-edits.js`, `lib/settlement-methods.js` | `settlement-*`, `invoice-*` |
| ترابری/فاکتور حمل | `ui-src/ui2/08-transport-invoices.js`, `lib/routes/transport-shipments.js`, `lib/transport-planning.js` | `transport-*` |
| باسکول | `lib/weighbridge.js`, `lib/routes/weighbridge.js`, `scripts/weighbridge-bridge.js`, `ui-src/app/10-weighbridge-history.js` | `weighbridge.test.js` |
| امنیت/نشست/ورود | `lib/security.js`, `lib/http.js`, `lib/routes/auth.js` | `security-*`, `session-*` |
| ظاهر/CSS/ریسپانسیو | `public/compatibility.css` (بلوک نسخه‌دار) + لایه‌های `theme/design/mobile/bt-table` | تست‌های `*-browser.test.js`, `ui-alignment-*` |
| نسخه/انتشار | فقط `RELEASE_VERSION.txt` دستی؛ بقیه با `node scripts/version.js [--bump patch]` | `scripts/version.js --check` + `tests/version-single-source.test.js` + `update-checksums.py` |
| بکاپ/بازیابی | `lib/auto-backup.js`, `lib/encrypted-backup.js`, `lib/routes/backups.js`, `scripts/*` | `tests/unit-reports-backups.test.js`, `store-stock-backup.test.js` |

**قواعد طلایی برای هر اصلاح:**
1. تغییر سمت کلاینت ⇒ ویرایش `ui-src` **و** `npm run build:ui` (وگرنه CI می‌شکند).
2. تغییر رفتار سمت سرور ⇒ تست API واقعی؛ تغییر CSS/HTML ⇒ تست regex قرارداد.
3. هیچ `eval`/inline script؛ همهٔ متن‌های UI فارسی و برچسب‌دار.
4. هر نوشتن DB در `atomicRoute` (sync) باشد؛ `await` داخل تراکنش نگذارید.
5. پس از تغییر: `node --check` روی فایل‌های JS + `npm test` + `python3 scripts/update-checksums.py` + `npm run check:ui`.

---

## ۱۵) وضعیت این محیط کاری

- سورس کامل انتشار `1.1.35` به ریشهٔ این مخزن وارد و کامیت شده است (`import upstream btsmart source …`).
- سرور در همین محیط با `DATA_DIR` موقت اجرا و با `admin` وارد شد؛ گیت اجباری «تغییر رمز در اولین ورود» درست کار می‌کند.
- تست پایه سبز است، پس هر شکست بعدی ناشی از تغییرات ماست، نه محیط.

## ۱۶) پرسش‌های باز (برای تصمیم کاربر)

1. آیا سند مرجع `docs/PROJECT-PROMPT-fa.md` را از نسخهٔ سالم/Drive بازسازی کنم و به واقعیت کد به‌روز کنم؟
2. کدام بخش اولویت اصلاح دارد: ظاهر/ریسپانسیو، یا گردش سفارش/انبار/تسویه؟
3. آیا نسخهٔ بعدی باید شمارهٔ عمومی (`1.1.36`) بگیرد یا فعلاً اصلاح بدون bump انجام شود؟
