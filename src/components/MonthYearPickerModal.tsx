import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatMonthLabel, getCurrentMonthKey } from '../utils/finance';

interface MonthYearPickerModalProps {
  isOpen: boolean;
  selectedMonthKey: string; // YYYY-MM
  onSelect: (monthKey: string) => void;
  onClose: () => void;
}

export const MonthYearPickerModal: React.FC<MonthYearPickerModalProps> = ({
  isOpen,
  selectedMonthKey,
  onSelect,
  onClose,
}) => {
  const [initYear, initMonth] = selectedMonthKey.split('-').map(Number);
  const [viewYear, setViewYear] = useState<number>(initYear || new Date().getFullYear());

  useEffect(() => {
    if (isOpen && initYear) {
      setViewYear(initYear);
    }
  }, [isOpen, initYear]);

  if (!isOpen) return null;

  const months = Array.from({ length: 12 }, (_, idx) => idx + 1);
  const currentMonthKey = getCurrentMonthKey();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-3xl shadow-xl border border-stone-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-[var(--accent)] px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-base font-bold text-[#1C1917]">選擇年月</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#1C1917]/80 hover:bg-black/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => setViewYear((y) => y - 1)}
              className="w-11 h-11 rounded-xl border border-stone-200 flex items-center justify-center hover:bg-stone-50 active:scale-95 transition-transform"
              aria-label="上一年"
            >
              <ChevronLeft className="w-5 h-5 text-stone-700" />
            </button>
            <span className="text-lg font-bold text-[#1C1917] font-num">{viewYear} 年</span>
            <button
              type="button"
              onClick={() => setViewYear((y) => y + 1)}
              className="w-11 h-11 rounded-xl border border-stone-200 flex items-center justify-center hover:bg-stone-50 active:scale-95 transition-transform"
              aria-label="下一年"
            >
              <ChevronRight className="w-5 h-5 text-stone-700" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {months.map((m) => {
              const mk = `${viewYear}-${String(m).padStart(2, '0')}`;
              const isSelected = viewYear === initYear && m === initMonth;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onSelect(mk);
                    onClose();
                  }}
                  className={`h-11 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#1C1917] text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-[#F6D24A]/30'
                  }`}
                >
                  {m}月
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between items-center">
            <button
              type="button"
              onClick={() => {
                onSelect(currentMonthKey);
                onClose();
              }}
              className="text-xs font-semibold text-amber-700 hover:text-amber-900 px-3 py-2 rounded-lg hover:bg-amber-50 transition-colors"
            >
              回到本月 ({formatMonthLabel(currentMonthKey)})
            </button>
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-medium text-stone-500 hover:text-stone-800 px-3 py-2"
            >
              取消
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
