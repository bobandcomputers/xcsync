<div dir="rtl">

# xcsync

[English](README.en.md) | فارسی

<bdi dir="ltr">xcsync</bdi> فهرست مدل‌های <bdi dir="ltr"><code>/models</code></bdi> در <bdi dir="ltr">OpenCode</bdi> را با رابط‌های سازگار با <bdi dir="ltr">OpenAI</bdi> همگام می‌کند. اگر مدلی موقتاً در فهرست ارائه‌دهنده نباشد، <bdi dir="ltr">xcsync</bdi> آن را پنهان می‌کند و انتخاب شما را برای زمان بازگشت مدل نگه می‌دارد.

برای اجرای <bdi dir="ltr">xcsync</bdi>، <bdi dir="ltr">[OpenCode](https://opencode.ai/docs/)</bdi> بومی نسخهٔ ۲.۴.۳ یا نسخه‌ای جدیدتر از شاخهٔ ۲ باید در <bdi dir="ltr"><code>PATH</code></bdi> باشد. نصب جداگانهٔ <bdi dir="ltr">Bun</bdi> لازم نیست؛ <bdi dir="ltr">xcsync</bdi> از محیط اجرای داخلی <bdi dir="ltr">OpenCode</bdi> با <bdi dir="ltr"><code>BUN_BE_BUN=1</code></bdi> استفاده می‌کند. نسخه‌هایی که این حالت را فعال نکنند سازگار نیستند.

## نصب

نصب‌کننده‌ها فایل <bdi dir="ltr"><code>xcsync.js</code></bdi> را از [نسخه‌های منتشرشده](https://github.com/bobandcomputers/xcsync/releases/latest) در <bdi dir="ltr">GitHub</bdi> می‌گیرند، مقدار <bdi dir="ltr">SHA-256</bdi> آن را با <bdi dir="ltr"><code>SHA256SUMS</code></bdi> تطبیق می‌دهند و فرمان <bdi dir="ltr"><code>xcsync</code></bdi> را می‌سازند.

### لینوکس <bdi dir="ltr">x64</bdi> یا <bdi dir="ltr">ARM64</bdi> با <bdi dir="ltr">glibc</bdi>

```sh
curl -fsSL https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.sh | sh
```

### ویندوز <bdi dir="ltr">x64</bdi> یا <bdi dir="ltr">ARM64</bdi> در <bdi dir="ltr">PowerShell</bdi>

```powershell
Invoke-Expression (Invoke-RestMethod https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.ps1)
```

اگر قبلاً نسخهٔ قدیمی <bdi dir="ltr"><code>xcsync.exe</code></bdi> را در ویندوز نصب کرده‌اید، پیش از اجرای نصب‌کننده آن را حذف کنید.

### نصب و اجرا از کد منبع

برای اجرای <bdi dir="ltr">xcsync</bdi> از یک نسخهٔ محلی از مخزن، <bdi dir="ltr">Git</bdi> و <bdi dir="ltr">[Bun](https://bun.com)</bdi> نسخهٔ ۱.۴.۴ را نصب کنید و این فرمان‌ها را اجرا کنید:

```sh
git clone https://github.com/bobandcomputers/xcsync.git
cd xcsync
bun install --frozen-lockfile
bun run start
```

## اتصال حساب

۱. <bdi dir="ltr"><code>xcsync</code></bdi> را اجرا کنید و گزینه‌های <bdi dir="ltr">Set up a provider</bdi> و <bdi dir="ltr">OpenCode</bdi> را انتخاب کنید.
۲. یک شناسهٔ کوتاه مثل <bdi dir="ltr"><code>work</code></bdi> برای حساب بگذارید. نشانی پایهٔ رابط برنامه‌نویسی ارائه‌دهنده را وارد کنید و اگر لازم است نسخهٔ آن را هم بنویسید، مثلاً <bdi dir="ltr"><code>https://api.example.com/v1</code></bdi>. پیش از وارد کردن کلید در ورودی مخفی، نشانی نمایش‌داده‌شده را بررسی کنید.
۳. با توجه به مستندات ارائه‌دهنده، <bdi dir="ltr">Chat Completions</bdi> یا <bdi dir="ltr">Responses API</bdi> را انتخاب کنید.
۴. همهٔ مدل‌ها را انتخاب کنید یا نام آن‌ها را جست‌وجو کنید. با کلیدهای جهت‌دار جابه‌جا شوید، با <bdi dir="ltr"><code>Tab</code></bdi> مدل را انتخاب یا از انتخاب خارج کنید و با <bdi dir="ltr"><code>Enter</code></bdi> تأیید کنید.
۵. فاصلهٔ همگام‌سازی را انتخاب کنید یا به‌روزرسانی دستی را فعال کنید، سپس تنظیمات را ذخیره کنید.
۶. در <bdi dir="ltr">OpenCode</bdi> دستور <bdi dir="ltr"><code>/models</code></bdi> را باز کنید و زیر حساب <bdi dir="ltr"><code>work</code></bdi> یک مدل را انتخاب کنید. شناسهٔ کامل مدل با <bdi dir="ltr"><code>xcsync-work/</code></bdi> شروع می‌شود. اگر تغییرات را ندیدید، چند ثانیه صبر کنید و سپس <bdi dir="ltr"><code>/reload</code></bdi> را اجرا کنید.

برای افزودن حساب دیگر، این مراحل را با شناسه‌ای متفاوت تکرار کنید. هر حساب کلید و انتخاب مدل جداگانه دارد. <bdi dir="ltr">xcsync</bdi> به ارائه‌دهندگان دیگر یا مدل انتخاب‌شده برای نشست شما دست نمی‌زند.

## فرمان‌ها

| فرمان | کاربرد |
| --- | --- |
| <bdi dir="ltr"><code>xcsync</code></bdi> | باز کردن راهنمای تعاملی |
| <bdi dir="ltr"><code>xcsync configure</code></bdi> | افزودن ارائه‌دهنده |
| <bdi dir="ltr"><code>xcsync sync</code></bdi> | به‌روزرسانی همهٔ حساب‌ها و نمایش شناسه‌های اضافه‌شده یا ناپدیدشده |
| <bdi dir="ltr"><code>xcsync status</code></bdi> | نمایش تعداد مدل‌های فعال، آخرین بررسی موفق و خطاها |
| <bdi dir="ltr"><code>xcsync providers</code></bdi> | تغییر مدل‌ها، فاصلهٔ همگام‌سازی یا کلید، یا حذف حساب |
| <bdi dir="ltr"><code>xcsync restore</code></bdi> | برگرداندن انتخاب مدل و فاصلهٔ همگام‌سازی قبلی حساب‌های موجود |

## همگام‌سازی چطور کار می‌کند

وقتی افزونهٔ <bdi dir="ltr">OpenCode</bdi> فعال است، فهرست مدل‌ها هر ۵، ۱۵، ۳۰ یا ۶۰ دقیقه به‌روز می‌شود. پس از راه‌اندازی می‌توانید از <bdi dir="ltr">xcsync</bdi> خارج شوید. در حالت دستی، <bdi dir="ltr">xcsync</bdi> فقط هنگام راه‌اندازی، تعویض کلید یا اجرای <bdi dir="ltr"><code>xcsync sync</code></bdi> فهرست را می‌گیرد. اگر همگام‌سازی شکست بخورد، ابزار خط فرمان با کد خروج غیرصفر پایان می‌یابد.

<bdi dir="ltr">xcsync</bdi> برای دریافت مدل‌ها، با احراز هویت <bdi dir="ltr">Bearer</bdi> یک درخواست <bdi dir="ltr"><code>GET</code></bdi> به نشانی پایه به‌اضافهٔ <bdi dir="ltr"><code>/models</code></bdi> می‌فرستد. پاسخ باید فهرست کامل مدل‌ها باشد، مانند <bdi dir="ltr"><code>{"data":[{"id":"org/model"}]}</code></bdi>. این درخواست‌ها هیچ متنی تولید نمی‌کنند. اگر شناسهٔ مدل دقیقاً با مدلی که <bdi dir="ltr">OpenCode</bdi> می‌شناسد مطابقت داشته باشد، افزونه گونه‌های مدل و قابلیت فراخوانی ابزار را از آن می‌گیرد. مدل‌های بدون تطبیق از پیش‌فرض‌های <bdi dir="ltr">OpenCode</bdi> استفاده می‌کنند که پشتیبانی ابزار را مفروض می‌گیرد. <bdi dir="ltr"><code>xcsync</code></bdi> پشتیبانی واقعی مدل یا رابط را با درخواست تولید آزمایش نمی‌کند.

اگر نشانی پاسخ ندهد، خطا برگرداند یا فهرستی خالی یا نامعتبر بفرستد، <bdi dir="ltr">xcsync</bdi> آخرین فهرست موفق را نگه می‌دارد. برای دیدن جزئیات، <bdi dir="ltr"><code>xcsync status</code></bdi> را اجرا کنید. برای خطای <bdi dir="ltr">HTTP 401</bdi> یا <bdi dir="ltr">403</bdi>، مجوز حساب را بررسی کنید یا کلید را عوض کنید. برای خطای <bdi dir="ltr">404</bdi>، بررسی کنید نشانی پایه مسیر درست، مثلاً <bdi dir="ltr"><code>/v1</code></bdi> را داشته باشد. به‌جز آزمایش روی دستگاه خودتان، از <bdi dir="ltr">HTTPS</bdi> استفاده کنید. تغییرمسیرهای <bdi dir="ltr">HTTP</bdi> و فهرست‌های صفحه‌بندی‌شده پشتیبانی نمی‌شوند.

## ذخیره‌سازی، به‌روزرسانی و حذف

<bdi dir="ltr">OpenCode</bdi> کلیدها را در پایگاه دادهٔ محلی اطلاعات ورود نگه می‌دارد. فرمان <bdi dir="ltr"><code>opencode debug paths config</code></bdi> مسیر پوشه‌ای را نشان می‌دهد که <bdi dir="ltr"><code>plugins/xcsync/index.js</code></bdi> و پوشهٔ <bdi dir="ltr"><code>xcsync/</code></bdi> در آن قرار دارند. پوشهٔ <bdi dir="ltr"><code>xcsync/</code></bdi> تنظیمات، یک نسخهٔ پشتیبان و شناسه‌های ذخیره‌شدهٔ مدل‌ها را نگه می‌دارد. راهنمای تعاملی فایل‌های <bdi dir="ltr"><code>opencode.json</code></bdi> و <bdi dir="ltr"><code>opencode.jsonc</code></bdi> را تغییر نمی‌دهد. دربارهٔ نگهداری کلیدها در [<bdi dir="ltr">SECURITY.md</bdi>](SECURITY.md) بخوانید.

برای به‌روزرسانی، نصب‌کننده را دوباره اجرا کنید و سپس <bdi dir="ltr"><code>xcsync sync</code></bdi> را بزنید تا افزونه هم به‌روز شود. برای حذف برنامه، ابتدا هر حساب را از <bdi dir="ltr"><code>xcsync providers</code></bdi> حذف کنید. با حذف آخرین حساب، افزونه هم حذف می‌شود. سپس پوشهٔ دادهٔ <bdi dir="ltr"><code>xcsync/</code></bdi> را پاک کنید. راه‌انداز، فایل <bdi dir="ltr"><code>xcsync.js</code></bdi> و فایل‌های <bdi dir="ltr"><code>.sha256</code></bdi> را از <bdi dir="ltr"><code>~/.local/bin</code></bdi> در لینوکس یا <bdi dir="ltr"><code>%LOCALAPPDATA%\Programs\xcsync</code></bdi> در ویندوز حذف کنید. در ویندوز، مسیر برنامه را از <bdi dir="ltr"><code>Path</code></bdi> کاربر هم بردارید.

## ساخت و بررسی کد منبع

از پوشهٔ اصلی مخزن این فرمان‌ها را اجرا کنید:

```sh
bun run check
bun test
bun run build
```

برای اجرای بستهٔ ساخته‌شده، <bdi dir="ltr"><code>bun dist/xcsync.js</code></bdi> را بزنید. راهنمای انتشار در [<bdi dir="ltr">CONTRIBUTING.md</bdi>](CONTRIBUTING.md) است.

## مجوز

[MIT](LICENSE)

</div>
