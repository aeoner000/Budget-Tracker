import React, { useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { CategoryTag, TransactionType } from '../types';
import { CategoryIcon, COLOR_PALETTE, ICON_OPTIONS } from '../utils/icons';

interface TagManagerSheetProps {
  isOpen: boolean;
  tags: CategoryTag[];
  transactionCount: number;
  onAddTag: (tag: Omit<CategoryTag, 'id'>) => void;
  onUpdateTag: (tag: CategoryTag) => void;
  onDeleteTag: (id: string) => void;
  onClearAllTransactions: () => void;
  onResetDefaults: () => void;
  onClose: () => void;
}

export const TagManagerSheet: React.FC<TagManagerSheetProps> = ({
  isOpen,
  tags,
  transactionCount,
  onAddTag,
  onUpdateTag,
  onDeleteTag,
  onClearAllTransactions,
  onResetDefaults,
  onClose,
}) => {
  const [activeType, setActiveType] = useState<TransactionType>('expense');
  const [editingTag, setEditingTag] = useState<CategoryTag | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [iconKey, setIconKey] = useState('utensils');
  const [color, setColor] = useState(COLOR_PALETTE[0]);
  const [confirmMode, setConfirmMode] = useState<'clear' | 'reset' | null>(null);

  if (!isOpen) return null;

  const list = tags.filter((t) => t.type === activeType);

  const openCreate = () => {
    setEditingTag(null);
    setName('');
    setIconKey(activeType === 'expense' ? 'utensils' : 'work');
    setColor(COLOR_PALETTE[0]);
    setShowForm(true);
  };

  const openEdit = (tag: CategoryTag) => {
    setEditingTag(tag);
    setName(tag.name);
    setIconKey(tag.iconKey);
    setColor(tag.color);
    setShowForm(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (editingTag) {
      onUpdateTag({ ...editingTag, name: trimmed, iconKey, color });
    } else {
      onAddTag({ name: trimmed, type: activeType, iconKey, color });
    }
    setShowForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md lg:max-w-lg bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#F6D24A] px-5 py-3.5 flex items-center justify-between shrink-0">
          <h3 className="text-base font-bold text-[#1C1917]">類別設定 (自訂 Tag)</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#1C1917]/80 hover:bg-black/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-4 pt-3 pb-2 border-b border-stone-100 flex items-center justify-between gap-3 shrink-0">
          <div className="grid grid-cols-2 flex-1 bg-stone-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setActiveType('expense');
                setShowForm(false);
              }}
              className={`h-9 text-xs font-bold rounded-lg transition-colors ${
                activeType === 'expense'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-stone-600 hover:text-[#1C1917]'
              }`}
            >
              支出類別
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveType('income');
                setShowForm(false);
              }}
              className={`h-9 text-xs font-bold rounded-lg transition-colors ${
                activeType === 'income'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-stone-600 hover:text-[#1C1917]'
              }`}
            >
              收入類別
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="h-10 px-3.5 rounded-xl bg-[#1C1917] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            新增類別
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
          {showForm ? (
            <form onSubmit={handleSaveForm} className="space-y-4 py-1">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[#1C1917]">
                  {editingTag ? '編輯類別' : `新增${activeType === 'expense' ? '支出' : '收入'}類別`}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs font-medium text-stone-500 hover:text-stone-800"
                >
                  返回列表
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  類別名稱
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：早餐、訂閱、寵物..."
                  maxLength={10}
                  required
                  className="w-full h-11 px-3.5 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  選擇顏色
                </label>
                <div className="flex flex-wrap gap-2.5">
                  {COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-8 h-8 rounded-full transition-transform ${
                        color === c ? 'ring-2 ring-offset-2 ring-[#1C1917] scale-110' : ''
                      }`}
                      aria-label={`顏色 ${c}`}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  選擇圖示
                </label>
                <div className="grid grid-cols-6 gap-2">
                  {ICON_OPTIONS.map((opt) => {
                    const selected = iconKey === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setIconKey(opt.key)}
                        className={`h-11 rounded-xl flex items-center justify-center border transition-colors ${
                          selected
                            ? 'border-[#1C1917] bg-[#F6D24A]/30 text-[#1C1917]'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                        title={opt.label}
                      >
                        <CategoryIcon iconKey={opt.key} className="w-5 h-5" />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 h-11 rounded-xl border border-stone-200 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 h-11 rounded-xl bg-[#F6D24A] text-sm font-bold text-[#1C1917] hover:bg-[#efc632]"
                >
                  儲存類別
                </button>
              </div>
            </form>
          ) : (
            <div className="divide-y divide-stone-100">
              {list.map((tag) => (
                <div
                  key={tag.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: tag.color }}
                    >
                      <CategoryIcon iconKey={tag.iconKey} className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-semibold text-[#1C1917] truncate">
                      {tag.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(tag)}
                      aria-label={`編輯 ${tag.name}`}
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-100 hover:text-[#1C1917]"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {list.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteTag(tag.id)}
                        aria-label={`刪除 ${tag.name}`}
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Data Management */}
        {!showForm && (
          <div className="px-4 py-3 border-t border-stone-100 bg-stone-50 flex items-center justify-between gap-2 shrink-0">
            {confirmMode === 'clear' ? (
              <div className="flex items-center justify-between w-full gap-2">
                <span className="text-xs font-medium text-rose-600">
                  確定清空全部 {transactionCount} 筆明細？（類別會保留）
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmMode(null)}
                    className="px-3 py-1.5 text-xs font-medium text-stone-600 rounded-lg hover:bg-stone-200"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllTransactions();
                      setConfirmMode(null);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-rose-600 rounded-lg hover:bg-rose-700"
                  >
                    確定清空
                  </button>
                </div>
              </div>
            ) : confirmMode === 'reset' ? (
              <div className="flex items-center justify-between w-full gap-2">
                <span className="text-xs font-medium text-rose-600">確定還原預設類別與範例資料？</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmMode(null)}
                    className="px-3 py-1.5 text-xs font-medium text-stone-600 rounded-lg hover:bg-stone-200"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefaults();
                      setConfirmMode(null);
                      onClose();
                    }}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-rose-600 rounded-lg hover:bg-rose-700"
                  >
                    確定還原
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={transactionCount === 0}
                  onClick={() => setConfirmMode('clear')}
                  className="text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-40 flex items-center gap-1 py-1.5 px-2.5 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清空全部明細 ({transactionCount})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode('reset')}
                  className="text-xs font-medium text-stone-500 hover:text-stone-800 flex items-center gap-1 py-1.5 px-2 rounded-lg hover:bg-stone-200/60"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置範例資料
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
