import { AutomationRule } from '../../shared/types';
import { WorkspaceDatabase } from './database';
import { AppLogger } from './logger';
import { NativeHelperBridge } from './nativeHelper';

export interface AutomationContext {
  now: Date;
  displayCount: number;
  wifiSsid: string;
  isFocusModeActive: boolean;
}

/**
 * Pure condition evaluator for When -> Conditions -> Actions rules.
 */
export function evaluateRuleConditions(rule: AutomationRule, ctx: AutomationContext): boolean {
  for (const cond of rule.conditions || []) {
    if (cond.type === 'days_of_week' && Array.isArray(cond.value)) {
      if (!cond.value.includes(ctx.now.getDay())) return false;
    } else if (cond.type === 'wifi_ssid' && typeof cond.value === 'string' && cond.value.trim()) {
      if (ctx.wifiSsid.toLowerCase() !== cond.value.trim().toLowerCase()) return false;
    } else if (cond.type === 'min_displays' && typeof cond.value === 'number') {
      if (ctx.displayCount < cond.value) return false;
    } else if (cond.type === 'not_focus_mode' && cond.value === true) {
      if (ctx.isFocusModeActive) return false;
    }
  }
  return true;
}

export class AutomationEngine {
  private timer: NodeJS.Timeout | null = null;
  private lastMinuteKey = '';
  private lastWifiSsid = '';
  private focusModeActive = false;

  constructor(
    private db: WorkspaceDatabase,
    private nativeHelper: NativeHelperBridge,
    private getDisplayCount: () => number,
    private logger: AppLogger,
    private onExecuteAction: (rule: AutomationRule) => void
  ) {}

  setFocusModeActive(active: boolean): void {
    this.focusModeActive = active;
  }

  start(): void {
    this.stop();
    const intervalSec = Math.max(15, this.db.getSettings().automation.checkIntervalSeconds || 30);
    this.timer = setInterval(() => {
      void this.tick();
    }, intervalSec * 1000);
    // Run login rules once shortly after boot
    setTimeout(() => {
      void this.triggerLoginRules();
    }, 4500);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async triggerLoginRules(): Promise<void> {
    const settings = this.db.getSettings().automation;
    if (!settings.enabled) return;

    const wifiSsid = settings.enableWifiTriggers ? await this.nativeHelper.getWifiSsid() : '';
    this.lastWifiSsid = wifiSsid;
    const ctx: AutomationContext = {
      now: new Date(),
      displayCount: this.getDisplayCount(),
      wifiSsid,
      isFocusModeActive: this.focusModeActive,
    };

    const rules = this.db.listAutomations().filter((r) => r.enabled && r.triggerType === 'login');
    for (const rule of rules) {
      if (evaluateRuleConditions(rule, ctx)) {
        this.logger.info('Automation', `Executing login rule "${rule.name}"`);
        this.db.markAutomationTriggered(rule.id);
        this.onExecuteAction(rule);
      }
    }
  }

  async handleDisplayConnected(): Promise<void> {
    const settings = this.db.getSettings().automation;
    if (!settings.enabled || !settings.enableDisplayTriggers) return;

    const displayCount = this.getDisplayCount();
    const wifiSsid = settings.enableWifiTriggers ? await this.nativeHelper.getWifiSsid() : '';
    const ctx: AutomationContext = {
      now: new Date(),
      displayCount,
      wifiSsid,
      isFocusModeActive: this.focusModeActive,
    };

    const rules = this.db.listAutomations().filter((r) => r.enabled && r.triggerType === 'display_connected');
    for (const rule of rules) {
      const minDisplays = rule.triggerConfig.minDisplays ?? 2;
      if (displayCount >= minDisplays && evaluateRuleConditions(rule, ctx)) {
        this.logger.info('Automation', `Display trigger matched "${rule.name}" (${displayCount} displays)`);
        this.db.markAutomationTriggered(rule.id);
        this.onExecuteAction(rule);
      }
    }
  }

  async tick(): Promise<void> {
    const settings = this.db.getSettings().automation;
    if (!settings.enabled) return;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const currentTime = `${hh}:${mm}`;
    const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${currentTime}`;
    const displayCount = this.getDisplayCount();
    const wifiSsid = settings.enableWifiTriggers ? await this.nativeHelper.getWifiSsid() : '';

    const ctx: AutomationContext = {
      now,
      displayCount,
      wifiSsid,
      isFocusModeActive: this.focusModeActive,
    };

    const rules = this.db.listAutomations().filter((r) => r.enabled);

    // 1. Schedule triggers (run at most once per minute)
    if (minuteKey !== this.lastMinuteKey) {
      this.lastMinuteKey = minuteKey;
      for (const rule of rules.filter((r) => r.triggerType === 'schedule')) {
        const targetTime = rule.triggerConfig.time;
        const days = rule.triggerConfig.daysOfWeek;
        const dayOk = !days || days.length === 0 || days.includes(now.getDay());
        if (targetTime === currentTime && dayOk && evaluateRuleConditions(rule, ctx)) {
          this.logger.info('Automation', `Schedule trigger fired: "${rule.name}" at ${currentTime}`);
          this.db.markAutomationTriggered(rule.id);
          this.onExecuteAction(rule);
        }
      }
    }

    // 2. Wi-Fi change triggers
    if (settings.enableWifiTriggers && wifiSsid && wifiSsid !== this.lastWifiSsid) {
      this.lastWifiSsid = wifiSsid;
      for (const rule of rules.filter((r) => r.triggerType === 'wifi_connected')) {
        const expected = (rule.triggerConfig.wifiSsid || '').trim().toLowerCase();
        if (expected && wifiSsid.toLowerCase() === expected && evaluateRuleConditions(rule, ctx)) {
          this.logger.info('Automation', `Wi-Fi trigger fired: "${rule.name}" on "${wifiSsid}"`);
          this.db.markAutomationTriggered(rule.id);
          this.onExecuteAction(rule);
        }
      }
    }
  }
}
