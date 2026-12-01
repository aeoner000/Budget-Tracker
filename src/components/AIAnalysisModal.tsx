import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, HeartPulse, Lightbulb, Loader2, Send, Sparkles, X } from 'lucide-react';
import { AIAnalysisResult, BudgetConfig, CategoryTag, Transaction } from '../types';
import { buildTagBreakdown, formatMonthLabel, getMonthKey } from '../utils/finance';
import { runLocalFinancialAnalysis } from '../utils/localFinanceAnalysis';

interface AIAnalysisModalProps {
  isOpen: boolean;
  selectedMonthKey: string;
  transactions: Transaction[];
  tags: CategoryTag[];
  budgets: BudgetConfig;
  onClose: () => void;
}

export const AIAnalysisModal: React.FC<AIAnalysisModalProps> = ({
  isOpen,
  selectedMonthKey,
  transactions,
  tags,
  budgets,
  onClose,
}) => {
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AIAnalysisResult | null>(null);

  if (!isOpen) return null;

  const runAnalysis = async () => {
    setLoading(true);
    setError('');
    try {
      const targetTx =
        scope === 'month'
          ? transactions.filter((t) => getMonthKey(t.date) === selectedMonthKey)
          : transactions;

      // Always compute local smart analysis as instant fallback for GitHub Pages / offline environments
      const runLocalFallback = () => {
        const localResult = runLocalFinancialAnalysis({
          scope,
          selectedMonthKey,
          transactions,
          tags,
          budgets,
          userQuestion: question,
        });
        setResult(localResult);
      };

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        runLocalFallback();
        return;
      }

      const totalIncome = targetTx
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const totalExpense = targetTx
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);

      const expBreakdown = buildTagBreakdown(targetTx, tags, 'expense').items.map((item) => ({
        name: item.tag.name,
        type: 'expense' as const,
        amount: item.amount,
        percentage: Math.round(item.percentage * 10) / 10,
        budget: budgets.tagBudgets[item.tag.id] || undefined,
      }));

      const tagLookup = new Map(tags.map((t) => [t.id, t.name]));
      const recentTransactions = [...targetTx]
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 30)
        .map((t) => ({
          date: t.date,
          type: t.type,
          tagName: tagLookup.get(t.tagId) || '其他',
          amount: t.amount,
          note: t.note,
        }));

      try {
        const res = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            scopeLabel:
              scope === 'month' ? `${formatMonthLabel(selectedMonthKey)}收支` : '全部歷年收支',
            totalIncome,
            totalExpense,
            balance: totalIncome - totalExpense,
            monthlyBudget: scope === 'month' ? budgets.monthlyTotalBudget : 0,
            tagBreakdown: expBreakdown,
            recentTransactions,
            userQuestion: question,
          }),
        });

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json') || !res.ok) {
          runLocalFallback();
          return;
        }

        const data = await res.json();
        if (data?.analysis) {
          setResult({ ...(data.analysis as AIAnalysisResult), source: 'ai' });
          return;
        }
        runLocalFallback();
      } catch {
        runLocalFallback();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : '分析過程發生錯誤');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md lg:max-w-xl bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[var(--accent)] px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <HeartPulse className="w-5 h-5 text-[#1C1917]" />
            <h3 className="text-base font-bold text-[#1C1917]">一鍵財務健檢分析</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#1C1917]/80 hover:bg-black/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {/* Scope & Prompt Controls */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 bg-stone-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setScope('month')}
                className={`h-9 text-xs font-bold rounded-lg transition-colors ${
                  scope === 'month'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-stone-600 hover:text-[#1C1917]'
                }`}
              >
                本月 ({formatMonthLabel(selectedMonthKey)})
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`h-9 text-xs font-bold rounded-lg transition-colors ${
                  scope === 'all'
                    ? 'bg-white text-[#1C1917] shadow-xs'
                    : 'text-stone-600 hover:text-[#1C1917]'
                }`}
              >
                全部歷年紀錄
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="想了解什麼財務問題？（例如：哪項開銷太高？如何存更多？）"
                className="flex-1 h-11 px-3.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#1C1917]"
              />
              <button
                type="button"
                onClick={runAnalysis}
                disabled={loading}
                className="h-11 px-4 rounded-xl bg-[#1C1917] text-white text-xs font-bold flex items-center gap-1.5 hover:bg-stone-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {loading ? '分析中' : '開始分析'}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {error}
            </div>
          )}

          {!result && !loading && !error && (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm font-semibold text-stone-700">
                點擊「開始分析」取得專屬記帳健檢
              </p>
              <p className="text-xs text-stone-500 leading-relaxed max-w-sm mx-auto">
                會根據您的實際分類支出、收入結構、上月對比與自訂預算提供診斷與節流建議（離線與 GitHub Pages 會自動啟用本機智慧健檢）。
              </p>
            </div>
          )}

          {loading && (
            <div className="py-10 flex flex-col items-center justify-center gap-3 text-stone-500">
              <Loader2 className="w-7 h-7 animate-spin text-amber-500" />
              <span className="text-xs font-medium">正在整理收支結構與預算比對...</span>
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-stone-200">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h4 className="text-xs font-bold text-stone-500">整體財務總評</h4>
                  <span className="text-[11px] font-semibold text-amber-700 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    {result.source === 'ai' ? '雲端智慧分析' : '本機智慧健檢'}
                  </span>
                </div>
                <p className="text-sm text-[#1C1917] leading-relaxed">{result.summary}</p>
              </div>

              {result.highlights?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-stone-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    關鍵數據觀察
                  </h4>
                  <ul className="space-y-1.5">
                    {result.highlights.map((item, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-stone-700 bg-white border border-stone-200/80 rounded-xl px-3.5 py-2.5 leading-relaxed"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.overspendingAlerts?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    預算與異常提醒
                  </h4>
                  <ul className="space-y-1.5">
                    {result.overspendingAlerts.map((item, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-rose-800 bg-rose-50/70 border border-rose-200 rounded-xl px-3.5 py-2.5 leading-relaxed"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.actionableTips?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                    <Lightbulb className="w-4 h-4" />
                    可執行理財建議
                  </h4>
                  <ul className="space-y-1.5">
                    {result.actionableTips.map((item, idx) => (
                      <li
                        key={idx}
                        className="text-sm text-stone-700 bg-amber-50/60 border border-amber-200/80 rounded-xl px-3.5 py-2.5 leading-relaxed"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
