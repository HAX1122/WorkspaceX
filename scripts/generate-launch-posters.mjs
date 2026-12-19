import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const outDir = path.join(root, 'assets', 'marketing');
const tmpDir = path.join(root, '.poster-tmp');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });

function fileToDataUri(filePath, mime) {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

// Embed local bundled IBM Plex Sans Arabic & JetBrains Mono woff2 fonts for guaranteed crisp offline Arabic shaping
function findFontWoff2(pkg, pattern) {
  const dir = path.join(root, 'node_modules', '@fontsource', pkg, 'files');
  const match = fs.readdirSync(dir).find((f) => f.includes(pattern) && f.endsWith('.woff2'));
  if (!match) throw new Error(`Font not found: ${pkg}/${pattern}`);
  return fileToDataUri(path.join(dir, match), 'font/woff2');
}

const fontFaces = `
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 400;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'arabic-400-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 500;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'arabic-500-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 600;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'arabic-600-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 700;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'arabic-700-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 400;
  unicode-range: U+0000-00FF;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'latin-400-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 600;
  unicode-range: U+0000-00FF;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'latin-600-normal')}') format('woff2');
}
@font-face {
  font-family: 'IBM Plex Sans Arabic';
  font-style: normal;
  font-weight: 700;
  unicode-range: U+0000-00FF;
  src: url('${findFontWoff2('ibm-plex-sans-arabic', 'latin-700-normal')}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 500;
  src: url('${findFontWoff2('jetbrains-mono', 'latin-500-normal')}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('${findFontWoff2('jetbrains-mono', 'latin-700-normal')}') format('woff2');
}
`;

const wxLogoUri = fileToDataUri(path.join(root, 'assets', 'brand', 'app-icon-512.png'), 'image/png');
const hatemLogoUri = fileToDataUri(path.join(root, 'assets', 'brand', 'hatem-emblem.svg'), 'image/svg+xml');
const dashShotUri = fileToDataUri(path.join(root, 'docs', 'screenshots', 'v2_01_dashboard_dark_ar.png'), 'image/png');

// ══════════════════════════════════════════════════════════════════════════════
// 1. SOCIAL CARD (1200 x 630) — X (Twitter) / Discord / LinkedIn / OG
// ══════════════════════════════════════════════════════════════════════════════
const socialCardHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${fontFaces}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1200px;
  height: 630px;
  overflow: hidden;
  background: #050506;
  color: #F5F5F3;
  font-family: 'IBM Plex Sans Arabic', sans-serif;
  -webkit-font-smoothing: antialiased;
}
.canvas {
  position: relative;
  width: 1200px;
  height: 630px;
  background: #050506;
  overflow: hidden;
  padding: 46px 54px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 44px;
}
.grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px);
  background-size: 56px 56px;
  mask-image: radial-gradient(ellipse 85% 85% at 50% 45%, #000 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 85% at 50% 45%, #000 35%, transparent 100%);
}
.spotlight {
  position: absolute;
  inset: 0;
  background: radial-gradient(680px circle at 72% 10%, rgba(255,255,255,0.12), transparent 65%);
}
.bezel {
  position: absolute;
  inset: 20px;
  border-radius: 26px;
  border: 1px solid rgba(255,255,255,0.1);
  pointer-events: none;
}
.copy-col {
  position: relative;
  z-index: 2;
  width: 505px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  height: 516px;
}
.top-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.eyebrow {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #A1A1AA;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.12);
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dot-live {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #3DD68C;
  box-shadow: 0 0 10px #3DD68C;
}
.brand-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 22px;
}
.wx-logo {
  width: 66px;
  height: 66px;
  border-radius: 16px;
  border: 1.5px solid rgba(255,255,255,0.22);
  box-shadow: 0 16px 40px rgba(0,0,0,0.7);
}
.product-title {
  font-size: 46px;
  font-weight: 700;
  letter-spacing: -0.03em;
  line-height: 1.1;
  direction: ltr;
  color: #FFFFFF;
}
.product-title span { color: #8A8A93; }
.ver-pill {
  font-family: 'JetBrains Mono', monospace;
  font-size: 13px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(255,255,255,0.1);
  border: 1px solid rgba(255,255,255,0.2);
  color: #F5F5F3;
  vertical-align: middle;
  margin-left: 8px;
}
.ar-headline {
  margin-top: 18px;
  font-size: 40px;
  font-weight: 700;
  line-height: 1.28;
  padding-bottom: 12px;
  background: linear-gradient(180deg, #FFFFFF 0%, #E4E4E7 66%, #9A9AA4 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.subtitle {
  font-size: 16.5px;
  line-height: 1.65;
  color: #A1A1AA;
  margin-top: 2px;
}
.pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 20px;
}
.pill {
  font-size: 12.5px;
  font-weight: 500;
  color: #E4E4E7;
  background: linear-gradient(180deg, rgba(24,24,29,0.95), rgba(14,14,17,0.98));
  border: 1px solid rgba(255,255,255,0.12);
  padding: 7px 13px;
  border-radius: 10px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.06);
}
.footer-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 18px;
  border-top: 1px solid rgba(255,255,255,0.09);
}
.dev-sig {
  display: flex;
  align-items: center;
  gap: 10px;
}
.hatem-mark {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  border: 1px solid rgba(255,255,255,0.2);
}
.dev-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #F5F5F3;
}
.dev-sub {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 11px;
  color: #8A8A93;
}
.cta-pill {
  background: #F5F5F3;
  color: #08080A;
  font-weight: 700;
  font-size: 13px;
  padding: 9px 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 10px 28px -8px rgba(255,255,255,0.28);
}
.cta-domain {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 12px;
}
.preview-col {
  position: relative;
  z-index: 2;
  flex: 1;
  height: 516px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.window-frame {
  width: 580px;
  border-radius: 20px;
  background: #0B0B0E;
  border: 1px solid rgba(255,255,255,0.16);
  box-shadow: 0 36px 90px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.12);
  overflow: hidden;
  transform: perspective(1100px) rotateY(4deg) rotateX(1.5deg);
}
.win-bar {
  height: 34px;
  background: #111115;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  direction: ltr;
}
.dots { display: flex; gap: 6px; }
.dots span { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,0.18); }
.win-url {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  color: #8A8A93;
  background: rgba(255,255,255,0.04);
  border: 1px solid rgba(255,255,255,0.08);
  padding: 3px 12px;
  border-radius: 999px;
}
.win-shot {
  position: relative;
  width: 100%;
  display: block;
}
.win-shot img {
  width: 100%;
  height: 392px;
  object-fit: cover;
  object-position: top right;
  display: block;
}
.scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 62%, rgba(6,6,7,0.92) 100%);
}
.floating-badge {
  position: absolute;
  bottom: 14px;
  left: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 11px;
  color: #D4D4D8;
}
.badge-chip {
  background: rgba(8,8,10,0.88);
  border: 1px solid rgba(255,255,255,0.16);
  padding: 5px 11px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
</style>
</head>
<body>
  <div class="canvas">
    <div class="grid"></div>
    <div class="spotlight"></div>
    <div class="bezel"></div>

    <div class="copy-col">
      <div>
        <div class="top-meta">
          <div class="eyebrow"><span class="dot-live"></span>RELEASE v2.0.0 · WINDOWS x64</div>
        </div>

        <div class="brand-row">
          <img class="wx-logo" src="${wxLogoUri}" alt="WorkspaceX" />
          <div class="product-title">Workspace<span>X</span><span class="ver-pill">2.0</span></div>
        </div>

        <h1 class="ar-headline">مساحتك، بأسلوبك.</h1>
        <p class="subtitle">
          شغّل تطبيقاتك ومواقعك ومشاريعك المرتّبة بنقرة واحدة أو بصوتك المحلي دون إنترنت — مجاني ومفتوح المصدر.
        </p>

        <div class="pills">
          <span class="pill">تحكم صوتي محلي 100%</span>
          <span class="pill">العمل في الخلفية (Tray)</span>
          <span class="pill">Quick Launcher · Alt+Space</span>
          <span class="pill">تخطيط شاشات متعددة</span>
        </div>
      </div>

      <div class="footer-bar">
        <div class="dev-sig">
          <img class="hatem-mark" src="${hatemLogoUri}" alt="Hatem Alharbi" />
          <div>
            <div class="dev-name">حاتم الحربي</div>
            <div class="dev-sub">github.com/HAX1122/WorkspaceX</div>
          </div>
        </div>
        <div class="cta-pill">
          <span>متاح مجانًا</span>
          <span class="cta-domain">hatm.site ↗</span>
        </div>
      </div>
    </div>

    <div class="preview-col">
      <div class="window-frame">
        <div class="win-bar">
          <div class="dots"><span></span><span></span><span></span></div>
          <div class="win-url">WorkspaceX 2.0 · Offline-First</div>
          <div style="width:36px;"></div>
        </div>
        <div class="win-shot">
          <img src="${dashShotUri}" alt="WorkspaceX 2.0 Dashboard" />
          <div class="scrim"></div>
          <div class="floating-badge">
            <span class="badge-chip"><span class="dot-live"></span> Voice Launch Ready</span>
            <span class="badge-chip">AR RTL · EN LTR</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

// ══════════════════════════════════════════════════════════════════════════════
// 2. INSTAGRAM STORY (1080 x 1920) — Respects 200px Top & Bottom Safe Zones
// ══════════════════════════════════════════════════════════════════════════════
const igStoryHtml = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
${fontFaces}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 1080px;
  height: 1920px;
  overflow: hidden;
  background: #050506;
  color: #F5F5F3;
  font-family: 'IBM Plex Sans Arabic', sans-serif;
  -webkit-font-smoothing: antialiased;
}
.canvas {
  position: relative;
  width: 1080px;
  height: 1920px;
  background: #050506;
  padding: 205px 62px 210px 62px; /* Strict IG top & bottom safe zones */
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  overflow: hidden;
}
.grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(255,255,255,0.04) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255,255,255,0.04) 1px, transparent 1px);
  background-size: 64px 64px;
  mask-image: radial-gradient(ellipse 85% 75% at 50% 42%, #000 35%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 75% at 50% 42%, #000 35%, transparent 100%);
}
.spotlight {
  position: absolute;
  inset: 0;
  background: radial-gradient(760px circle at 50% 16%, rgba(255,255,255,0.14), transparent 62%);
}
.bezel {
  position: absolute;
  inset: 30px;
  border-radius: 42px;
  border: 1px solid rgba(255,255,255,0.1);
  pointer-events: none;
}
.hero {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  width: 100%;
}
.eyebrow {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #D4D4D8;
  padding: 9px 20px;
  border-radius: 999px;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.14);
  display: inline-flex;
  align-items: center;
  gap: 10px;
}
.dot-live {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #3DD68C;
  box-shadow: 0 0 12px #3DD68C;
}
.emblem-wrap {
  position: relative;
  margin-top: 34px;
  width: 176px;
  height: 176px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ring1 {
  position: absolute;
  inset: -16px;
  border-radius: 50%;
  border: 1px dashed rgba(255,255,255,0.16);
}
.ring2 {
  position: absolute;
  inset: -42px;
  border-radius: 50%;
  border: 1px solid rgba(255,255,255,0.07);
}
.wx-logo {
  width: 136px;
  height: 136px;
  border-radius: 32px;
  border: 2px solid rgba(255,255,255,0.24);
  box-shadow: 0 24px 60px rgba(0,0,0,0.8);
  position: relative;
  z-index: 2;
}
.headline {
  margin-top: 34px;
  font-size: 74px;
  font-weight: 700;
  line-height: 1.24;
  padding-bottom: 16px;
  background: linear-gradient(180deg, #FFFFFF 0%, #E4E4E7 66%, #9A9AA4 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.subline {
  font-size: 27px;
  line-height: 1.55;
  color: #A1A1AA;
  max-width: 820px;
  text-wrap: balance;
}
.preview-card {
  position: relative;
  z-index: 2;
  width: 100%;
  border-radius: 28px;
  background: #0D0D10;
  border: 1.5px solid rgba(255,255,255,0.16);
  box-shadow: 0 36px 90px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.1);
  overflow: hidden;
}
.preview-bar {
  height: 44px;
  background: #121216;
  border-bottom: 1px solid rgba(255,255,255,0.08);
  padding: 0 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  direction: ltr;
}
.dots { display: flex; gap: 8px; }
.dots span { width: 10px; height: 10px; border-radius: 50%; background: rgba(255,255,255,0.2); }
.url-pill {
  font-family: 'JetBrains Mono', monospace;
  font-size: 14px;
  color: #A1A1AA;
  background: rgba(255,255,255,0.05);
  border: 1px solid rgba(255,255,255,0.1);
  padding: 4px 16px;
  border-radius: 999px;
}
.preview-img-wrap {
  position: relative;
  width: 100%;
  height: 455px;
}
.preview-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top right;
  display: block;
}
.preview-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, transparent 52%, rgba(6,6,7,0.96) 100%);
}
.preview-caption {
  position: absolute;
  bottom: 20px;
  left: 26px;
  right: 26px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.preview-caption-text {
  font-size: 22px;
  font-weight: 700;
  color: #FFFFFF;
}
.preview-caption-tag {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 14px;
  color: #3DD68C;
  background: rgba(61,214,140,0.12);
  border: 1px solid rgba(61,214,140,0.35);
  padding: 6px 14px;
  border-radius: 999px;
}
.bento-grid {
  position: relative;
  z-index: 2;
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18px;
}
.bento {
  background: linear-gradient(180deg, rgba(22,22,27,0.95), rgba(12,12,15,0.98));
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 22px;
  padding: 24px 26px;
  box-shadow: inset 0 1px 0 rgba(255,255,255,0.07);
}
.bento-kicker {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 13px;
  font-weight: 700;
  color: #8A8A93;
  letter-spacing: 0.1em;
}
.bento-title {
  font-size: 24px;
  font-weight: 700;
  color: #F5F5F3;
  margin-top: 8px;
}
.bento-desc {
  font-size: 16.5px;
  color: #A1A1AA;
  margin-top: 6px;
  line-height: 1.45;
}
.cta-wrap {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cta-bar {
  width: 100%;
  background: #F5F5F3;
  color: #08080A;
  border-radius: 999px;
  padding: 22px 34px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-shadow: 0 20px 55px -16px rgba(255,255,255,0.3);
}
.cta-text {
  font-size: 25px;
  font-weight: 700;
}
.cta-url {
  font-family: 'JetBrains Mono', monospace;
  direction: ltr;
  font-size: 20px;
  font-weight: 700;
}
.dev-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #8A8A93;
  font-size: 17px;
}
.dev-footer img {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.2);
}
</style>
</head>
<body>
  <div class="canvas">
    <div class="grid"></div>
    <div class="spotlight"></div>
    <div class="bezel"></div>

    <div class="hero">
      <div class="eyebrow"><span class="dot-live"></span>NEW RELEASE · WORKSPACEX 2.0</div>
      <div class="emblem-wrap">
        <div class="ring2"></div>
        <div class="ring1"></div>
        <img class="wx-logo" src="${wxLogoUri}" alt="WorkspaceX" />
      </div>
      <h1 class="headline">مساحتك، بأسلوبك.</h1>
      <p class="subline">الجيل الجديد من WorkspaceX لنظام Windows — تصميم أحادي فائق النقاء، عمل بالخلفية، وتحكم صوتي محلي دون إنترنت.</p>
    </div>

    <div class="preview-card">
      <div class="preview-bar">
        <div class="dots"><span></span><span></span><span></span></div>
        <div class="url-pill">WorkspaceX 2.0 · Windows 10 / 11 x64</div>
        <div style="width:44px;"></div>
      </div>
      <div class="preview-img-wrap">
        <img src="${dashShotUri}" alt="WorkspaceX 2.0" />
        <div class="preview-scrim"></div>
        <div class="preview-caption">
          <span class="preview-caption-text">كل تطبيقاتك ومواقعك، بنقرة أو كلمة</span>
          <span class="preview-caption-tag">100% OFFLINE</span>
        </div>
      </div>
    </div>

    <div class="bento-grid">
      <div class="bento">
        <div class="bento-kicker">01 · VOICE LAUNCH</div>
        <div class="bento-title">قل كلمتك، وابدأ</div>
        <div class="bento-desc">أوامر صوتية محلية بالعربية واللهجة السعودية والإنجليزية دون إنترنت.</div>
      </div>
      <div class="bento">
        <div class="bento-kicker">02 · BACKGROUND TRAY</div>
        <div class="bento-title">عمل صامت بالخلفية</div>
        <div class="bento-desc">شريط نظام متكامل واختصارات فورية وتوقف تلقائي للميكروفون عند القفل.</div>
      </div>
      <div class="bento">
        <div class="bento-kicker">03 · QUICK LAUNCHER</div>
        <div class="bento-title">وصول فوري Alt+Space</div>
        <div class="bento-desc">بحث سريع في المساحات وتطبيقات الجهاز ومتجر Microsoft Store.</div>
      </div>
      <div class="bento">
        <div class="bento-kicker">04 · SMART LAYOUTS</div>
        <div class="bento-title">تخطيط متعدد الشاشات</div>
        <div class="bento-desc">التقاط النوافذ وترتيبها تلقائيًا مع وضع التركيز والأتمتة الذكية.</div>
      </div>
    </div>

    <div class="cta-wrap">
      <div class="cta-bar">
        <span class="cta-text">حمّل النسخة المجانية الآن</span>
        <span class="cta-url">hatm.site ↗</span>
      </div>
      <div class="dev-footer">
        <img src="${hatemLogoUri}" alt="Hatem Alharbi" />
        <span>تصميم وتطوير حاتم خالد الحربي · مفتوح المصدر (MIT)</span>
      </div>
    </div>
  </div>
