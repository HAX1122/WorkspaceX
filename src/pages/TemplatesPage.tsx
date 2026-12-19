import React from 'react';
import { Mic, Plus } from 'lucide-react';
import { WORKSPACE_TEMPLATES, type WorkspaceTemplate } from '@shared/templates';
import { useApp } from '@/context/AppContext';
import { WorkspaceIcon } from '@/lib/icons';
import { Badge, Button, Card, SectionHeader } from '@/components/ui';

export function TemplatesPage() {
  const { saveWorkspace, openWorkspaceEditor, t, isRtl, pushToast } = useApp();

  const handleUseTemplate = async (tpl: WorkspaceTemplate) => {
    const saved = await saveWorkspace(
      {
        name: isRtl ? tpl.nameAr : tpl.nameEn,
        description: isRtl ? tpl.descriptionAr : tpl.descriptionEn,
        icon: tpl.icon,
        color: tpl.color,
        category: tpl.category,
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
      },
      `Created from template "${tpl.nameEn}"`
    );
    pushToast(t.templates.createdFromTemplate, saved.name, 'success');
    openWorkspaceEditor(saved.id);
  };

  return (
    <div className="space-y-6">
      <SectionHeader title={t.templates.title} subtitle={t.templates.subtitle} />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {WORKSPACE_TEMPLATES.map((tpl) => (
          <Card key={tpl.id} interactive className="p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span
                  className="w-11 h-11 rounded-xl flex items-center justify-center border"
                  style={{
                    backgroundColor: `${tpl.color}1C`,
                    borderColor: `${tpl.color}44`,
                    color: tpl.color,
                  }}
                >
                  <WorkspaceIcon name={tpl.icon} className="w-5 h-5" />
                </span>
                <Badge>{tpl.category}</Badge>
              </div>

              <div>
                <h3 className="text-base font-bold">{isRtl ? tpl.nameAr : tpl.nameEn}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {isRtl ? tpl.descriptionAr : tpl.descriptionEn}
                </p>
              </div>

              <div className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-default)] text-[#C4B5FD]">
                <Mic className="w-3 h-3" />
                {isRtl ? tpl.suggestedVoiceAr : tpl.suggestedVoiceEn}
              </div>
            </div>

            <Button size="sm" variant="secondary" className="w-full" onClick={() => void handleUseTemplate(tpl)}>
              <Plus className="w-3.5 h-3.5" />
              {t.templates.useTemplate}
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
