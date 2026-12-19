import type { LanguageCode } from '@shared/types';
import { ar, type TranslationDict } from './ar';
import { en } from './en';

export type { TranslationDict };
export const dictionaries: Record<LanguageCode, TranslationDict> = { ar, en };

export function getDictionary(lang: LanguageCode): TranslationDict {
  return dictionaries[lang] ?? ar;
}
