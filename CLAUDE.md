# CLAUDE.md — Shanilo

این فایل وضعیت واقعی پروژه و قوانین کار را نگه می‌دارد.
قبل از هر کار، این فایل را بخوان.
بعد از هر تغییر مهم، این فایل را به‌روز کن.

---

## 1. زبان و سبک

- تمام پاسخ‌ها فارسی باشند.
- از ASD-STE100 استفاده کن: جمله کوتاه، دستور مستقیم، واژه ساده.
- گزارش‌ها ساختار مشخص داشته باشند.
- نتیجه هر عملیات واضح باشد.

---

## 2. وضعیت فعلی

| مورد | مقدار |
|---|---|
| Repository | `mohamadpersboy/Shanilo_refactor` |
| Repository Legacy (مرجع) | `mohamadpersboy/shanilo` (کد Legacy Laravel 5.5) |
| Branch | `main` |
| Current Phase | **Phase 3 — MongoDB Data Layer: In Progress.** Phase 0، 0.5، 1 و 2 Complete. Phase 4 به بعد Not Started. جدول کامل و Stepهای Phase 3 در «وضعیت رسمی Phase» پایین همین بخش. Phase بعدی یا Step بعدی Phase 3 فقط با تأیید Owner شروع می‌شود. |
| محتوای repository | `CLAUDE.md`، `docs/`، `.github/workflows/ci.yml`، و پایه Next.js (`app/`، `src/lib/`، `tests/`، `tests-integration/`، `scripts/`). کد Legacy در این repository نیست. |
| کد Next.js | پایه: Shell، `/api/health`، لایه ENV، Errors، Logger. Phase 2A: `src/lib/money` (Money، Currency، Integer arithmetic). Phase 2B: `src/lib/money/rounding.ts` (RoundingPolicy). Phase 2C: `tax.ts`، `pricing.ts`، `snapshot.ts` (TaxPolicy، PriceCalculation، FinancialSnapshot). Phase 2D: `financial-errors.ts`، `idempotency.ts`. Phase 2E: `src/lib/payment` (PaymentProvider Contracts). Phase 2F: `src/lib/payment/service.ts` (PaymentService Contract + Pure Orchestration). Phase 3: `src/lib/db` (`connection.ts`، `transaction.ts`، `error-name.ts`)، و `src/lib/repositories` (Repository Foundation، Merge شده؛ `mongoose/money.ts` و `money-schema.ts` برای Money در BSON long، در PR). Feature کسب‌وکار وجود ندارد. |
| Tests / Build | Scriptها: `lint`, `typecheck`, `test`, `build`، و اختیاری `test:integration`، `smoke:health`. نسخه‌ها: مرجع فقط `package.json` است. در 2026-11-28: Next 16.4.6، React 19.3.0، TypeScript 6.0.3، ESLint 9.39.5، Vitest 5.0.3، Mongoose 9.13.1، Zod 4.6.7 (pinned). |
| Open Decisions | 15 مورد: 3 DECIDED (OD-01 B، OD-07 B، OD-11 A)، 12 باز. ZarinPal DECIDED. رکوردها: `docs/scope/open-decisions.md` بخش 0. گزارش قدیمی: `docs/scope/open-decisions-review.md` |
| CI | Workflow: `.github/workflows/ci.yml` (Node 22). Trigger: `pull_request` و `push` به `main`، و `workflow_dispatch`. Stepها: `npm ci`، `lint`، `typecheck`، `npm test -- --testTimeout=15000`، `build`. CI این‌ها را اجرا نمی‌کند: `test:integration`، `smoke:health`، `npm audit`. آخرین اجرای `main` در 2026-11-28 (commit `c9c9dd4`، Merge PR #3، run `46141307192`): success. |

### وضعیت رسمی Phase (مرجع اصلی. سندهای دیگر باید با این جدول هماهنگ باشند)

| Phase | Status |
|---|---|
| Phase 0 — Legacy Reverse Engineering | Complete |
| Phase 0.5 — Scope & Feature Decisions | Complete |
| Phase 1 — Next.js Foundation | Complete |
| Phase 2 — Architecture & Domain Model | Complete |
| Phase 3 — MongoDB Data Layer | In Progress |
| Phase 4 onward | Not Started |

Phase 3:

| Step | Status |
|---|---|
| Step 1 — Dependency & Environment Audit | Complete |
| Step 2 — MongoDB Connection Layer | Complete |
| Step 3 — Transaction Helper | Complete |
| Repository Foundation | Complete (PR #5 Merge شد) |
| BSON Money Representation | In Review (PR `phase-3/bson-long-money` باز است. بعد از Merge توسط Owner: Complete) |
| Index & Migration Foundation | Remaining |

**هشدار امنیتی:** repository Legacy (`mohamadpersboy/shanilo`) در عمل public است و Credential بانک داخل آن است. جزئیات در `docs/scope/open-decisions-review.md` (OD-15). مالک باید Repository را private کند و Credential را Rotate کند.

---

## 3. پروژه Legacy (واقعیت‌های بررسی‌شده)

- Framework: `laravel/framework 5.5.*`.
- نسخه PHP در `composer.json`: `>=5.6.4`.
- فایل `.env` وجود ندارد. فقط `.env.example` هست.
- پوشه `vendor` وجود ندارد.
- Frontend Legacy: `assets/admin` و `assets/front`، Laravel Mix، Bootstrap/Sass.
- Viewها: Blade در `resources/views` (`admin`, `auth`, `front`, `emails`, `errors`).
- پکیج‌های مهم در `composer.json`:
  - ACL: `kodeine/laravel-acl`
  - پیام‌رسانی: `musonza/chat`
  - Activity log: `spatie/laravel-activitylog`
  - درگاه پرداخت: `tohidplus/mellat`, `tohidplus/zarrinpal`
  - SMS: `phplusir/smsir`, `leadthread/laravel-sms`, `twilio/sdk`
  - تاریخ شمسی: `morilog/jalali`
- `pbmedia/laravel-ffmpeg` هنوز در `composer.json` هست. Binaryهای ffmpeg حذف شده‌اند. (بخش «مسائل شناخته‌شده» را ببین.)

Legacy فقط منبع شناخت Behavior است. معماری Legacy را کپی نکن.

---

## 4. تاریخچه پاک‌سازی (قبل از اولین commit)

- حجم پروژه از حدود 256 MB به حدود 71 MB رسید.
- حذف شد: `.git` قدیمی، `.DS_Store`, `.psd`, `.map`, zip اضافه، پوشه‌های demo/sample/docs داخل pluginها، pluginهای بدون reference، اسکریپت‌های demo بدون reference در `assets/admin/_js/pages`.
- حذف شد با تأیید کاربر: `ffmpeg`, `ffprobe`, `ckeditor`, `ckfinder` در `assets/admin/_plugins`.
- دلیل حذف ffmpeg: توابع `createVideo` و `createMusic` در `AttachmentTrait` هیچ‌جا صدا زده نمی‌شوند.
- دلیل حذف ckeditor: هیچ view از `data-ckeditor` استفاده نمی‌کند.
- پروژه بعد از پاک‌سازی اجرا نشد. بررسی فقط با خواندن کد انجام شد.

---

## 5. هدف نهایی

بازنویسی کامل (Rewrite، نه Translation) با این stack:

- Next.js 16 (App Router)
- React
- TypeScript
- Tailwind CSS 4
- MongoDB
- Cloudinary

معماری هدف:

```
UI → Server/Client Component → Server Action / Route Handler → Service → Repository → MongoDB
```

Business logic فقط در Service Layer. Database access فقط در Repository Layer.
Secretها فقط server-side.

---

## 6. Roadmap (طبق Master Prompt)

Phase 0 Legacy Reverse Engineering → 0.5 Scope Decisions → 1 Foundation → 2 Architecture & Domain → 3 MongoDB → 4 Auth → 5 Cloudinary → 6 Design System → 7 Storefront → 8 Products → 9 User Dashboard → 10 Shop/Seller → 11 Cart/Checkout/Orders → 12 Payment/Wallet → 13 Social/Messaging/CMS → 14 Admin → 15 Data Migration → 16 Final Verification.

- بعد از هر Phase متوقف شو. Phase بعدی را خودکار شروع نکن.
- کار لازم و خارج از roadmap را به‌عنوان Phase N.5 گزارش کن و تأیید بگیر.

---

## 7. قوانین Workflow

```
READ → UNDERSTAND → INSPECT → PLAN → IMPLEMENT → TEST → UPDATE CLAUDE.md
→ LINT → TYPECHECK → TEST → BUILD → COMMIT → PUSH → VERIFY → REPORT
```

- روی `main` کار کن. Branch جدید نساز، مگر کاربر بگوید.
- Claude خودش commit و push می‌کند.
- Commit email همیشه `persboy.dev@gmail.com`. قبل از commit با `git config user.email` بررسی کن.
- Commit کوچک و منطقی باشد. Message واضح داشته باشد (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).
- قبل از Push اجرا کن: `lint`, `typecheck`, `test`, `build`. اگر یکی fail شد، Push نکن.
- نام scriptها را از `package.json` بخوان. در پروژه Next.js آینده، scriptها باید `lint`, `typecheck`, `test`, `build` باشند.
- بعد از Push، commit را روی remote بررسی کن.
- موفقیت را فقط وقتی گزارش کن که واقعاً انجام شده باشد.

---

## 8. قوانین مهم

- حدس نزن (Do Not Guess). Business rule، Payment، Permission، Order state و Financial rule را حدس نزن. بنویس: Unknown / Evidence needed / Question.
- Feature را بدون گزارش و تأیید حذف نکن.
- Feature جدید را بدون گزارش و تأیید اضافه نکن.
- Model، Service، Utility تکراری نساز. اول بررسی کن.
- Test، Lint یا Type error را پنهان نکن. `any`, `@ts-ignore` فقط با دلیل ثبت‌شده.
- تغییر معماری بدون تأیید ممنوع است. اول گزارش بده: Conflict / Impact / Options / Recommendation.
- داده Production را حذف یا reset نکن.
- Money با float ذخیره نشود. Convention: `Money = {amount: integer, currency: TOMAN}`، `Number.isSafeInteger`. Tax Rate = Integer Basis Points. نوع BSON: Long/Int64 (تصمیم Owner، O-11، جزئیات در بخش 18).
- Terminology مالی: Checkout = ثبت سفارش مشتری. Settlement = Seller Payable→Seller Wallet. Payout = Wallet→Bank. Checkout را برای برداشت فروشنده استفاده نکن. Payment موفق مستقیم Wallet را افزایش نمی‌دهد.
- Authorization در سمت server. Object-level authorization اجباری است.
- Validation در سمت server.
- Migration داده در پایان پروژه انجام شود. Idempotent و قابل verify باشد.

### اولویت دستورها

1. دستور صریح فعلی کاربر
2. وضعیت واقعی repository
3. CLAUDE.md
4. تصمیم‌های معماری تأییدشده
5. Master Prompt
6. مشخصات Phase فعلی
7. قراردادهای کد موجود

اگر conflict بود، گزارش بده.

---

## 9. امنیت و Secret

- GitHub token را هرگز در کد، `.env`، commit، log یا پاسخ ننویس.
- `.env` و `.env.local` را commit نکن. فقط `.env.example` با placeholder.
- مقدارهای مورد انتظار (فقط نام): `MONGODB_URI`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- `MONGODB_TEST_URI`: ENV مخصوص Integration Test. اختیاری. Build و اجرای عادی به آن نیاز ندارند. جایگزین `MONGODB_URI` نیست. باید با آن فرق کند. Helper: `tests/support/test-env.ts`.
- `MONGODB_URI` و `MONGODB_TEST_URI` فقط با `mongodb://` یا `mongodb+srv://` معتبر هستند.
- Secret را در client bundle، log یا پیام خطا نشان نده.

---

## 10. مسائل شناخته‌شده

- TypeScript 7 و ESLint 10 با `eslint-config-next@16.3.8` سازگار نیستند (peer: `typescript-eslint` نیاز به TS زیر 6.1 و ESLint حداکثر 9 دارد). به همین دلیل TS 6.0.3 و ESLint 9.39.5 pin شده‌اند. بعد از سازگار شدن `eslint-config-next` دوباره بررسی کن. (این ناسازگاری با `eslint-config-next@16.3.8` بررسی شده بود. با 16.4.3 دوباره بررسی نشده.)
- `npm audit` (وضعیت تاریخی 2026-10-27؛ نسخه‌های فعلی در `package.json`): قبل از اصلاح 3 مورد بود (1 critical در `next` 16.0.0 تا 16.4.0، 1 high در `zod` زیر 4.6.6 و 1 high در `vite` 8.3.0 تا 8.3.2 داخل `vitest`). `next` و `zod` Runtime هستند. اصلاح شد: `next` و `eslint-config-next` روی 16.4.3 و `zod` روی 4.6.7 (exact pin) و `vite` با `npm audit fix` (فقط Lockfile). نتیجه: `npm audit` = 0 vulnerabilities. Lint، Typecheck، 285 تست، Build و Smoke بعد از ارتقا PASS شدند. تأیید مالک (2026-10-27، commit `d08e4da`، `next@16.4.3`، `zod@4.6.7`): `test:integration` بعد از ارتقا روی MongoDB محلی با Replica Set 13 از 13 PASS. هشدار قدیمی `braces` دیگر دیده نمی‌شود.
- ZarinPal: تصمیم نهایی Mellat + ZarinPal (DR-04). F45 = REDESIGN. تعارض حل شد. ENV فقط Config است. هیچ Provider پیاده نشده.
- نام ENV پیامک `SMSIR_*` است. Master Prompt در مثال `SMS_IR_*` دارد. نام نهایی با تأیید مالک.

- `pbmedia/laravel-ffmpeg` هنوز در `composer.json` است. اگر Legacy اجرا شود، `createVideo` و `createMusic` بدون ffmpeg کار نمی‌کنند. این توابع فعلاً استفاده نمی‌شوند.
- Legacy روی PHP جدید اجرا نمی‌شود. برای اجرا PHP 7.0 تا 7.2 لازم است. این مورد با اجرای واقعی تأیید نشده.
- پروژه Legacy بعد از پاک‌سازی اجرا و تست نشده است.

---

## 11. TODO

- [x] Phase 1.5: تصمیم‌های OD-01 (B)، OD-07 (B)، OD-11 (A)، ZarinPal ثبت و اسناد هماهنگ شد.
- [x] Phase 2 Decision Review: M-01..M-13 توسط مالک تأیید شد. Currency = TOMAN. Phase 2 Readiness: READY.
- [x] Documentation Alignment با Owner Approval.
- [x] Phase 2A (`src/lib/money`: Money، Currency، Integer arithmetic، Safe-integer validation، Tests).
- [x] Phase 2F (PaymentService Contract + Pure Orchestration). Phase 2F completed. جزئیات در بخش 17.
- [x] Phase 2E (PaymentProvider Contracts). Phase 2E completed. جزئیات در بخش 16.
- [x] Phase 2D (Financial Errors، Idempotency Types). Phase 2D completed. جزئیات در بخش 15.
- [x] Phase 2C (TaxPolicy، PriceCalculation، FinancialSnapshot). Phase 2C completed. جزئیات در بخش 14.
- [x] Phase 2B (RoundingPolicy). Phase 2B RoundingPolicy completed. جزئیات در بخش 13. 2F و بعد از آن با تأیید.

- [x] Phase 2 کامل (2A تا 2F).
- [ ] Phase 3 In Progress: Step 1 تا 3 و Repository Foundation Complete. BSON Money Representation: In Review (PR). Remaining: Index & Migration Foundation.
- [x] Phase 0: Legacy Reverse Engineering (`docs/legacy/`، 25 سند).
- [x] Phase 0.5: Scope & Feature Decisions (`docs/scope/`، 12 سند).
- [x] تصمیم `pbmedia/laravel-ffmpeg`: REMOVE (کد مرده). منتظر تأیید کاربر (OD-14).
- [x] Phase 1: Foundation (Next.js، ENV، Errors، Logger، Health، README).
- [ ] پاسخ کاربر به Open Decisions (`docs/scope/open-decisions.md`، 15 مورد).
- [ ] Master Prompt و Operating Rules را در `docs/` نگه‌داری کن (در صورت تأیید کاربر).

## 12. مستندات تصمیم

- `docs/legacy/`: شناخت Legacy (Phase 0). تغییر نمی‌کند.
- `docs/scope/`: تصمیم Scope (Phase 0.5). شروع از `docs/scope/README.md`.
- تصمیم‌های `OPEN` و `UNKNOWN` را حدس نزن. به `open-decisions.md` رجوع کن.
- Feature با تصمیم REMOVE تا تأیید کاربر (OD-14) حذف یا پیاده نمی‌شود.

## 13. RoundingPolicy (Phase 2B)

Phase 2B RoundingPolicy completed. فایل: `src/lib/money/rounding.ts`. Export از `src/lib/money`.

Rule (منبع حقیقت: ثابت‌های `SMALL_AMOUNT_THRESHOLD`، `SMALL_STEP`، `LARGE_STEP`):

```
< 100,000 TOMAN  → nearest 100 TOMAN
>= 100,000 TOMAN → nearest 1,000 TOMAN
Half-Up
Integer arithmetic
```

- Step از مبلغ قبل از Rounding انتخاب می‌شود. `99,950 → 100,000` (step 100). `100,499 → 100,000` و `100,500 → 101,000` (step 1,000).
- API: `RoundingPolicy { readonly version: string; round(amount: Money): Money }`. نسخه Policy فعلی `legacy-v1` است (`LEGACY_ROUNDING_POLICY_VERSION`، در 2C اضافه شد). `legacyRoundingPolicy`، `roundMoney(amount, policy = legacyRoundingPolicy)`.
- API قبلی:، `legacyRoundingPolicy`، `roundMoney(amount, policy = legacyRoundingPolicy)`.
- فقط `%`، `+`، `-` روی Safe Integer. بدون تقسیم، بدون float، بدون `toFixed`.
- Currency حفظ می‌شود. فقط TOMAN وجود دارد. ورودی دوباره با `money()` اعتبارسنجی می‌شود.
- Overflow: اگر نتیجه از Safe Integer خارج شود، `MoneyError` با کد `MONEY_OVERFLOW`. Error جدید نیست.
- مبلغ منفی (تصمیم فنی 2B، نه قاعده Legacy): Legacy فقط برای قیمت غیرمنفی استفاده می‌شد و نتیجه منفی در آن قابل اتکا نیست. Policy قرینه است: `round(-x) = -round(x)`. Step از `|amount|` انتخاب می‌شود. Tie از صفر دور می‌شود (`-12,350 → -12,400`). `Money` همچنان مقدار منفی را می‌پذیرد.
- Legacy: `roundPrice` در `app/Helpers/helpers_general.php`، فعال از `ProductDetail::getPurePriceAttribute` (OD-11 A). `PurePriceTrait` (500/1000) فعال نیست. خروجی Policy با اجرای واقعی تابع PHP روی 0 تا 300,000 و چند مقدار بزرگ‌تر یکسان بود.
- Phase 2B تصمیم جدیدی درباره BSON، Tax rate، Settlement rounding، Refund یا Payment نگرفت. نقاط اعمال Rounding (M-04) در 2C پیاده شدند.

## 14. TaxPolicy، PriceCalculation، FinancialSnapshot (Phase 2C)

Phase 2C completed. فایل‌ها: `src/lib/money/tax.ts`، `pricing.ts`، `snapshot.ts`. فقط Domain Contract خالص. بدون Product، Order، Cart، Payment، Refund، Credit، Wallet، Payable، Settlement، MongoDB، BSON، API، UI، ENV.

**Tax Rate هنوز OPEN است.** هیچ نرخ و هیچ مقدار پیش‌فرض `enabled` در کد نیست (OD-07 B). Caller نرخ را می‌دهد. نرخ Legacy (`TAX = 0`) فقط Evidence تاریخی است. نرخ‌هایی مثل 1000 در تست‌ها فقط داده تست هستند.

- `TaxPolicy = { enabled, rateBps }`. Rate = Integer Basis Points (1000 = 10%). `taxPolicy(enabled, rateBps)` نامعتبر را reject می‌کند: `rateBps` باید integer و بین 0 تا 10000 باشد. `enabled = false` یعنی tax = 0 (rate اعتبارسنجی و نگه‌داری می‌شود).
- Tax: `taxRaw = floor(subtotal × rateBps / 10000)` با BigInt داخلی (فقط داخل تابع). سپس `RoundingPolicy.round(taxRaw)`. همان Policy قیمت. Floor قبل از Rounding نتیجه را عوض نمی‌کند، چون Tieها integer هستند. Subtotal منفی reject می‌شود.
- Line (M-04): `unit = floor(price × (100 − discountPercent) / 100)`، `finalUnitPrice = round(unit)`، `lineTotal = finalUnitPrice × quantity`. `discountPercent` = integer 0 تا 100 (مثل Legacy). `quantity` = integer مثبت. Overflow با `MONEY_OVERFLOW`.
- Price: `subtotal = Σ lineTotal` (بدون Rounding مجدد). `total = subtotal + tax + shipping` (بدون Rounding مجدد). Shipping یک Money مستقل است و گرد نمی‌شود.
- Discount (اصلاح 2C): FinancialSnapshot.discount represents the actual discount before rounding. Rounding differences are not represented as discount. `discount = Σ(unitPrice × quantity) − Σ(discountedUnitPrice × quantity)` که `discountedUnitPrice = floor(unitPrice × (100 − percent) / 100)` قبل از Rounding است (`PriceLine.discountedUnitPrice`). همیشه `discount >= 0`. سه مقدار جدا هستند: gross، discount و roundedFinal (`finalUnitPrice`). `subtotal` ممکن است به دلیل Rounding با `gross − discount` برابر نباشد و این عمداً مجاز است. Tax و Shipping وارد discount نمی‌شوند. `createFinancialSnapshot` مقدار discount را دوباره از `unitPrice` و `discountPercent` بررسی می‌کند.
- Error: فقط `MoneyError`. ورودی نامعتبر (rate، quantity، percent، مقدار منفی) با `MONEY_INVALID_AMOUNT` می‌آید. Phase 2D ممکن است آن را زیر Financial Errors دسته‌بندی کند.
- `FinancialSnapshot` (immutable، عمیقاً frozen، فقط مقدار): `currency`، `lines[]` (`unitPrice`، `discountPercent`، `finalUnitPrice`، `quantity`، `lineTotal`)، `subtotal`، `discount`، `tax`، `shipping`، `total`، `paidAmount`، `policy` (`taxEnabled`، `taxRateBps`، `roundingPolicyVersion`، `currency`). `createFinancialSnapshot(calculation, paidAmount = 0)` کپی می‌کند و سازگاری را دوباره چک می‌کند. `paidAmount` بین 0 و `total` است.
- `paymentAmount(snapshot) = snapshot.total` (M-06).
- `refundedAmount` در Snapshot نیست. آن State قابل تغییر مالی است و طراحی Refund در Phaseهای بعد می‌آید. Seller Payable، Wallet و Settlement در Phase 12 هستند. Payment موفق Wallet را مستقیم افزایش نمی‌دهد.
- Settlement Rounding (Phase 12)، Zero-price after Rounding (Phase 8) و نوع BSON (Phase 3) تصمیم گرفته نشدند.
- Legacy: `Cart::getTaxAttribute` = `roundPrice(subPercent(total, TAX=0))`. `CartDetail::total` = Σ `pure_price × count` + tax + transport. Shipping در Legacy گرد می‌شود (`roundPrice`). در Shanilo جدید Shipping گرد نمی‌شود (M-04). این یک تغییر آگاهانه است.

## 15. Financial Errors و Idempotency Types (Phase 2D)

Phase 2D completed. فقط Type، Error و Pure Helper. بدون Persistence، MongoDB، Transaction، Service، Provider، API، ENV.

**Financial Errors** (`src/lib/money/financial-errors.ts`):

- `FinancialError extends AppError`. `MoneyError` حالا از `FinancialError` ارث می‌برد. نام، `moneyCode`، Codeهای قبلی و status 500 آن تغییر نکرد. Hierarchy تکراری ساخته نشد.
- `message` پیام عمومی و ثابت هر کلاس است. جزئیات داخلی فقط در `internalDetail` است و نباید در Response بیاید. `toErrorResponse` فقط `code` و `message` را برمی‌گرداند.
- Codeها (stable، در `FINANCIAL_ERROR_CODES`): `FINANCIAL_STATE_CONFLICT` (409)، `FINANCIAL_INSUFFICIENT_FUNDS` (422)، `FINANCIAL_OPERATION_CONFLICT` (409)، `IDEMPOTENCY_CONFLICT` (409). Status فقط راهنمای Mapping آینده است. Domain به HTTP وابسته نیست.
- Invalid Financial Input قبلاً با `MoneyError` پوشش داده شده (`MONEY_INVALID_AMOUNT`، `MONEY_OVERFLOW`، `MONEY_CURRENCY_MISMATCH`، `MONEY_INVALID_CURRENCY`). تکرار نشد. ورودی نامعتبر Operation ID یا Hash با `ValidationError` (400) رد می‌شود.
- State Conflict و Insufficient Funds فقط Contract هستند. State machine، Credit و Wallet ساخته نشد.
- Operation Conflict (دو Operation با هم تعارض دارند) از Idempotency Conflict (همان ID با Payload دیگر) جداست.

**Idempotency** (`src/lib/money/idempotency.ts`):

- `BusinessOperationId` و `OperationPayloadHash`: String مبهم (opaque) و Branded. غیرخالی، بدون Whitespace-only، حداکثر 255 کاراکتر (حد فنی). UUID لازم نیست. مقدار بدون تغییر نگه داشته می‌شود و با String equality مقایسه می‌شود. با `OrderId`، `PaymentId`، `RefundId`، `SettlementId`، `PayoutId` یکی نیست.
- `OperationStatus` = `PENDING | SUCCEEDED | FAILED` (Lifecycle). `FAILED` Terminal فرض نشده. Retry Policy مال Service آینده است.
- `IdempotencyRecord` = `{operationId, payloadHash, status}`. `IdempotentOperation<TPayload>` = `{operationId, payloadHash, payload}`. هر دو frozen.
- `IdempotencyOutcome` (نتیجه Request، جدا از Status): `NEW` (Record نیست)، `IN_PROGRESS` (همان ID و Hash، Status = PENDING)، `REPLAYED` (همان ID و Hash، Status = SUCCEEDED یا FAILED. دوباره اجرا نکن. `record.status` را ببین)، `CONFLICT` (همان ID، Hash دیگر).
- `classifyIdempotentRequest(request, existing?)` تابع خالص است. `assertNoIdempotencyConflict` برای CONFLICT خطای `IDEMPOTENCY_CONFLICT` می‌اندازد.
- Hash محاسبه نمی‌شود و Payload مقایسه عمیق نمی‌شود.
- هنوز OPEN: Operation ID دقیق Settlement و Payment (`settlement:{orderId}` فرض نمی‌شود)، Storage Model در MongoDB، Schema و Index برای Idempotency، Retention/TTL، Retry Policy، Keyهای مخصوص Gateway، Provider پرداخت. Atomic State Transition و Transaction در Phase 3 و بعد از آن طراحی می‌شوند (M-12، M-13).

## 16. PaymentProvider Contracts (Phase 2E)

Phase 2E completed. فقط Contract در `src/lib/payment`. بدون HTTP، SOAP، SDK، Gateway، Route، Webhook، Database، PaymentService، ENV جدید، Dependency جدید. Adapterها (`MellatProvider`، `ZarinPalProvider`) ساخته نشدند.

معماری: `PaymentService → PaymentProvider → Adapter`. PaymentService اصطلاحات Gateway (SOAP، REST، Authority، RefId، SaleOrderId، SaleReferenceId) را نمی‌شناسد.

- `PaymentProvider { id; createPayment(PaymentRequest); verifyPayment(PaymentVerificationRequest) }`. کوچک و Interface Segregation. Provider فقط Integration با Gateway است: Order یا Payment record را update نمی‌کند، Idempotency را ذخیره نمی‌کند، Browser را redirect نمی‌کند، Response خام Gateway را نمی‌دهد. Refund و Settlement داخل آن نیستند. Inquiry به Phase پیاده‌سازی موکول شد. بعداً می‌تواند Interface جدا باشد (`PaymentInquiryProvider`) بدون تغییر این Interface.
- `PaymentProviderId` = `mellat | zarinpal` (فقط literal، بدون import Implementation).
- Money Boundary: Domain فقط `Money` (TOMAN، integer) می‌شناسد. `PaymentRequest.amount` باید Money مثبت باشد (عدد خام رد می‌شود). تبدیل تومان به واحد Gateway (مثلاً ریال) فقط داخل Adapter و فقط طبق Contract واقعی همان Gateway انجام می‌شود. هیچ تابع تبدیل در `Money` یا Contract نیست. واحد ZarinPal هنوز UNVERIFIED است و در Phase 12 از مستندات رسمی تأیید می‌شود.
- `PaymentRequest = {amount, operationId (BusinessOperationId از 2D), callbackUrl, description?}`. `callbackUrl` آدرس مطلق http/https بدون Credential. اعتبارسنجی با `URL` داخلی. `description` اختیاری و فقط متن برای Gateway.
- `PaymentCreationResult = {provider, providerPaymentId, redirect}`. `redirect = {url, method: GET|POST, fields}`. Provider فقط داده Redirect می‌دهد. Gateway ممکن است POST form بخواهد، پس method و fields جزو مقصد هستند.
- `ProviderPaymentId` و `ProviderReference`: String مبهم. Authority یا RefId داخل Adapter به آن‌ها map می‌شود. با `BusinessOperationId`، OrderId و PaymentId یکی نیستند.
- `PaymentCallbackData` = Map ثابت و محدود از String به String (Option A). Domain کلیدها را تفسیر نمی‌کند. Callback received ≠ Payment confirmed. پرداخت فقط بعد از `verifyPayment` موفق و تطبیق مبلغ در Service موفق شمرده می‌شود.
- `PaymentVerificationResult`: `SUCCESS` (با `verifiedAmount` و `providerReference?`)، `FAILED`، `PENDING`. پاسخ «قبلاً verify شده» (مثل ZarinPal code 101) در Adapter به `SUCCESS` با همان واقعیت‌ها map می‌شود و تکراری‌بودن با Idempotency در Service مدیریت می‌شود. `assertVerifiedAmount` مبلغ تأییدشده و ID را با انتظار مقایسه می‌کند.
- Errorها: `AppError → FinancialError → PaymentError`: `PAYMENT_PROVIDER_ERROR` (502)، `PAYMENT_PROVIDER_UNAVAILABLE` (503)، `PAYMENT_INVALID_AMOUNT` (400)، `PAYMENT_NOT_FOUND` (404)، `PAYMENT_AMOUNT_MISMATCH` (422). پیام عمومی ثابت است و کد Gateway فقط در `internalDetail` می‌ماند. Codeهای `MELLAT_*` و `ZARINPAL_*` وجود ندارند. `PAYMENT_VERIFICATION_FAILED` و `PAYMENT_ALREADY_VERIFIED` عمداً ساخته نشدند (FAILED یک Result عادی است. تکراری‌بودن مسئله Service است). `toErrorResponse` فعلی Status 5xx را به `INTERNAL_ERROR` عمومی تبدیل می‌کند.
- Legacy (Evidence، کپی نشد): `MellatPayment::payOrder` مبلغ `order->payment->price` را خام به پکیج می‌داد. `verifyOrder` در Callback موفق Order را confirm می‌کرد و `ref_id` را ذخیره می‌کرد، بدون Idempotency و بدون Atomic State Transition. در Callback ناموفق `status = 0` می‌گذاشت. Provider و Business Logic در یک کلاس بودند. در Shanilo جدید جدا هستند.
- هنوز OPEN یا Deferred: Credential و URL هر Gateway، Retry Policy، Idempotency Key مخصوص Gateway، Schema و Model پرداخت، Callback Route و Webhook، Refund، Settlement، Payout، مرز Transaction، انتخاب و Config Provider، Inquiry، نام ENV جدید.

## 17. PaymentService Contract (Phase 2F)

Phase 2F: Payment Service Contract + pure orchestration. این فاز با دستور صریح مالک تعریف شد. تغییر رسمی Roadmap اصلی نیست. فایل: `src/lib/payment/service.ts`. Export از `src/lib/payment`.

- معماری: `PaymentService → PaymentProvider → Adapter`. فقط دو عملیات: `createPayment` و `verifyPayment`. `handleCallback` جدا وجود ندارد. Callback فقط ورودی `verifyPayment` است.
- `createPaymentService(provider)`: Provider از بیرون Inject می‌شود. Service خودش Provider پیدا یا انتخاب نمی‌کند. `providerId` به Requestها اضافه نشد.
- `createPayment`: ورودی با `paymentRequest` (Phase 2E) اعتبارسنجی می‌شود: Money مثبت TOMAN، `BusinessOperationId` (2D)، آدرس Callback. بعد Provider صدا زده می‌شود. نتیجه Provider دوباره با `paymentCreationResult` بررسی می‌شود و `provider` آن باید با `provider.id` برابر باشد.
- `verifyPayment`: داده Callback مبهم به Provider می‌رسد. Service کلیدهای آن را نمی‌خواند. نتیجه با `paymentVerificationResult` بررسی می‌شود. بعد `assertVerifiedAmount` اجرا می‌شود. `SUCCESS` فقط با مبلغ و ID برابر برگردانده می‌شود. `FAILED` و `PENDING` نتیجه عادی هستند و Exception نیستند.
- Callback received ≠ Payment confirmed. Redirect و Create هم Success نیستند.
- Errorها: `PaymentError`های Provider بدون Wrap عبور می‌کنند. اگر Provider نتیجه‌ای بدهد که Contract را نقض کند، `PaymentProviderError` (موجود) می‌آید. Error جدید ساخته نشد. `PaymentIncompatibleProviderError` در Codebase وجود ندارد و ساخته نشد.
- Idempotency contract prepared. Persistence-based enforcement deferred. Service فقط `operationId` پایدار را به Provider می‌دهد. Replay، IN_PROGRESS، CONFLICT و Concurrent Operation را تشخیص نمی‌دهد. `classifyIdempotentRequest` به Service وصل نشد.
- Money: Service فقط TOMAN می‌شناسد. هیچ تبدیل واحدی در Service نیست.
- EXPIRED پیاده نشد. فقط `SUCCESS`، `FAILED`، `PENDING`.
- Test: `tests/payment-service.test.ts` با Provider ساختگی (Test-only). `TestPaymentProvider` فاز 2E داخل فایل تست خودش است و Export نمی‌شود، پس Provider ساختگی جداگانه نوشته شد.
- Deferred / Next Phase: Persistence و Repository، Payment Entity، Attempt، State Machine، Provider Registry و Selection، Order Integration، API و Webhook، Transaction، Retry، Refund، Settlement، Inquiry، Adapterهای Mellat و ZarinPal، Idempotency Key مخصوص Gateway.

## 18. Owner Decisions و Phase 3 Scope Lock

جزئیات: `docs/scope/phase-3-scope-lock.md`. جدول DECIDED و OPEN: `docs/scope/open-decisions.md` بخش DR-06. فقط تصمیم و مستند. هیچ کدی نوشته نشد.

- Deployment: Production Application = Next.js روی VPS Ubuntu 24.04 (DB-02). Production MongoDB = MongoDB روی همان VPS با Replica Set (تک‌عضوی قابل قبول). Development MongoDB = Atlas (DB-01). Vercel Production Target نیست. فقط Preview یا استفاده موقت. `MONGODB_URI` برای هر محیط مستقل.
- Data Layer: Mongoose (DB-03). انتخاب Native Driver بسته شد.
- PAY-01: مدل A. هر Payment = یک تعامل درگاه. Retry = Payment جدید. بدون `PaymentAttempt`. حداکثر یک `PENDING` برای هر Order، در Repository و Concurrency هم.
- PAY-02: پرداخت ترکیبی Customer Credit + درگاه = DECIDED (نیاز محصول). State Machine، Transaction، Idempotency، Credit Reserve/Debit/Release، Crash، Gateway Pending/Unknown و Refund: DEFERRED به Checkout/Payment. F47 بخش ب، F48 و F49 OPEN.
- PAY-03: `Order.currentPaymentId` فعلاً نه. PAY-05: بدون TTL برای Idempotency مالی. PAY-07: Seller Payable خارج از Transaction تأیید Payment. U11: پرداخت دیرهنگام نادیده گرفته نشود. رفتار دقیق OPEN.
- PAY-08: `operation_records` در Phase 3 ساخته نمی‌شود. همراه اولین Consumer واقعی (Checkout/Payment، Phase 11 یا 12 طبق Roadmap).
- Phase 3 (محدوده پیشنهادی در زمان Scope Lock، 2026-10-07. Owner بعداً تأیید و شروع کرد. وضعیت فعلی: بخش 2): اتصال MongoDB، Mongoose Data Layer، Repository foundation، تصمیم Money در BSON، زیرساخت Transaction، تست واقعی Transaction، مدیریت خطای اتصال، پیش‌نیاز Index و Migration. بدون Payment، Order، Registry، Adapter، API، Reconciliation، Credit، Refund، Payable، Settlement و `operation_records`.
- OPEN: نسخه دقیق MongoDB، نام Replica Set، Backup، Monitoring، Firewall و Authentication روی VPS، نوع BSON Money، Seller Payable و Settlement، رفتار پرداخت دیرهنگام، سیاست Credit بعد از شکست درگاه، Retention سوابق Idempotency.
- Phase 3 Step 1 انجام شد: نصب Mongoose (نسخه وقت Step 1: `9.11.1`، exact. نسخه فعلی: `package.json`)، Validation scheme برای `MONGODB_URI`، `MONGODB_TEST_URI` و Helper تست. (وضعیت تاریخی در پایان Step 1:) در آن زمان Connection، Transaction، Money BSON، Repository و Model وجود نداشتند. Connection در Step 2 و Transaction Helper در Step 3 اضافه شدند. Money BSON و Repository هنوز Remaining هستند و Model یا Schema هنوز ساخته نشده است (بخش 2).
- Phase 3 Step 2 انجام شد: `src/lib/db/connection.ts` (`server-only`). API: `connectToDatabase()` و `disconnectDatabase()` (فقط تست و lifecycle کنترل‌شده). فقط `MONGODB_URI` را می‌خواند. Lazy است: import اتصال نمی‌سازد. Promise اتصال روی `globalThis` Cache می‌شود. Promise ردشده Cache نمی‌ماند. تنظیمات: `bufferCommands: false`، `autoIndex: false`، `autoCreate: false`، `maxPoolSize: 10`، `serverSelectionTimeoutMS: 5000`. Reconnect بعد از قطع شبکه با خود Driver است. خطا: `DatabaseConnectionError` (`src/lib/errors`، Code `DATABASE_CONNECTION_FAILED`، پیام ثابت، بدون URI، Host یا متن Driver). Signal Handler وجود ندارد. تست: `tests/db-connection.test.ts` (Mock، بدون MongoDB واقعی).
- Verification Tests (با دستور صریح مالک اضافه شد، 2026-10-17): تست واقعی روی MongoDB و Smoke test. Phase 3 Step جدید یا تغییر معماری نیست. Scriptها: `npm run test:integration` و `npm run smoke:health`. `npm test` عادی آن‌ها را اجرا نمی‌کند.
  - `tests-integration/db.integration.test.ts` با `vitest.integration.config.mts`: اتصال و ping، یک Connection مشترک، Replica Set، Commit و Rollback واقعی Transaction، خطای امن اتصال و اتصال دوباره. فقط `MONGODB_TEST_URI` را می‌خواند. اگر برابر `MONGODB_URI` باشد اجرا نمی‌شود. اگر نام Database کلمه `test` نداشته باشد قبل از نوشتن متوقف می‌شود. فقط یک Collection موقت `__shanilo_it_*` می‌سازد و فقط همان را حذف می‌کند.
  - `scripts/smoke-health.mjs`: بعد از `npm run build`، `next start` را روی پورت 3199 (یا `SMOKE_PORT`) اجرا می‌کند و `/api/health`، `/` و مسیر ناموجود را بررسی می‌کند.
  - Smoke test روی ویندوز (مالک، 2026-10-18): 5 از 5 PASS. نسخه اول Script بعد از PASS با `process.exit()` از Process خارج می‌شد و Node روی ویندوز Crash می‌کرد (`UV_HANDLE_CLOSING`). اصلاح شد: Script منتظر خروج Server می‌ماند و `process.exitCode` می‌گذارد. اگر `.next/BUILD_ID` نباشد، با پیام روشن و کد 1 متوقف می‌شود. اصلاح روی لینوکس تأیید شد (کد خروج 0، پورت 3199 بعد از اجرا بسته است). روی ویندوز هم تأیید شد (مالک، 2026-10-18): 5 از 5 PASS و بدون Assertion.
  - وضعیت اجرا: تست واقعی MongoDB را مالک روی سیستم خودش اجرا کرد (2026-10-18، MongoDB Atlas، Database با نام `shanilo_test`): 8 از 8 PASS (اتصال و ping، Connection مشترک، Replica Set، Commit، Rollback، ایزولاسیون، خطای امن و اتصال دوباره، disconnect و connect). خروجی `stderr` با پیام `connect_failed` در تست «failure and recovery» انتظار می‌رود. آن تست عمداً Host نامعتبر می‌دهد.
  - ENV این تست فقط از Terminal خوانده می‌شود، نه از `.env` یا `.env.local`. در PowerShell از نقل‌قول تکی استفاده کن. نام Database باید قبل از `?` در URI بیاید. اگر نام Database نباشد، Driver از Database `test` استفاده می‌کند.
- Phase 3 Step 3 انجام شد: Transaction Helper در `src/lib/db/transaction.ts` (`server-only`). API: `runInTransaction(callback)`. Callback آرگومان `ClientSession` می‌گیرد و باید آن را به هر عملیات داخل Transaction بدهد (`{ session }`). Session رسمی Mongoose (`connection.startSession()`، `startTransaction`، `commitTransaction`، `abortTransaction`، `endSession`). فقط یک Attempt: Retry خودکار نیست، Callback یک بار اجرا می‌شود. بدون Retry، بدون fallback غیرتراکنشی. Fail Closed. خطای Callback بعد از Abort همان Object دوباره پرتاب می‌شود (Wrap نمی‌شود). خطای شروع، Commit یا نبود پشتیبانی (Standalone) با `DatabaseTransactionError` (`src/lib/errors`، Code `DATABASE_TRANSACTION_FAILED`، status 503، پیام ثابت، `reason` = `unsupported` | `start_failed` | `commit_failed`، بدون `cause`، فقط نام کلاس Driver). جزئیات فقط با Logger امن. بعد از شکست Commit، Abort صدا زده نمی‌شود و نتیجه ممکن است نامعلوم باشد. Session همیشه آزاد می‌شود. شکست `endSession` یا `abortTransaction` خطای اصلی یا Commit موفق را عوض نمی‌کند. Helper اتصال را از `connectToDatabase()` می‌گیرد و `DatabaseConnectionError` را بدون تغییر عبور می‌دهد. `safeErrorName` به `src/lib/db/error-name.ts` منتقل شد (رفتار `connection.ts` تغییر نکرد). HTTP، Gateway و SMS داخل Callback ممنوع است (M-12). مرز Transaction هر عملیات مالی با فاز همان عملیات تعیین می‌شود. تست: `tests/db-transaction.test.ts` (Mock، 16 تست) و 5 تست واقعی جدید در `tests-integration/db.integration.test.ts`. تست واقعی در محیط Claude اجرا نشد (`MONGODB_TEST_URI` نبود و دانلود MongoDB بسته بود). تأیید مالک (2026-10-27، ویندوز، MongoDB محلی با Replica Set `rs0`، Database `shanilo_test`): `npm run test:integration` = 13 از 13 PASS (شامل 5 تست `runInTransaction`)، `lint`، `typecheck`، `npm test` (285 از 285)، `build` و `smoke:health` (5 از 5) PASS. خروجی `connect_failed` در stderr انتظار می‌رود. `rs.status().myState` = 1. هنوز بدون Schema، Repository، `operation_records` و تصمیم BSON Money (O-11).
- Repository Foundation (PR #5، Merge شد): فقط زیرساخت مشترک. بدون Repository یا Model کسب‌وکار. جزئیات و مثال‌ها: `docs/repositories/README.md`. کد: `src/lib/repositories` (`types.ts`: `RepositoryContext` با `session` اختیاری، `NO_SESSION`، `paginationParams` با حد `MAX_PAGE_SIZE = 100`؛ `errors.ts`: `DuplicateKeyError` برای کد 11000، `RepositoryOperationError` برای خطای ناشناخته، NotFound از `NotFoundError` موجود؛ `mongoose/adapter.ts`: `createMongooseAdapter` با Model تزریق‌شده، `lean`، Projection، Mapper دستی، Allowlist برای Filter، Create و Update، و بدون Operator آزاد؛ `mongoose/mapping.ts`، `mongoose/pagination.ts`). قوانین: Repository فقط Data Access است. Service صاحب Transaction است. Session فقط صریح از راه `RepositoryContext` می‌رسد. Repository هرگز Session را شروع، Commit، Abort یا End نمی‌کند. `transaction.ts` و `connection.ts` تغییر نکردند. تست Unit: `tests/repositories-*.test.ts`. تست Integration: `tests-integration/repository.integration.test.ts` (نیاز به `MONGODB_TEST_URI`، با همان Guardهای قبلی). این تست‌ها در محیط Claude اجرا نشدند (MongoDB در دسترس نبود). Owner باید آن‌ها را روی Replica Set تست اجرا کند.
- BSON Money Representation (O-11، تصمیم Owner 2026-11-29، PR `phase-3/bson-long-money`، منتظر Review و Merge): Money در MongoDB = BSON `long` (Int64). Schema = Mongoose `BigInt`. Domain همان `number` با Safe Integer است و تغییر نکرد. `src/lib/repositories/mongoose/money.ts`: `toPersistedMoney` (Money → `PersistedMoney` با `bigint`، فقط راه ورود `bigint` به Adapter) و `moneyFromPersistence` (فقط `bigint` Safe را به `number` برمی‌گرداند. int32، double، `Long` و مقدار خارج از Safe Integer رد می‌شوند). `money-schema.ts`: `moneySchema` (Embedded، `BigInt` فقط با Setter سخت‌گیر و Validator دامنه Safe، ارز فقط TOMAN). Adapter: `useBigInt64` روی هر خواندن Lean، رد هر `bigint` بیرون از `PersistedMoney`، و رد `bigint` در DTO (`BigIntLeakError`). نسخه بررسی‌شده: Mongoose 9.13.1. `connection.ts` و `transaction.ts` تغییر نکردند. بدون Model یا Repository کسب‌وکار، بدون Migration، بدون Index. مستند: `docs/repositories/money-persistence.md`. تست Unit: `tests/money-persistence.test.ts`. تست Integration با بررسی `$type` = `long`: `tests-integration/money-persistence.integration.test.ts`. تست Integration در محیط Claude اجرا نشد (MongoDB نبود). Owner باید آن را روی Replica Set تست اجرا کند. Phase 3 کامل نیست: Index & Migration Foundation Remaining است.
- تصمیم Owner (strictQuery): `strictQuery` گزینه Connection نیست. Mongoose آن را هنگام ساخت Schema می‌خواند. هر Domain Schema باید در زمان ایجاد صراحتاً `strictQuery: true` داشته باشد. `mongoose.set("strictQuery", true)` در `connection.ts` فقط پیش‌فرض سراسری است و جای این قانون را نمی‌گیرد. فعلاً هیچ Schema ساخته نشده است.
- تصمیم Owner (Connection): پروژه از Default Mongoose Connection استفاده می‌کند: `mongoose.connect()` و `mongoose.connection`. فعلاً `createConnection()` استفاده نمی‌شود.
- Project Docs (Master Prompt و Operating Rules) با تصمیم‌های DB-01 تا DB-03 هماهنگ شدند. روش Deploy روی VPS (CI/CD، Process Manager، Reverse Proxy، HTTPS، Rollback) هنوز OPEN است.

## 18.5 Security Audit (Production Readiness)

Branch `security/production-readiness`. جزئیات: `docs/scope/security-audit.md`. این repo فقط پایه Next.js است و بیشتر S1..S29 مربوط به Legacy یا فازهای بعدی‌اند. اضافه شد: Header امنیتی در `next.config.ts`، Redaction برای Token در متن، `tests/security-guard.test.ts` (فهرست Route بررسی‌شده، ممنوعیت الگوهای خطرناک، بررسی `.env.example`). هر Route Handler جدید باید در `REVIEWED_ROUTES` آن تست ثبت شود.

## 19. Next Phase

Phase 3 In Progress (بخش 2). Remaining: BSON Money Representation (In Review)، Index & Migration Foundation. هر Step فقط با تأیید Owner شروع می‌شود. Phase 4 شروع نشده. به Phase بعدی خودکار وارد نشو. جزئیات Step 1 تا 3: بخش 18. محدوده: `docs/scope/phase-3-scope-lock.md`. اگر Conflict جدید پیدا شد، قبل از تغییر معماری Decision Review بده.
