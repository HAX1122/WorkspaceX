/**
 * Comprehensive End-to-End QA Harness for WorkspaceX 2.0
 * Boots the real Electron main bundle? No — loads real dist/index.html + real preload + real compiled backend classes
 * against an isolated temp directory, walks EVERY route and window mode, captures any console/page errors,
 * exercises real CRUD, Launch, Health Check, Backup/Restore, Voice Text Test, Focus Recording, Automation,
 * Quick Launcher, Mini Mode, Theme & Language switching!
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wx2-e2e-'));
process.env.LOCALAPPDATA = tmpDir;

const report = {
  passed: [],
  failed: [],
  consoleErrors: [],
  pageErrors: [],
};

function assert(name, cond, detail = '') {
  if (cond) report.passed.push(name);
  else report.failed.push({ name, detail });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Load the REAL compiled Electron main process directly!
// We intercept app.whenReady via a slight delay after main boots.
require(path.join(process.cwd(), 'dist-electron', 'main', 'index.js'));

app.whenReady().then(async () => {
  try {
    await sleep(1600);
    const allWins = BrowserWindow.getAllWindows();
    assert('Main window created on boot', allWins.length >= 1, `Found ${allWins.length}`);
    const win = allWins[0];
    if (!win) throw new Error('No main window');

    win.webContents.on('console-message', (_e, level, message) => {
      if (level >= 3) report.consoleErrors.push(message);
    });
    win.webContents.on('render-process-gone', (_e, details) => {
      report.pageErrors.push(`Renderer crashed: ${JSON.stringify(details)}`);
    });

    // Wait for renderer mount
    await sleep(1000);

    // 1. Verify preload bridge exposed cleanly
    const bridgeKeys = await win.webContents.executeJavaScript('Object.keys(window.workspacex || {})');
    assert('Preload IPC bridge exposed (45+ methods)', bridgeKeys.length >= 45, `Keys: ${bridgeKeys.length}`);

    // 2. Verify Onboarding screen shows on fresh install
    const initialText = await win.webContents.executeJavaScript('document.body.innerText');
    assert('Onboarding shown on clean first launch', initialText.includes('مساحتك') || initialText.includes('WorkspaceX'));

    // 3. Complete onboarding & verify settings persisted in real SQLite WAL DB
    const savedSettings = await win.webContents.executeJavaScript(`
      window.workspacex.saveSettings({
        general: { language: 'ar', userName: 'حاتم', onboardingCompleted: true },
        appearance: { theme: 'dark', reducedMotion: false }
      })
    `);
    assert('Settings saved to SQLite WAL DB', savedSettings.general.onboardingCompleted === true && savedSettings.general.userName === 'حاتم');

    // 4. Verify Voice Listening is OFF by default (Privacy Requirement)
    const vStat = await win.webContents.executeJavaScript('window.workspacex.getVoiceStatus()');
    assert('Voice listening disabled by default (privacy)', vStat.enabled === false && vStat.listening === false);

    // 5. Create workspace with real existing folder + website + Arabic Saudi voice phrase
    const testFolder = path.join(tmpDir, 'test-project-folder');
    fs.mkdirSync(testFolder, { recursive: true });
    const createdWs = await win.webContents.executeJavaScript(`
      window.workspacex.saveWorkspace({
        name: 'البرمجة',
        description: 'بيئة التطوير الكاملة',
        icon: 'Code2',
        color: '#F5F5F3',
        category: 'Development',
        isFavorite: true,
        hotkey: 'Ctrl+Alt+9',
        items: [
          { id: '', workspaceId: '', type: 'folder', name: 'Project Folder', target: ${JSON.stringify(testFolder)}, orderIndex: 0, delayMs: 50, enabled: true },
          { id: '', workspaceId: '', type: 'website', name: 'GitHub', target: 'https://github.com/HAX1122', orderIndex: 1, delayMs: 50, enabled: true }
        ],
        voicePhrases: [
          { id: '', workspaceId: '', phrase: 'يلا نبرمج', language: 'ar', fingerprints: [], createdAt: new Date().toISOString() }
        ]
      }, 'E2E initial')
    `);
    assert('Workspace CRUD create via IPC', Boolean(createdWs?.id) && createdWs.items.length === 2);

    // 6. Test Voice Phrase matching via IPC (Wake Word "ورك سبيس" + Saudi dialect variant "يالله نبرمج")
    const voiceNoWake = await win.webContents.executeJavaScript(`window.workspacex.testVoiceText('يالله نبرمج')`);
    assert('Voice IPC requires "ورك سبيس" wake word by default', voiceNoWake.matched === false, JSON.stringify(voiceNoWake));
    const voiceTest = await win.webContents.executeJavaScript(`window.workspacex.testVoiceText('ورك سبيس يالله نبرمج')`);
    assert('Voice IPC matches Wake Word + Saudi dialect ("ورك سبيس يالله نبرمج" -> "البرمجة")', voiceTest.matched === true && voiceTest.workspaceId === createdWs.id, JSON.stringify(voiceTest));

    // 7. Update workspace -> verify Version History & Rollback via IPC
    await win.webContents.executeJavaScript(`
      window.workspacex.saveWorkspace({ ...${JSON.stringify(createdWs)}, name: 'البرمجة v2' }, 'Renamed')
    `);
    const versions = await win.webContents.executeJavaScript(`window.workspacex.listVersions(${JSON.stringify(createdWs.id)})`);
    assert('Workspace Version History recorded via IPC', versions.length === 1 && versions[0].snapshot.name === 'البرمجة');

    const rolledBack = await win.webContents.executeJavaScript(
      `window.workspacex.restoreVersion(${JSON.stringify(createdWs.id)}, ${JSON.stringify(versions[0].id)})`
    );
    assert('Workspace Version Rollback restored original name', rolledBack?.name === 'البرمجة');

    // 8. Test Health Check (add broken path -> verify detected!)
    await win.webContents.executeJavaScript(`
      window.workspacex.saveWorkspace({
        name: 'Broken Check',
        items: [{ id: '', workspaceId: '', type: 'app', name: 'Missing', target: 'C:\\\\NoSuchFolder\\\\missing.exe', orderIndex: 0, delayMs: 50, enabled: true }]
      })
    `);
    const issues = await win.webContents.executeJavaScript('window.workspacex.runHealthCheck()');
    assert('Health Check detects missing app via IPC', issues.some((i) => i.code === 'missing_app'));

    // 8b. Verify 2-workspace free tier limit via IPC
    const licStat = await win.webContents.executeJavaScript('window.workspacex.getLicenseStatus()');
    assert('Free tier enforces 2-workspace limit via IPC', licStat.freeLimit === 2 && licStat.usedWorkspaces === 2 && licStat.canCreateMore === false, JSON.stringify(licStat));

    // 9. Test Automation CRUD via IPC
    const rule = await win.webContents.executeJavaScript(`
      window.workspacex.saveAutomation({
        name: 'صباح العمل',
        enabled: true,
        triggerType: 'schedule',
        triggerConfig: { time: '08:00' },
        conditions: [{ type: 'not_focus_mode', value: true }],
        actionType: 'suggest_workspace',
        workspaceId: ${JSON.stringify(createdWs.id)}
      })
    `);
    assert('Automation Rule saved via IPC', Boolean(rule?.id));

    // 10. Test Focus Session recording & Usage Insights (real metrics)
    await win.webContents.executeJavaScript(`
      window.workspacex.recordFocusSession({
        workspaceId: ${JSON.stringify(createdWs.id)},
        workspaceName: 'البرمجة',
        mode: 'pomodoro',
        plannedMinutes: 25,
        completedMinutes: 25,
        completed: true,
        startedAt: new Date().toISOString(),
        endedAt: new Date().toISOString()
      })
    `);
    const insights = await win.webContents.executeJavaScript('window.workspacex.getUsageInsights()');
    assert('Usage Insights reflects real SQLite focus & workspace counts', insights.totalWorkspaces === 2 && insights.totalFocusMinutes === 25 && insights.itemSuccessRate === null);

    // 11. Test Backup Create + List + Restore via IPC
    const bk = await win.webContents.executeJavaScript(`window.workspacex.createBackup('e2e-qa')`);
    const bks = await win.webContents.executeJavaScript('window.workspacex.listBackups()');
    assert('SQLite Backup created & listed via IPC', Boolean(bk?.fullPath) && bks.length >= 1);
    const restored = await win.webContents.executeJavaScript(`window.workspacex.restoreBackup(${JSON.stringify(bk.fullPath)})`);
    assert('SQLite Backup integrity check & restore passed', restored.ok === true);

    // 12. Test Native Win32 Calls & Diagnostic Report via IPC
    const monitors = await win.webContents.executeJavaScript('window.workspacex.getMonitors()');
    const openWins = await win.webContents.executeJavaScript('window.workspacex.captureOpenWindows()');
    const sysInfo = await win.webContents.executeJavaScript('window.workspacex.getSystemInfo()');
    const diagMd = await win.webContents.executeJavaScript(`window.workspacex.generateDiagnosticReport('E2E test note')`);
    assert('Native monitors detected via IPC', monitors.length >= 1);
    assert('Native open windows captured via IPC', Array.isArray(openWins));
    assert('System info & startup telemetry reported', sysInfo.version === '2.0.0' && sysInfo.memoryMB > 0);
    assert('Diagnostic Report generated via IPC', diagMd.includes('# WorkspaceX Diagnostic Report') && diagMd.includes('E2E test note'));

    // 13. Walk ALL 12 UI routes and verify zero crashes & non-empty rendered DOM
    const routes = ['dashboard', 'workspaces', 'editor', 'templates', 'voice', 'capture', 'layout', 'focus', 'automation', 'insights', 'settings', 'about'];
    for (const r of routes) {
      win.webContents.send('event:navigate', r);
      await sleep(260);
      const len = await win.webContents.executeJavaScript('document.body.innerText.trim().length');
      assert(`Route "${r}" renders cleanly`, len > 40, `text length=${len}`);
    }

    // 14. Test Language Switch (AR RTL -> EN LTR) and Theme Switch (Dark -> Light)
    await win.webContents.executeJavaScript(`window.workspacex.saveSettings({ general: { language: 'en' }, appearance: { theme: 'light' } })`);
    win.webContents.send('event:workspaces-changed');
    win.webContents.send('event:navigate', 'dashboard');
    await sleep(500);
    const themeCheck = await win.webContents.executeJavaScript(`({
      dir: document.documentElement.getAttribute('dir'),
      theme: document.documentElement.getAttribute('data-theme'),
      bg: getComputedStyle(document.documentElement).getPropertyValue('--bg-canvas').trim(),
      txt: getComputedStyle(document.documentElement).getPropertyValue('--text-primary').trim()
    })`);
    assert(
      'Dynamic switch to English LTR + Light Mode',
      themeCheck.dir === 'ltr' && themeCheck.theme === 'light' && themeCheck.bg === '#f6f6f7' && themeCheck.txt === '#09090b',
      JSON.stringify(themeCheck)
    );

    // 15. Test Quick Launcher & Mini Mode window creation
    await win.webContents.executeJavaScript(`window.workspacex.windowControl('toggle-quick')`);
    await sleep(500);
    await win.webContents.executeJavaScript(`window.workspacex.windowControl('toggle-mini')`);
    await sleep(500);
    const winCountAfter = BrowserWindow.getAllWindows().length;
    assert('Quick Launcher & Mini Mode windows spawned cleanly', winCountAfter >= 3, `Windows=${winCountAfter}`);

    // 16. Zero renderer console errors or page crashes
    assert('Zero renderer console errors across entire E2E flow', report.consoleErrors.length === 0, JSON.stringify(report.consoleErrors));
    assert('Zero renderer crashes', report.pageErrors.length === 0, JSON.stringify(report.pageErrors));
  } catch (err) {
    report.failed.push({ name: 'E2E Runner Exception', detail: err.stack || err.message });
  } finally {
    fs.writeFileSync(path.join(process.cwd(), 'e2e-qa-report.json'), JSON.stringify(report, null, 2));
    // Cleanly quit via app:quit handler path
    app.exit(report.failed.length === 0 ? 0 : 1);
  }
});
