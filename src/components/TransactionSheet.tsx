import React, { useEffect, useState } from 'react';
import { Calendar, Check, Delete, Settings2, Trash2, X } from 'lucide-react';
import { CategoryTag, Transaction, TransactionType } from '../types';
import { CategoryIcon } from '../utils/icons';
import { evaluateCalcExpression } from '../utils/finance';

interface TransactionSheetProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  defaultDate: string;
  tags: CategoryTag[];
  onSave: (data: {
    id?: string;
    type: TransactionType;
    tagId: string;
    amount: number;
    date: string;
    note: string;
  }) => void;
  onDelete?: (id: string) => void;
  onOpenTagManager: () => void;
  onClose: () => void;
}

export const TransactionSheet: React.FC<TransactionSheetProps> = ({
  isOpen,
  editingTransaction,
  defaultDate,
  tags,
  onSave,
  onDelete,
  onOpenTagManager,
  onClose,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [selectedTagId, setSelectedTagId] = useState<string>('');
  const [expr, setExpr] = useState<string>('0');
  const [note, setNote] = useState<string>('');
  const [date, setDate] = useState<string>(defaultDate);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const filteredTags = tags.filter((t) => t.type === type);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingTransaction) {
      setType(editingTransaction.type);
      setSelectedTagId(editingTransaction.tagId);
      setExpr(String(editingTransaction.amount));
      setNote(editingTransaction.note);
      setDate(editingTransaction.date);
    } else {
      setType('expense');
      const firstExp = tags.find((t) => t.type === 'expense');
      setSelectedTagId(firstExp ? firstExp.id : '');
      setExpr('0');
      setNote('');
      setDate(defaultDate);
    }
  }, [isOpen, editingTransaction, defaultDate, tags]);

  useEffect(() => {
    if (!isOpen) return;
    const valid = filteredTags.some((t) => t.id === selectedTagId);
    if (!valid && filteredTags.length > 0) {
      setSelectedTagId(filteredTags[0].id);
    }
  }, [type, filteredTags, selectedTagId, isOpen]);

  if (!isOpen) return null;

  const handleKeyPress = (key: string) => {
    setErrorMsg('');
    if (key === 'BACK') {
      setExpr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '+' || key === '-') {
      setExpr((prev) => {
        if (prev.endsWith('+') || prev.endsWith('-')) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      });
      return;
    }
    if (key === '.') {
      setExpr((prev) => {
        const lastSegment = prev.split(/[+-]/).pop() || '';
        if (lastSegment.includes('.')) return prev;
        return prev + '.';
      });
      return;
    }
    setExpr((prev) => {
      if (prev === '0') return key;
      if (prev.length >= 16) return prev;
      return prev + key;
    });
  };

  const handleSubmit = () => {
    const val = evaluateCalcExpression(expr);
    if (val <= 0) {
      setErrorMsg('請輸入大於 0 的金額');
      return;
    }
    if (!selectedTagId) {
      setErrorMsg('請選擇一個類別');
      return;
    }
    onSave({
      id: editingTransaction?.id,
      type,
      tagId: selectedTagId,
      amount: val,
      date,
      note: note.trim(),
    });
    onClose();
  };

  const hasOperator = /[+-]/.test(expr.slice(1));
  const previewResult = hasOperator ? evaluateCalcExpression(expr) : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md lg:max-w-lg bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Yellow Bar */}
        <div className="bg-[#F6D24A] px-4 pt-3 pb-3.5 shrink-0">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-2 text-sm font-semibold text-[#1C1917] flex items-center gap-1 hover:opacity-75"
            >
              <X className="w-4 h-4" />
              取消
            </button>
            <span className="text-base font-bold text-[#1C1917]">
              {editingTransaction ? '編輯明細' : '添加明細'}
            </span>
            <button
              type="button"
              onClick={onOpenTagManager}
              className="min-h-[40px] px-2.5 rounded-xl bg-black/10 text-xs font-semibold text-[#1C1917] flex items-center gap-1 hover:bg-black/15 transition-colors whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" />
              自訂類別
            </button>
          </div>

          <div className="grid grid-cols-2 rounded-xl border border-[#1C1917] overflow-hidden bg-[#F6D24A]">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`h-9 text-sm font-bold transition-colors ${
                type === 'expense'
                  ? 'bg-[#1C1917] text-[#F6D24A]'
                  : 'text-[#1C1917] hover:bg-black/5'
              }`}
            >
              支出
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`h-9 text-sm font-bold transition-colors ${
                type === 'income'
                  ? 'bg-[#1C1917] text-[#F6D24A]'
                  : 'text-[#1C1917] hover:bg-black/5'
              }`}
            >
              收入
            </button>
          </div>
        </div>

        {/* Category Icon Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 bg-white">
          <div className="grid grid-cols-4 gap-y-3 gap-x-2">
            {filteredTags.map((tag) => {
              const active = tag.id === selectedTagId;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setSelectedTagId(tag.id)}
                  className="flex flex-col items-center gap-1.5 py-1 group"
                >
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all ${
                      active
                        ? 'bg-[#F6D24A] text-[#1C1917] ring-2 ring-[#1C1917]/20 scale-105'
                        : 'bg-stone-100 text-stone-600 group-hover:bg-stone-200/70'
                    }`}
                  >
                    <CategoryIcon iconKey={tag.iconKey} className="w-5 h-5" />
                  </div>
                  <span
                    className={`text-xs truncate max-w-full px-1 ${
                      active ? 'font-bold text-[#1C1917]' : 'font-medium text-stone-600'
                    }`}
                  >
                    {tag.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Calculator Keypad */}
        <div className="bg-stone-100 border-t border-stone-200 px-3 pt-2.5 pb-4 shrink-0">
          {errorMsg && (
            <p className="text-xs font-semibold text-rose-600 mb-1.5 px-1">{errorMsg}</p>
          )}

          {/* Amount & Note Row */}
          <div className="bg-white rounded-2xl px-3.5 py-2 mb-2.5 border border-stone-200/80">
            <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-stone-100">
              <div className="flex items-center gap-2">
                {editingTransaction && onDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingTransaction.id);
                      onClose();
                    }}
                    className="text-xs font-semibold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-lg flex items-center gap-1 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    刪除
                  </button>
                )}
                <span className="text-xs font-medium text-stone-400">
                  {previewResult !== null ? `= ${previewResult.toLocaleString('zh-TW')}` : 'NT$'}
                </span>
              </div>
              <span className="text-2xl font-bold text-[#1C1917] font-num tracking-tight truncate">
                {expr}
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="備註：請輸入備註..."
                maxLength={40}
                className="flex-1 text-sm text-[#1C1917] placeholder:text-stone-400 bg-transparent focus:outline-none min-h-[34px]"
              />
            </div>
          </div>

          {/* 4x4 Keypad */}
          <div className="grid grid-cols-4 gap-1.5">
            {['7', '8', '9'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKeyPress(k)}
                className="h-12 rounded-xl bg-white text-lg font-semibold text-[#1C1917] shadow-2xs active:bg-stone-200 transition-colors font-num"
              >
                {k}
              </button>
            ))}
            <label className="h-12 rounded-xl bg-white text-xs font-semibold text-amber-700 shadow-2xs flex items-center justify-center gap-1 cursor-pointer active:bg-stone-200 relative overflow-hidden">
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate font-num">{date.slice(5).replace('-', '/')}</span>
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer"
                aria-label="選擇日期"
              />
            </label>

            {['4', '5', '6'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKeyPress(k)}
                className="h-12 rounded-xl bg-white text-lg font-semibold text-[#1C1917] shadow-2xs active:bg-stone-200 transition-colors font-num"
              >
                {k}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleKeyPress('+')}
              className="h-12 rounded-xl bg-white text-xl font-semibold text-stone-700 shadow-2xs active:bg-stone-200 transition-colors"
            >
              +
            </button>

            {['1', '2', '3'].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => handleKeyPress(k)}
                className="h-12 rounded-xl bg-white text-lg font-semibold text-[#1C1917] shadow-2xs active:bg-stone-200 transition-colors font-num"
              >
                {k}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleKeyPress('-')}
              className="h-12 rounded-xl bg-white text-xl font-semibold text-stone-700 shadow-2xs active:bg-stone-200 transition-colors"
            >
              -
            </button>

            <button
              type="button"
              onClick={() => handleKeyPress('.')}
              className="h-12 rounded-xl bg-white text-lg font-bold text-[#1C1917] shadow-2xs active:bg-stone-200 transition-colors"
            >
              .
            </button>
            <button
              type="button"
              onClick={() => handleKeyPress('0')}
              className="h-12 rounded-xl bg-white text-lg font-semibold text-[#1C1917] shadow-2xs active:bg-stone-200 transition-colors font-num"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => handleKeyPress('BACK')}
              aria-label="退格"
              className="h-12 rounded-xl bg-white text-stone-700 shadow-2xs flex items-center justify-center active:bg-stone-200 transition-colors"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              aria-label="儲存明細"
              className="h-12 rounded-xl bg-[#F6D24A] hover:bg-[#efc632] text-[#1C1917] font-bold shadow-2xs flex items-center justify-center active:scale-[0.98] transition-all"
            >
              <Check className="w-6 h-6 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
