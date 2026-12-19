import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, MicOff, ShieldCheck, Sparkles, Sun, Moon, Monitor } from 'lucide-react';
import { WORKSPACE_TEMPLATES } from '@shared/templates';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon, WorkspaceXMark } from '@/lib/icons';
import { Button, Card } from '@/components/ui';

export function OnboardingPage() {
  const { settings, updateSettings, saveWorkspace, t, isRtl, pushToast } = useApp();
  const [step, setStep] = useState(0);
  const [userName, setUserName] = useState(settings.general.userName || '');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('tpl-developer');
  const [enableVoice, setEnableVoice] = useState(false);
  const [saving, setSaving] = useState(false);

  const NextIcon = isRtl ? ArrowLeft : ArrowRight;
  const PrevIcon = isRtl ? ArrowRight : ArrowLeft;

  const completeOnboarding = async (createFromTemplate: boolean) => {
    setSaving(true);
    try {
      if (createFromTemplate && selectedTemplateId) {
        const tpl = WORKSPACE_TEMPLATES.find((x) => x.id === selectedTemplateId);
        if (tpl) {
          await saveWorkspace({
            name: isRtl ? tpl.nameAr : tpl.nameEn,
            description: isRtl ? tpl.descriptionAr : tpl.descriptionEn,
            icon: tpl.icon,
            color: tpl.color,
            category: tpl.category,
            isFavorite: true,
            focusConfig: tpl.focusConfig,
            items: tpl.items.map((it, idx) => ({
              id: '',
              workspaceId: '',
              type: it.type,
              name: it.name,
              target: it.target,
              orderIndex: idx,
              delayMs: it.delayMs,
              enabled: true,
            })),
            voicePhrases: [
              {
                id: '',
                workspaceId: '',
                phrase: isRtl ? tpl.suggestedVoiceAr : tpl.suggestedVoiceEn,
                language: isRtl ? 'ar' : 'en',
                fingerprints: [],
                createdAt: new Date().toISOString(),
              },
            ],
          });
        }
      }

      await updateSettings({
        general: {
          ...settings.general,
          userName: userName.trim(),
          onboardingCompleted: true,
        },
        voice: {
          ...settings.voice,
          enabled: enableVoice,
          consentGranted: enableVoice,
        },
      });
      pushToast(t.dashboard.readyToast, t.app.tagline, 'success');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="h-screen w-screen wx-canvas-bg flex items-center justify-center p-6 overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, y: 18, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-2xl"
      >
        <Card className="p-8 relative overflow-hidden">
          {/* Progress bar */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i <= step ? 'w-10 bg-[var(--primary)]' : 'w-5 bg-[var(--border-default)]'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => void completeOnboarding(false)}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t.common.skip}
            </button>
          </div>

          {step === 0 && (
            <div className="text-center py-4">
              <div className="flex justify-center mb-6">
                <WorkspaceXMark size={72} />
              </div>
              <h1 className="text-3xl font-bold heading-ar-safe">{t.onboarding.step1Title}</h1>
              <p className="text-sm text-[var(--text-secondary)] mt-3 max-w-md mx-auto leading-relaxed">
                {t.onboarding.step1Desc}
              </p>
              <div className="grid grid-cols-3 gap-3 mt-8 text-start">
                {[
                  {
                    title: isRtl ? 'نقرة واحدة' : 'One-Click Flow',
                    desc: isRtl ? 'افتح برامجك ومواقعك ومجلداتك مرتبة.' : 'Launch apps, sites & folders in sequence.',
                  },
                  {
                    title: isRtl ? 'صوت محلي 100%' : '100% Offline Voice',
                    desc: isRtl ? 'قل عبارتك لتنطلق مساحتك دون إنترنت.' : 'Speak your custom phrase, zero cloud.',
                  },
                  {
                    title: isRtl ? 'العمل بالخلفية' : 'Background Tray',
                    desc: isRtl ? 'اختصارات ومواعيد مستمرة بأقل موارد.' : 'Instant hotkeys & schedules in tray.',
                  },
                ].map((f, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)]"
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">{f.title}</div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-1 leading-relaxed">{f.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold heading-ar-safe">{t.onboarding.step2Title}</h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{t.onboarding.step2Desc}</p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                  {t.settings.languageLabel}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(['ar', 'en'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() =>
                        void updateSettings({ general: { ...settings.general, language: lang } })
                      }
                      className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
                        settings.general.language === lang
                          ? 'border-[var(--primary)] bg-[var(--bg-active)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-inset)]'
                      }`}
                    >
                      <div className="text-sm font-bold">{lang === 'ar' ? 'العربية (RTL)' : 'English (LTR)'}</div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {lang === 'ar'
                          ? 'خط IBM Plex Sans Arabic واتجاه RTL'
                          : 'IBM Plex Sans Arabic with crisp LTR layout'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                  {t.settings.themeLabel}
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {(
                    [
                      { id: 'dark', label: t.settings.themeDark, icon: Moon },
                      { id: 'light', label: t.settings.themeLight, icon: Sun },
                      { id: 'system', label: t.settings.themeSystem, icon: Monitor },
                    ] as const
                  ).map((th) => {
                    const Icon = th.icon;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() =>
                          void updateSettings({ appearance: { ...settings.appearance, theme: th.id } })
                        }
                        className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-all cursor-pointer ${
                          settings.appearance.theme === th.id
                            ? 'border-[var(--primary)] bg-[var(--bg-active)]'
                            : 'border-[var(--border-default)] bg-[var(--bg-inset)]'
                        }`}
                      >
                        <Icon className="w-4 h-4 text-[var(--primary)]" />
                        <span className="text-xs font-medium">{th.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                  {t.onboarding.yourNameLabel}
                </label>
                <input
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder={t.onboarding.yourNamePlaceholder}
                  className="wx-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold heading-ar-safe">{t.onboarding.step3Title}</h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{t.onboarding.step3Desc}</p>
              </div>
              <div className="grid grid-cols-2 gap-3 max-h-72 overflow-y-auto pe-1">
                {WORKSPACE_TEMPLATES.slice(0, 6).map((tpl) => {
                  const selected = selectedTemplateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplateId(selected ? '' : tpl.id)}
                      className={`p-3.5 rounded-xl border text-start transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--primary)] bg-[var(--bg-active)]'
                          : 'border-[var(--border-default)] bg-[var(--bg-inset)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center"
                          style={{ backgroundColor: `${tpl.color}22`, color: tpl.color }}
                        >
                          <WorkspaceIcon name={tpl.icon} className="w-4 h-4" />
                        </span>
                        {selected && <Check className="w-4 h-4 text-[var(--primary)]" />}
                      </div>
                      <div className="text-sm font-bold mt-2.5">{isRtl ? tpl.nameAr : tpl.nameEn}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-1 line-clamp-2">
                        {isRtl ? tpl.descriptionAr : tpl.descriptionEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-2xl font-bold heading-ar-safe">{t.onboarding.step4Title}</h2>
                <p className="text-sm text-[var(--text-secondary)] mt-1">{t.onboarding.step4Desc}</p>
              </div>

              <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{t.voice.privacyNote}</p>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => setEnableVoice(false)}
                  className={`w-full p-3.5 rounded-xl border flex items-center gap-3 text-start cursor-pointer ${
                    !enableVoice ? 'border-[var(--primary)] bg-[var(--bg-active)]' : 'border-[var(--border-default)]'
                  }`}
                >
                  <MicOff className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span className="text-sm font-medium">{t.onboarding.enableVoiceLater}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEnableVoice(true)}
                  className={`w-full p-3.5 rounded-xl border flex items-center gap-3 text-start cursor-pointer ${
                    enableVoice ? 'border-[var(--primary)] bg-[var(--bg-active)]' : 'border-[var(--border-default)]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                  <span className="text-sm font-medium">{t.onboarding.enableVoiceNow}</span>
                </button>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="flex items-center justify-between mt-8 pt-5 border-t border-[var(--border-default)]">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep(step - 1)}>
                <PrevIcon className="w-4 h-4" />
                {t.common.back}
              </Button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <Button onClick={() => setStep(step + 1)}>
                {t.common.next}
                <NextIcon className="w-4 h-4" />
              </Button>
            ) : (
              <Button disabled={saving} onClick={() => void completeOnboarding(Boolean(selectedTemplateId))}>
                {t.common.finish}
              </Button>
            )}
          </div>
        </Card>
      </motion.div>
    </div>
  );
}
