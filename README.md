<div align="center">

<img src="assets/brand/logo-horizontal.svg" alt="WorkspaceX 2.0" width="460" />

**مساحتك، بأسلوبك.**<br>
**Your space. Your flow.**

منصة مكتبية متكاملة لنظام Windows لتنظيم وتشغيل مساحات العمل بنقرة واحدة أو عبر التحكم الصوتي المحلي دون إنترنت.<br>
A modern Windows desktop workspace orchestrator with one-click launching, multi-monitor layout restoration, background System Tray services, and 100% offline Voice Launch.

![Version](https://img.shields.io/badge/version-2.0.0-6A63E9)
![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11%20x64-0D1321)
![Languages](https://img.shields.io/badge/interface-Arabic%20RTL%20%7C%20English%20LTR-9560F0)
![License](https://img.shields.io/badge/license-MIT-3DD68C)

[العربية](#arabic) · [English](#english) · [الصور · Screenshots](#screenshots) · [التحقق · SHA-256](#integrity) · [التوثيق · Docs](docs/USER_GUIDE.md)

</div>

---

<a id="arabic"></a>

<div dir="rtl">

## العربية

### ما الجديد في WorkspaceX 2.0؟

إعادة تصميم وبناء جذري لـ WorkspaceX ليقدم تجربة سطح مكتب احترافية مستلهمة من أفضل أدوات الإنتاجية العالمية، مع خصوصية محلية 100% ودعم كامل للعربية (RTL) والإنجليزية (LTR).

### أبرز المميزات

- **هوية بصرية مطابقة لموقعك (`hatm.site` — Obsidian Monochrome Chrome):** خلفية Obsidian عميقة (`#060607` / `#111114`)، أزرار عالية التباين (`#F5F5F3` بنص `#08080A`)، تدرج Chrome فضي للعناوين، خطوط `IBM Plex Sans Arabic` و`JetBrains Mono` مدمجة للعمل دون إنترنت، وحركات `CursorGlow` و`SpotlightCard` مع ميلان 3D و`Reveal` للانبثاق السلس.
- **التحكم الصوتي المحلي (Voice Launch — 100% Offline):** عيّن عبارات صوتية مخصصة لكل مساحة (مثل «يلا نبرمج»، «وقت المذاكرة»، «قيم تايم») مع دعم العربية واللهجة السعودية والإنجليزية، ومحرك هجين (بصمة صوتية فورية MFCC+DTW دون تحميل + Whisper محلي اختياري)، وثلاثة أوضاع: Direct Launch وWake Word وPush to Talk.
- **العمل في الخلفية (Background Mode):** دعم كامل لشريط النظام Windows System Tray، التشغيل التلقائي مع Windows، التشغيل الصامت، منع تكرار النسخ، والتوقف التلقائي للميكروفون عند قفل الشاشة.
- **المشغّل السريع والوضع المصغّر:** نافذة Quick Launcher العائمة عبر `Alt+Space`، ونافذة Mini Mode المثبتة فوق النوافذ.
- **التشغيل الذكي والإغلاق الذكي:** الاستفادة من النوافذ المفتوحة بدل تكرار فتح التطبيقات، وإغلاق جلسة العمل بأمان (`WM_CLOSE`) للتطبيقات التي شغّلها البرنامج فقط.
- **الالتقاط الذكي ومصمم تخطيط النوافذ:** التقاط النوافذ المفتوحة وتوزيعها بالسحب والإفلات على شاشات متعددة بدعم Per-Monitor DPI.
- **وضع التركيز والأتمتة الذكية:** مؤقت Pomodoro ومؤقت مخصص، ومحرر أتمتة `When → Conditions → Actions` (الوقت، الشاشة الخارجية، Wi-Fi، تسجيل الدخول).
- **قوالب جاهزة ومشاركة آمنة (`.wsx`):** 8 قوالب قابلة للتعديل، تصدير واستيراد آمن مع فحص التحذيرات قبل الاستيراد، سجل إصدارات لكل مساحة مع استعادة بنقرة واحدة، وفحص سلامة المساحات (Health Check) وإحصائيات استخدام محلية حقيقية.
- **النسخة المجانية والمساحات الإضافية:** تشمل النسخة المجانية مساحتين عمل بكامل المميزات، ويمكنك فتح مساحات عمل إضافية مقابل **5 ريال لكل مساحة** عبر التواصل على ديسكورد **`@h29`** للحصول على كود تفعيل مشفّر (Ed25519) يعمل مدى الحياة دون إنترنت ([hatm.site/projects/workspacex](https://www.hatm.site/projects/workspacex#upgrade)).
- **تقرير تشخيصي تلقائي بنقرة واحدة (Privacy-Safe Diagnostic Report):** حفظ أو نسخ تقرير أعطال `.md` منظّف تلقائيًا من المسارات الشخصية وكلمات المرور مباشرة من الإعدادات أو صفحة حول البرنامج لتسهيل الدعم الفني السريع.

### المتطلبات والتثبيت

- **النظام:** Windows 10 أو Windows 11 (معمارية x64). لا يلزم تثبيت Python أو Node.js.
- **المثبّت الرسمي:** `WorkspaceX-Setup-2.0.0.exe` (يدعم العربية والإنجليزية والترقية الآمنة مع الحفاظ على قاعدة بيانات v1 تلقائيًا).
- **النسخة المحمولة (Portable):** `WorkspaceX-Portable-2.0.0.exe` للتشغيل المباشر دون تثبيت.

### الخصوصية والأمان

- تُحفظ البيانات محليًا في `%LOCALAPPDATA%\WorkspaceX\workspacex.db` بوضع SQLite WAL المقاوم للانقطاع، مع نسخ احتياطية تلقائية في `%LOCALAPPDATA%\WorkspaceX\backups`.
- الاستماع الصوتي **معطل افتراضيًا** ولا يبدأ إلا بموافقتك الصريحة، مع مؤشر دائم لحالة الميكروفون، ولا يتم حفظ أي تسجيل صوتي أو إرساله للخارج.
- لا يقرأ البرنامج سجل المتصفح تلقائيًا أثناء الالتقاط الذكي.

</div>

---

<a id="english"></a>

## English

### What's New in WorkspaceX 2.0?

WorkspaceX 2.0 is a ground-up redesign and engineering overhaul delivering a calm, minimal-luxury Windows desktop experience with full RTL/LTR bilingual support, Background System Tray persistence, and 100% offline Voice Launch.

### Highlights

- **Hatem Alharbi (`hatm.site`) Obsidian Monochrome Chrome Identity:** Deep Obsidian canvas (`#060607` / `#111114`), high-contrast inverted primary CTAs (`#F5F5F3` / `#08080A`), chrome display gradients, bundled offline `IBM Plex Sans Arabic` + `JetBrains Mono`, Light & Windows System themes, `CursorGlow`, `SpotlightCard` with subtle 3D tilt, `Reveal` blur+lift pop-ins, and Reduced Motion support.
- **100% Offline Voice Launch:** Assign custom Arabic (including Saudi dialect) and English phrases to any workspace. Powered by a hybrid local engine (instant zero-download MFCC+DTW voice fingerprinting + optional locally cached Whisper ONNX) with Direct Launch, Wake Word, and Push-to-Talk modes.
- **Background Mode & System Tray:** Minimize to tray on close, single-instance lock, optional Start with Windows & Start Minimized, PowerMonitor Sleep/Hibernate recovery, and automatic mic pause on Windows Lock Screen.
- **Quick Launcher (`Alt+Space`) & Mini Mode:** Instant floating launcher and compact always-on-top dock.
- **Smart Capture, Smart Launch & Smart Close:** Native Per-Monitor DPI-Aware Win32 helper (`WorkspaceX.NativeHelper.exe`) captures open windows, reuses already running apps instead of duplicating them, and gracefully closes only session-launched apps.
- **Multi-Monitor Layout Designer, Focus Mode & Smart Automation:** Visual drag-and-drop monitor layout editor, Pomodoro/custom Focus Mode, and `When → Conditions → Actions` rules (Schedule, External Display, Wi-Fi SSID, Login).
- **Templates, `.wsx` Safe Sharing, Version History, Health Check & Real Local Insights:** 8 editable blueprints, pre-import security inspection (no auto-launch), 1-click version rollback, broken path relocation, and authentic local SQLite analytics.
- **Free Edition & Extra Workspace Slots:** Includes 2 full-featured workspaces for free; unlock additional lifetime offline workspace slots (5 SAR each via Discord **`@h29`**) with Ed25519 signed keys ([hatm.site/projects/workspacex](https://www.hatm.site/projects/workspacex#upgrade)).
- **One-Click Privacy-Safe Diagnostic Report:** Export or copy an automatically redacted `.md` troubleshooting bundle from Settings → Privacy & Security or About for instant issue diagnosis.

### Documentation

- [User Guide / دليل الاستخدام](docs/USER_GUIDE.md)
- [Build & Development Guide](docs/BUILD_GUIDE.md)
- [Changelog](CHANGELOG.md)
- [Bug Fix Report](docs/BUGFIX_REPORT.md)
- [Test & Performance Report](docs/TEST_PERFORMANCE_REPORT.md)
- [Brand & Logo System](docs/BRAND_AND_LOGO.md)
- [Future Roadmap](docs/ROADMAP.md)

---

<a id="screenshots"></a>

## صور الواجهة · Screenshots

### لوحة التحكم (العربية RTL · الوضع الداكن)
![Arabic RTL Dark Dashboard](docs/screenshots/v2_01_dashboard_dark_ar.png)

### استوديو التحكم الصوتي المحلي · Offline Voice Launch Studio
![Offline Voice Studio](docs/screenshots/v2_02_voice_studio_ar.png)

### English Dashboard (Dark Mode) & Workspace Editor
![English Dark Dashboard](docs/screenshots/v2_04_dashboard_dark_en.png)
![Workspace Editor](docs/screenshots/v2_05_workspace_editor_en.png)

### صفحة حول البرنامج وهوية المطور · About
![About Page](docs/screenshots/v2_03_about_hatem.png)

---

<a id="integrity"></a>

## التحقق من التنزيل · Download Verification (SHA-256)

```powershell
Get-FileHash -LiteralPath .\WorkspaceX-Setup-2.0.0.exe -Algorithm SHA256
Get-FileHash -LiteralPath .\WorkspaceX-Portable-2.0.0.exe -Algorithm SHA256
```

```text
WorkspaceX-Setup-2.0.0.exe    : 1ff4a7663a606be6b45be8b2b882583637e84efa10c9ccd7d1748c6f10beef59 (177.19 MiB)
WorkspaceX-Portable-2.0.0.exe : 2e5331df916e02e1d243a7b96bc7b6f21740857f4ba6f7c1db5711d7a3e38937 (176.95 MiB)
```

---

<div align="center">

**Designed & Developed by [Hatem Alharbi](https://www.hatm.site)** · [GitHub](https://github.com/HAX1122) · MIT License

</div>
