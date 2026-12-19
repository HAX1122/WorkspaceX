const path = require('node:path');
const fs = require('node:fs');
const { rcedit } = require('rcedit');

/**
 * electron-builder afterPack hook:
 * Embeds the Obsidian Monochrome Chrome icon.ico and Hatem Alharbi PE version metadata
 * directly into release/win-unpacked/WorkspaceX.exe without needing winCodeSign symlinks.
 */
exports.default = async function afterPack(context) {
  const exePath = path.join(context.appOutDir, 'WorkspaceX.exe');
  const iconPath = path.join(context.packager.projectDir, 'build', 'icon.ico');

  if (!fs.existsSync(exePath) || !fs.existsSync(iconPath)) {
    console.warn('[afterPack] Skipped rcedit: executable or icon not found');
    return;
  }

  console.log('[afterPack] Injecting WorkspaceX 2.0 icon & PE metadata into WorkspaceX.exe...');
  await rcedit(exePath, {
    icon: iconPath,
    'file-version': '2.0.0.0',
    'product-version': '2.0.0.0',
    'version-string': {
      CompanyName: 'Hatem Alharbi (hatm.site)',
      FileDescription: 'WorkspaceX 2.0 — Your space. Your flow.',
      ProductName: 'WorkspaceX',
      InternalName: 'WorkspaceX',
      OriginalFilename: 'WorkspaceX.exe',
      LegalCopyright: 'Copyright © 2026 Hatem Alharbi (https://www.hatm.site)',
    },
  });
  console.log('[afterPack] Successfully updated WorkspaceX.exe icon & metadata.');
};
