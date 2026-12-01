import React, { useMemo, useState } from 'react';
import { ChevronDown, FileSpreadsheet, Plus, RotateCcw, Search, X } from 'lucide-react';
import { CategoryTag, Transaction } from '../types';
import { formatMoney, getMonthKey, groupTransactionsByDate } from '../utils/finance';
import { CategoryIcon } from '../utils/icons';
import { ImportUndoSnapshot } from '../utils/csvImport';

interface DetailsViewProps {
  selectedMonthKey: string;
  transactions: Transaction[];
  tags: CategoryTag[];
  lastImportUndo?: ImportUndoSnapshot | null;
  showUndoBanner?: boolean;
  onOpenMonthPicker: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onAddNew: () => void;
  onOpenCsvImport?: () => void;
  onUndoLastImport?: () => void;
  onDismissUndoBanner?: () => void;
}

export const DetailsView: React.FC<DetailsViewProps> = ({
  selectedMonthKey,
  transactions,
  tags,
  lastImportUndo,
  showUndoBanner = false,
  onOpenMonthPicker,
  onEditTransaction,
  onAddNew,
  onOpenCsvImport,
  onUndoLastImport,
  onDismissUndoBanner,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const [yearStr, monthStr] = selectedMonthKey.split('-');
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  const monthTransactions = useMemo(() => {
    const inMonth = transactions.filter((tx) => getMonthKey(tx.date) === selectedMonthKey);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return inMonth;
    return inMonth.filter((tx) => {
      const tagName = tagMap.get(tx.tagId)?.name || '';
      return (
        tx.note.toLowerCase().includes(trimmed) ||
        tagName.toLowerCase().includes(trimmed) ||
        String(tx.amount).includes(trimmed)
      );
    });
  }, [transactions, selectedMonthKey, query, tagMap]);

  const totals = useMemo(() => {
    let expense = 0;
    let income = 0;
    for (const tx of transactions) {
      if (getMonthKey(tx.date) !== selectedMonthKey) continue;
      if (tx.type === 'expense') expense += tx.amount;
      else income += tx.amount;
    }
    return { expense, income, balance: income - expense };
  }, [transactions, selectedMonthKey]);

  const dailyGroups = useMemo(() => groupTransactionsByDate(monthTransactions), [monthTransactions]);

  return (
    <div className="h-full flex flex-col bg-[#FAF9F6]">
      {/* Sunny Yellow Month & KPI Summary Header */}
      <div className="bg-[#F6D24A] px-4 lg:px-6 pt-3 pb-3.5 shrink-0 border-b border-amber-400/40">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onOpenMonthPicker}
            className="text-left pr-3 py-1 rounded-xl hover:bg-black/5 transition-colors shrink-0"
          >
            <div className="text-[11px] font-semibold text-[#1C1917]/70 font-num">{yearStr}年</div>
            <div className="flex items-center gap-0.5 text-xl font-extrabold text-[#1C1917] font-num leading-tight">
              <span>{Number(monthStr)}月</span>
              <ChevronDown className="w-4 h-4 mt-0.5" />
            </div>
          </button>

          <div className="h-9 w-px bg-[#1C1917]/15 shrink-0" />

          <div className="flex-1 grid grid-cols-3 gap-2">
            <div>
              <div className="text-[11px] font-medium text-[#1C1917]/70">支出</div>
              <div className="text-base lg:text-lg font-bold text-[#1C1917] font-num truncate">
                {formatMoney(totals.expense)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#1C1917]/70">收入</div>
              <div className="text-base lg:text-lg font-bold text-[#1C1917] font-num truncate">
                {formatMoney(totals.income)}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-[#1C1917]/70">結餘</div>
              <div
                className={`text-base lg:text-lg font-bold font-num truncate ${
                  totals.balance < 0 ? 'text-rose-700' : 'text-[#1C1917]'
                }`}
              >
                {formatMoney(totals.balance, totals.balance < 0)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {onOpenCsvImport && (
              <button
                type="button"
                onClick={onOpenCsvImport}
                aria-label="匯入 CSV / 表格"
                title="匯入 CSV / 表格"
                className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-black/10 text-[#1C1917] transition-colors shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setQuery('');
              }}
              aria-label="搜尋明細"
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors shrink-0 ${
                searchOpen ? 'bg-[#1C1917] text-[#F6D24A]' : 'hover:bg-black/10 text-[#1C1917]'
              }`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="mt-2.5">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜尋備註、類別名稱或金額..."
              autoFocus
              className="w-full h-10 px-3.5 rounded-xl bg-white/95 text-sm text-[#1C1917] placeholder:text-stone-400 focus:outline-none shadow-2xs"
            />
          </div>
        )}
      </div>

      {/* Quick Undo Banner right after CSV import */}
      {showUndoBanner && lastImportUndo && onUndoLastImport && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-6 py-2.5 flex items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-medium text-amber-900 truncate">
            已匯入 {lastImportUndo.importedCount} 筆明細，發現內容有誤嗎？
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onUndoLastImport}
              className="h-8 px-2.5 rounded-lg bg-[#1C1917] text-[#F6D24A] text-xs font-bold flex items-center gap-1 hover:bg-stone-800"
            >
              <RotateCcw className="w-3 h-3" />
              撤銷匯入
            </button>
            {onDismissUndoBanner && (
              <button
                type="button"
                onClick={onDismissUndoBanner}
                aria-label="關閉提示"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-500 hover:bg-amber-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Scrollable Daily Grouped Transactions */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-20 lg:pb-6">
        {dailyGroups.length === 0 ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center px-6 text-center">
            <p className="text-base font-bold text-stone-700 mb-1">
              {query ? '找不到符合條件的明細' : `${yearStr}年${Number(monthStr)}月尚無記帳紀錄`}
            </p>
            <p className="text-xs text-stone-500 mb-5">
              {query ? '試試其他關鍵字或切換月份' : '點擊下方按鈕快速記下第一筆收支'}
            </p>
            {!query && (
              <button
                type="button"
                onClick={onAddNew}
                className="h-11 px-5 rounded-xl bg-[#F6D24A] text-[#1C1917] text-sm font-bold flex items-center gap-1.5 shadow-xs hover:bg-[#efc632] transition-colors"
              >
                <Plus className="w-4 h-4" />
                記一筆
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-stone-200/70">
            {dailyGroups.map((group) => (
              <section key={group.date} className="bg-white">
                {/* Daily Header */}
                <div className="px-4 lg:px-6 py-2 bg-[#FAF9F6] border-b border-stone-100 flex items-center justify-between text-xs text-stone-500">
                  <span className="font-semibold text-stone-600">{group.label}</span>
                  <div className="flex items-center gap-3 font-num">
                    {group.expense > 0 && <span>支出: {formatMoney(group.expense)}</span>}
                    {group.income > 0 && <span>收入: {formatMoney(group.income)}</span>}
                  </div>
                </div>

                {/* Day Items */}
                <div className="divide-y divide-stone-100">
                  {group.items.map((tx) => {
                    const tag = tagMap.get(tx.tagId);
                    const tagName = tag?.name || '其他';
                    const tagColor = tag?.color || '#64748B';
                    const iconKey = tag?.iconKey || 'other';
                    const primaryTitle = tx.note || tagName;

                    return (
                      <button
                        key={tx.id}
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="w-full min-h-[58px] px-4 lg:px-6 py-2.5 flex items-center justify-between gap-3 hover:bg-stone-50 active:bg-stone-100 transition-colors text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: tagColor }}
                          >
                            <CategoryIcon iconKey={iconKey} className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#1C1917] truncate">
                              {primaryTitle}
                            </div>
                            {tx.note && (
                              <div className="text-xs text-stone-400 truncate">{tagName}</div>
                            )}
                          </div>
                        </div>

                        <div
                          className={`text-sm font-bold font-num shrink-0 ${
                            tx.type === 'income' ? 'text-emerald-600' : 'text-[#1C1917]'
                          }`}
                        >
                          {tx.type === 'income'
                            ? `+${formatMoney(tx.amount)}`
                            : `-${formatMoney(tx.amount)}`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
