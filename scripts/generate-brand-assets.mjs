import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const root = process.cwd();
const brandDir = path.join(root, 'assets', 'brand');
const buildDir = path.join(root, 'build');
const publicDir = path.join(root, 'public', 'brand');

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(publicDir, { recursive: true });

function renderSvgToPng(svgPath, width, height = width) {
  const svg = fs.readFileSync(svgPath, 'utf8');
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: true },
  });
  const rendered = resvg.render();
  return rendered.asPng();
}

/**
 * Build a spec-compliant multi-resolution Windows .ico binary containing PNG frames.
 */
function packIco(pngBuffers, sizes) {
  const count = pngBuffers.length;
  const headerSize = 6;
  const dirEntrySize = 16;
  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: ICO
  header.writeUInt16LE(count, 4);

  const entries = [];
  let offset = headerSize + count * dirEntrySize;

  for (let i = 0; i < count; i++) {
    const png = pngBuffers[i];
    const size = sizes[i];
    const entry = Buffer.alloc(dirEntrySize);
    entry.writeUInt8(size >= 256 ? 0 : size, 0); // width (0 = 256)
    entry.writeUInt8(size >= 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // color palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // planes
    entry.writeUInt16LE(32, 6); // bpp
    entry.writeUInt32LE(png.length, 8); // byte size
    entry.writeUInt32LE(offset, 12); // image offset
    entries.push(entry);
    offset += png.length;
  }

  return Buffer.concat([header, ...entries, ...pngBuffers]);
}

const logoSvg = path.join(brandDir, 'logo.svg');
const logoMarkSvg = path.join(brandDir, 'logo-mark.svg');
const traySvg = path.join(brandDir, 'tray-icon.svg');
const trayListeningSvg = path.join(brandDir, 'tray-listening.svg');
const horizontalSvg = path.join(brandDir, 'logo-horizontal.svg');
const horizontalLightSvg = path.join(brandDir, 'logo-horizontal-light.svg');
const splashSvg = path.join(brandDir, 'logo-splash.svg');
const monoLightSvg = path.join(brandDir, 'logo-monochrome-light.svg');
const monoDarkSvg = path.join(brandDir, 'logo-monochrome-dark.svg');

// 1. Transparent PNGs & App Icons
fs.writeFileSync(path.join(brandDir, 'logo-transparent.png'), renderSvgToPng(logoMarkSvg, 512));
fs.writeFileSync(path.join(brandDir, 'app-icon-512.png'), renderSvgToPng(logoSvg, 512));
fs.writeFileSync(path.join(brandDir, 'app-icon-256.png'), renderSvgToPng(logoSvg, 256));
fs.writeFileSync(path.join(brandDir, 'logo-monochrome-light.png'), renderSvgToPng(monoLightSvg, 512));
fs.writeFileSync(path.join(brandDir, 'logo-monochrome-dark.png'), renderSvgToPng(monoDarkSvg, 512));
fs.writeFileSync(path.join(brandDir, 'logo-horizontal.png'), renderSvgToPng(horizontalSvg, 720));
fs.writeFileSync(path.join(brandDir, 'logo-horizontal-light.png'), renderSvgToPng(horizontalLightSvg, 720));
fs.writeFileSync(path.join(brandDir, 'logo-splash.png'), renderSvgToPng(splashSvg, 640));

// 2. System Tray Icons (16, 32, 64)
fs.writeFileSync(path.join(brandDir, 'tray-icon-16.png'), renderSvgToPng(traySvg, 16));
fs.writeFileSync(path.join(brandDir, 'tray-icon-32.png'), renderSvgToPng(traySvg, 32));
fs.writeFileSync(path.join(brandDir, 'tray-listening-32.png'), renderSvgToPng(trayListeningSvg, 32));

// 3. Multi-resolution Windows ICO (16, 24, 32, 48, 64, 128, 256)
const icoSizes = [16, 24, 32, 48, 64, 128, 256];
const icoFrames = icoSizes.map((s) => renderSvgToPng(s <= 24 ? traySvg : logoSvg, s));
const appIco = packIco(icoFrames, icoSizes);

fs.writeFileSync(path.join(brandDir, 'app-icon.ico'), appIco);
fs.writeFileSync(path.join(brandDir, 'installer-icon.ico'), appIco);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), appIco);
fs.writeFileSync(path.join(buildDir, 'installer-icon.ico'), appIco);
fs.writeFileSync(path.join(buildDir, 'icon.png'), renderSvgToPng(logoSvg, 512));

// 4. Copy SVGs into public/brand for renderer use
for (const file of fs.readdirSync(brandDir)) {
  if (file.endsWith('.svg') || file.endsWith('.png')) {
    fs.copyFileSync(path.join(brandDir, file), path.join(publicDir, file));
  }
}

console.log('Generated all WorkspaceX 2.0 brand assets successfully.');
