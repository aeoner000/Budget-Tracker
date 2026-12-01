export type MainTab = 'details' | 'charts' | 'reports';

export type TransactionType = 'expense' | 'income';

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
  summary: string;
  highlights: string[];
  overspendingAlerts: string[];
  actionableTips: string[];
}