</body>
</html>`;

const socialHtmlPath = path.join(tmpDir, 'social-card.html');
const storyHtmlPath = path.join(tmpDir, 'instagram-story.html');
fs.writeFileSync(socialHtmlPath, socialCardHtml, 'utf8');
fs.writeFileSync(storyHtmlPath, igStoryHtml, 'utf8');

const edgeExe = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

function renderHtml(htmlFile, outPng, width, height) {
  execFileSync(edgeExe, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--screenshot=${outPng}`,
    `--window-size=${width},${height}`,
    '--force-device-scale-factor=1',
    '--hide-scrollbars',
    '--virtual-time-budget=4000',
    `file:///${htmlFile.replace(/\\/g, '/')}`,
  ], { stdio: 'inherit' });
}

const socialPng = path.join(outDir, 'workspacex-2.0-social-card.png');
const storyPng = path.join(outDir, 'workspacex-2.0-instagram-story.png');

renderHtml(socialHtmlPath, socialPng, 1200, 630);
renderHtml(storyHtmlPath, storyPng, 1080, 1920);

// Also copy directly to Desktop for instant posting
const desktopDir = path.join(process.env.USERPROFILE || 'C:\\Users\\PC', 'Desktop');
fs.copyFileSync(socialPng, path.join(desktopDir, 'WorkspaceX-2.0-Twitter-Discord-LinkedIn.png'));
fs.copyFileSync(storyPng, path.join(desktopDir, 'WorkspaceX-2.0-Instagram-Story.png'));

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('Generated both launch posters successfully!');
