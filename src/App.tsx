import React, { useEffect, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  ClipboardList,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  PieChart,
  Plus,
  Search,
  Tags,
  User,
} from 'lucide-react';
import { AppPreferences, BudgetConfig, CategoryTag, FontSizeScale, MainTab, Transaction } from './types';
import { DEFAULT_BUDGETS, DEFAULT_TAGS, DEFAULT_TRANSACTIONS } from './data/defaults';
import { DetailsView } from './components/DetailsView';
import { ChartsView } from './components/ChartsView';
import { ReportsView } from './components/ReportsView';
import { MineView } from './components/MineView';
import { TransactionSheet } from './components/TransactionSheet';
import { TagManagerSheet } from './components/TagManagerSheet';
import { MonthYearPickerModal } from './components/MonthYearPickerModal';
import { AIAnalysisModal } from './components/AIAnalysisModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { GoogleSyncSheet } from './components/GoogleSyncSheet';
import { CsvImportSheet } from './components/CsvImportSheet';
import { initAuth } from './services/googleAuth';
import { LinkedSheetMeta } from './services/googleSheetsSync';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { ImportUndoSnapshot } from './utils/csvImport';
import { getCurrentMonthKey, getTodayIsoDate } from './utils/finance';
import { THEME_OPTIONS } from './utils/localFinanceAnalysis';
import { APP_VERSION } from './version';

const STORAGE_KEYS = {
  transactions: 'warmbook_transactions_v1',
  tags: 'warmbook_tags_v1',
  tagsPresetV2: 'warmbook_tags_preset_v2',
  budgets: 'warmbook_budgets_v1',
  linkedSheet: 'warmbook_google_sheet_v1',
  pendingSync: 'warmbook_pending_sync_v1',
  importUndo: 'warmbook_import_undo_v1',
  preferences: 'warmbook_preferences_v1',
  selectedMonth: 'warmbook_selected_month_v1',
};

const DEFAULT_PREFERENCES: AppPreferences = {
  fontSize: 'normal',
  themeColorId: 'sunny',
  lastUserEmail: '',
};

