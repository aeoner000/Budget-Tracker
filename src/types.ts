export type MainTab = 'details' | 'charts' | 'reports' | 'mine';

export type TransactionType = 'expense' | 'income';

export type FontSizeScale = 'compact' | 'normal' | 'large';

export interface AppPreferences {
  fontSize: FontSizeScale;
  themeColorId: string;
  lastUserEmail?: string;
}

export interface CategoryTag {
  id: string;
  name: string;
  type: TransactionType;
  iconKey: string;
  color: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  tagId: string;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt: number;
}

export interface BudgetConfig {
  monthlyTotalBudget: number;
  tagBudgets: Record<string, number>;
}

export interface AIAnalysisResult {
  source?: 'ai' | 'local';
  summary: string;
  highlights: string[];
  overspendingAlerts: string[];
  actionableTips: string[];
}
