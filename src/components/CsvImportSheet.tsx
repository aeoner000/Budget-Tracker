import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  RotateCcw,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { CategoryTag, Transaction, TransactionType } from '../types';
import {
  autoClassifyTag,
  buildParsedImportRows,
  CsvColumnMapping,
  ImportUndoSnapshot,
  inferColumnMapping,
  parseDelimitedRows,
  ParsedImportRow,
} from '../utils/csvImport';
import { formatMoney } from '../utils/finance';

interface CsvImportSheetProps {
  isOpen: boolean;
  tags: CategoryTag[];
  existingCount: number;
  lastImportUndo: ImportUndoSnapshot | null;
  onConfirmImport: (items: Omit<Transaction, 'id' | 'createdAt'>[], mode: 'append' | 'replace') => void;
  onUndoLastImport: () => void;
  onClose: () => void;
}

const SAMPLE_TSV = `date\ttype\tcategory_or_note\tamount
2026/11/30\t支出\t晚餐\t330
2026/11/30\t支出\t午餐\t100
2026/11/30\t支出\t早餐\t55
2026/11/29\t支出\t鍵盤\t1624
2026/11/29\t支出\t晚餐\t300`;

export const CsvImportSheet: React.FC<CsvImportSheetProps> = ({
  isOpen,
  tags,
  existingCount,
  lastImportUndo,
  onConfirmImport,
  onUndoLastImport,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<CsvColumnMapping>({
    dateCol: 0,
    typeCol: 1,
    categoryCol: 2,
    noteCol: 2,
    amountCol: 3,
  });
  const [previewRows, setPreviewRows] = useState<ParsedImportRow[] | null>(null);
  const [showMapping, setShowMapping] = useState(false);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const expenseTags = useMemo(() => tags.filter((t) => t.type === 'expense'), [tags]);
  const incomeTags = useMemo(() => tags.filter((t) => t.type === 'income'), [tags]);
  const tagMap = useMemo(() => new Map(tags.map((t) => [t.id, t])), [tags]);

  if (!isOpen) return null;

  const parseAndPreview = (textToParse: string) => {
    setErrorMsg('');
    const rows = parseDelimitedRows(textToParse);
    if (rows.length === 0) {
      setErrorMsg('找不到可解析的資料內容，請先選擇 CSV 檔案或貼上表格文字。');
      return;
    }
    const inferred = inferColumnMapping(rows[0], rows[1]);
    if (inferred.hasHeader && rows.length < 2) {
      setErrorMsg('只有標題列，請確認資料內容是否包含明細列。');
      return;
    }
    const parsed = buildParsedImportRows(rows, inferred.hasHeader, inferred.mapping, tags);
    setRawRows(rows);
    setHasHeader(inferred.hasHeader);
    setMapping(inferred.mapping);
    setPreviewRows(parsed);
    setShowMapping(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content);
      parseAndPreview(content);
    };
    reader.onerror = () => {
      setErrorMsg('讀取檔案失敗，請確認檔案為 UTF-8 編碼的 CSV 或純文字檔。');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleMappingChange = (nextHeader: boolean, nextMapping: CsvColumnMapping) => {
    setHasHeader(nextHeader);
    setMapping(nextMapping);
    if (rawRows.length > 0) {
      setPreviewRows(buildParsedImportRows(rawRows, nextHeader, nextMapping, tags));
    }
  };

  const updatePreviewRow = (index: number, patch: Partial<ParsedImportRow>) => {
    setPreviewRows((prev) =>
      prev
        ? prev.map((row, idx) => {
            if (idx !== index) return row;
            return { ...row, ...patch };
          })
        : null
    );
  };

  const toggleRowType = (index: number) => {
    if (!previewRows) return;
    const row = previewRows[index];
    const nextType: TransactionType = row.type === 'expense' ? 'income' : 'expense';
    const { tagId, autoMatched } = autoClassifyTag(nextType, row.rawCategoryOrNote, row.note, tags);
    updatePreviewRow(index, { type: nextType, tagId, autoMatched });
  };

  const validIncludedRows = (previewRows || []).filter((r) => r.included && !r.warning);
  const warningCount = (previewRows || []).filter((r) => Boolean(r.warning)).length;
  const uncategorizedCount = validIncludedRows.filter((r) => {
    const t = tagMap.get(r.tagId);
    return !t || t.name === '其他';
  }).length;

  const columnOptions =
    rawRows.length > 0
      ? rawRows[0].map((headerCell, idx) => ({
          idx,
          label: hasHeader ? `${idx + 1}. ${headerCell || `欄位 ${idx + 1}`}` : `第 ${idx + 1} 欄 (${headerCell})`,
        }))
      : [];

  const handleConfirm = () => {
    if (validIncludedRows.length === 0) {
      setErrorMsg('沒有可匯入的有效明細列。');
      return;
    }
    const items: Omit<Transaction, 'id' | 'createdAt'>[] = validIncludedRows.map((row) => ({
      type: row.type,
      tagId: row.tagId,
      amount: row.amount,
      date: row.date,
      note: row.note,
    }));
    onConfirmImport(items, importMode);
    setPreviewRows(null);
    setRawText('');
    setRawRows([]);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md lg:max-w-2xl bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#F6D24A] px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#1C1917]" />
            <h3 className="text-base font-bold text-[#1C1917]">匯入 CSV / 試算表明細</h3>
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
        <div className="flex-1 min-h-0 overflow-y-auto p-4 lg:p-5 space-y-4">
          {/* Undo Last Import Card */}
          {lastImportUndo && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="text-xs space-y-0.5">
                <div className="font-bold text-[#1C1917]">
                  最近一次匯入：{lastImportUndo.importedCount} 筆（
                  {lastImportUndo.mode === 'append' ? '追加匯入' : '覆蓋匯入'}）
                </div>
                <div className="text-stone-600 font-num">
                  匯入時間：{new Date(lastImportUndo.importedAt).toLocaleString('zh-TW')}
                </div>
              </div>
              {confirmUndo ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmUndo(false)}
                    className="h-9 px-3 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-700"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUndoLastImport();
                      setConfirmUndo(false);
                    }}
                    className="h-9 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    確定撤銷匯入
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmUndo(true)}
                  className="h-9 px-3.5 rounded-xl bg-[#1C1917] text-[#F6D24A] text-xs font-bold flex items-center gap-1.5 hover:bg-stone-800 shrink-0 self-start sm:self-auto"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  撤銷上次匯入
                </button>
              )}
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!previewRows ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-stone-200 text-xs text-stone-600 space-y-1.5 leading-relaxed">
                <p className="font-bold text-[#1C1917]">支援格式說明</p>
                <p>
                  支援上傳 <strong>.csv / .tsv</strong> 檔案，或直接從 Excel / Google 試算表複製貼上。日期支援{' '}
                  <span className="font-num">2026/11/30</span> 與 <span className="font-num">2026-11-30</span>
                  ，並會自動依品項名稱配對對應的 Tag 類別（例如「早餐/晚餐 → 食物」、「鍵盤 → 電子」）。
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-11 px-4 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-[#F6D24A] text-xs font-bold flex items-center gap-2 transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  選擇 CSV / 表格檔案
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_TSV);
                    setErrorMsg('');
                  }}
                  className="h-11 px-3.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-700 transition-colors"
                >
                  填入範例格式試試
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1.5">
                  或直接貼上 CSV / 試算表內容
                </label>
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={7}
                  placeholder={`date\ttype\tcategory_or_note\tamount\n2026/11/30\t支出\t晚餐\t330\n2026/11/29\t支出\t鍵盤\t1624`}
                  className="w-full p-3 rounded-2xl border border-stone-200 text-xs font-num text-[#1C1917] placeholder:text-stone-400 focus:outline-none focus:border-[#1C1917] bg-[#FAF9F6]"
                />
              </div>

              <button
                type="button"
                onClick={() => parseAndPreview(rawText)}
                disabled={!rawText.trim()}
                className="w-full h-11 rounded-xl bg-[#F6D24A] hover:bg-[#efc632] disabled:opacity-45 text-[#1C1917] text-sm font-bold transition-colors"
              >
                解析並預覽自動分類
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Summary & Column Mapping Toggle */}
              <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-stone-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs space-y-0.5">
                    <div className="font-bold text-[#1C1917]">
                      已解析 {previewRows.length} 筆 · 將匯入 {validIncludedRows.length} 筆
                    </div>
                    <div className="text-stone-500">
                      {uncategorizedCount > 0
                        ? `有 ${uncategorizedCount} 筆暫歸「其他」，可在下方直接改選 Tag`
                        : '全部項目皆已自動對應到精確類別'}
                      {warningCount > 0 ? `（另有 ${warningCount} 筆格式異常已自動略過）` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowMapping((v) => !v)}
                    className="h-9 px-3 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 flex items-center gap-1.5 hover:bg-stone-50"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    欄位對應
                    {showMapping ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>
                </div>

                {showMapping && (
                  <div className="pt-2.5 border-t border-stone-200 space-y-2.5">
                    <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasHeader}
                        onChange={(e) => handleMappingChange(e.target.checked, mapping)}
                        className="rounded border-stone-300"
                      />
                      第一列是欄位標題（匯入時略過第一列）
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="block text-[11px] text-stone-500 mb-1">日期欄位</span>
                        <select
                          value={mapping.dateCol}
                          onChange={(e) =>
                            handleMappingChange(hasHeader, { ...mapping, dateCol: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          {columnOptions.map((opt) => (
                            <option key={opt.idx} value={opt.idx}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[11px] text-stone-500 mb-1">收支類型欄位</span>
                        <select
                          value={mapping.typeCol}
                          onChange={(e) =>
                            handleMappingChange(hasHeader, { ...mapping, typeCol: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          <option value={-1}>（無，預設支出）</option>
                          {columnOptions.map((opt) => (
                            <option key={opt.idx} value={opt.idx}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[11px] text-stone-500 mb-1">金額欄位</span>
                        <select
                          value={mapping.amountCol}
                          onChange={(e) =>
                            handleMappingChange(hasHeader, { ...mapping, amountCol: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          {columnOptions.map((opt) => (
                            <option key={opt.idx} value={opt.idx}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[11px] text-stone-500 mb-1">分類依據欄位</span>
                        <select
                          value={mapping.categoryCol}
                          onChange={(e) =>
                            handleMappingChange(hasHeader, { ...mapping, categoryCol: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          <option value={-1}>（無）</option>
                          {columnOptions.map((opt) => (
                            <option key={opt.idx} value={opt.idx}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <span className="block text-[11px] text-stone-500 mb-1">備註文字欄位</span>
                        <select
                          value={mapping.noteCol}
                          onChange={(e) =>
                            handleMappingChange(hasHeader, { ...mapping, noteCol: Number(e.target.value) })
                          }
                          className="w-full h-9 px-2 rounded-lg border border-stone-200 bg-white text-xs"
                        >
                          <option value={-1}>（無）</option>
                          {columnOptions.map((opt) => (
                            <option key={opt.idx} value={opt.idx}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Preview List with Per-Row Tag Dropdown */}
              <div className="border border-stone-200 rounded-2xl divide-y divide-stone-100 overflow-hidden bg-white">
                {previewRows.map((row, idx) => {
                  const availableTags = row.type === 'income' ? incomeTags : expenseTags;
                  const currentTag = tagMap.get(row.tagId);
                  const isOther = !currentTag || currentTag.name === '其他';

                  return (
                    <div
                      key={`${row.rowIndex}-${idx}`}
                      className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                        !row.included ? 'bg-stone-50 opacity-60' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={row.included}
                          disabled={Boolean(row.warning)}
                          onChange={(e) => updatePreviewRow(idx, { included: e.target.checked })}
                          aria-label={`匯入第 ${row.rowIndex} 列`}
                          className="mt-1 rounded border-stone-300 shrink-0"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-semibold text-stone-500 font-num">
                              {row.date || '無效日期'}
                            </span>
                            <button
                              type="button"
                              onClick={() => toggleRowType(idx)}
                              className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                                row.type === 'income'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-stone-100 text-stone-700'
                              }`}
                            >
                              {row.type === 'income' ? '收入' : '支出'}
                            </button>
                            <span className="text-sm font-bold text-[#1C1917] font-num">
                              {row.amount > 0 ? formatMoney(row.amount) : '$0'}
                            </span>
                          </div>
                          <div className="text-xs text-stone-700 truncate">
                            {row.note || <span className="text-stone-400">（無備註）</span>}
                          </div>
                          {row.warning && (
                            <div className="text-[11px] font-medium text-rose-600">{row.warning}</div>
                          )}
                        </div>
                      </div>

                      {!row.warning && (
                        <div className="flex items-center gap-2 pl-6 sm:pl-0 shrink-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: currentTag?.color || '#64748B' }}
                          />
                          <select
                            value={row.tagId}
                            onChange={(e) =>
                              updatePreviewRow(idx, { tagId: e.target.value, autoMatched: true })
                            }
                            aria-label={`第 ${row.rowIndex} 列類別`}
                            className={`h-9 px-2.5 rounded-xl border text-xs font-semibold bg-white focus:outline-none ${
                              isOther
                                ? 'border-amber-300 text-amber-800 bg-amber-50/60'
                                : 'border-stone-200 text-[#1C1917]'
                            }`}
                          >
                            {availableTags.map((tag) => (
                              <option key={tag.id} value={tag.id}>
                                {tag.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Append vs Replace Mode */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportMode('append')}
                  className={`p-3 rounded-2xl border text-left transition-colors ${
                    importMode === 'append'
                      ? 'border-[#1C1917] bg-[#F6D24A]/20'
                      : 'border-stone-200 bg-white hover:bg-stone-50'
                  }`}
                >
                  <div className="text-xs font-bold text-[#1C1917]">追加到現有明細</div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    保留原本 {existingCount} 筆，加入新匯入項目
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('replace')}
                  className={`p-3 rounded-2xl border text-left transition-colors ${
                    importMode === 'replace'
                      ? 'border-rose-500 bg-rose-50/70'
                      : 'border-stone-200 bg-white hover:bg-stone-50'
                  }`}
                >
                  <div className="text-xs font-bold text-[#1C1917]">覆蓋全部現有明細</div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    取代原本 {existingCount} 筆（可隨時一鍵撤銷）
                  </div>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer when in Preview */}
        {previewRows && (
          <div className="px-4 py-3 border-t border-stone-200 bg-white flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPreviewRows(null);
                setErrorMsg('');
              }}
              className="h-11 px-4 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              返回修改
            </button>
            <button
              type="button"
              disabled={validIncludedRows.length === 0}
              onClick={handleConfirm}
              className="flex-1 h-11 rounded-xl bg-[#1C1917] hover:bg-stone-800 disabled:opacity-45 text-[#F6D24A] text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
            >
              <Check className="w-4 h-4" />
              確認匯入（{validIncludedRows.length} 筆）
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