const FONT_SIZE_PX: Record<FontSizeScale, string> = {
  compact: '14px',
  normal: '16px',
  large: '18px',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function loadInitialTags(): CategoryTag[] {
  const saved = loadFromStorage<CategoryTag[] | null>(STORAGE_KEYS.tags, null);
  if (!saved || saved.length === 0) {
    try {
      localStorage.setItem(STORAGE_KEYS.tagsPresetV2, '1');
    } catch {
      // ignore
    }
    return DEFAULT_TAGS;
  }

  let migrated = false;
  try {
    migrated = localStorage.getItem(STORAGE_KEYS.tagsPresetV2) === '1';
  } catch {
    migrated = false;
  }

  if (migrated) return saved;

  // Upgrade existing users once to include all 33 expense + 7 income default tags while keeping custom tags
  const defaultById = new Map(DEFAULT_TAGS.map((t) => [t.id, t]));
  const mergedDefaults = DEFAULT_TAGS.map((def) => {
    const existing = saved.find((s) => s.id === def.id);
    if (!existing) return def;
    // Update legacy default labels if untouched
    if (def.id === 'salary' && existing.name === '薪資') return { ...existing, name: '薪水' };
    if (def.id === 'invest' && existing.name === '投資') return { ...existing, name: '理財' };
    return existing;
  });
  const extraCustom = saved.filter(
    (s) => !defaultById.has(s.id) && s.id !== 'travel_card' && s.id !== 'bonus'
  );
  const result = [...mergedDefaults, ...extraCustom];

  try {
    localStorage.setItem(STORAGE_KEYS.tagsPresetV2, '1');
    localStorage.setItem(STORAGE_KEYS.tags, JSON.stringify(result));
  } catch {
    // ignore
  }
  return result;
}

function loadInitialMonthKey(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.selectedMonth);
    if (saved && /^\d{4}-\d{2}$/.test(saved)) {
      return saved;
    }
  } catch {
    // ignore
  }
  return getCurrentMonthKey();
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('details');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(loadInitialMonthKey);

  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    loadFromStorage<Transaction[]>(STORAGE_KEYS.transactions, DEFAULT_TRANSACTIONS)
  );
  const [tags, setTags] = useState<CategoryTag[]>(loadInitialTags);
  const [budgets, setBudgets] = useState<BudgetConfig>(() =>
    loadFromStorage<BudgetConfig>(STORAGE_KEYS.budgets, DEFAULT_BUDGETS)
  );
  const [lastImportUndo, setLastImportUndo] = useState<ImportUndoSnapshot | null>(() =>
    loadFromStorage<ImportUndoSnapshot | null>(STORAGE_KEYS.importUndo, null)
  );
  const [showUndoBanner, setShowUndoBanner] = useState(false);

  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadFromStorage<AppPreferences>(STORAGE_KEYS.preferences, DEFAULT_PREFERENCES)
  );
  const [searchOpen, setSearchOpen] = useState(false);

  // Modals / Sheets
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [googleSyncOpen, setGoogleSyncOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);

  // Google Drive / Sheets Auth & Sync State
  const isOnline = useOnlineStatus();
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [googleAuthError, setGoogleAuthError] = useState('');
  const [linkedSheet, setLinkedSheet] = useState<LinkedSheetMeta | null>(() =>
    loadFromStorage<LinkedSheetMeta | null>(STORAGE_KEYS.linkedSheet, null)
  );
  const [pendingSync, setPendingSync] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.pendingSync, false)
  );
  const isInitialMount = useRef(true);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user) => {
        setGoogleUser(user);
        setHasGoogleToken(true);
        setGoogleAuthError('');
        if (user?.email) {
          setPreferences((prev) => ({ ...prev, lastUserEmail: user.email || prev.lastUserEmail }));
        }
      },
      (user) => {
        setGoogleUser(user);
        setHasGoogleToken(false);
        if (user?.email) {
          setPreferences((prev) => ({ ...prev, lastUserEmail: user.email || prev.lastUserEmail }));
        }
      },
      (msg) => {
        setGoogleAuthError(msg);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    const theme = THEME_OPTIONS.find((t) => t.id === preferences.themeColorId) || THEME_OPTIONS[0];
    document.documentElement.style.setProperty('--accent', theme.accent);
    document.documentElement.style.setProperty('--accent-hover', theme.accentHover);
    document.documentElement.style.fontSize = FONT_SIZE_PX[preferences.fontSize] || '16px';
    try {
      localStorage.setItem(STORAGE_KEYS.preferences, JSON.stringify(preferences));
    } catch {
      // ignore
    }
  }, [preferences]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.selectedMonth, selectedMonthKey);
    } catch {
      // ignore
    }
  }, [selectedMonthKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    } catch {
      // ignore quota errors
    }
  }, [transactions]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.tags, JSON.stringify(tags));
    } catch {
      // ignore quota errors
    }
  }, [tags]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(budgets));
    } catch {
      // ignore quota errors
    }
  }, [budgets]);

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    setPendingSync(true);
  }, [transactions, tags, budgets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.pendingSync, JSON.stringify(pendingSync));
    } catch {
      // ignore
    }
  }, [pendingSync]);

  useEffect(() => {
    try {
      if (linkedSheet) {
        localStorage.setItem(STORAGE_KEYS.linkedSheet, JSON.stringify(linkedSheet));
      }
    } catch {
      // ignore
    }
  }, [linkedSheet]);

  useEffect(() => {
    try {
      if (lastImportUndo) {
        localStorage.setItem(STORAGE_KEYS.importUndo, JSON.stringify(lastImportUndo));
      } else {
        localStorage.removeItem(STORAGE_KEYS.importUndo);
      }
    } catch {
      // ignore
    }
  }, [lastImportUndo]);

  const handleSaveTransaction = (data: {
    id?: string;
    type: 'expense' | 'income';
    tagId: string;
    amount: number;
    date: string;
    note: string;
  }) => {
    if (data.id) {
      setTransactions((prev) =>
        prev.map((tx) => (tx.id === data.id ? { ...tx, ...data } : tx))
      );
    } else {
      const newTx: Transaction = {
        id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: data.type,
        tagId: data.tagId,
        amount: data.amount,
        date: data.date,
        note: data.note,
        createdAt: Date.now(),
      };
      setTransactions((prev) => [newTx, ...prev]);
    }
    // Automatically focus the month of the saved transaction
    setSelectedMonthKey(data.date.slice(0, 7));
  };

  const handleDeleteTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const handleAddTag = (tagData: Omit<CategoryTag, 'id'>) => {
    const newTag: CategoryTag = {
      ...tagData,
      id: `tag-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };
    setTags((prev) => [...prev, newTag]);
  };

  const handleUpdateTag = (updated: CategoryTag) => {
    setTags((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
  };

  const handleDeleteTag = (id: string) => {
    const target = tags.find((t) => t.id === id);
    if (!target) return;
    const fallbackTag = tags.find((t) => t.type === target.type && t.id !== id);
    if (fallbackTag) {
      setTransactions((prev) =>
        prev.map((tx) => (tx.tagId === id ? { ...tx, tagId: fallbackTag.id } : tx))
      );
    }
    setTags((prev) => prev.filter((t) => t.id !== id));
    setBudgets((prev) => {
      const nextTagBudgets = { ...prev.tagBudgets };
      delete nextTagBudgets[id];
      return { ...prev, tagBudgets: nextTagBudgets };
    });
  };

  const handleResetDefaults = () => {
    setTransactions(DEFAULT_TRANSACTIONS);
    setTags(DEFAULT_TAGS);
    setBudgets(DEFAULT_BUDGETS);
    setSelectedMonthKey('2026-11');
  };

  const handleConfirmCsvImport = (
    items: Omit<Transaction, 'id' | 'createdAt'>[],
    mode: 'append' | 'replace'
  ) => {
    if (items.length === 0) return;

    const snapshot: ImportUndoSnapshot = {
      importedAt: Date.now(),
      mode,
      importedCount: items.length,
      previousTransactions: transactions,
    };
    setLastImportUndo(snapshot);
    setShowUndoBanner(true);

    const now = Date.now();
    const newTransactions: Transaction[] = items.map((item, idx) => ({
      id: `tx-csv-${now}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      type: item.type,
      tagId: item.tagId,
      amount: item.amount,
      date: item.date,
      note: item.note,
      createdAt: now + idx,
    }));

    setTransactions((prev) => (mode === 'replace' ? newTransactions : [...newTransactions, ...prev]));

    const latestDate = newTransactions
      .map((t) => t.date)
      .sort((a, b) => b.localeCompare(a))[0];
    if (latestDate && latestDate.length >= 7) {
      setSelectedMonthKey(latestDate.slice(0, 7));
    }
    setActiveTab('details');
  };

  const handleUndoLastImport = () => {
    if (!lastImportUndo) return;
    setTransactions(lastImportUndo.previousTransactions);
    setLastImportUndo(null);
    setShowUndoBanner(false);
  };

  const handleUpdatePreferences = (patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleTopSearch = () => {
    if (activeTab !== 'details') {
      setActiveTab('details');
      setSearchOpen(true);
    } else {
      setSearchOpen((prev) => !prev);
    }
  };

  const openNewTransaction = () => {
    setEditingTx(null);
    setTxSheetOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxSheetOpen(true);
  };

  const defaultTxDate =
    selectedMonthKey === getCurrentMonthKey() ? getTodayIsoDate() : `${selectedMonthKey}-01`;

  return (
    <div className="h-[100dvh] w-full bg-[#FAF9F6] text-[#1C1917] overflow-hidden flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar Rail (Hidden on Mobile) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between bg-white border-r border-stone-200/80 p-5">
        <div className="space-y-6">
          <div className="flex items-baseline justify-between px-1">
            <h1 className="text-xl font-extrabold tracking-tight text-[#1C1917]">暖日記帳</h1>
            <span className="text-[11px] font-semibold text-stone-400 font-num">{APP_VERSION}</span>
          </div>

          <button
            type="button"
            onClick={openNewTransaction}
            className="w-full h-12 rounded-2xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[#1C1917] font-bold text-sm flex items-center justify-center gap-2 shadow-xs active:scale-[0.98] transition-all"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
            記一筆明細
          </button>

          <nav className="space-y-1.5" aria-label="主導覽">
            <button
              type="button"
              onClick={() => setActiveTab('details')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
                activeTab === 'details'
                  ? 'bg-[#1C1917] text-[var(--accent)]'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-[#1C1917]'
              }`}
            >
              <FileText className="w-4 h-4" />
              明細
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('charts')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
                activeTab === 'charts'
                  ? 'bg-[#1C1917] text-[var(--accent)]'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-[#1C1917]'
              }`}
            >
              <PieChart className="w-4 h-4" />
              圖表
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
                activeTab === 'reports'
                  ? 'bg-[#1C1917] text-[var(--accent)]'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-[#1C1917]'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
              報告
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm font-bold transition-colors ${
                activeTab === 'mine'
                  ? 'bg-[#1C1917] text-[var(--accent)]'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-[#1C1917]'
              }`}
            >
              <User className="w-4 h-4" />
              我的
            </button>
          </nav>
        </div>

        <div className="space-y-2 pt-4 border-t border-stone-100">
          <button
            type="button"
            onClick={() => setGoogleSyncOpen(true)}
            className="w-full h-11 px-3.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-[#1C1917] flex items-center justify-between gap-2 transition-colors"
          >
            <span className="flex items-center gap-2 truncate">
              {isOnline ? (
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span className="truncate">
                {googleUser && hasGoogleToken ? 'Google 試算表同步' : 'Google 雲端登入'}
              </span>
            </span>
            {googleUser && hasGoogleToken && pendingSync && (
              <span className="text-[11px] font-bold text-amber-700 shrink-0">待同步</span>
            )}
          </button>
          <PWAInstallButton variant="desktop" />
          <button
            type="button"
            onClick={() => setCsvImportOpen(true)}
            className="w-full h-11 px-3.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 flex items-center gap-2.5 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            匯入 CSV / 表格
          </button>
          <button
            type="button"
            onClick={() => setTagManagerOpen(true)}
            className="w-full h-11 px-3.5 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-bold text-stone-700 flex items-center gap-2.5 transition-colors"
          >
            <Tags className="w-4 h-4 text-amber-600" />
            自訂類別設定
          </button>
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            className="w-full h-11 px-3.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-2.5 transition-colors"
          >
            <HeartPulse className="w-4 h-4 text-[var(--accent)]" />
            一鍵財務健檢
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar (Compact 48px height, adheres strictly to <15% sticky cap) */}
      <header className="lg:hidden h-12 bg-[var(--accent)] px-3 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-baseline gap-1 min-w-0">
            <span className="text-lg font-extrabold tracking-tight text-[#1C1917] whitespace-nowrap">
              暖日記帳
            </span>
            <span className="text-[10px] font-bold text-[#1C1917]/60 font-num shrink-0">
              {APP_VERSION}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAiModalOpen(true)}
            aria-label="一鍵財務健檢分析"
            className="h-8 px-2.5 rounded-xl bg-[#1C1917] text-[var(--accent)] flex items-center gap-1 text-xs font-bold hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <HeartPulse className="w-3.5 h-3.5" />
            <span>一鍵分析</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton variant="mobile" />
          <button
            type="button"
            onClick={handleToggleTopSearch}
            aria-label="搜尋記帳明細"
            className={`h-8 px-2.5 rounded-xl flex items-center gap-1 text-xs font-bold whitespace-nowrap transition-colors ${
              searchOpen && activeTab === 'details'
                ? 'bg-[#1C1917] text-[var(--accent)]'
                : 'bg-black/10 text-[#1C1917] hover:bg-black/15'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>搜尋</span>
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 min-h-0 min-w-0 overflow-hidden lg:p-5">
        <div className="h-full w-full max-w-5xl mx-auto lg:rounded-3xl lg:border lg:border-stone-200/80 lg:shadow-xs overflow-hidden bg-[#FAF9F6]">
          {activeTab === 'details' && (
            <DetailsView
              selectedMonthKey={selectedMonthKey}
              transactions={transactions}
              tags={tags}
              searchOpen={searchOpen}
              onCloseSearch={() => setSearchOpen(false)}
              lastImportUndo={lastImportUndo}
              showUndoBanner={showUndoBanner}
              onOpenMonthPicker={() => setMonthPickerOpen(true)}
              onEditTransaction={openEditTransaction}
              onAddNew={openNewTransaction}
              onUndoLastImport={handleUndoLastImport}
              onDismissUndoBanner={() => setShowUndoBanner(false)}
            />
          )}
          {activeTab === 'charts' && (
            <ChartsView
              selectedMonthKey={selectedMonthKey}
              onSelectMonth={setSelectedMonthKey}
              onOpenMonthPicker={() => setMonthPickerOpen(true)}
              transactions={transactions}
              tags={tags}
            />
          )}
          {activeTab === 'reports' && (
            <ReportsView
              selectedMonthKey={selectedMonthKey}
              onSelectMonth={setSelectedMonthKey}
              onOpenMonthPicker={() => setMonthPickerOpen(true)}
              transactions={transactions}
              tags={tags}
              budgets={budgets}
              onUpdateBudgets={setBudgets}
              onOpenAIAnalysis={() => setAiModalOpen(true)}
            />
          )}
          {activeTab === 'mine' && (
            <MineView
              user={googleUser}
              hasGoogleToken={hasGoogleToken}
              isOnline={isOnline}
              pendingSync={pendingSync}
              linkedSheet={linkedSheet}
              tags={tags}
              transactionCount={transactions.length}
              lastImportUndo={lastImportUndo}
              preferences={preferences}
              onUpdatePreferences={handleUpdatePreferences}
              onOpenGoogleSync={() => setGoogleSyncOpen(true)}
              onOpenCsvImport={() => setCsvImportOpen(true)}
              onUndoLastImport={handleUndoLastImport}
              onOpenTagManager={() => setTagManagerOpen(true)}
              onOpenAIAnalysis={() => setAiModalOpen(true)}
            />
          )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (60px height) */}
      <nav
        aria-label="底部功能列"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-5 items-center px-1"
      >
        <button
          type="button"
          onClick={() => setActiveTab('details')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'details' ? 'text-[#1C1917]' : 'text-stone-400 hover:text-stone-600'
          }`}
        >
          <FileText
            className={`w-5 h-5 ${activeTab === 'details' ? 'text-amber-500 stroke-[2.4]' : ''}`}
          />
          <span className="text-[11px] font-bold">明細</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('charts')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'charts' ? 'text-[#1C1917]' : 'text-stone-400 hover:text-stone-600'
          }`}
        >
          <PieChart
            className={`w-5 h-5 ${activeTab === 'charts' ? 'text-amber-500 stroke-[2.4]' : ''}`}
          />
          <span className="text-[11px] font-bold">圖表</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={openNewTransaction}
            aria-label="新增記帳明細"
            className="w-12 h-12 -mt-4 rounded-full bg-[var(--accent)] text-[#1C1917] shadow-md border-4 border-white flex items-center justify-center active:scale-95 transition-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.6]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'reports' ? 'text-[#1C1917]' : 'text-stone-400 hover:text-stone-600'
          }`}
        >
          <ClipboardList
            className={`w-5 h-5 ${activeTab === 'reports' ? 'text-amber-500 stroke-[2.4]' : ''}`}
          />
          <span className="text-[11px] font-bold">報告</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('mine')}
          className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
            activeTab === 'mine' ? 'text-[#1C1917]' : 'text-stone-400 hover:text-stone-600'
          }`}
        >
          <User
            className={`w-5 h-5 ${activeTab === 'mine' ? 'text-amber-500 stroke-[2.4]' : ''}`}
          />
          <span className="text-[11px] font-bold">我的</span>
        </button>
      </nav>

      {/* Modals & Bottom Sheets */}
      <TransactionSheet
        isOpen={txSheetOpen}
        editingTransaction={editingTx}
        defaultDate={defaultTxDate}
        tags={tags}
        transactions={transactions}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onOpenTagManager={() => {
          setTxSheetOpen(false);
          setTagManagerOpen(true);
        }}
        onClose={() => setTxSheetOpen(false)}
      />

      <TagManagerSheet
        isOpen={tagManagerOpen}
        tags={tags}
        transactionCount={transactions.length}
        onAddTag={handleAddTag}
        onUpdateTag={handleUpdateTag}
        onDeleteTag={handleDeleteTag}
        onClearAllTransactions={() => setTransactions([])}
        onResetDefaults={handleResetDefaults}
        onClose={() => setTagManagerOpen(false)}
      />

      <MonthYearPickerModal
        isOpen={monthPickerOpen}
        selectedMonthKey={selectedMonthKey}
        onSelect={setSelectedMonthKey}
        onClose={() => setMonthPickerOpen(false)}
      />

      <AIAnalysisModal
        isOpen={aiModalOpen}
        selectedMonthKey={selectedMonthKey}
        transactions={transactions}
        tags={tags}
        budgets={budgets}
        onClose={() => setAiModalOpen(false)}
      />

      <GoogleSyncSheet
        isOpen={googleSyncOpen}
        user={googleUser}
        hasToken={hasGoogleToken}
        authError={googleAuthError}
        isOnline={isOnline}
        pendingSync={pendingSync}
        linkedSheet={linkedSheet}
        transactions={transactions}
        tags={tags}
        budgets={budgets}
        onAuthUpdated={(user, tokenReady) => {
          setGoogleUser(user);
          setHasGoogleToken(tokenReady);
          if (user?.email) {
            setPreferences((prev) => ({ ...prev, lastUserEmail: user.email || prev.lastUserEmail }));
          }
        }}
        onClearAuthError={() => setGoogleAuthError('')}
        onSheetLinked={(meta) => setLinkedSheet(meta)}
        onMarkSynced={() => setPendingSync(false)}
        onRestoreFromSheet={(restored) => {
          setTransactions(restored.transactions);
          if (restored.tags.length > 0) setTags(restored.tags);
          setBudgets(restored.budgets);
        }}
        onClose={() => setGoogleSyncOpen(false)}
      />

      <CsvImportSheet
        isOpen={csvImportOpen}
        tags={tags}
        existingCount={transactions.length}
        lastImportUndo={lastImportUndo}
        onConfirmImport={handleConfirmCsvImport}
        onUndoLastImport={handleUndoLastImport}
        onClose={() => setCsvImportOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
