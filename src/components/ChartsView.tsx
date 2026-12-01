import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { CategoryTag, Transaction, TransactionType } from '../types';
import {
  buildDateBreakdown,
  buildTagBreakdown,
  formatMoney,
  formatMonthLabel,
  getDaysInMonth,
  getMonthKey,
  shiftMonth,
} from '../utils/finance';
import { CategoryIcon } from '../utils/icons';

interface ChartsViewProps {
  selectedMonthKey: string;
  onSelectMonth: (monthKey: string) => void;
  onOpenMonthPicker: () => void;
  transactions: Transaction[];
  tags: CategoryTag[];
}

type ChartSubTab = 'tagPie' | 'datePie' | 'dailyBar';

interface DonutSlice {
  id: string;
  label: string;
  amount: number;
  percentage: number;
  color: string;
}

const DonutChartPanel: React.FC<{
  total: number;
  slices: DonutSlice[];
  emptyText: string;
}> = ({ total, slices, emptyText }) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  if (slices.length === 0 || total === 0) {
    return (
      <div className="h-[170px] flex items-center justify-center text-xs text-stone-400">
        {emptyText}
      </div>
    );
  }

  // Group slices beyond top 5 into "其他" for clean donut + legend readability
  const topSlices = slices.slice(0, 5);
  const restAmount = slices.slice(5).reduce((s, item) => s + item.amount, 0);
  const displaySlices: DonutSlice[] =
    restAmount > 0
      ? [
          ...topSlices,
          {
            id: '__rest__',
            label: '其餘項目',
            amount: restAmount,
            percentage: (restAmount / total) * 100,
            color: '#CBD5E1',
          },
        ]
      : topSlices;

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const activeSlice = displaySlices.find((s) => s.id === activeId) || null;

  return (
    <div className="flex items-center gap-4 h-[170px]">
      {/* SVG Donut */}
      <div className="relative w-[142px] h-[142px] shrink-0 mx-auto sm:mx-0">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
          {displaySlices.map((slice) => {
            const pct = slice.percentage / 100;
            const dashLength = Math.max(pct * circumference - 1.5, 1);
            const dashOffset = -(cumulativePercent * circumference);
            cumulativePercent += pct;
            const isHighlighted = activeId === slice.id;

            return (
              <circle
                key={slice.id}
                cx="70"
                cy="70"
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={isHighlighted ? 22 : 18}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                className="cursor-pointer transition-all duration-150"
                onClick={() => setActiveId(isHighlighted ? null : slice.id)}
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-3 text-center">
          <span className="text-[11px] font-medium text-stone-500 truncate max-w-[84px]">
            {activeSlice ? activeSlice.label : '總計'}
          </span>
          <span className="text-sm font-extrabold text-[#1C1917] font-num">
            {formatMoney(activeSlice ? activeSlice.amount : total)}
          </span>
          {activeSlice && (
            <span className="text-[10px] font-bold text-amber-700 font-num">
              {activeSlice.percentage.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      {/* Legend with Percentage & Value */}
      <div className="flex-1 min-w-0 space-y-1.5">
        {displaySlices.map((slice) => {
          const isHighlighted = activeId === slice.id;
          return (
            <button
              key={slice.id}
              type="button"
              onClick={() => setActiveId(isHighlighted ? null : slice.id)}
              className={`w-full flex items-center justify-between gap-2 text-xs py-1 px-1.5 rounded-lg transition-colors ${
                isHighlighted ? 'bg-stone-100' : 'hover:bg-stone-50'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="font-medium text-stone-700 truncate">{slice.label}</span>
              </span>
              <span className="font-num text-stone-600 shrink-0">
                <span className="text-stone-400 mr-1.5">{slice.percentage.toFixed(1)}%</span>
                <span className="font-bold text-[#1C1917]">{formatMoney(slice.amount)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

const DailyBarChartPanel: React.FC<{
  monthKey: string;
  transactions: Transaction[];
  type: TransactionType;
}> = ({ monthKey, transactions, type }) => {
  const [y, m] = monthKey.split('-').map(Number);
  const daysCount = getDaysInMonth(y, m);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const dailyTotals = useMemo(() => {
    const arr = Array.from({ length: daysCount }, (_, i) => ({
      day: i + 1,
      amount: 0,
    }));
    for (const tx of transactions) {
      if (tx.type !== type) continue;
      const dayNum = Number(tx.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysCount) {
        arr[dayNum - 1].amount += tx.amount;
      }
    }
    return arr;
  }, [daysCount, transactions, type]);

  const maxVal = Math.max(...dailyTotals.map((d) => d.amount), 1);
  const totalSum = dailyTotals.reduce((s, d) => s + d.amount, 0);

  if (totalSum === 0) {
    return (
      <div className="h-[170px] flex items-center justify-center text-xs text-stone-400">
        本月尚無{type === 'expense' ? '支出' : '收入'}資料
      </div>
    );
  }

  const activeDayObj =
    selectedDay !== null
      ? dailyTotals[selectedDay - 1]
      : dailyTotals.reduce((best, cur) => (cur.amount > best.amount ? cur : best), dailyTotals[0]);

  return (
    <div className="h-[170px] flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs pb-1">
        <span className="text-stone-500">
          {selectedDay ? `${m}月${selectedDay}日` : `最高日 (${m}月${activeDayObj.day}日)`}：
          <strong className="text-[#1C1917] font-num ml-1">
            NT$ {formatMoney(activeDayObj.amount)}
          </strong>
        </span>
        <span className="text-[11px] text-stone-400 font-num">峰值 {formatMoney(maxVal)}</span>
      </div>

      <div className="flex-1 flex items-end gap-[2px] sm:gap-1 pt-2 pb-1 border-b border-stone-200">
        {dailyTotals.map((d) => {
          const pct = Math.max((d.amount / maxVal) * 100, d.amount > 0 ? 5 : 2);
          const isSelected = activeDayObj.day === d.day;
          return (
            <button
              key={d.day}
              type="button"
              onClick={() => setSelectedDay(d.day)}
              title={`${m}/${d.day}: ${formatMoney(d.amount)}`}
              className="flex-1 h-full flex flex-col justify-end items-center group"
            >
              <div
                style={{ height: `${pct}%` }}
                className={`w-full rounded-t-sm transition-colors ${
                  d.amount === 0
                    ? 'bg-stone-100'
                    : isSelected
                      ? 'bg-[#1C1917]'
                      : 'bg-[#F6D24A] group-hover:bg-amber-400'
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] text-stone-400 font-num pt-1">
        <span>1日</span>
        <span>10日</span>
        <span>20日</span>
        <span>{daysCount}日</span>
      </div>
    </div>
  );
};

export const ChartsView: React.FC<ChartsViewProps> = ({
  selectedMonthKey,
  onSelectMonth,
  onOpenMonthPicker,
  transactions,
  tags,
}) => {
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [chartTab, setChartTab] = useState<ChartSubTab>('tagPie');

  const monthTransactions = useMemo(
    () => transactions.filter((tx) => getMonthKey(tx.date) === selectedMonthKey),
    [transactions, selectedMonthKey]
  );

  const tagBreakdown = useMemo(
    () => buildTagBreakdown(monthTransactions, tags, txType),
    [monthTransactions, tags, txType]
  );

  const dateBreakdown = useMemo(
    () => buildDateBreakdown(monthTransactions, txType),
    [monthTransactions, txType]
  );

  const maxTagAmount = tagBreakdown.items[0]?.amount || 1;

  const tagSlices: DonutSlice[] = tagBreakdown.items.map((item) => ({
    id: item.tag.id,
    label: item.tag.name,
    amount: item.amount,
    percentage: item.percentage,
    color: item.tag.color,
  }));

  const dateSlices: DonutSlice[] = dateBreakdown.items.map((item) => ({
    id: item.date,
    label: item.label,
    amount: item.amount,
    percentage: item.percentage,
    color: item.color,
  }));

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#FAF9F6]">
      {/* Top Year+Month Switcher & Type Toggle (50% / 50% split on mobile) */}
      <div className="bg-[var(--accent)] px-3 sm:px-4 lg:px-6 py-2.5 grid grid-cols-2 lg:flex lg:items-center lg:justify-between gap-2 shrink-0 border-b border-black/10">
        <div className="flex items-center justify-between min-w-0">
          <button
            type="button"
            onClick={() => onSelectMonth(shiftMonth(selectedMonthKey, -1))}
            aria-label="上個月"
            className="w-8 h-9 rounded-xl flex items-center justify-center hover:bg-black/10 text-[#1C1917] shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenMonthPicker}
            className="h-9 px-1.5 rounded-xl hover:bg-black/10 flex items-center justify-center gap-1 text-xs sm:text-sm font-bold text-[#1C1917] font-num whitespace-nowrap min-w-0"
          >
            <Calendar className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
            <span className="truncate">{formatMonthLabel(selectedMonthKey)}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => onSelectMonth(shiftMonth(selectedMonthKey, 1))}
            aria-label="下個月"
            className="w-8 h-9 rounded-xl flex items-center justify-center hover:bg-black/10 text-[#1C1917] shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 rounded-xl border border-[#1C1917] overflow-hidden w-full lg:w-36 shrink-0">
          <button
            type="button"
            onClick={() => setTxType('expense')}
            className={`h-8 text-xs font-bold transition-colors ${
              txType === 'expense' ? 'bg-[#1C1917] text-[var(--accent)]' : 'text-[#1C1917]'
            }`}
          >
            支出
          </button>
          <button
            type="button"
            onClick={() => setTxType('income')}
            className={`h-8 text-xs font-bold transition-colors ${
              txType === 'income' ? 'bg-[#1C1917] text-[var(--accent)]' : 'text-[#1C1917]'
            }`}
          >
            收入
          </button>
        </div>
      </div>

      {/* Controlled Viewport Content Area (No outer page scroll needed!) */}
      <div className="flex-1 min-h-0 flex flex-col gap-3 p-3 lg:p-5 pb-20 lg:pb-5 overflow-hidden">
        {/* Upper Visual Charts: Mobile uses clean 3-tab switcher; Desktop shows Pie + Daily Bar side by side */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 shrink-0">
          {/* Card 1: Mobile all-3 tabs / Desktop Pie switcher */}
          <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setChartTab('tagPie')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    chartTab === 'tagPie'
                      ? 'bg-white text-[#1C1917] shadow-2xs'
                      : 'text-stone-500 hover:text-[#1C1917]'
                  }`}
                >
                  類別圓餅
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('datePie')}
                  className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    chartTab === 'datePie'
                      ? 'bg-white text-[#1C1917] shadow-2xs'
                      : 'text-stone-500 hover:text-[#1C1917]'
                  }`}
                >
                  日期圓餅
                </button>
                <button
                  type="button"
                  onClick={() => setChartTab('dailyBar')}
                  className={`lg:hidden px-2.5 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                    chartTab === 'dailyBar'
                      ? 'bg-white text-[#1C1917] shadow-2xs'
                      : 'text-stone-500 hover:text-[#1C1917]'
                  }`}
                >
                  每日長條
                </button>
              </div>
              <span className="text-[11px] font-medium text-stone-400 hidden sm:inline">
                點擊項目查看數值
              </span>
            </div>

            {chartTab === 'tagPie' && (
              <DonutChartPanel
                total={tagBreakdown.total}
                slices={tagSlices}
                emptyText={`本月尚無${txType === 'expense' ? '支出' : '收入'}資料`}
              />
            )}
            {chartTab === 'datePie' && (
              <DonutChartPanel
                total={dateBreakdown.total}
                slices={dateSlices}
                emptyText={`本月尚無${txType === 'expense' ? '支出' : '收入'}日期紀錄`}
              />
            )}
            {chartTab === 'dailyBar' && (
              <div className="lg:hidden">
                <DailyBarChartPanel
                  monthKey={selectedMonthKey}
                  transactions={monthTransactions}
                  type={txType}
                />
              </div>
            )}
            {chartTab === 'dailyBar' && (
              <div className="hidden lg:block">
                <DonutChartPanel
                  total={tagBreakdown.total}
                  slices={tagSlices}
                  emptyText={`本月尚無${txType === 'expense' ? '支出' : '收入'}資料`}
                />
              </div>
            )}
          </div>

          {/* Card 2 (Desktop always-visible Daily Bar Chart) */}
          <div className="hidden lg:block bg-white rounded-2xl border border-stone-200/80 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold text-[#1C1917] py-1">當月各日期數值長條圖</h3>
              <span className="text-[11px] text-stone-400 font-num">
                {formatMonthLabel(selectedMonthKey)}
              </span>
            </div>
            <DailyBarChartPanel
              monthKey={selectedMonthKey}
              transactions={monthTransactions}
              type={txType}
            />
          </div>
        </div>

        {/* Lower Section: 各 Tag 詳細數值長條排行（由高至低） */}
        <div className="flex-1 min-h-0 bg-white rounded-2xl border border-stone-200/80 flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-stone-100 flex items-center justify-between shrink-0">
            <h3 className="text-xs font-bold text-[#1C1917]">
              各類別數值排行（由高至低）
            </h3>
            <span className="text-xs text-stone-500 font-num">
              {tagBreakdown.items.length} 個類別 · 總計 {formatMoney(tagBreakdown.total)}
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-stone-100 px-4">
            {tagBreakdown.items.length === 0 ? (
              <div className="h-full min-h-[120px] flex items-center justify-center text-xs text-stone-400">
                切換上方月份或新增明細即可顯示排行
              </div>
            ) : (
              tagBreakdown.items.map((item) => {
                const barWidth = Math.max((item.amount / maxTagAmount) * 100, 4);
                return (
                  <div key={item.tag.id} className="py-2.5 flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: item.tag.color }}
                    >
                      <CategoryIcon iconKey={item.tag.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[#1C1917] truncate">
                            {item.tag.name}
                          </span>
                          <span className="text-xs text-stone-400 font-num">
                            {item.percentage.toFixed(1)}%
                          </span>
                        </div>
                        <span className="text-sm font-bold text-[#1C1917] font-num shrink-0">
                          {formatMoney(item.amount)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
