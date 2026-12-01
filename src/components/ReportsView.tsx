import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  ChevronRight,
  HeartPulse,
  SlidersHorizontal,
} from 'lucide-react';
import { BudgetConfig, CategoryTag, Transaction } from '../types';
import {
  buildMonthlyHistory,
  buildTagBreakdown,
  formatMoney,
  formatMonthLabel,
  getMonthKey,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';

interface ReportsViewProps {
  selectedMonthKey: string;
  onSelectMonth: (monthKey: string) => void;
  onOpenMonthPicker: () => void;
  transactions: Transaction[];
  tags: CategoryTag[];
  budgets: BudgetConfig;
  onUpdateBudgets: (next: BudgetConfig) => void;
  onOpenAIAnalysis: () => void;
}

type ReportSubTab = 'overview' | 'history' | 'budgets';

export const ReportsView: React.FC<ReportsViewProps> = ({
  selectedMonthKey,
  onSelectMonth,
  onOpenMonthPicker,
  transactions,
  tags,
  budgets,
  onUpdateBudgets,
  onOpenAIAnalysis,
}) => {
  const [subTab, setSubTab] = useState<ReportSubTab>('overview');
  const [yearFilter, setYearFilter] = useState<string>('all');

  const monthStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (getMonthKey(tx.date) !== selectedMonthKey) continue;
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, balance: income - expense };
  }, [transactions, selectedMonthKey]);

  const allTimeStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    return { income, expense, balance: income - expense };
  }, [transactions]);

  const monthlyHistory = useMemo(() => buildMonthlyHistory(transactions), [transactions]);

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(monthlyHistory.map((r) => String(r.year))));
    return years.sort((a, b) => b.localeCompare(a));
  }, [monthlyHistory]);

  const filteredHistory = useMemo(() => {
    if (yearFilter === 'all') return monthlyHistory;
    return monthlyHistory.filter((r) => String(r.year) === yearFilter);
  }, [monthlyHistory, yearFilter]);

  const expenseTags = useMemo(() => tags.filter((t) => t.type === 'expense'), [tags]);

  const monthExpBreakdown = useMemo(() => {
    const monthTx = transactions.filter((t) => getMonthKey(t.date) === selectedMonthKey);
    return buildTagBreakdown(monthTx, tags, 'expense').items;
  }, [transactions, selectedMonthKey, tags]);

  const spentByTagMap = useMemo(
    () => new Map(monthExpBreakdown.map((item) => [item.tag.id, item.amount])),
    [monthExpBreakdown]
  );

  // Build ordered list of tags with budgets (or over-budget first)
  const budgetedTags = useMemo(() => {
    return expenseTags
      .filter((t) => (budgets.tagBudgets[t.id] || 0) > 0)
      .map((t) => {
        const limit = budgets.tagBudgets[t.id] || 0;
        const spent = spentByTagMap.get(t.id) || 0;
        return { tag: t, limit, spent, diff: limit - spent, isOver: spent > limit };
      })
      .sort((a, b) => Number(b.isOver) - Number(a.isOver) || b.spent / b.limit - a.spent / a.limit);
  }, [expenseTags, budgets.tagBudgets, spentByTagMap]);

  const totalBudgetOver =
    budgets.monthlyTotalBudget > 0 && monthStats.expense > budgets.monthlyTotalBudget;
  const totalBudgetPct =
    budgets.monthlyTotalBudget > 0
      ? Math.min((monthStats.expense / budgets.monthlyTotalBudget) * 100, 100)
      : 0;

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#FAF9F6]">
      {/* Top Sub-Navigation Bar */}
      <div className="bg-[var(--accent)] px-4 lg:px-6 py-2.5 flex items-center justify-between gap-2 shrink-0 border-b border-black/10">
        <div className="flex items-center bg-black/10 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('overview')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'overview'
                ? 'bg-[#1C1917] text-[var(--accent)]'
                : 'text-[#1C1917] hover:bg-black/5'
            }`}
          >
            月度與預算
          </button>
          <button
            type="button"
            onClick={() => setSubTab('history')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'history'
                ? 'bg-[#1C1917] text-[var(--accent)]'
                : 'text-[#1C1917] hover:bg-black/5'
            }`}
          >
            歷年明細
          </button>
          <button
            type="button"
            onClick={() => setSubTab('budgets')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
              subTab === 'budgets'
                ? 'bg-[#1C1917] text-[var(--accent)]'
                : 'text-[#1C1917] hover:bg-black/5'
            }`}
          >
            預算設定
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenAIAnalysis}
          className="h-9 px-3 rounded-xl bg-white text-[#1C1917] text-xs font-bold flex items-center gap-1.5 shadow-2xs hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
        >
          <HeartPulse className="w-4 h-4 text-amber-600" />
          一鍵分析
        </button>
      </div>

      {/* Sub-Tab 1: Overview (Month Summary Clickable -> History; Bottom Custom Budgets -> Settings) */}
      {subTab === 'overview' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 lg:p-5 pb-20 lg:pb-5 overflow-hidden">
          {/* Upper Card: Monthly Income / Expense / Balance (Clickable drill-in) */}
          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={onOpenMonthPicker}
                className="flex items-center gap-1.5 text-sm font-bold text-[#1C1917] hover:text-amber-700 transition-colors"
              >
                <Calendar className="w-4 h-4 text-amber-600" />
                <span className="font-num">{formatMonthLabel(selectedMonthKey)}</span>
                <span>收支統計</span>
              </button>
              <button
                type="button"
                onClick={() => setSubTab('history')}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900 flex items-center gap-0.5 py-1 px-2 rounded-lg hover:bg-amber-50 transition-colors"
              >
                總帳與歷年明細
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSubTab('history')}
              className="w-full text-left grid grid-cols-3 gap-3 p-3 rounded-xl bg-[#FAF9F6] hover:bg-stone-100/80 transition-colors"
            >
              <div>
                <div className="text-xs text-stone-500 mb-0.5">本月支出</div>
                <div className="text-lg font-extrabold text-[#1C1917] font-num">
                  {formatMoney(monthStats.expense)}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500 mb-0.5">本月收入</div>
                <div className="text-lg font-extrabold text-emerald-600 font-num">
                  {formatMoney(monthStats.income)}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500 mb-0.5">本月結餘</div>
                <div
                  className={`text-lg font-extrabold font-num ${
                    monthStats.balance < 0 ? 'text-rose-600' : 'text-[#1C1917]'
                  }`}
                >
                  {formatMoney(monthStats.balance, monthStats.balance < 0)}
                </div>
              </div>
            </button>
          </div>

          {/* Lower Card: Custom Monthly & Tag Budgets */}
          <div className="flex-1 min-h-0 bg-white rounded-2xl border border-stone-200/80 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-stone-100 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-sm font-bold text-[#1C1917]">自訂預算追蹤</h3>
                <p className="text-[11px] text-stone-400">點選任意預算項目可調整各類別上限</p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('budgets')}
                className="h-9 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-bold text-[#1C1917] flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                設定預算
              </button>
            </div>

            {/* Monthly Total Budget Bar */}
            <button
              type="button"
              onClick={() => setSubTab('budgets')}
              className="w-full px-4 py-3 border-b border-stone-100 text-left hover:bg-stone-50 transition-colors shrink-0"
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-bold text-[#1C1917]">每月總預算</span>
                {budgets.monthlyTotalBudget > 0 ? (
                  <span
                    className={`font-num font-bold flex items-center gap-1 ${
                      totalBudgetOver ? 'text-rose-600' : 'text-[#1C1917]'
                    }`}
                  >
                    {totalBudgetOver && (
                      <span className="inline-flex items-center gap-0.5 text-rose-600">
                        <AlertCircle className="w-3.5 h-3.5" />
                        超支 {formatMoney(monthStats.expense - budgets.monthlyTotalBudget)}
                      </span>
                    )}
                    {!totalBudgetOver && (
                      <span className="text-stone-500 font-medium">
                        剩餘 {formatMoney(budgets.monthlyTotalBudget - monthStats.expense)}
                      </span>
                    )}
                    <span className="text-stone-300">·</span>
                    <span>
                      {formatMoney(monthStats.expense)} / {formatMoney(budgets.monthlyTotalBudget)}
                    </span>
                  </span>
                ) : (
                  <span className="text-stone-400">尚未設定</span>
                )}
              </div>
              {budgets.monthlyTotalBudget > 0 && (
                <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      totalBudgetOver ? 'bg-rose-500' : 'bg-[#F6D24A]'
                    }`}
                    style={{ width: `${totalBudgetPct}%` }}
                  />
                </div>
              )}
            </button>

            {/* Per-Tag Budget List */}
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100 px-4">
              {budgetedTags.length === 0 ? (
                <div className="h-full min-h-[120px] flex flex-col items-center justify-center gap-2 text-center">
                  <span className="text-xs text-stone-400">尚未設定各類別 Tag 預算</span>
                  <button
                    type="button"
                    onClick={() => setSubTab('budgets')}
                    className="text-xs font-bold text-amber-700 hover:underline"
                  >
                    前往設定類別預算
                  </button>
                </div>
              ) : (
                budgetedTags.map(({ tag, limit, spent, diff, isOver }) => {
                  const pct = Math.min((spent / limit) * 100, 100);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => setSubTab('budgets')}
                      className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-stone-50 transition-colors"
                    >
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: tag.color }}
                      >
                        <CategoryIcon iconKey={tag.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2 mb-1">
                          <span className="text-sm font-semibold text-[#1C1917] truncate">
                            {tag.name}
                          </span>
                          <div className="flex items-center gap-1.5 font-num text-xs shrink-0">
                            {isOver ? (
                              <span className="font-bold text-rose-600 flex items-center gap-0.5">
                                <AlertCircle className="w-3.5 h-3.5" />
                                超支 {formatMoney(Math.abs(diff))}
                              </span>
                            ) : (
                              <span className="text-stone-400">
                                餘 {formatMoney(diff)}
                              </span>
                            )}
                            <span className="text-stone-300">·</span>
                            <span
                              className={`font-bold ${
                                isOver ? 'text-rose-600' : 'text-[#1C1917]'
                              }`}
                            >
                              {formatMoney(spent)} / {formatMoney(limit)}
                            </span>
                          </div>
                        </div>
                        <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isOver ? 'bg-rose-500' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 2: All-Time Totals + Year/Month Breakdown */}
      {subTab === 'history' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 lg:p-5 pb-20 lg:pb-5 overflow-hidden">
          {/* Top All-Time Totals */}
          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-stone-500">累積總帳統計（全部期間）</span>
              <button
                type="button"
                onClick={() => setSubTab('overview')}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900"
              >
                返回月度總覽
              </button>
            </div>
            <div className="mb-3">
              <div className="text-xs text-stone-500">總結餘</div>
              <div
                className={`text-2xl font-extrabold font-num ${
                  allTimeStats.balance < 0 ? 'text-rose-600' : 'text-[#1C1917]'
                }`}
              >
                NT$ {formatMoney(allTimeStats.balance, allTimeStats.balance < 0)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-stone-100">
              <div>
                <div className="text-xs text-stone-500">總收入</div>
                <div className="text-base font-bold text-emerald-600 font-num">
                  {formatMoney(allTimeStats.income)}
                </div>
              </div>
              <div>
                <div className="text-xs text-stone-500">總支出</div>
                <div className="text-base font-bold text-[#1C1917] font-num">
                  {formatMoney(allTimeStats.expense)}
                </div>
              </div>
            </div>
          </div>

          {/* Year/Month Breakdown Table */}
          <div className="flex-1 min-h-0 bg-white rounded-2xl border border-stone-200/80 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-stone-100 flex items-center justify-between gap-2 shrink-0">
              <h3 className="text-xs font-bold text-[#1C1917]">年月收支結餘明細</h3>
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setYearFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                    yearFilter === 'all'
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  全部
                </button>
                {availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setYearFilter(yr)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-num whitespace-nowrap ${
                      yearFilter === yr
                        ? 'bg-[#1C1917] text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {yr}年
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-4 px-4 py-2 bg-[#FAF9F6] border-b border-stone-100 text-[11px] font-semibold text-stone-500 shrink-0">
              <span>年月</span>
              <span className="text-right">收入</span>
              <span className="text-right">支出</span>
              <span className="text-right">結餘</span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100">
              {filteredHistory.length === 0 ? (
                <div className="h-32 flex items-center justify-center text-xs text-stone-400">
                  尚無歷年紀錄
                </div>
              ) : (
                filteredHistory.map((row) => {
                  const isCurrent = row.monthKey === selectedMonthKey;
                  return (
                    <button
                      key={row.monthKey}
                      type="button"
                      onClick={() => {
                        onSelectMonth(row.monthKey);
                        setSubTab('overview');
                      }}
                      className={`w-full grid grid-cols-4 px-4 py-3 text-xs items-center hover:bg-stone-50 transition-colors text-left ${
                        isCurrent ? 'bg-[#F6D24A]/15' : ''
                      }`}
                    >
                      <span className="font-bold text-[#1C1917] font-num">
                        {row.year}/{String(row.month).padStart(2, '0')}
                      </span>
                      <span className="text-right font-num text-emerald-600 font-semibold">
                        {formatMoney(row.income)}
                      </span>
                      <span className="text-right font-num text-[#1C1917] font-semibold">
                        {formatMoney(row.expense)}
                      </span>
                      <span
                        className={`text-right font-num font-bold ${
                          row.balance < 0 ? 'text-rose-600' : 'text-[#1C1917]'
                        }`}
                      >
                        {formatMoney(row.balance, row.balance < 0)}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab 3: Custom Budget Editor */}
      {subTab === 'budgets' && (
        <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 lg:p-5 pb-20 lg:pb-5 overflow-hidden">
          <div className="bg-white rounded-2xl border border-stone-200/80 p-4 shrink-0">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#1C1917]">設定每月總預算</h3>
                <p className="text-[11px] text-stone-400">輸入 0 表示不限制總預算，變更即時儲存</p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab('overview')}
                className="text-xs font-bold text-amber-700 hover:text-amber-900"
              >
                完成返回
              </button>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-stone-500">NT$</span>
              <input
                type="number"
                min={0}
                step={500}
                value={budgets.monthlyTotalBudget || ''}
                placeholder="例如：20000"
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value) || 0);
                  onUpdateBudgets({ ...budgets, monthlyTotalBudget: val });
                }}
                className="flex-1 h-11 px-3.5 rounded-xl border border-stone-200 text-base font-bold font-num text-[#1C1917] focus:outline-none focus:border-[#1C1917]"
              />
            </div>
          </div>

          <div className="flex-1 min-h-0 bg-white rounded-2xl border border-stone-200/80 flex flex-col overflow-hidden">
            <div className="px-4 py-2.5 border-b border-stone-100 flex items-center justify-between shrink-0">
              <h3 className="text-xs font-bold text-[#1C1917]">各類別 Tag 月預算上限</h3>
              <span className="text-[11px] text-stone-400">
                參考：{formatMonthLabel(selectedMonthKey)}已花費
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100 px-4">
              {expenseTags.map((tag) => {
                const limit = budgets.tagBudgets[tag.id] || 0;
                const spent = spentByTagMap.get(tag.id) || 0;
                const isOver = limit > 0 && spent > limit;

                return (
                  <div key={tag.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: tag.color }}
                      >
                        <CategoryIcon iconKey={tag.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1C1917] truncate">
                          {tag.name}
                        </div>
                        <div
                          className={`text-[11px] font-num ${
                            isOver ? 'text-rose-600 font-bold' : 'text-stone-400'
                          }`}
                        >
                          本月已支出 {formatMoney(spent)}
                          {isOver ? ' · 已超支' : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs text-stone-400">NT$</span>
                      <input
                        type="number"
                        min={0}
                        step={100}
                        value={limit || ''}
                        placeholder="未設定"
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          const nextTagBudgets = { ...budgets.tagBudgets };
                          if (val === 0) delete nextTagBudgets[tag.id];
                          else nextTagBudgets[tag.id] = val;
                          onUpdateBudgets({ ...budgets, tagBudgets: nextTagBudgets });
                        }}
                        className={`w-24 h-9 px-2.5 rounded-lg border text-right text-sm font-bold font-num focus:outline-none ${
                          isOver
                            ? 'border-rose-300 text-rose-600 bg-rose-50/40 focus:border-rose-500'
                            : 'border-stone-200 text-[#1C1917] focus:border-[#1C1917]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
