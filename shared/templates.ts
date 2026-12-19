import { DEFAULT_FOCUS_CONFIG, WorkspaceItemType } from './types';

export interface WorkspaceTemplate {
  id: string;
  key:
    | 'developer'
    | 'student'
    | 'designer'
    | 'gamer'
    | 'business'
    | 'content_creator'
    | 'meetings'
    | 'deep_focus';
  icon: string;
  color: string;
  category: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  suggestedVoiceAr: string;
  suggestedVoiceEn: string;
  focusConfig: typeof DEFAULT_FOCUS_CONFIG;
  items: Array<{
    type: WorkspaceItemType;
    name: string;
    target: string;
    delayMs: number;
  }>;
}

export const WORKSPACE_TEMPLATES: WorkspaceTemplate[] = [
  {
    id: 'tpl-developer',
    key: 'developer',
    icon: 'Code2',
    color: '#6A63E9',
    category: 'Development',
    nameAr: 'البرمجة والتطوير',
    nameEn: 'Developer',
    descriptionAr: 'بيئة تطوير متكاملة للمحرر والوثائق وGitHub والمستودعات.',
    descriptionEn: 'Full coding environment for your IDE, docs, GitHub, and terminal.',
    suggestedVoiceAr: 'يلا نبرمج',
    suggestedVoiceEn: 'code mode',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: true, workMinutes: 45, breakMinutes: 10 },
    items: [
      { type: 'website', name: 'GitHub', target: 'https://github.com', delayMs: 250 },
      { type: 'website', name: 'MDN Docs', target: 'https://developer.mozilla.org', delayMs: 250 },
      { type: 'website', name: 'Localhost Preview', target: 'http://localhost:3000', delayMs: 250 },
    ],
  },
  {
    id: 'tpl-student',
    key: 'student',
    icon: 'BookOpen',
    color: '#3B82F6',
    category: 'Study',
    nameAr: 'الدراسة والمذاكرة',
    nameEn: 'Student',
    descriptionAr: 'تنظيم مواد الدراسة والملاحظات والمنصات التعليمية بتركيز عالٍ.',
    descriptionEn: 'Organize lecture notes, study portals, and research tools.',
    suggestedVoiceAr: 'وقت المذاكرة',
    suggestedVoiceEn: 'study time',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: true, workMinutes: 25, breakMinutes: 5 },
    items: [
      { type: 'website', name: 'Google Scholar', target: 'https://scholar.google.com', delayMs: 250 },
      { type: 'website', name: 'Notion Notes', target: 'https://www.notion.so', delayMs: 250 },
    ],
  },
  {
    id: 'tpl-designer',
    key: 'designer',
    icon: 'Palette',
    color: '#9560F0',
    category: 'Design',
    nameAr: 'التصميم الإبداعي',
    nameEn: 'Designer',
    descriptionAr: 'مساحة عمل لأدوات التصميم والألوان والإلهام البصري.',
    descriptionEn: 'Creative studio for design systems, inspiration, and Figma.',
    suggestedVoiceAr: 'وضع التصميم',
    suggestedVoiceEn: 'design studio',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: true, workMinutes: 40, breakMinutes: 8 },
    items: [
      { type: 'website', name: 'Figma', target: 'https://www.figma.com', delayMs: 300 },
      { type: 'website', name: 'Dribbble', target: 'https://dribbble.com', delayMs: 250 },
    ],
  },
  {
    id: 'tpl-gamer',
    key: 'gamer',
    icon: 'Gamepad2',
    color: '#10B981',
    category: 'Gaming',
    nameAr: 'الألعاب',
    nameEn: 'Gamer',
    descriptionAr: 'انطلق فورًا إلى جلسات اللعب والدردشة الصوتية ومتاجر الألعاب.',
    descriptionEn: 'Jump straight into gaming platforms, voice chat, and performance tools.',
    suggestedVoiceAr: 'قيم تايم',
    suggestedVoiceEn: 'game time',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: false },
    items: [
      { type: 'website', name: 'Discord Web', target: 'https://discord.com/app', delayMs: 300 },
      { type: 'website', name: 'Steam Store', target: 'https://store.steampowered.com', delayMs: 300 },
    ],
  },
  {
    id: 'tpl-business',
    key: 'business',
    icon: 'Briefcase',
    color: '#0EA5E9',
    category: 'Business',
    nameAr: 'الأعمال والإدارة',
    nameEn: 'Business',
    descriptionAr: 'البريد والتقويم ولوحات المتابعة اليومية في مكان واحد.',
    descriptionEn: 'Email, calendar, dashboards, and daily business workflows.',
    suggestedVoiceAr: 'بداية الدوام',
    suggestedVoiceEn: 'work mode',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: true, workMinutes: 30, breakMinutes: 5 },
    items: [
      { type: 'website', name: 'Calendar', target: 'https://calendar.google.com', delayMs: 250 },
      { type: 'website', name: 'Gmail', target: 'https://mail.google.com', delayMs: 250 },
    ],
  },
  {
    id: 'tpl-content-creator',
    key: 'content_creator',
    icon: 'Video',
    color: '#F59E0B',
    category: 'Creative',
    nameAr: 'صناعة المحتوى',
    nameEn: 'Content Creator',
    descriptionAr: 'كل ما تحتاجه للتصوير والمونتاج وكتابة السكربتات ونشر المحتوى.',
    descriptionEn: 'Streamlined setup for scripting, editing, and publishing.',
    suggestedVoiceAr: 'وقت التصوير',
    suggestedVoiceEn: 'creator mode',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: true, workMinutes: 35, breakMinutes: 7 },
    items: [
      { type: 'website', name: 'YouTube Studio', target: 'https://studio.youtube.com', delayMs: 300 },
      { type: 'website', name: 'Canva', target: 'https://www.canva.com', delayMs: 300 },
    ],
  },
  {
    id: 'tpl-meetings',
    key: 'meetings',
    icon: 'Users',
    color: '#EC4899',
    category: 'Meetings',
    nameAr: 'الاجتماعات',
    nameEn: 'Meetings',
    descriptionAr: 'تجهيز فوري لروابط الاجتماعات والملاحظات السريعة.',
    descriptionEn: 'Instant setup for calls, agendas, and meeting notes.',
    suggestedVoiceAr: 'وقت الاجتماع',
    suggestedVoiceEn: 'meeting time',
    focusConfig: { ...DEFAULT_FOCUS_CONFIG, enabled: false, muteAppNotifications: true },
    items: [
      { type: 'website', name: 'Google Meet', target: 'https://meet.google.com', delayMs: 250 },
      { type: 'website', name: 'Calendar', target: 'https://calendar.google.com', delayMs: 250 },
    ],
  },
  {
    id: 'tpl-deep-focus',
    key: 'deep_focus',
    icon: 'Focus',
    color: '#8B5CF6',
    category: 'Focus',
    nameAr: 'التركيز العميق',
    nameEn: 'Deep Focus',
    descriptionAr: 'جلسة خالية من المشتتات مع مؤقت بومودورو وكتم التنبيهات.',
    descriptionEn: 'Distraction-free deep work session with Pomodoro and quiet alerts.',
    suggestedVoiceAr: 'تركيز عميق',
    suggestedVoiceEn: 'deep focus',
    focusConfig: {
      enabled: true,
      mode: 'pomodoro',
      workMinutes: 50,
      breakMinutes: 10,
      muteAppNotifications: true,
      breakReminders: true,
    },
    items: [
      { type: 'website', name: 'Notion', target: 'https://www.notion.so', delayMs: 250 },
    ],
  },
];
