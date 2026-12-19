import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Keyboard, X } from 'lucide-react';

export interface HotkeyConflictCandidate {
  hotkey: string;
  owner: string;
}

function normalizeAccelerator(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/commandorcontrol/g, 'ctrl')
    .replace(/control/g, 'ctrl');
}

function keyEventToElectronAccelerator(e: KeyboardEvent): string | null {
  const mods: string[] = [];
  if (e.ctrlKey || e.metaKey) mods.push('Ctrl');
  if (e.altKey) mods.push('Alt');
  if (e.shiftKey) mods.push('Shift');

  // Ignore standalone modifier key presses
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;

  let key = '';
  if (e.code === 'Space' || e.key === ' ') key = 'Space';
  else if (e.code.startsWith('Key')) key = e.code.slice(3).toUpperCase();
  else if (e.code.startsWith('Digit')) key = e.code.slice(5);
  else if (/^F([1-9]|1[0-2])$/.test(e.key)) key = e.key.toUpperCase();
  else if (e.key.startsWith('Arrow')) key = e.key.slice(5);
  else if (['Enter', 'Tab', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete'].includes(e.key)) {
    key = e.key;
  } else if (e.key.length === 1) {
    key = e.key.toUpperCase();
  }

  if (!key) return null;
  // Require at least one modifier (or Function key F1-F12) for safe global shortcuts
  if (mods.length === 0 && !/^F\d+$/.test(key)) return null;

  return [...mods, key].join('+');
}

export function HotkeyRecorder({
  value,
  onChange,
  placeholder,
  isRtl = false,
  existingHotkeys = [],
  className = '',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  isRtl?: boolean;
  existingHotkeys?: HotkeyConflictCandidate[];
  className?: string;
}) {
  const [recording, setRecording] = useState(false);
  const btnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!recording) return;

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.key === 'Escape') {
        setRecording(false);
        return;
      }
      if (e.key === 'Backspace' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        onChange('');
        setRecording(false);
        return;
      }

      const accel = keyEventToElectronAccelerator(e);
      if (accel) {
        onChange(accel);
        setRecording(false);
      }
    };

    const onBlur = () => setRecording(false);

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [recording, onChange]);

  const conflict = value.trim()
    ? existingHotkeys.find(
        (c) => c.hotkey.trim() && normalizeAccelerator(c.hotkey) === normalizeAccelerator(value)
      )
    : undefined;

  return (
    <div className={`space-y-1.5 ${className}`}>
      <div className="flex items-center gap-1.5">
        <button
          ref={btnRef}
          type="button"
          onClick={() => setRecording((r) => !r)}
          className={`wx-input flex-1 px-3 py-2 text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
            recording ? 'border-[var(--primary)] ring-2 ring-white/25' : ''
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Keyboard
              className={`w-3.5 h-3.5 shrink-0 ${
                recording ? 'text-[#3DD68C] animate-pulse' : 'text-[var(--text-muted)]'
              }`}
            />
            {recording ? (
              <span className="text-[var(--text-primary)] font-medium truncate">
                {isRtl ? 'اضغط الاختصار الآن... (Esc للإلغاء)' : 'Press shortcut now... (Esc to cancel)'}
              </span>
            ) : value ? (
              <span className="font-mono-tech font-semibold text-[var(--text-primary)] truncate">
                {value.replace(/CommandOrControl/gi, 'Ctrl')}
              </span>
            ) : (
              <span className="text-[var(--text-muted)] truncate">
                {placeholder || (isRtl ? 'اضغط لتسجيل اختصار' : 'Click to record shortcut')}
              </span>
            )}
          </span>
        </button>
        {value && !recording && (
          <button
            type="button"
            onClick={() => onChange('')}
            title={isRtl ? 'مسح الاختصار' : 'Clear shortcut'}
            className="p-2 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-default)] hover:border-[var(--border-accent)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {conflict && (
        <div className="flex items-center gap-1.5 text-[11px] text-[#F0B24A]">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isRtl
              ? `تعارض فوري: هذا الاختصار مستخدم مع "${conflict.owner}"`
              : `Conflict: already assigned to "${conflict.owner}"`}
          </span>
        </div>
      )}
    </div>
  );
}
