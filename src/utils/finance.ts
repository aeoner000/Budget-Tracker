import { CategoryTag, Transaction, TransactionType } from '../types';

export function formatMoney(amount: number, showSign = false): string {
  const rounded = Math.round(amount);
  const absFormatted = Math.abs(rounded).toLocaleString('zh-TW');
  if (showSign) {
    if (rounded > 0) return `+${absFormatted}`;
    if (rounded < 0) return `-${absFormatted}`;
    return '0';
  }
  return rounded < 0 ? `-${absFormatted}` : absFormatted;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // YYYY-MM
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-');
  return `${y}年${Number(m)}月`;
}

export function getWeekdayZh(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  return days[date.getDay()];
}

export function formatDateGroupLabel(dateStr: string, includeYear = false): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return includeYear
    ? `${y}年${m}月${d}日 ${getWeekdayZh(dateStr)}`
    : `${m}月${d}日 ${getWeekdayZh(dateStr)}`;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  return `${ny}-${nm}`;
}

export interface DailyGroup {
  date: string;
  label: string;
  expense: number;
  income: number;
  items: Transaction[];
}

export function groupTransactionsByDate(
  transactions: Transaction[],
  includeYear = false
): DailyGroup[] {
  const map = new Map<string, DailyGroup>();
  const sorted = [...transactions].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });

  for (const tx of sorted) {
    let group = map.get(tx.date);
    if (!group) {
      group = {
        date: tx.date,
        label: formatDateGroupLabel(tx.date, includeYear),
        expense: 0,
        income: 0,
        items: [],
      };
      map.set(tx.date, group);
    }
    if (tx.type === 'expense') group.expense += tx.amount;
    else group.income += tx.amount;
    group.items.push(tx);
  }
  return Array.from(map.values());
}

export interface TagBreakdownItem {
  tag: CategoryTag;
  amount: number;
  percentage: number;
  count: number;
}

export function buildTagBreakdown(
  transactions: Transaction[],
  tags: CategoryTag[],
  type: TransactionType
): { total: number; items: TagBreakdownItem[] } {
  const filtered = transactions.filter((t) => t.type === type);
  const total = filtered.reduce((sum, t) => sum + t.amount, 0);
  const map = new Map<string, { amount: number; count: number }>();

  for (const tx of filtered) {
    const prev = map.get(tx.tagId) || { amount: 0, count: 0 };
    map.set(tx.tagId, { amount: prev.amount + tx.amount, count: prev.count + 1 });
  }

  const tagLookup = new Map(tags.map((t) => [t.id, t]));
  const items: TagBreakdownItem[] = [];

  for (const [tagId, stat] of map.entries()) {
    const tag = tagLookup.get(tagId) || {
      id: tagId,
      name: '未分類',
      type,
      iconKey: 'other',
      color: '#64748B',
    };
    items.push({
      tag,
      amount: stat.amount,
      percentage: total > 0 ? (stat.amount / total) * 100 : 0,
      count: stat.count,
    });
  }

  items.sort((a, b) => b.amount - a.amount);
  return { total, items };
}

export interface DateBreakdownItem {
  date: string;
  day: number;
  label: string;
  amount: number;
  percentage: number;
  color: string;
}

const DATE_SLICE_COLORS = [
  '#F59E0B',
  '#38BDF8',
  '#FB7185',
  '#10B981',
  '#8B5CF6',
  '#F97316',
  '#14B8A6',
  '#6366F1',
  '#EC4899',
  '#84CC16',
];

export function buildDateBreakdown(
  transactions: Transaction[],
  type: TransactionType
): { total: number; items: DateBreakdownItem[] } {
  const filtered = transactions.filter((t) => t.type === type);
  const total = filtered.reduce((sum, t) => sum + t.amount, 0);
  const map = new Map<string, number>();

  for (const tx of filtered) {
    map.set(tx.date, (map.get(tx.date) || 0) + tx.amount);
  }

  const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  const items: DateBreakdownItem[] = sorted.map(([date, amount], idx) => {
    const [, m, d] = date.split('-').map(Number);
    return {
      date,
      day: d,
      label: `${m}/${d}`,
      amount,
      percentage: total > 0 ? (amount / total) * 100 : 0,
      color: DATE_SLICE_COLORS[idx % DATE_SLICE_COLORS.length],
    };
  });

  return { total, items };
}

export interface MonthlySummaryRow {
  monthKey: string;
  year: number;
  month: number;
  income: number;
  expense: number;
  balance: number;
}

export function buildMonthlyHistory(transactions: Transaction[]): MonthlySummaryRow[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    const mk = getMonthKey(tx.date);
    const cur = map.get(mk) || { income: 0, expense: 0 };
    if (tx.type === 'income') cur.income += tx.amount;
    else cur.expense += tx.amount;
    map.set(mk, cur);
  }

  return Array.from(map.entries())
    .map(([monthKey, val]) => {
      const [year, month] = monthKey.split('-').map(Number);
      return {
        monthKey,
        year,
        month,
        income: val.income,
        expense: val.expense,
        balance: val.income - val.expense,
      };
    })
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));
}

export function evaluateCalcExpression(expr: string): number {
  const sanitized = expr.replace(/[^0-9+\-.]/g, '');
  if (!sanitized) return 0;
  // Split by + or - while keeping operators
  const tokens = sanitized.match(/[+-]?([0-9]*\.?[0-9]+)/g);
  if (!tokens) return 0;
  let total = 0;
  for (const tok of tokens) {
    const n = parseFloat(tok);
    if (!Number.isNaN(n)) total += n;
  }
  return Math.max(0, Math.round(total * 100) / 100);
}
