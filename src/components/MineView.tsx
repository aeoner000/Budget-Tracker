import React, { useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  HeartPulse,
  Palette,
  RotateCcw,
  Tags,
  Type,
  User as UserIcon,
} from 'lucide-react';
import { AppPreferences, CategoryTag, FontSizeScale } from '../types';
import { LinkedSheetMeta } from '../services/googleSheetsSync';
import { ImportUndoSnapshot } from '../utils/csvImport';
import { THEME_OPTIONS } from '../utils/localFinanceAnalysis';
import { PWAInstallButton } from './PWAInstallButton';
import { APP_VERSION } from '../version';

interface MineViewProps {
  user: FirebaseUser | null;
  hasGoogleToken: boolean;
  isOnline: boolean;
  pendingSync: boolean;
  linkedSheet: LinkedSheetMeta | null;
  tags: CategoryTag[];
  transactionCount: number;
  lastImportUndo: ImportUndoSnapshot | null;
  preferences: AppPreferences;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onOpenGoogleSync: () => void;
  onOpenCsvImport: () => void;
  onUndoLastImport: () => void;
  onOpenTagManager: () => void;
  onOpenAIAnalysis: () => void;
}

const FONT_SIZE_OPTIONS: Array<{ value: FontSizeScale; label: string; hint: string }> = [
  { value: 'compact', label: '偏小', hint: '顯示更多' },
  { value: 'normal', label: '標準', hint: '預設大小' },
  { value: 'large', label: '放大', hint: '更好閱讀' },
];

const THEME_SWATCH_CLASSES: Record<string, string> = {
  sunny: 'bg-[#F6D24A]',
  peach: 'bg-[#FDA4AF]',
  mint: 'bg-[#6EE7B7]',
  sky: 'bg-[#7DD3FC]',
  lavender: 'bg-[#C4B5FD]',
  latte: 'bg-[#F5CFA0]',
};

