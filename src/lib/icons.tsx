import React from 'react';
import {
  BookOpen,
  Briefcase,
  Code2,
  Cpu,
  Database,
  FileText,
  Focus,
  Folder,
  Gamepad2,
  Globe,
  Headphones,
  Layers,
  LayoutGrid,
  Music,
  Palette,
  PenTool,
  Rocket,
  Shield,
  Sparkles,
  Terminal,
  Users,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export const WORKSPACE_ICONS: Record<string, LucideIcon> = {
  Layers,
  Code2,
  BookOpen,
  Palette,
  Gamepad2,
  Briefcase,
  Video,
  Users,
  Focus,
  Terminal,
  Rocket,
  Zap,
  Globe,
  Folder,
  FileText,
  Music,
  Headphones,
  PenTool,
  Cpu,
  Database,
  Shield,
  Sparkles,
  LayoutGrid,
};

export const WORKSPACE_ICON_KEYS = Object.keys(WORKSPACE_ICONS);

export const WORKSPACE_COLORS = [
  '#6A63E9',
  '#9560F0',
  '#3B82F6',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#EF4444',
];

export function WorkspaceIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = WORKSPACE_ICONS[name] || Layers;
  return <Icon className={className} style={style} strokeWidth={1.85} />;
}

export function WorkspaceXMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="wxMarkBg" cx="26%" cy="18%" r="88%">
          <stop offset="0%" stopColor="#172038" />
          <stop offset="52%" stopColor="#0B101E" />
          <stop offset="100%" stopColor="#060911" />
        </radialGradient>
        <linearGradient id="wxMarkPrimary" x1="104" y1="104" x2="408" y2="408" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7B74F5" />
          <stop offset="50%" stopColor="#6A63E9" />
          <stop offset="100%" stopColor="#9560F0" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#wxMarkBg)" />
      <rect x="4" y="4" width="504" height="504" rx="112" stroke="#FFFFFF" strokeOpacity="0.14" strokeWidth="6" />
      <rect x="98" y="98" width="214" height="214" rx="38" fill="#6A63E9" fillOpacity="0.22" stroke="#6A63E9" strokeOpacity="0.65" strokeWidth="12" />
      <rect x="200" y="200" width="214" height="214" rx="38" fill="#9560F0" fillOpacity="0.18" stroke="#9560F0" strokeOpacity="0.72" strokeWidth="12" />
      <path d="M144 144L368 368" stroke="#F8FAFC" strokeWidth="60" strokeLinecap="round" />
      <path d="M368 144L144 368" stroke="url(#wxMarkPrimary)" strokeWidth="60" strokeLinecap="round" />
      <circle cx="256" cy="256" r="24" fill="#F8FAFC" />
    </svg>
  );
}

export function HatemEmblem({ size = 44, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" fill="none" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="hatemTile" cx="30%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#1A1A20" />
          <stop offset="58%" stopColor="#0A0A0D" />
          <stop offset="100%" stopColor="#050506" />
        </radialGradient>
        <linearGradient id="hatemRight" x1="250" y1="90" x2="430" y2="430" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#A1A1AA" />
        </linearGradient>
        <linearGradient id="hatemAccent" x1="245" y1="88" x2="325" y2="150" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A1A1AA" />
          <stop offset="100%" stopColor="#52525B" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#hatemTile)" />
      <rect x="3" y="3" width="506" height="506" rx="109" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="6" />
      <path d="M150 96H236L170 416H84L150 96Z" fill="#FFFFFF" />
      <path d="M342 96H428L362 416H276L342 96Z" fill="url(#hatemRight)" />
      <path d="M188 224H330L316 290H174L188 224Z" fill="#FFFFFF" />
      <path d="M261 96H316L302 154H247L261 96Z" fill="url(#hatemAccent)" />
    </svg>
  );
}
