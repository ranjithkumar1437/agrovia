import { SupportedLanguage } from '@mandimitra/shared';
import { ConfirmationFormState } from '../components/ConfirmationCard.js';
import { ClientEvaluationResult } from '../utils/evaluateOffer.js';

export type TabId =
  | 'home'
  | 'voice'
  | 'calculator'
  | 'mandi'
  | 'msp'
  | 'history'
  | 'settings';

export interface HistoryItem {
  id: string;
  createdAt: string;
  language: SupportedLanguage;
  form: ConfirmationFormState;
  evaluation: ClientEvaluationResult;
}

export type ThemeMode = 'light' | 'dark';
export type TextSizeMode = 'normal' | 'large' | 'xlarge';

export interface UserSettings {
  language: SupportedLanguage;
  defaultState: string;
  defaultDistrict: string;
  defaultTtsRate: number;
  theme: ThemeMode;
  textSize: TextSizeMode;
}
