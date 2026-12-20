<div dir="rtl">

# xcsync

فارسی | <span dir="ltr">[English](README.en.md)</span>

<span dir="ltr">xcsync</span> فهرست مدل‌ها و قابلیت‌های آن‌ها را در <span dir="ltr">OpenCode</span> به‌روز نگه می‌دارد. اگر مدلی موقتاً از فهرست حذف شود و دوباره برگردد، انتخاب و تنظیمات اختصاصی شما برای آن مدل حفظ می‌شود.

به <span dir="ltr">[OpenCode](https://opencode.ai/docs/)</span> نسخهٔ <span dir="ltr">2.4.3</span> یا جدیدتر و نشانی و کلید <span dir="ltr">API</span> یک سرویس سازگار با <span dir="ltr">OpenAI</span> نیاز دارید. در لینوکس و ویندوز، <span dir="ltr">xcsync</span> می‌تواند از خط فرمان مستقل یا خط فرمان داخلی برنامهٔ دسکتاپ استفاده کند.

## نصب

ابتدا برنامهٔ دسکتاپ یا خط فرمان مستقل <span dir="ltr">OpenCode</span> را نصب کنید. سپس در ویندوز <span dir="ltr">PowerShell</span> و در لینوکس ترمینال را باز کنید. دستور مربوط به سیستم خود را کپی کنید، در همان پنجره بچسبانید و <span dir="ltr">Enter</span> را بزنید.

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
3. طبق راهنمای سرویس، نوع درخواست را انتخاب کنید. مدل‌ها را انتخاب یا با الگوهای شناسه فیلتر کنید، زمان‌بندی به‌روزرسانی را مشخص و تنظیمات را ذخیره کنید.
4. **داخل <span dir="ltr">OpenCode</span>** دستور <span dir="ltr"><code>/models</code></span> را اجرا کنید و از فهرست مدل‌های حسابتان یکی را انتخاب کنید.

اگر مدل‌ها را نمی‌بینید، چند ثانیه صبر کنید و در <span dir="ltr">OpenCode</span> دستور <span dir="ltr"><code>/reload</code></span> را اجرا کنید.

## بررسی و تغییر قابلیت‌های یک مدل

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، حساب را انتخاب کنید و در یکی از دو گزینهٔ زیر نام مدل را جست‌وجو کنید.

- گزینهٔ <span dir="ltr"><strong>Inspect model details</strong></span> نوع مدل، پشتیبانی از فراخوانی ابزار، قالب‌های ورودی و خروجی، دما، سطوح استدلال، خروجی ساختاریافته، محدودیت‌های توکن، خانوادهٔ مدل، تاریخ انتشار و قیمت‌ها را نشان می‌دهد. کنار هر مقدار، منبع آن را می‌بینید. عبارت <span dir="ltr"><code>unknown</code></span> یعنی برای آن مورد اطلاعاتی در دسترس نیست.
- با گزینهٔ <span dir="ltr"><strong>Override model capabilities</strong></span> می‌توانید یک تنظیم را فقط برای همان مدل و حساب تغییر دهید. مثلاً اگر مدل درخواست‌های دارای ابزار را رد می‌کند، <span dir="ltr"><strong>Tool calling</strong></span> و سپس <span dir="ltr"><strong>No</strong></span> را انتخاب کنید. برای بازگشت به تشخیص خودکار، دوباره همان تنظیم را باز کنید و <span dir="ltr"><strong>Automatic detection</strong></span> را بزنید. بقیهٔ تنظیمات حفظ می‌شوند.

هنگام انتخاب مدل، گزینهٔ <span dir="ltr"><strong>Filter models by ID patterns</strong></span> مدل‌های آینده را هم به‌صورت خودکار انتخاب می‌کند. الگوها را با ویرگول جدا کنید، مثلاً <span dir="ltr"><code>claude-*</code></span> و برای حذف نسخه‌های آزمایشی <span dir="ltr"><code>*-preview</code></span>. اگر الگوی شامل وجود داشته باشد، مدل باید با یکی از آن‌ها جور شود و الگوی حذف همیشه اولویت دارد. الگوهای بدون <span dir="ltr"><code>/</code></span> نام مدل پس از پیشوند ارائه‌دهنده را هم بررسی می‌کنند.

تغییرات پس از چند ثانیه در <span dir="ltr">OpenCode</span> اعمال می‌شوند. همگام‌سازی، تغییر فهرست انتخابی و تعویض کلید، تنظیمات اختصاصی مدل‌ها را حفظ می‌کنند. برای ارتقا به نسخهٔ <span dir="ltr">0.6.0</span>، نصب‌کننده را دوباره اجرا کنید. اجرای <span dir="ltr"><code>xcsync providers</code></span> یا <span dir="ltr"><code>xcsync sync</code></span> افزونه را به‌روز می‌کند. حساب‌های قبلی و حافظهٔ نهانی که فقط شناسهٔ مدل‌ها را دارد همچنان قابل استفاده‌اند.

<details>
<summary>آزمایش پاسخ مدل‌ها</summary>

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، ارائه‌دهنده را انتخاب کنید و گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> را بزنید. این آزمایش فقط برای مدل‌های گفت‌وگویی با ورودی و خروجی متنی است. می‌توانید مدل‌های فعال، همهٔ مدل‌های واجد شرایط یا چند مدل به انتخاب خودتان را آزمایش کنید. این آزمایش انتخاب مدل‌های شما را تغییر نمی‌دهد و در <span dir="ltr">OpenCode</span> گفت‌وگوی جدیدی ایجاد نمی‌کند.

پس از تأیید شما، <span dir="ltr">OpenCode</span> با حساب شما نزد همان ارائه‌دهنده از هر مدل می‌خواهد سلام کند. متن پاسخ و مدت‌زمان پاسخ‌گویی هر مدل را می‌بینید. اگر مدلی متن تولید نکند یا بیش از ۶۰ ثانیه طول بکشد، پیام خطا می‌بینید. ممکن است ارائه‌دهنده برای هر درخواست هزینه بگیرد. برای توقف، <span dir="ltr"><code>Ctrl+C</code></span> را بزنید. پاسخ موفق فقط توانایی تولید متن را تأیید می‌کند.

</details>

<details>
<summary>بررسی فراخوانی ابزار</summary>

دستور <span dir="ltr"><code>xcsync providers</code></span> را اجرا کنید، ارائه‌دهنده را انتخاب کنید و گزینهٔ <span dir="ltr"><strong>Verify tool calling</strong></span> را بزنید. برای هر مدل گفت‌وگویی متنی، یک فراخوانی بی‌خطر به ابزار آزمایشی و یک درخواست پیگیری از طریق فایل اجرایی OpenCode اجرا می‌شود. موفقیت یعنی OpenCode فراخوانی ابزار را دریافت کرده، نتیجهٔ ثابت ابزار را برگردانده و پاسخ نهایی مدل را پس از آن نتیجه گرفته است. ممکن است ارائه‌دهنده هزینهٔ درخواست‌ها را دریافت کند.

این بررسی در یک پوشهٔ موقت و با عامل موقتی اجرا می‌شود که سایر کارهای نیازمند مجوز را رد می‌کند و فقط اجازهٔ اجرای ابزار آزمایشی را می‌دهد. جلسهٔ آزمایشی بایگانی و پس از پایان کار، افزونهٔ موقت حذف می‌شود. نتیجه برای هر ارائه‌دهنده و مدل، همراه با نشانی پایهٔ API، شناسهٔ حساب OpenCode و قالب درخواست ذخیره می‌شود. با تعویض این اتصال، نتیجه نیازمند بررسی دوباره می‌شود. نتیجه‌های قدیمی که اطلاعات اتصال ندارند نیز منقضی محسوب می‌شوند. جزئیات مدل زمان بررسی را نشان می‌دهد و نتیجهٔ منقضی‌شده پشتیبانی از ابزار را فعال نمی‌کند.

</details>

<details>
<summary>فرمان‌ها، به‌روزرسانی و حذف</summary>

| فرمان                                                | کاربرد                                                                                    |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| <span dir="ltr"><code>xcsync</code></span>           | باز کردن راهنمای تعاملی                                                                   |
| <span dir="ltr"><code>xcsync configure</code></span> | افزودن ارائه‌دهنده                                                                        |
| <span dir="ltr"><code>xcsync sync</code></span>      | نمایش مدل‌های اضافه‌شده (`+`)، حذف‌شده (`-`) و مدل‌هایی که فقط مشخصاتشان تغییر کرده (`~`) |
| <span dir="ltr"><code>xcsync status</code></span>    | نمایش تعداد مدل‌های فعال، زمان همگام‌سازی، فهرست‌های قدیمی، نتیجهٔ بررسی ابزارها و خطاها |
| <span dir="ltr"><code>xcsync doctor</code></span>    | بررسی فایل اجرایی، مسیر تنظیمات، افزونه، سرویس و ثبت مدل‌ها در <span dir="ltr">OpenCode</span> |
| <span dir="ltr"><code>xcsync providers</code></span> | بررسی قابلیت‌ها، آزمایش پاسخ، بررسی ابزارها و مدیریت حساب‌ها                              |
| <span dir="ltr"><code>xcsync restore</code></span>   | بازگرداندن انتخاب مدل‌ها، تنظیمات اختصاصی و فاصلهٔ همگام‌سازی قبلی                         |
| <span dir="ltr"><code>xcsync uninstall</code></span> | حذف حساب‌ها، افزونه، داده‌ها و فایل‌های نصب‌شدهٔ <span dir="ltr">xcsync</span>             |

برای به‌روزرسانی، دستور نصب را دوباره اجرا کنید و بعد <span dir="ltr"><code>xcsync sync</code></span> را بزنید. هنگام حذف، برنامه از شما تأیید می‌گیرد. <span dir="ltr">OpenCode</span> و حساب‌های دیگر باقی می‌مانند. اگر مدل‌ها در <span dir="ltr">OpenCode</span> ناپدید یا قدیمی شدند، <span dir="ltr"><code>xcsync doctor</code></span> را اجرا کنید. این فرمان فایل اجرایی انتخاب‌شده، دسکتاپ یا مستقل بودن آن، مسیر تنظیمات، نسخهٔ افزونه، نسخهٔ سرویس و ثبت ارائه‌دهنده و مدل‌ها را بررسی می‌کند. برای خروجی قابل استفاده در اسکریپت، به فرمان‌های <span dir="ltr"><code>doctor</code></span>، <span dir="ltr"><code>status</code></span> یا <span dir="ltr"><code>sync</code></span> گزینهٔ <span dir="ltr"><code>--json</code></span> را اضافه کنید.

</details>

<details>
<summary>سازگاری، رفع مشکل و جزئیات فنی</summary>

ویندوز و لینوکس با <span dir="ltr">glibc</span> روی <span dir="ltr">x64</span> و <span dir="ltr">ARM64</span> پشتیبانی می‌شوند. <span dir="ltr">xcsync</span> می‌تواند از خط فرمان همراه نصب‌کنندهٔ ویندوز، بسته‌های دسکتاپ لینوکس یا <span dir="ltr">AppImage</span> متصل استفاده کند. هنگام استفاده از <span dir="ltr">AppImage</span>، برنامه را باز نگه دارید. در این نصب‌ها، خط فرمان جداگانه لازم نیست. خط فرمان مستقل که مستقیم یا با <span dir="ltr">npm</span> نصب شده هم کار می‌کند. در ویندوز، اگر فایل قدیمی <span dir="ltr"><code>xcsync.exe</code></span> را دارید، پیش از نصب آن را حذف کنید.

وقتی افزونهٔ <span dir="ltr">OpenCode</span> فعال است، فهرست مدل‌ها هر ۵، ۱۵، ۳۰ یا ۶۰ دقیقه به‌روز می‌شود. پس از راه‌اندازی می‌توانید از <span dir="ltr">xcsync</span> خارج شوید. در حالت دستی، <span dir="ltr">xcsync</span> فقط هنگام راه‌اندازی، تعویض کلید یا اجرای <span dir="ltr"><code>xcsync sync</code></span> فهرست را می‌گیرد. همگام‌سازی هم‌زمان حداکثر سه ارائه‌دهنده را بررسی می‌کند. خطاهای شبکه و پاسخ‌های <span dir="ltr">HTTP 408</span>، <span dir="ltr">425</span>، <span dir="ltr">429</span> و <span dir="ltr">5xx</span> حداکثر سه بار امتحان می‌شوند. زمان <span dir="ltr"><code>Retry-After</code></span> تا ۱۰ ثانیه رعایت می‌شود؛ انتظار طولانی‌تر به همگام‌سازی زمان‌بندی‌شدهٔ بعدی موکول می‌شود. اگر همگام‌سازی شکست بخورد، فهرست موفق قبلی حفظ و قدیمی علامت‌گذاری می‌شود و ابزار خط فرمان با کد خروج غیرصفر پایان می‌یابد.

برای دریافت فهرست مدل‌ها، <span dir="ltr">xcsync</span> با احراز هویت <span dir="ltr">Bearer</span> یک درخواست <span dir="ltr"><code>GET</code></span> به نشانی پایه به‌اضافهٔ <span dir="ltr"><code>/models</code></span> می‌فرستد. پاسخ باید فهرست کامل مدل‌ها باشد، مانند <span dir="ltr"><code>{"data":[{"id":"org/model"}]}</code></span>. همگام‌سازی دستی و خودکار فقط فهرست مدل‌ها را می‌گیرند. گزینهٔ <span dir="ltr"><strong>Test model replies</strong></span> از طریق <span dir="ltr"><code>experimental.generate.text</code></span> در <span dir="ltr">OpenCode</span> و با قالب درخواستی که برای ارائه‌دهنده انتخاب کرده‌اید، پاسخ مدل‌ها را آزمایش می‌کند. گزینهٔ <span dir="ltr"><strong>Verify tool calling</strong></span> فایل اجرایی حل‌شدهٔ <span dir="ltr">OpenCode</span> را با افزونهٔ آزمایشی موقت اجرا می‌کند تا همان مبدل ارائه‌دهنده‌ای را بررسی کند که Desktop و CLI مستقل استفاده می‌کنند.

### تشخیص قابلیت‌های مدل

افزونه هر مقدار را جداگانه تعیین می‌کند. تنظیم اختصاصی شما بالاترین اولویت را دارد. پس از آن، به‌ترتیب اطلاعات صریح ارائه‌دهنده در <span dir="ltr"><code>/models</code></span>، تطبیق دقیق شناسه در فهرست <span dir="ltr">OpenCode</span>، تطبیق با نام جایگزین شناخته‌شده و در پایان مقادیر پیش‌فرض <span dir="ltr">OpenCode</span> قرار می‌گیرند. مثلاً ممکن است اندازهٔ پنجرهٔ زمینه را ارائه‌دهنده اعلام کند و پشتیبانی از ابزار را خودتان تعیین کنید. برای مدل گفت‌وگویی ناشناخته، <span dir="ltr">OpenCode</span> به‌طور پیش‌فرض پشتیبانی از ابزار را فرض می‌کند. این فرض و اطلاعات فهرست، عملکرد واقعی سرویس شما را تضمین نمی‌کنند. اجرای ابزارها بر عهدهٔ <span dir="ltr">OpenCode</span> است.

افزونه برخی پیشوندهای شناخته‌شده، پسوند نسخه‌های رایگان و تفاوت در نگارش نسخهٔ <span dir="ltr">Claude</span> را تشخیص می‌دهد. مثلاً برای <span dir="ltr"><code>openai/gpt-6.3-astra-free</code></span> می‌تواند از مشخصات <span dir="ltr"><code>gpt-6.3-astra</code></span> و برای <span dir="ltr"><code>anthropic/claude-opus-5.5</code></span> از مشخصات <span dir="ltr"><code>claude-opus-5-5</code></span> استفاده کند. در هر درخواست، شناسهٔ کامل مدل نزد ارائه‌دهنده ارسال می‌شود. افزونه از حساب‌های <span dir="ltr"><code>xcsync-*</code></span> به‌عنوان الگو استفاده نمی‌کند و سرآیندها یا بدنهٔ درخواست ارائه‌دهندگان دیگر را کپی نمی‌کند.

برچسب <span dir="ltr"><code>inferred</code></span> یعنی افزونه مقدار را از روی نام، خروجی یا نوع مدل تشخیص داده است. مدل‌های تولید تصویر و ویدئو، تعبیه‌سازی، تولید صدا و تبدیل گفتار به متن، پشتیبانی از ابزار را از مدل‌های گفت‌وگویی به ارث نمی‌برند. مدلی که تصویر می‌پذیرد همچنان می‌تواند مدل گفت‌وگویی باشد. تغییر نوع مدل، سرویس تازه‌ای به حساب شما اضافه نمی‌کند. افزونه از همان رابط <span dir="ltr">Chat Completions</span> یا <span dir="ltr">Responses</span> که انتخاب کرده‌اید استفاده می‌کند.

افزونه پشتیبانی از ابزار، قالب‌های ورودی و خروجی، دما، محدودیت‌ها، خانواده و تاریخ انتشار مدل و سطوح سازگار استدلال را در <span dir="ltr">OpenCode</span> ثبت می‌کند. در جزئیات مدل، وضعیت استدلال و خروجی ساختاریافته را هم در صورت وجود می‌بینید. واحد قیمت، دلار آمریکا به ازای یک میلیون توکن است. افزونه قیمت‌های هر توکن در <span dir="ltr"><code>pricing.prompt</code></span> و <span dir="ltr"><code>pricing.completion</code></span> را به این واحد تبدیل می‌کند و فقط در صورت وجود هر دو قیمت ورودی و خروجی، هزینه را ثبت می‌کند. قیمت از ارائه‌دهندهٔ دیگری کپی نمی‌شود.

اگر نشانی پاسخ ندهد، خطا برگرداند یا فهرستی خالی یا نامعتبر بفرستد، <span dir="ltr">xcsync</span> آخرین فهرست موفق را نگه می‌دارد. فرمان <span dir="ltr"><code>xcsync status</code></span> قدیمی بودن فهرست و آخرین خطا را نشان می‌دهد. برای خطای <span dir="ltr">HTTP 401</span> یا <span dir="ltr">403</span>، مجوز حساب را بررسی کنید یا کلید را عوض کنید. برای خطای <span dir="ltr">404</span>، بررسی کنید نشانی پایه مسیر درست، مثلاً <span dir="ltr"><code>/v1</code></span> را داشته باشد. به‌جز آزمایش روی دستگاه خودتان، از <span dir="ltr">HTTPS</span> استفاده کنید. تغییرمسیرهای <span dir="ltr">HTTP</span> و فهرست‌های صفحه‌بندی‌شده پشتیبانی نمی‌شوند.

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
