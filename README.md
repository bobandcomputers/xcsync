<div dir="rtl">

# xcsync

فارسی | <span dir="ltr">[English](README.en.md)</span>

ابزار <span dir="ltr">xcsync</span> فهرست مدل‌های <span dir="ltr"><code>/models</code></span> در <span dir="ltr">OpenCode</span> را با رابط‌های سازگار با <span dir="ltr">OpenAI</span> همگام می‌کند. اگر مدلی موقتاً در فهرست ارائه‌دهنده نباشد، <span dir="ltr">xcsync</span> آن را پنهان می‌کند و انتخاب شما را برای زمان بازگشت مدل نگه می‌دارد.

برای اجرای <span dir="ltr">xcsync</span>، فرمان <span dir="ltr">[OpenCode](https://opencode.ai/docs/)</span> نسخهٔ ۲.۴.۳ یا نسخه‌ای جدیدتر از شاخهٔ ۲ باید در <span dir="ltr"><code>PATH</code></span> باشد. نصب‌کنندهٔ بومی و بستهٔ رسمی <span dir="ltr">npm</span> پشتیبانی می‌شوند؛ بستهٔ <span dir="ltr">npm</span> باینری بومی مناسب سیستم را نصب می‌کند. نصب جداگانهٔ <span dir="ltr">Bun</span> لازم نیست؛ <span dir="ltr">xcsync</span> از محیط اجرای داخلی <span dir="ltr">OpenCode</span> با <span dir="ltr"><code>BUN_BE_BUN=1</code></span> استفاده می‌کند.

## نصب

نصب‌کننده‌ها فایل <span dir="ltr"><code>xcsync.js</code></span> را از [نسخه‌های منتشرشده](https://github.com/bobandcomputers/xcsync/releases/latest) در <span dir="ltr">GitHub</span> می‌گیرند، مقدار <span dir="ltr">SHA-256</span> آن را با <span dir="ltr"><code>SHA256SUMS</code></span> تطبیق می‌دهند و فرمان <span dir="ltr"><code>xcsync</code></span> را می‌سازند.

### لینوکس <span dir="ltr">x64</span> یا <span dir="ltr">ARM64</span> با <span dir="ltr">glibc</span>

```sh
curl -fsSL https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.sh | sh
```

### ویندوز <span dir="ltr">x64</span> یا <span dir="ltr">ARM64</span> در <span dir="ltr">PowerShell</span>

```powershell
Invoke-Expression (Invoke-RestMethod https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.ps1)
```

اگر قبلاً نسخهٔ قدیمی <span dir="ltr"><code>xcsync.exe</code></span> را در ویندوز نصب کرده‌اید، پیش از اجرای نصب‌کننده آن را حذف کنید.

### نصب و اجرا از کد منبع

برای اجرای <span dir="ltr">xcsync</span> از یک نسخهٔ محلی از مخزن، <span dir="ltr">Git</span> و <span dir="ltr">[Bun](https://bun.com)</span> نسخهٔ ۱.۴.۴ را نصب کنید و این فرمان‌ها را اجرا کنید:

```sh
git clone https://github.com/bobandcomputers/xcsync.git
cd xcsync
bun install --frozen-lockfile
bun run start
```

## اتصال حساب

۱. راهنمای تعاملی را با فرمان <span dir="ltr"><code>xcsync</code></span> باز کنید و گزینه‌های <span dir="ltr">Set up a provider</span> و <span dir="ltr">OpenCode</span> را انتخاب کنید.
۲. یک شناسهٔ کوتاه مثل <span dir="ltr"><code>work</code></span> برای حساب بگذارید. نشانی پایهٔ رابط برنامه‌نویسی ارائه‌دهنده را وارد کنید و اگر لازم است نسخهٔ آن را هم بنویسید، مثلاً <span dir="ltr"><code>https://api.example.com/v1</code></span>. پیش از وارد کردن کلید در ورودی مخفی، نشانی نمایش‌داده‌شده را بررسی کنید.
۳. با توجه به مستندات ارائه‌دهنده، <span dir="ltr">Chat Completions</span> یا <span dir="ltr">Responses API</span> را انتخاب کنید.
۴. همهٔ مدل‌ها را انتخاب کنید یا نام آن‌ها را جست‌وجو کنید. با کلیدهای جهت‌دار جابه‌جا شوید، با <span dir="ltr"><code>Tab</code></span> مدل را انتخاب یا از انتخاب خارج کنید و با <span dir="ltr"><code>Enter</code></span> تأیید کنید.
۵. فاصلهٔ همگام‌سازی را انتخاب کنید یا به‌روزرسانی دستی را فعال کنید، سپس تنظیمات را ذخیره کنید.
۶. در <span dir="ltr">OpenCode</span> دستور <span dir="ltr"><code>/models</code></span> را باز کنید و زیر حساب <span dir="ltr"><code>work</code></span> یک مدل را انتخاب کنید. شناسهٔ کامل مدل با <span dir="ltr"><code>xcsync-work/</code></span> شروع می‌شود. اگر تغییرات را ندیدید، چند ثانیه صبر کنید و سپس <span dir="ltr"><code>/reload</code></span> را اجرا کنید.

برای افزودن حساب دیگر، این مراحل را با شناسه‌ای متفاوت تکرار کنید. هر حساب کلید و انتخاب مدل جداگانه دارد. <span dir="ltr">xcsync</span> به ارائه‌دهندگان دیگر یا مدل انتخاب‌شده برای نشست شما دست نمی‌زند.

## فرمان‌ها

| فرمان | کاربرد |
| --- | --- |
| <span dir="ltr"><code>xcsync</code></span> | باز کردن راهنمای تعاملی |
| <span dir="ltr"><code>xcsync configure</code></span> | افزودن ارائه‌دهنده |
| <span dir="ltr"><code>xcsync sync</code></span> | به‌روزرسانی همهٔ حساب‌ها و نمایش شناسه‌های اضافه‌شده یا ناپدیدشده |
| <span dir="ltr"><code>xcsync status</code></span> | نمایش تعداد مدل‌های فعال، آخرین بررسی موفق و خطاها |
| <span dir="ltr"><code>xcsync providers</code></span> | تغییر مدل‌ها، فاصلهٔ همگام‌سازی یا کلید، یا حذف حساب |
| <span dir="ltr"><code>xcsync restore</code></span> | برگرداندن انتخاب مدل و فاصلهٔ همگام‌سازی قبلی حساب‌های موجود |
| <span dir="ltr"><code>xcsync uninstall</code></span> | حذف حساب‌ها، افزونه، داده‌ها و فایل‌های نصب‌شدهٔ <span dir="ltr">xcsync</span> |

## همگام‌سازی چطور کار می‌کند

وقتی افزونهٔ <span dir="ltr">OpenCode</span> فعال است، فهرست مدل‌ها هر ۵، ۱۵، ۳۰ یا ۶۰ دقیقه به‌روز می‌شود. پس از راه‌اندازی می‌توانید از <span dir="ltr">xcsync</span> خارج شوید. در حالت دستی، <span dir="ltr">xcsync</span> فقط هنگام راه‌اندازی، تعویض کلید یا اجرای <span dir="ltr"><code>xcsync sync</code></span> فهرست را می‌گیرد. اگر همگام‌سازی شکست بخورد، ابزار خط فرمان با کد خروج غیرصفر پایان می‌یابد.

برای دریافت فهرست مدل‌ها، <span dir="ltr">xcsync</span> با احراز هویت <span dir="ltr">Bearer</span> یک درخواست <span dir="ltr"><code>GET</code></span> به نشانی پایه به‌اضافهٔ <span dir="ltr"><code>/models</code></span> می‌فرستد. پاسخ باید فهرست کامل مدل‌ها باشد، مانند <span dir="ltr"><code>{"data":[{"id":"org/model"}]}</code></span>. این درخواست‌ها هیچ متنی تولید نمی‌کنند. اگر شناسهٔ مدل دقیقاً با مدلی که <span dir="ltr">OpenCode</span> می‌شناسد مطابقت داشته باشد، افزونه گونه‌های مدل و قابلیت فراخوانی ابزار را از آن می‌گیرد. مدل‌های بدون تطبیق از پیش‌فرض‌های <span dir="ltr">OpenCode</span> استفاده می‌کنند که پشتیبانی ابزار را مفروض می‌گیرد. <span dir="ltr"><code>xcsync</code></span> پشتیبانی واقعی مدل یا رابط را با درخواست تولید آزمایش نمی‌کند.

اگر نشانی پاسخ ندهد، خطا برگرداند یا فهرستی خالی یا نامعتبر بفرستد، <span dir="ltr">xcsync</span> آخرین فهرست موفق را نگه می‌دارد. برای دیدن جزئیات، <span dir="ltr"><code>xcsync status</code></span> را اجرا کنید. برای خطای <span dir="ltr">HTTP 401</span> یا <span dir="ltr">403</span>، مجوز حساب را بررسی کنید یا کلید را عوض کنید. برای خطای <span dir="ltr">404</span>، بررسی کنید نشانی پایه مسیر درست، مثلاً <span dir="ltr"><code>/v1</code></span> را داشته باشد. به‌جز آزمایش روی دستگاه خودتان، از <span dir="ltr">HTTPS</span> استفاده کنید. تغییرمسیرهای <span dir="ltr">HTTP</span> و فهرست‌های صفحه‌بندی‌شده پشتیبانی نمی‌شوند.

## ذخیره‌سازی، به‌روزرسانی و حذف

<span dir="ltr">OpenCode</span> کلیدها را در پایگاه دادهٔ محلی اطلاعات ورود نگه می‌دارد. فرمان <span dir="ltr"><code>opencode debug paths config</code></span> مسیر پوشه‌ای را نشان می‌دهد که <span dir="ltr"><code>plugins/xcsync/index.js</code></span> و پوشهٔ <span dir="ltr"><code>xcsync/</code></span> در آن قرار دارند. پوشهٔ <span dir="ltr"><code>xcsync/</code></span> تنظیمات، یک نسخهٔ پشتیبان و شناسه‌های ذخیره‌شدهٔ مدل‌ها را نگه می‌دارد. راهنمای تعاملی فایل‌های <span dir="ltr"><code>opencode.json</code></span> و <span dir="ltr"><code>opencode.jsonc</code></span> را تغییر نمی‌دهد. دربارهٔ نگهداری کلیدها در [<span dir="ltr">SECURITY.md</span>](SECURITY.md) بخوانید.

برای به‌روزرسانی، نصب‌کننده را دوباره اجرا کنید و سپس <span dir="ltr"><code>xcsync sync</code></span> را بزنید تا افزونه هم به‌روز شود. برای حذف کامل، <span dir="ltr"><code>xcsync uninstall</code></span> را اجرا و تأیید کنید. این فرمان همهٔ کلیدهای <span dir="ltr">xcsync</span> را از اطلاعات ورود <span dir="ltr">OpenCode</span>، افزونه، تنظیمات، نسخهٔ پشتیبان، حافظهٔ نهان مدل‌ها، راه‌انداز، بسته و فایل‌های بررسی صحت را حذف می‌کند. در ویندوز، مسیر نصب را از <span dir="ltr"><code>Path</code></span> کاربر هم برمی‌دارد. برای اجرای آگاهانه و بدون پرسش تأیید، از <span dir="ltr"><code>xcsync uninstall --yes</code></span> استفاده کنید. خود <span dir="ltr">OpenCode</span> و ارائه‌دهندگان دیگر حذف نمی‌شوند.

## ساخت و بررسی کد منبع

از پوشهٔ اصلی مخزن این فرمان‌ها را اجرا کنید:

```sh
bun run check
bun test
bun run build
```

برای اجرای بستهٔ ساخته‌شده، <span dir="ltr"><code>bun dist/xcsync.js</code></span> را بزنید. راهنمای انتشار در [<span dir="ltr">CONTRIBUTING.md</span>](CONTRIBUTING.md) است.

## مجوز

[MIT](LICENSE)

</div>