export const MineView: React.FC<MineViewProps> = ({
  user,
  hasGoogleToken,
  isOnline,
  pendingSync,
  linkedSheet,
  tags,
  transactionCount,
  lastImportUndo,
  preferences,
  onUpdatePreferences,
  onOpenGoogleSync,
  onOpenCsvImport,
  onUndoLastImport,
  onOpenTagManager,
  onOpenAIAnalysis,
}) => {
  const [confirmUndo, setConfirmUndo] = useState(false);

  const activeTheme =
    THEME_OPTIONS.find((t) => t.id === preferences.themeColorId) || THEME_OPTIONS[0];
  const activeFontLabel =
    FONT_SIZE_OPTIONS.find((f) => f.value === preferences.fontSize)?.label || '標準';
  const recordedEmail = user?.email || preferences.lastUserEmail || '';

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[#FAF9F6]">
      {/* Header */}
      <div className="bg-[var(--accent)] px-4 lg:px-6 py-3 flex items-center justify-between gap-3 shrink-0 border-b border-black/10">
        <div className="flex items-center gap-2">
          <UserIcon className="w-5 h-5 text-[#1C1917]" />
          <h2 className="text-base font-extrabold text-[#1C1917]">我的 · 設定與資料管理</h2>
        </div>
        <span className="text-xs font-bold text-[#1C1917]/70 font-num">{APP_VERSION}</span>
      </div>

      {/* Scrollable Settings Body */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3.5 lg:p-6 pb-24 lg:pb-8 space-y-4">
        {/* 1. Google Login & Recorded Settings Card */}
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[var(--accent)] flex items-center justify-center text-[#1C1917] shrink-0">
                {isOnline ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917] truncate">
                  {user && hasGoogleToken
                    ? user.displayName || '已登入 Google 帳號'
                    : recordedEmail
                      ? '上次登入帳號（待重新授權）'
                      : '尚未登入 Google 帳號'}
                </div>
                <div className="text-xs text-stone-500 truncate">
                  {recordedEmail || '登入後可同步備份至 Google Drive 試算表'}
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-bold shrink-0 ${
                user && hasGoogleToken
                  ? pendingSync
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                  : 'text-stone-500'
              }`}
            >
              {user && hasGoogleToken ? (pendingSync ? '待同步' : '已連線') : '本機紀錄'}
            </span>
          </div>

          {linkedSheet && (
            <div className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-stone-200/70 text-xs text-stone-600 flex items-center justify-between gap-2">
              <span className="truncate">試算表：{linkedSheet.title}</span>
              {linkedSheet.lastSyncedAt && (
                <span className="text-[11px] text-stone-400 font-num shrink-0">
                  {new Date(linkedSheet.lastSyncedAt).toLocaleDateString('zh-TW')}
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenGoogleSync}
            className="w-full h-11 px-4 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-[var(--accent)] text-xs font-bold flex items-center justify-between transition-colors"
          >
            <span>{user && hasGoogleToken ? '管理 Google 試算表同步' : '登入 Google 帳號並同步'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </section>

        {/* 2. Data Import & Category Management */}
        <section className="bg-white rounded-2xl border border-stone-200/80 divide-y divide-stone-100 overflow-hidden">
          <div className="px-4 py-2.5 bg-stone-50/70">
            <h3 className="text-xs font-bold text-stone-500">資料匯入與分類</h3>
          </div>

          <button
            type="button"
            onClick={onOpenCsvImport}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917]">匯入文件（CSV / 試算表）</div>
                <div className="text-xs text-stone-500 truncate">
                  自動分類 Tag、預覽微調，支援一鍵撤銷
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          {lastImportUndo && (
            <div className="px-4 py-3 bg-amber-50/70 flex items-center justify-between gap-2">
              <span className="text-xs text-amber-900 font-medium truncate">
                最近一次匯入 {lastImportUndo.importedCount} 筆明細
              </span>
              {confirmUndo ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmUndo(false)}
                    className="h-8 px-2.5 rounded-lg border border-stone-300 bg-white text-xs font-semibold text-stone-600"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUndoLastImport();
                      setConfirmUndo(false);
                    }}
                    className="h-8 px-2.5 rounded-lg bg-rose-600 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    確定復原
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmUndo(true)}
                  className="h-8 px-3 rounded-lg bg-[#1C1917] text-[var(--accent)] text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  撤銷上次匯入
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={onOpenTagManager}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Tags className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917]">類別設定（自訂 Tag）</div>
                <div className="text-xs text-stone-500">
                  目前共 {tags.length} 個分類（支援清空或重置）
                </div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={onOpenAIAnalysis}
            className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-stone-50 transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-stone-100 text-[#1C1917] flex items-center justify-center shrink-0">
                <HeartPulse className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-[#1C1917]">一鍵財務健檢分析</div>
                <div className="text-xs text-stone-500">離線與線上皆可直接產出財務診斷</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
          </button>
        </section>

        {/* 3. Appearance: Font Size & Theme Color */}
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
              <Type className="w-4 h-4 text-stone-500" />
              <span>文字大小設定</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZE_OPTIONS.map((opt) => {
                const active = preferences.fontSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onUpdatePreferences({ fontSize: opt.value })}
                    className={`py-2.5 px-2 rounded-xl border text-center transition-colors ${
                      active
                        ? 'border-[#1C1917] bg-[var(--accent)] text-[#1C1917]'
                        : 'border-stone-200 bg-[#FAF9F6] text-stone-600 hover:bg-stone-100'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] opacity-75">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-stone-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold text-stone-700">
                <Palette className="w-4 h-4 text-stone-500" />
                <span>主題顏色設定</span>
              </div>
              <span className="text-xs font-semibold text-stone-500">{activeTheme.name}</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {THEME_OPTIONS.map((theme) => {
                const active = activeTheme.id === theme.id;
                const swatchClass = THEME_SWATCH_CLASSES[theme.id] || 'bg-[#F6D24A]';
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onUpdatePreferences({ themeColorId: theme.id })}
                    className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-colors ${
                      active
                        ? 'border-[#1C1917] bg-stone-50'
                        : 'border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full ${swatchClass} border border-black/10 flex items-center justify-center`}
                    >
                      {active && <Check className="w-3.5 h-3.5 text-[#1C1917] stroke-[2.6]" />}
                    </span>
                    <span className="text-[11px] font-semibold text-stone-700">{theme.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Install App & Recorded Preferences Summary */}
        <section className="bg-white rounded-2xl border border-stone-200/80 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-stone-500">目前已紀錄設定</span>
            <span className="font-num text-stone-400">自動儲存於本機</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-stone-100">
              <div className="text-stone-400">文字 / 顏色</div>
              <div className="font-bold text-[#1C1917] mt-0.5">
                {activeFontLabel} · {activeTheme.name}
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FAF9F6] border border-stone-100">
              <div className="text-stone-400">記帳資料</div>
              <div className="font-bold text-[#1C1917] font-num mt-0.5">
                {transactionCount} 筆明細 · {tags.length} 分類
              </div>
            </div>
          </div>
          <PWAInstallButton variant="desktop" />
        </section>
      </div>
    </div>
  );
};
