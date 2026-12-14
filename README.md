<div dir="rtl">

# xcsync

فارسی | <span dir="ltr">[English](README.en.md)</span>

<span dir="ltr">xcsync</span> فهرست مدل‌های <span dir="ltr">OpenCode</span> را با مدل‌های ارائه‌دهنده هماهنگ می‌کند. اگر مدلی موقتاً ناپدید شود، انتخاب شما را حفظ می‌کند.

به نسخهٔ خط فرمان <span dir="ltr">[OpenCode](https://opencode.ai/docs/)</span> (نسخهٔ <span dir="ltr">2.4.3</span> یا جدیدتر از شاخهٔ ۲) و نشانی و کلید <span dir="ltr">API</span> یک سرویس سازگار با <span dir="ltr">OpenAI</span> نیاز دارید.

## نصب

در ویندوز <span dir="ltr">PowerShell</span> و در لینوکس ترمینال را باز کنید. فقط دستور مربوط به سیستم خود را کپی کنید، در همان پنجره بچسبانید و <span dir="ltr">Enter</span> را بزنید.

**لینوکس**

<div dir="ltr">

```sh
curl -fsSL https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.sh | sh
```

</div>

**ویندوز**

<div dir="ltr">

```powershell
Invoke-Expression (Invoke-RestMethod https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.ps1)
```

</div>

## اتصال حساب

بعد از نصب، این دستور را در همان پنجره اجرا کنید.

<div dir="ltr">

```sh
xcsync configure
```

</div>

1. گزینهٔ <span dir="ltr">OpenCode</span> را انتخاب کنید و نام کوتاهی مثل <span dir="ltr"><code>work</code></span> برای حساب بگذارید.
2. نشانی پایهٔ <span dir="ltr">API</span> سرویس را وارد کنید. نشانی را بررسی کنید و بعد کلید را وارد کنید.
3. طبق راهنمای سرویس، نوع درخواست را انتخاب کنید. مدل‌ها و زمان‌بندی به‌روزرسانی را مشخص و تنظیمات را ذخیره کنید.
4. **داخل <span dir="ltr">OpenCode</span>** دستور <span dir="ltr"><code>/models</code></span> را اجرا کنید و از فهرست مدل‌های حسابتان یکی را انتخاب کنید.

اگر مدل‌ها را نمی‌بینید، چند ثانیه صبر کنید و در <span dir="ltr">OpenCode</span> دستور <span dir="ltr"><code>/reload</code></span> را اجرا کنید.

<details>
<summary>آزمایش پاسخ مدل‌ها</summary>

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، ارائه‌دهنده را انتخاب کنید و گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> را بزنید. می‌توانید مدل‌های فعال، همهٔ مدل‌های فهرست یا چند مدل به انتخاب خودتان را آزمایش کنید. این آزمایش انتخاب مدل‌های شما را تغییر نمی‌دهد و در <span dir="ltr">OpenCode</span> گفت‌وگوی جدیدی ایجاد نمی‌کند.

پس از تأیید شما، <span dir="ltr">OpenCode</span> با حساب شما نزد همان ارائه‌دهنده از هر مدل می‌خواهد سلام کند. متن پاسخ و مدت‌زمان پاسخ‌گویی هر مدل را می‌بینید. اگر مدلی متن تولید نکند یا بیش از ۶۰ ثانیه طول بکشد، پیام خطا می‌بینید. ممکن است ارائه‌دهنده برای هر درخواست هزینه بگیرد. برای توقف، <span dir="ltr"><code>Ctrl+C</code></span> را بزنید.

</details>

<details>
<summary>فرمان‌ها، به‌روزرسانی و حذف</summary>

| فرمان | کاربرد |
| --- | --- |
| <span dir="ltr"><code>xcsync</code></span> | باز کردن راهنمای تعاملی |
| <span dir="ltr"><code>xcsync configure</code></span> | افزودن ارائه‌دهنده |
| <span dir="ltr"><code>xcsync sync</code></span> | به‌روزرسانی همهٔ حساب‌ها و نمایش شناسه‌های اضافه‌شده یا ناپدیدشده |
| <span dir="ltr"><code>xcsync status</code></span> | نمایش تعداد مدل‌های فعال، آخرین بررسی موفق و خطاها |
| <span dir="ltr"><code>xcsync providers</code></span> | آزمایش پاسخ مدل‌ها، تغییر مدل‌ها، فاصلهٔ همگام‌سازی یا کلید، یا حذف حساب |
| <span dir="ltr"><code>xcsync restore</code></span> | برگرداندن انتخاب مدل و فاصلهٔ همگام‌سازی قبلی حساب‌های موجود |
| <span dir="ltr"><code>xcsync uninstall</code></span> | حذف حساب‌ها، افزونه، داده‌ها و فایل‌های نصب‌شدهٔ <span dir="ltr">xcsync</span> |

برای به‌روزرسانی، دستور نصب را دوباره اجرا کنید و بعد <span dir="ltr"><code>xcsync sync</code></span> را بزنید. هنگام حذف، برنامه از شما تأیید می‌گیرد. <span dir="ltr">OpenCode</span> و حساب‌های دیگر باقی می‌مانند.

</details>

<details>
<summary>سازگاری، رفع مشکل و جزئیات فنی</summary>

ویندوز و لینوکس با <span dir="ltr">glibc</span> روی <span dir="ltr">x64</span> و <span dir="ltr">ARM64</span> پشتیبانی می‌شوند. می‌توانید <span dir="ltr">OpenCode</span> را مستقیم یا با <span dir="ltr">npm</span> نصب کنید. در ویندوز، اگر فایل قدیمی <span dir="ltr"><code>xcsync.exe</code></span> را دارید، پیش از نصب آن را حذف کنید.

وقتی افزونهٔ <span dir="ltr">OpenCode</span> فعال است، فهرست مدل‌ها هر ۵، ۱۵، ۳۰ یا ۶۰ دقیقه به‌روز می‌شود. پس از راه‌اندازی می‌توانید از <span dir="ltr">xcsync</span> خارج شوید. در حالت دستی، <span dir="ltr">xcsync</span> فقط هنگام راه‌اندازی، تعویض کلید یا اجرای <span dir="ltr"><code>xcsync sync</code></span> فهرست را می‌گیرد. اگر همگام‌سازی شکست بخورد، ابزار خط فرمان با کد خروج غیرصفر پایان می‌یابد.

برای دریافت فهرست مدل‌ها، <span dir="ltr">xcsync</span> با احراز هویت <span dir="ltr">Bearer</span> یک درخواست <span dir="ltr"><code>GET</code></span> به نشانی پایه به‌اضافهٔ <span dir="ltr"><code>/models</code></span> می‌فرستد. پاسخ باید فهرست کامل مدل‌ها باشد، مانند <span dir="ltr"><code>{"data":[{"id":"org/model"}]}</code></span>. همگام‌سازی دستی و خودکار فقط فهرست مدل‌ها را می‌گیرند. گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> از طریق <span dir="ltr"><code>experimental.generate.text</code></span> در <span dir="ltr">OpenCode</span> و با قالب درخواستی که برای ارائه‌دهنده انتخاب کرده‌اید، پاسخ مدل‌ها را آزمایش می‌کند.

اگر شناسهٔ مدل دقیقاً با مدلی که <span dir="ltr">OpenCode</span> می‌شناسد مطابقت داشته باشد، افزونه گونه‌های مدل و قابلیت فراخوانی ابزار را از آن می‌گیرد. مدل‌های بدون تطبیق از پیش‌فرض‌های <span dir="ltr">OpenCode</span> استفاده می‌کنند که پشتیبانی ابزار را مفروض می‌گیرد. آزمایش پاسخ فقط تولید متن را بررسی می‌کند.

اگر نشانی پاسخ ندهد، خطا برگرداند یا فهرستی خالی یا نامعتبر بفرستد، <span dir="ltr">xcsync</span> آخرین فهرست موفق را نگه می‌دارد. برای دیدن جزئیات، <span dir="ltr"><code>xcsync status</code></span> را اجرا کنید. برای خطای <span dir="ltr">HTTP 401</span> یا <span dir="ltr">403</span>، مجوز حساب را بررسی کنید یا کلید را عوض کنید. برای خطای <span dir="ltr">404</span>، بررسی کنید نشانی پایه مسیر درست، مثلاً <span dir="ltr"><code>/v1</code></span> را داشته باشد. به‌جز آزمایش روی دستگاه خودتان، از <span dir="ltr">HTTPS</span> استفاده کنید. تغییرمسیرهای <span dir="ltr">HTTP</span> و فهرست‌های صفحه‌بندی‌شده پشتیبانی نمی‌شوند.

### ذخیره‌سازی و حذف

<span dir="ltr">OpenCode</span> کلیدها را در پایگاه دادهٔ محلی اطلاعات ورود نگه می‌دارد. فرمان <span dir="ltr"><code>opencode debug paths config</code></span> مسیر پوشه‌ای را نشان می‌دهد که <span dir="ltr"><code>plugins/xcsync/index.js</code></span> و پوشهٔ <span dir="ltr"><code>xcsync/</code></span> در آن قرار دارند. پوشهٔ <span dir="ltr"><code>xcsync/</code></span> تنظیمات، یک نسخهٔ پشتیبان و شناسه‌های ذخیره‌شدهٔ مدل‌ها را نگه می‌دارد. راهنمای تعاملی فایل‌های <span dir="ltr"><code>opencode.json</code></span> و <span dir="ltr"><code>opencode.jsonc</code></span> را تغییر نمی‌دهد. دربارهٔ نگهداری کلیدها در [<span dir="ltr">SECURITY.md</span>](SECURITY.md) بخوانید.

برای به‌روزرسانی، نصب‌کننده را دوباره اجرا کنید و سپس <span dir="ltr"><code>xcsync sync</code></span> را بزنید تا افزونه هم به‌روز شود. برای حذف کامل، <span dir="ltr"><code>xcsync uninstall</code></span> را اجرا و تأیید کنید. این فرمان همهٔ کلیدهای <span dir="ltr">xcsync</span> را از اطلاعات ورود <span dir="ltr">OpenCode</span>، افزونه، تنظیمات، نسخهٔ پشتیبان، حافظهٔ نهان مدل‌ها، راه‌انداز، بسته و فایل‌های بررسی صحت را حذف می‌کند. در ویندوز، مسیر نصب را از <span dir="ltr"><code>Path</code></span> کاربر هم برمی‌دارد. برای اجرای آگاهانه و بدون پرسش تأیید، از <span dir="ltr"><code>xcsync uninstall --yes</code></span> استفاده کنید. خود <span dir="ltr">OpenCode</span> و ارائه‌دهندگان دیگر حذف نمی‌شوند.

</details>

<details>
<summary>اجرا و ساخت از کد منبع</summary>

برای اجرای <span dir="ltr">xcsync</span> از مخزن، <span dir="ltr">Git</span> و <span dir="ltr">Bun</span> نسخهٔ <span dir="ltr">1.4.4</span> لازم است:

<div dir="ltr">

```sh
git clone https://github.com/bobandcomputers/xcsync.git
cd xcsync
bun install --frozen-lockfile
bun run start
```

</div>

از پوشهٔ اصلی مخزن این فرمان‌ها را اجرا کنید:

<div dir="ltr">

```sh
bun run check
bun test
bun run build
```

</div>

برای اجرای بستهٔ ساخته‌شده، <span dir="ltr"><code>bun dist/xcsync.js</code></span> را بزنید. راهنمای انتشار در [<span dir="ltr">CONTRIBUTING.md</span>](CONTRIBUTING.md) است.

</details>

[MIT](LICENSE)

</div>
