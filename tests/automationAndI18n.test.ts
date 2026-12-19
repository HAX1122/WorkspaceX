import { describe, expect, it } from 'vitest';
import { evaluateRuleConditions } from '../electron/main/automationEngine';
import { WORKSPACE_TEMPLATES } from '../shared/templates';
import type { AutomationRule } from '../shared/types';
import { ar } from '../src/i18n/ar';
import { en } from '../src/i18n/en';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('Automation Rule Evaluator, Templates & Bilingual i18n Parity', () => {
  it('evaluates When -> Conditions -> Actions accurately', () => {
    const rule: AutomationRule = {
      id: 'r1',
      name: 'Office Coding',
      enabled: true,
      triggerType: 'schedule',
      triggerConfig: { time: '08:00' },
      conditions: [
        { type: 'wifi_ssid', value: 'Office-5G' },
        { type: 'min_displays', value: 2 },
        { type: 'not_focus_mode', value: true },
      ],
      actionType: 'launch_workspace',
      workspaceId: 'ws-1',
      lastTriggeredAt: null,
      createdAt: new Date().toISOString(),
    };

    expect(
      evaluateRuleConditions(rule, {
        now: new Date(),
        displayCount: 2,
        wifiSsid: 'office-5g',
        isFocusModeActive: false,
      })
    ).toBe(true);

    // Blocked when Focus Mode is active
    expect(
      evaluateRuleConditions(rule, {
        now: new Date(),
        displayCount: 2,
        wifiSsid: 'Office-5G',
        isFocusModeActive: true,
      })
    ).toBe(false);

    // Blocked when only 1 display connected
    expect(
      evaluateRuleConditions(rule, {
        now: new Date(),
        displayCount: 1,
        wifiSsid: 'Office-5G',
        isFocusModeActive: false,
      })
    ).toBe(false);
  });

  it('maintains 100% key parity between Arabic (ar) and English (en) translation files', () => {
    const arKeys = flattenKeys(ar as unknown as Record<string, unknown>);
    const enKeys = flattenKeys(en as unknown as Record<string, unknown>);
    expect(arKeys).toEqual(enKeys);
    expect(arKeys.length).toBeGreaterThan(150);
  });

  it('provides all 8 required editable workspace templates', () => {
    expect(WORKSPACE_TEMPLATES).toHaveLength(8);
    const keys = WORKSPACE_TEMPLATES.map((t) => t.key);
    expect(keys).toEqual([
      'developer',
      'student',
      'designer',
      'gamer',
      'business',
      'content_creator',
      'meetings',
      'deep_focus',
    ]);
  });
});
