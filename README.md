<div dir="rtl">

# xcsync

فارسی | <span dir="ltr">[English](README.en.md)</span>

<span dir="ltr">xcsync</span> فهرست مدل‌ها و قابلیت‌های آن‌ها را در <span dir="ltr">OpenCode</span> به‌روز نگه می‌دارد و می‌تواند همان اتصال‌های ذخیره‌شدهٔ مدل را در <span dir="ltr">Claude Desktop</span> هم ارائه کند. اگر مدلی موقتاً از فهرست حذف شود و دوباره برگردد، انتخاب و تنظیمات اختصاصی شما برای آن مدل حفظ می‌شود.

برای استفاده از <span dir="ltr">OpenCode</span>، به <span dir="ltr">[OpenCode](https://opencode.ai/docs/)</span> نسخهٔ <span dir="ltr">2.4.3</span> یا جدیدتر و نشانی و کلید <span dir="ltr">API</span> یک سرویس سازگار با <span dir="ltr">OpenAI</span> یا <span dir="ltr">Anthropic</span> نیاز دارید. برای استفاده فقط با <span dir="ltr">Claude Desktop</span>، <span dir="ltr">xcsync</span> به <span dir="ltr">Bun</span> و نشانی و کلید <span dir="ltr">API</span> نیاز دارد. در لینوکس و ویندوز، <span dir="ltr">xcsync</span> می‌تواند از خط فرمان مستقل یا خط فرمان داخلی برنامهٔ دسکتاپ استفاده کند.

## نصب

برای پشتیبانی از <span dir="ltr">OpenCode</span> ابتدا برنامهٔ دسکتاپ یا خط فرمان مستقل آن را نصب کنید. اگر فقط از <span dir="ltr">Claude Desktop</span> استفاده می‌کنید، نصب <span dir="ltr">Bun</span> کافی است. سپس در ویندوز <span dir="ltr">PowerShell</span> و در لینوکس ترمینال را باز کنید. دستور مربوط به سیستم خود را کپی کنید، در همان پنجره بچسبانید و <span dir="ltr">Enter</span> را بزنید.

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
2. نشانی پایهٔ <span dir="ltr">API</span> قبلی را انتخاب کنید یا نشانی تازه‌ای وارد کنید. نشانی را بررسی کنید و بعد کلید را وارد کنید. نشانی‌ها برای راه‌اندازی بعدی ذخیره می‌شوند.
3. طبق راهنمای سرویس، یکی از قالب‌های <span dir="ltr">Chat Completions</span>، <span dir="ltr">Responses API</span> یا <span dir="ltr">Anthropic Messages</span> را انتخاب کنید. مدل‌ها را انتخاب یا با الگوهای شناسه فیلتر کنید، زمان‌بندی به‌روزرسانی را مشخص و تنظیمات را ذخیره کنید.
4. **داخل <span dir="ltr">OpenCode</span>** دستور <span dir="ltr"><code>/models</code></span> را اجرا کنید و از فهرست مدل‌های حسابتان یکی را انتخاب کنید.

اگر مدل‌ها را نمی‌بینید، چند ثانیه صبر کنید و در <span dir="ltr">OpenCode</span> دستور <span dir="ltr"><code>/reload</code></span> را اجرا کنید.

## استفاده با <span dir="ltr">Claude Desktop</span>

<span dir="ltr">xcsync</span> می‌تواند یک درگاه محلی سازگار با رابط <span dir="ltr">Anthropic</span> برای <span dir="ltr">Claude Desktop</span> اجرا کند. این همان روش کلی <span dir="ltr">9Router</span> است، با این تفاوت که درگاه فقط روی رایانهٔ شما فعال است و درخواست‌ها را مستقیم به ارائه‌دهنده‌ای که انتخاب می‌کنید می‌فرستد.

یک بار راه‌اندازی کنید:

<div dir="ltr">

```sh
xcsync claude configure
```

</div>

قالب رابط، نشانی پایه، کلید <span dir="ltr">API</span>، مدل‌ها و برای هر مدل یک نام مستعار دقیق از <span dir="ltr">Anthropic</span> را انتخاب کنید. گزینه‌هایی مانند <span dir="ltr"><code>claude-sonnet-5</code></span>، <span dir="ltr"><code>claude-opus-5</code></span> و <span dir="ltr"><code>claude-haiku-5</code></span> ارائه می‌شوند. سپس درگاه را اجرا کنید:

<div dir="ltr">

```sh
xcsync claude
```

</div>

هنگام استفاده از <span dir="ltr">Claude Desktop</span> این پنجره را باز بگذارید. در <span dir="ltr">Claude Desktop</span> به مسیر <span dir="ltr"><strong>Developer &gt; Configure Third-Party Inference…</strong></span> بروید، گزینهٔ <span dir="ltr"><strong>Gateway</strong></span> را انتخاب کنید و این مقادیر را وارد کنید:

| فیلد <span dir="ltr">Claude Desktop</span> | مقدار                                                                 |
| ------------------------------------------ | --------------------------------------------------------------------- |
| <span dir="ltr">Gateway base URL</span>    | <span dir="ltr"><code>http://127.0.0.1:43183</code></span>            |
| <span dir="ltr">Gateway API key</span>     | کلیدی که <span dir="ltr"><code>xcsync claude</code></span> چاپ می‌کند |
| <span dir="ltr">Gateway auth scheme</span> | <span dir="ltr"><code>Bearer</code></span>                            |
| <span dir="ltr">Credential kind</span>     | <span dir="ltr"><code>Static API key</code></span>                    |

نشانی نباید شامل <span dir="ltr"><code>/v1</code></span> باشد؛ خود <span dir="ltr">Claude Desktop</span> این مسیر را اضافه می‌کند. تنظیمات را اعمال کنید، <span dir="ltr">Claude Desktop</span> را کاملاً ببندید و دوباره باز کنید. مدل‌های انتخاب‌شده در <span dir="ltr">xcsync</span> با همان نام‌های دقیق <span dir="ltr">Anthropic</span> که انتخاب کرده‌اید در فهرست <span dir="ltr">Claude Desktop</span> دیده می‌شوند. مثلاً می‌توانید مدل <span dir="ltr"><code>gpt-6.3-astra</code></span> را با نام <span dir="ltr"><code>claude-sonnet-5</code></span> نمایش دهید؛ درخواست‌ها همچنان با شناسهٔ دقیق مدل اصلی، یعنی <span dir="ltr"><code>gpt-6.3-astra</code></span>، ارسال می‌شوند.

درگاه برای ارائه‌دهنده‌های بومی <span dir="ltr">Anthropic</span> مستقیماً کار می‌کند و درخواست‌های <span dir="ltr">Chat Completions</span> یا <span dir="ltr">Responses API</span> را ترجمه می‌کند. کلید محلی از کلید ارائه‌دهنده جداست. برای تعویض کلید محلی، <span dir="ltr"><code>xcsync claude rotate-token</code></span> را اجرا کنید، کلید تازه را در <span dir="ltr">Claude Desktop</span> وارد کنید و درگاه را دوباره اجرا کنید.

### سطح استدلال

درگاه سطوح <span dir="ltr"><code>low</code></span>، <span dir="ltr"><code>medium</code></span>، <span dir="ltr"><code>high</code></span>، <span dir="ltr"><code>xhigh</code></span> و <span dir="ltr"><code>max</code></span> را ارائه می‌کند. مقدار پیش‌فرض ذخیره‌شده <span dir="ltr"><code>max</code></span> است، حتی وقتی فهرست مدل ارائه‌دهنده اطلاعاتی دربارهٔ استدلال نداشته باشد. مقدار فعلی را ببینید یا تغییر دهید:

<div dir="ltr">

```sh
xcsync claude effort
xcsync claude effort max
```

</div>

مقدار صریح <span dir="ltr"><code>output_config.effort</code></span> بر مقدار پیش‌فرض اولویت دارد. درگاه این مقدار را برای <span dir="ltr">Chat Completions</span> در <span dir="ltr"><code>reasoning_effort</code></span>، برای <span dir="ltr">Responses API</span> در <span dir="ltr"><code>reasoning.effort</code></span> همراه با <span dir="ltr"><code>summary: "auto"</code></span>، و برای ارائه‌دهندهٔ بومی <span dir="ltr">Anthropic</span> در تفکر تطبیقی و <span dir="ltr"><code>output_config.effort</code></span> می‌فرستد. مقادیر <span dir="ltr"><code>none</code></span> و <span dir="ltr"><code>minimal</code></span> برای سرویس‌های سازگار با <span dir="ltr">OpenAI</span> پذیرفته و همان‌طور ارسال می‌شوند.

درخواست‌های قدیمی با <span dir="ltr"><code>thinking.type: "enabled"</code></span> و <span dir="ltr"><code>budget_tokens</code></span> برای ارائه‌دهنده‌های سازگار با <span dir="ltr">OpenAI</span> به یک سطح استدلال تبدیل می‌شوند. سقف توکن خروجی درخواست تغییر نمی‌کند، چون توکن‌های استدلال نیز در سقف ارائه‌دهنده حساب می‌شوند. مقدار پشتیبانی‌نشده، رد شدن درخواست توسط ارائه‌دهنده، خطای شبکه یا پایان مهلت ده‌دقیقه‌ای با خطا گزارش می‌شود. درگاه هر تولید را فقط یک بار امتحان می‌کند، سطح انتخاب‌شده را بی‌صدا تغییر نمی‌دهد و تولید دیرشده یا ناموفق را دوباره ارسال نمی‌کند.

## انتخاب مدل‌های قابل نمایش در <span dir="ltr"><code>/models</code></span>

به‌طور پیش‌فرض، <span dir="ltr">OpenCode</span> مدل‌های انتخابی شما در <span dir="ltr">xcsync</span> را کنار مدل‌های معمول خود نشان می‌دهد. برای اینکه فقط مدل‌های <span dir="ltr">xcsync</span> را ببینید، در منوی اصلی گزینهٔ <span dir="ltr"><strong>Hide OpenCode defaults (xcsync only)</strong></span> را انتخاب کنید. این گزینه مدل‌های همهٔ ارائه‌دهندگان دیگر، از جمله ارائه‌دهندگانی را که خارج از <span dir="ltr">xcsync</span> اضافه کرده‌اید، پنهان می‌کند. با گزینهٔ <span dir="ltr"><strong>Show OpenCode default models</strong></span> فهرست قبلی برمی‌گردد. مدل‌هایی که جای دیگری غیرفعال کرده‌اید، غیرفعال می‌مانند.

برای تغییر مستقیم این تنظیم، <span dir="ltr"><code>xcsync defaults hide</code></span> یا <span dir="ltr"><code>xcsync defaults show</code></span> را اجرا کنید. فرمان <span dir="ltr"><code>xcsync defaults</code></span> تنظیم فعلی را نشان می‌دهد. انتخاب شما برای همهٔ پروژه‌ها ذخیره می‌شود و پس از همگام‌سازی یا اجرای دوبارهٔ برنامه باقی می‌ماند. چند ثانیه بعد، <span dir="ltr"><code>/models</code></span> را دوباره باز کنید. اگر تغییری ندیدید، <span dir="ltr"><code>/reload</code></span> را اجرا کنید.

حساب‌ها و تنظیمات ارائه‌دهندگان دست‌نخورده می‌مانند. ممکن است همچنان بتوانید با وارد کردن شناسهٔ کامل یک مدل پنهان، از آن استفاده کنید.

## فهرست مدل‌ها و نتیجهٔ آخرین آزمایش پاسخ

فرمان <span dir="ltr"><code>xcsync models</code></span> را اجرا کنید یا گزینهٔ <span dir="ltr"><strong>List models by provider</strong></span> را بزنید. در جدول، هر مدل یک بار نمایش داده می‌شود. مدل‌هایی که ارائه‌دهندگان بیشتری دارند بالاتر می‌آیند. دو ستون آخر تعداد ارائه‌دهندگان و نام‌هایشان را با جداکنندهٔ ویرگول نشان می‌دهند.

ستون <span dir="ltr"><strong>Last active</strong></span> نتیجهٔ آخرین آزمایش پاسخ کامل‌شده را بین ارائه‌دهندگان همان مدل نشان می‌دهد: ✅ فعال، ❌ فعال نبود، ⚪ آزمایش نشده است. اگر فضا کافی باشد، کنار ایموجی تاریخ و ساعت محلی آزمایش نیز می‌آید. راهنمای زیر جدول معنی ایموجی‌ها را توضیح می‌دهد. برای دیدن نتیجهٔ یک ارائه‌دهنده، در <span dir="ltr"><strong>Manage providers</strong></span> آن را انتخاب کنید و <span dir="ltr"><strong>List all models</strong></span> را بزنید. در این نما، مدل‌های فعال و غیرفعال جدا هستند و نام همهٔ ارائه‌دهندگان هر مدل را هم می‌بینید.

نمایش فهرست فقط از داده‌های ذخیره‌شده استفاده می‌کند و درخواستی برای آزمایش مدل‌ها نمی‌فرستد. نسخه‌های قبلی نتیجهٔ آزمایش پاسخ را ذخیره نمی‌کردند، بنابراین ابتدا همهٔ مدل‌ها آزمایش‌نشده‌اند. سابقهٔ هر ارائه‌دهنده به حساب OpenCode، نشانی پایه و قالب درخواست همان اتصال وابسته است. با تغییر هرکدام، سابقهٔ قبلی برای اتصال تازه نمایش داده نمی‌شود. فقط نتیجه و زمان آزمایش ذخیره می‌شود، نه متن پاسخ یا پیام خطا. همگام‌سازی و بررسی ابزارها نتیجهٔ آزمایش پاسخ را تغییر نمی‌دهند. در خروجی <span dir="ltr"><code>xcsync models --json</code></span>، فیلد <span dir="ltr"><code>lastCheck</code></span> شامل نام ارائه‌دهنده، نتیجه و زمان آزمایش به میلی‌ثانیه از مبدأ یونیکس است. مقدار آن برای مدل آزمایش‌نشده <span dir="ltr"><code>null</code></span> است.

## بررسی و تغییر قابلیت‌های یک مدل

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، حساب را انتخاب کنید و سپس یکی از گزینه‌های زیر را بزنید.

- گزینهٔ <span dir="ltr"><strong>List all models</strong></span> همهٔ مدل‌های فهرست آن ارائه‌دهنده را نشان می‌دهد، حتی اگر غیرفعال باشند یا پاسخ متنی ندهند. مدل‌های فعال جداگانه مشخص می‌شوند.
- گزینهٔ <span dir="ltr"><strong>Inspect model details</strong></span> نوع مدل، پشتیبانی از فراخوانی ابزار، قالب‌های ورودی و خروجی، دما، سطوح استدلال، خروجی ساختاریافته، محدودیت‌های توکن، خانوادهٔ مدل، تاریخ انتشار و قیمت‌ها را نشان می‌دهد. کنار هر مقدار، منبع آن را می‌بینید. عبارت <span dir="ltr"><code>unknown</code></span> یعنی برای آن مورد اطلاعاتی در دسترس نیست.
- با گزینهٔ <span dir="ltr"><strong>Override model capabilities</strong></span> می‌توانید یک تنظیم را فقط برای همان مدل و حساب تغییر دهید. مثلاً اگر مدل درخواست‌های دارای ابزار را رد می‌کند، <span dir="ltr"><strong>Tool calling</strong></span> و سپس <span dir="ltr"><strong>No</strong></span> را انتخاب کنید. برای بازگشت به تشخیص خودکار، دوباره همان تنظیم را باز کنید و <span dir="ltr"><strong>Automatic detection</strong></span> را بزنید. بقیهٔ تنظیمات حفظ می‌شوند.

هنگام انتخاب مدل، گزینهٔ <span dir="ltr"><strong>Filter models by ID patterns</strong></span> مدل‌های آینده را هم به‌صورت خودکار انتخاب می‌کند. الگوها را با ویرگول جدا کنید، مثلاً <span dir="ltr">`claude-*`</span> و برای حذف نسخه‌های آزمایشی <span dir="ltr">`*-preview`</span>. اگر الگوی شامل وجود داشته باشد، مدل باید با یکی از آن‌ها جور شود و الگوی حذف همیشه اولویت دارد. الگوهای بدون <span dir="ltr"><code>/</code></span> نام مدل پس از پیشوند ارائه‌دهنده را هم بررسی می‌کنند.

تغییرات پس از چند ثانیه در <span dir="ltr">OpenCode</span> اعمال می‌شوند. همگام‌سازی، تغییر فهرست انتخابی و تعویض کلید، تنظیمات اختصاصی مدل‌ها را حفظ می‌کنند. برای ارتقا به نسخهٔ <span dir="ltr">0.7.0</span>، نصب‌کننده را دوباره اجرا کنید. اجرای <span dir="ltr"><code>xcsync providers</code></span> یا <span dir="ltr"><code>xcsync sync</code></span> افزونه را به‌روز می‌کند. حساب‌های قبلی و حافظهٔ نهانی که فقط شناسهٔ مدل‌ها را دارد همچنان قابل استفاده‌اند.

<details>
<summary>آزمایش پاسخ مدل‌ها</summary>

برای مقایسهٔ ارائه‌دهندگان، در منوی اصلی گزینهٔ <span dir="ltr"><strong>Reply check by model</strong></span> را درست زیر <span dir="ltr"><strong>Manage providers</strong></span> بزنید یا دستور <span dir="ltr"><code>xcsync replies</code></span> را اجرا کنید. شناسهٔ یک مدل را جست‌وجو و انتخاب کنید. مدل‌هایی که ارائه‌دهندگان بیشتری از آن‌ها پشتیبانی می‌کنند بالاتر می‌آیند. پیش از تأیید، نام ارائه‌دهندگان و تعداد درخواست‌ها را بررسی کنید. برای هر ارائه‌دهنده‌ای که همین شناسه را با ورودی و خروجی متنی دارد، یک درخواست ارسال می‌شود، حتی اگر مدل در <span dir="ltr"><code>/models</code></span> پنهان باشد.

برای آزمایش چند مدل روی یک ارائه‌دهنده، دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، ارائه‌دهنده را انتخاب کنید و گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> را بزنید. می‌توانید مدل‌های فعال، همهٔ مدل‌های واجد شرایط یا چند مدل به انتخاب خودتان را آزمایش کنید.

هر دو روش فقط مدل‌های گفت‌وگویی با ورودی و خروجی متنی را آزمایش می‌کنند. انتخاب مدل‌های شما تغییر نمی‌کند و در <span dir="ltr">OpenCode</span> گفت‌وگوی جدیدی ایجاد نمی‌شود. پس از تأیید شما، <span dir="ltr">OpenCode</span> از مدل می‌خواهد سلام کند. متن پاسخ و مدت‌زمان پاسخ‌گویی هر مدل را می‌بینید. اگر مدلی متن تولید نکند یا بیش از ۶۰ ثانیه طول بکشد، پیام خطا می‌بینید. ممکن است ارائه‌دهنده برای هر درخواست هزینه بگیرد. برای توقف، <span dir="ltr"><code>Ctrl+C</code></span> را بزنید. پاسخ موفق فقط توانایی تولید متن را تأیید می‌کند.

</details>

<details>
<summary>بررسی فراخوانی ابزار</summary>

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، ارائه‌دهنده را انتخاب کنید و گزینهٔ <span dir="ltr"><strong>Verify tool calling</strong></span> را بزنید. برای هر مدل گفت‌وگویی متنی، یک فراخوانی بی‌خطر به ابزار آزمایشی و یک درخواست پیگیری از طریق فایل اجرایی OpenCode اجرا می‌شود. موفقیت یعنی OpenCode فراخوانی ابزار را دریافت کرده، نتیجهٔ ثابت ابزار را برگردانده و پاسخ نهایی مدل را پس از آن نتیجه گرفته است. ممکن است ارائه‌دهنده هزینهٔ درخواست‌ها را دریافت کند.

این بررسی در یک پوشهٔ موقت و با عامل موقتی اجرا می‌شود که سایر کارهای نیازمند مجوز را رد می‌کند و فقط اجازهٔ اجرای ابزار آزمایشی را می‌دهد. جلسهٔ آزمایشی بایگانی و پس از پایان کار، افزونهٔ موقت حذف می‌شود. نتیجه برای هر ارائه‌دهنده و مدل، همراه با نشانی پایهٔ API، شناسهٔ حساب OpenCode و قالب درخواست ذخیره می‌شود. با تعویض این اتصال، نتیجه نیازمند بررسی دوباره می‌شود. نتیجه‌های قدیمی که اطلاعات اتصال ندارند نیز منقضی محسوب می‌شوند. جزئیات مدل زمان بررسی را نشان می‌دهد و نتیجهٔ منقضی‌شده پشتیبانی از ابزار را فعال نمی‌کند.

</details>

<details>
<summary>فرمان‌ها، به‌روزرسانی و حذف</summary>

| فرمان                                                              | کاربرد                                                                                         |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| <span dir="ltr"><code>xcsync</code></span>                         | باز کردن راهنمای تعاملی                                                                        |
| <span dir="ltr"><code>xcsync providers</code></span>               | انتخاب مدل‌ها، بررسی قابلیت‌ها، آزمایش پاسخ و مدیریت حساب‌ها                                   |
| <span dir="ltr"><code>xcsync replies</code></span>                 | آزمایش پاسخ یک مدل در میان ارائه‌دهندگان از طریق منوی تعاملی                                   |
| <span dir="ltr"><code>xcsync models</code></span>                  | نمایش مدل‌ها، نتیجهٔ آخرین آزمایش پاسخ و تعداد و نام ارائه‌دهندگان هر مدل                       |
| <span dir="ltr"><code>xcsync sync</code></span>                    | نمایش مدل‌های اضافه‌شده (`+`)، حذف‌شده (`-`) و مدل‌هایی که فقط مشخصاتشان تغییر کرده (`~`)      |
| <span dir="ltr"><code>xcsync defaults</code></span>                | نمایش تنظیم فهرست مدل‌ها؛ با `hide` فقط مدل‌های خودتان و با `show` مدل‌های دیگر را هم ببینید   |
| <span dir="ltr"><code>xcsync status</code></span>                  | نمایش تنظیم فهرست مدل‌ها، تعداد مدل‌های فعال، زمان همگام‌سازی، نتیجهٔ بررسی ابزارها و خطاها     |
| <span dir="ltr"><code>xcsync configure</code></span>               | افزودن ارائه‌دهنده                                                                             |
| <span dir="ltr"><code>xcsync claude configure</code></span>        | انتخاب ارائه‌دهنده و مدل‌ها برای <span dir="ltr">Claude Desktop</span>                         |
| <span dir="ltr"><code>xcsync claude</code></span>                  | اجرای درگاه محلی <span dir="ltr">Claude Desktop</span>                                         |
| <span dir="ltr"><code>xcsync claude rotate-token</code></span>     | تعویض کلید محلی درگاه <span dir="ltr">Claude Desktop</span>                                    |
| <span dir="ltr"><code>xcsync claude effort [level]</code></span>   | نمایش یا تغییر سطح استدلال ذخیره‌شده                                                           |
| <span dir="ltr"><code>xcsync export &lt;provider&gt;</code></span> | خروجی JSON از اطلاعات ارائه‌دهنده و کلید API آن                                                |
| <span dir="ltr"><code>xcsync doctor</code></span>                  | بررسی فایل اجرایی، مسیر تنظیمات، افزونه، سرویس و ثبت مدل‌ها در <span dir="ltr">OpenCode</span> |
| <span dir="ltr"><code>xcsync restore</code></span>                 | بازگرداندن انتخاب مدل‌ها، تنظیمات اختصاصی و فاصلهٔ همگام‌سازی قبلی                              |
| <span dir="ltr"><code>xcsync uninstall</code></span>               | حذف حساب‌ها، افزونه، داده‌ها و فایل‌های نصب‌شدهٔ <span dir="ltr">xcsync</span>                  |

برای دیدن هر مدل و ارائه‌دهندگانی که آن را دارند، <span dir="ltr"><code>xcsync models</code></span> را اجرا کنید. برای به‌روزرسانی، دستور نصب را دوباره اجرا کنید و بعد <span dir="ltr"><code>xcsync sync</code></span> را بزنید. هنگام حذف، برنامه از شما تأیید می‌گیرد. <span dir="ltr">OpenCode</span> و حساب‌های دیگر باقی می‌مانند. اگر مدل‌ها در <span dir="ltr">OpenCode</span> ناپدید یا قدیمی شدند، <span dir="ltr"><code>xcsync doctor</code></span> را اجرا کنید. این فرمان فایل اجرایی انتخاب‌شده، دسکتاپ یا مستقل بودن آن، مسیر تنظیمات، نسخهٔ افزونه، نسخهٔ سرویس و ثبت ارائه‌دهنده و مدل‌ها را بررسی می‌کند. برای خروجی قابل استفاده در اسکریپت، به فرمان‌های <span dir="ltr"><code>doctor</code></span>، <span dir="ltr"><code>models</code></span>، <span dir="ltr"><code>status</code></span> یا <span dir="ltr"><code>sync</code></span> گزینهٔ <span dir="ltr"><code>--json</code></span> را اضافه کنید.

برای دریافت اطلاعات کامل یک ارائه‌دهنده، <span dir="ltr"><code>xcsync export &lt;provider&gt;</code></span> را اجرا کنید. خروجی JSON شامل کلید API ذخیره‌شده در OpenCode، نشانی پایه، پروتکل، انتخاب مدل‌ها، تنظیمات اختصاصی، فهرست نهان مدل‌ها و نتیجهٔ بررسی ابزارهاست.

</details>

<details>
<summary>سازگاری، رفع مشکل و جزئیات فنی</summary>

ویندوز و لینوکس با <span dir="ltr">glibc</span> روی <span dir="ltr">x64</span> و <span dir="ltr">ARM64</span> پشتیبانی می‌شوند. <span dir="ltr">xcsync</span> می‌تواند از خط فرمان همراه نصب‌کنندهٔ ویندوز، بسته‌های دسکتاپ لینوکس یا <span dir="ltr">AppImage</span> متصل استفاده کند. هنگام استفاده از <span dir="ltr">AppImage</span>، برنامه را باز نگه دارید. در این نصب‌ها، خط فرمان جداگانه لازم نیست. خط فرمان مستقل که مستقیم یا با <span dir="ltr">npm</span> نصب شده هم کار می‌کند. اگر فقط از درگاه <span dir="ltr">Claude Desktop</span> استفاده می‌کنید، <span dir="ltr">Bun</span> می‌تواند <span dir="ltr">xcsync</span> را اجرا کند. در ویندوز، اگر فایل قدیمی <span dir="ltr"><code>xcsync.exe</code></span> را دارید، پیش از نصب آن را حذف کنید.

وقتی افزونهٔ <span dir="ltr">OpenCode</span> فعال است، فهرست مدل‌ها هر ۵، ۱۵، ۳۰ یا ۶۰ دقیقه به‌روز می‌شود. پس از راه‌اندازی می‌توانید از <span dir="ltr">xcsync</span> خارج شوید. در حالت دستی، <span dir="ltr">xcsync</span> فقط هنگام راه‌اندازی، تعویض کلید یا اجرای <span dir="ltr"><code>xcsync sync</code></span> فهرست را می‌گیرد. همگام‌سازی هم‌زمان حداکثر سه ارائه‌دهنده را بررسی می‌کند. خطاهای شبکه و پاسخ‌های <span dir="ltr">HTTP 408</span>، <span dir="ltr">425</span>، <span dir="ltr">429</span> و <span dir="ltr">5xx</span> حداکثر سه بار امتحان می‌شوند. زمان <span dir="ltr"><code>Retry-After</code></span> تا ۱۰ ثانیه رعایت می‌شود؛ انتظار طولانی‌تر به همگام‌سازی زمان‌بندی‌شدهٔ بعدی موکول می‌شود. اگر همگام‌سازی شکست بخورد، فهرست موفق قبلی حفظ و قدیمی علامت‌گذاری می‌شود و ابزار خط فرمان با کد خروج غیرصفر پایان می‌یابد.

برای سرویس‌های سازگار با <span dir="ltr">OpenAI</span>، دریافت فهرست مدل‌ها با احراز هویت <span dir="ltr">Bearer</span> و درخواست <span dir="ltr"><code>GET</code></span> به نشانی پایه به‌اضافهٔ <span dir="ltr"><code>/models</code></span> انجام می‌شود. برای <span dir="ltr">Anthropic</span>، <span dir="ltr">xcsync</span> از سرآیندهای <span dir="ltr"><code>x-api-key</code></span> و <span dir="ltr"><code>anthropic-version</code></span> استفاده می‌کند و صفحه‌های فهرست مدل را دنبال می‌کند. همگام‌سازی دستی و خودکار فقط فهرست مدل‌ها را می‌گیرند. گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> از طریق <span dir="ltr"><code>experimental.generate.text</code></span> در <span dir="ltr">OpenCode</span> و با قالب درخواستی که برای ارائه‌دهنده انتخاب کرده‌اید، پاسخ مدل‌ها را آزمایش می‌کند. گزینهٔ <span dir="ltr"><strong>Verify tool calling</strong></span> فایل اجرایی حل‌شدهٔ <span dir="ltr">OpenCode</span> را با افزونهٔ آزمایشی موقت اجرا می‌کند تا همان مبدل ارائه‌دهنده‌ای را بررسی کند که Desktop و CLI مستقل استفاده می‌کنند.

### تشخیص قابلیت‌های مدل

افزونه هر مقدار را جداگانه تعیین می‌کند. تنظیم اختصاصی شما بالاترین اولویت را دارد. پس از آن، به‌ترتیب اطلاعات صریح ارائه‌دهنده در <span dir="ltr"><code>/models</code></span>، تطبیق دقیق شناسه در فهرست <span dir="ltr">OpenCode</span>، تطبیق با نام جایگزین شناخته‌شده و در پایان مقادیر پیش‌فرض <span dir="ltr">OpenCode</span> قرار می‌گیرند. مثلاً ممکن است اندازهٔ پنجرهٔ زمینه را ارائه‌دهنده اعلام کند و پشتیبانی از ابزار را خودتان تعیین کنید. برای مدل گفت‌وگویی ناشناخته، <span dir="ltr">OpenCode</span> به‌طور پیش‌فرض پشتیبانی از ابزار را فرض می‌کند. این فرض و اطلاعات فهرست، عملکرد واقعی سرویس شما را تضمین نمی‌کنند. اجرای ابزارها بر عهدهٔ <span dir="ltr">OpenCode</span> است.

افزونه برخی پیشوندهای شناخته‌شده، پسوند نسخه‌های رایگان و تفاوت در نگارش نسخهٔ <span dir="ltr">Claude</span> را تشخیص می‌دهد. مثلاً برای <span dir="ltr"><code>openai/gpt-6.3-astra-free</code></span> می‌تواند از مشخصات <span dir="ltr"><code>gpt-6.3-astra</code></span> و برای <span dir="ltr"><code>anthropic/claude-opus-5.5</code></span> از مشخصات <span dir="ltr"><code>claude-opus-5-5</code></span> استفاده کند. در هر درخواست، شناسهٔ کامل مدل نزد ارائه‌دهنده ارسال می‌شود. افزونه از حساب‌های <span dir="ltr"><code>xcsync-*</code></span> به‌عنوان الگو استفاده نمی‌کند و سرآیندها یا بدنهٔ درخواست ارائه‌دهندگان دیگر را کپی نمی‌کند.

برچسب <span dir="ltr"><code>inferred</code></span> یعنی افزونه مقدار را از روی نام، خروجی یا نوع مدل تشخیص داده است. مدل‌های تولید تصویر و ویدئو، تعبیه‌سازی، تولید صدا و تبدیل گفتار به متن، پشتیبانی از ابزار را از مدل‌های گفت‌وگویی به ارث نمی‌برند. مدلی که تصویر می‌پذیرد همچنان می‌تواند مدل گفت‌وگویی باشد. تغییر نوع مدل، سرویس تازه‌ای به حساب شما اضافه نمی‌کند. افزونه از همان رابط <span dir="ltr">Chat Completions</span>، <span dir="ltr">Responses</span> یا <span dir="ltr">Anthropic Messages</span> که انتخاب کرده‌اید استفاده می‌کند.

افزونه پشتیبانی از ابزار، قالب‌های ورودی و خروجی، دما، محدودیت‌ها، خانواده و تاریخ انتشار مدل و سطوح سازگار استدلال را در <span dir="ltr">OpenCode</span> ثبت می‌کند. در جزئیات مدل، وضعیت استدلال و خروجی ساختاریافته را هم در صورت وجود می‌بینید. واحد قیمت، دلار آمریکا به ازای یک میلیون توکن است. افزونه قیمت‌های هر توکن در <span dir="ltr"><code>pricing.prompt</code></span> و <span dir="ltr"><code>pricing.completion</code></span> را به این واحد تبدیل می‌کند و فقط در صورت وجود هر دو قیمت ورودی و خروجی، هزینه را ثبت می‌کند. قیمت از ارائه‌دهندهٔ دیگری کپی نمی‌شود.

اگر نشانی پاسخ ندهد، خطا برگرداند یا فهرستی خالی یا نامعتبر بفرستد، <span dir="ltr">xcsync</span> آخرین فهرست موفق را نگه می‌دارد. فرمان <span dir="ltr"><code>xcsync status</code></span> قدیمی بودن فهرست و آخرین خطا را نشان می‌دهد. برای خطای <span dir="ltr">HTTP 401</span> یا <span dir="ltr">403</span>، مجوز حساب را بررسی کنید یا کلید را عوض کنید. برای خطای <span dir="ltr">404</span>، بررسی کنید نشانی پایه مسیر درست، مثلاً <span dir="ltr"><code>/v1</code></span> را داشته باشد. به‌جز آزمایش روی دستگاه خودتان، از <span dir="ltr">HTTPS</span> استفاده کنید. تغییرمسیرهای <span dir="ltr">HTTP</span> پشتیبانی نمی‌شوند؛ صفحه‌های فهرست <span dir="ltr">Anthropic</span> دنبال می‌شوند.

درگاه <span dir="ltr">Claude Desktop</span> فقط روی <span dir="ltr"><code>127.0.0.1</code></span> گوش می‌دهد. درگاه کلید محلی را از <span dir="ltr">Claude Desktop</span> می‌گیرد و کلید ارائه‌دهنده را از طریق درگاه آشکار نمی‌کند. فایل تنظیمات درگاه هر دو کلید را در خود دارد؛ از پوشهٔ تنظیمات <span dir="ltr">xcsync</span> محافظت کنید و آن را در پشتیبان یا گزارش عمومی قرار ندهید. درگاه متن درخواست‌ها و پاسخ مدل‌ها را به ارائه‌دهندهٔ انتخاب‌شده می‌فرستد.

### ذخیره‌سازی و حذف

<span dir="ltr">OpenCode</span> کلیدها را در پایگاه دادهٔ محلی اطلاعات ورود نگه می‌دارد. فرمان <span dir="ltr"><code>opencode debug paths config</code></span> مسیر پوشه‌ای را نشان می‌دهد که <span dir="ltr"><code>plugins/xcsync/index.js</code></span> و پوشهٔ <span dir="ltr"><code>xcsync/</code></span> در آن قرار دارند. پوشهٔ <span dir="ltr"><code>xcsync/</code></span> تنظیمات، یک نسخهٔ پشتیبان و شناسه‌ها و مشخصات ذخیره‌شدهٔ مدل‌ها را نگه می‌دارد. راهنمای تعاملی فایل‌های <span dir="ltr"><code>opencode.json</code></span> و <span dir="ltr"><code>opencode.jsonc</code></span> را تغییر نمی‌دهد. دربارهٔ نگهداری کلیدها در [<span dir="ltr">SECURITY.md</span>](SECURITY.md) بخوانید.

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
