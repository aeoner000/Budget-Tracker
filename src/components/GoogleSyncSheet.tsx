import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  Loader2,
  LogOut,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { BudgetConfig, CategoryTag, Transaction } from '../types';
import {
  findOrCreateBookkeepingSheet,
  LinkedSheetMeta,
  loadFromGoogleSheet,
  SPREADSHEET_TITLE,
  syncLocalToGoogleSheet,
} from '../services/googleSheetsSync';
import { clearAccessToken, getAccessToken, googleSignIn, logoutGoogle } from '../services/googleAuth';
import { APP_VERSION } from '../version';

interface GoogleSyncSheetProps {
  isOpen: boolean;
  user: User | null;
  hasToken: boolean;
  authError?: string;
  isOnline: boolean;
  pendingSync: boolean;
  linkedSheet: LinkedSheetMeta | null;
  transactions: Transaction[];
  tags: CategoryTag[];
  budgets: BudgetConfig;
  onAuthUpdated: (user: User | null, hasToken: boolean) => void;
  onClearAuthError?: () => void;
  onSheetLinked: (meta: LinkedSheetMeta) => void;
  onMarkSynced: () => void;
  onRestoreFromSheet: (data: {
    transactions: Transaction[];
    tags: CategoryTag[];
    budgets: BudgetConfig;
  }) => void;
  onClose: () => void;
}

export const GoogleSignInButton: React.FC<{
  onClick: () => void;
  loading?: boolean;
  label?: string;
}> = ({ onClick, loading = false, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={loading}
    className="gsi-material-button w-full"
  >
    <div className="gsi-material-button-state" />
    <div className="gsi-material-button-content-wrapper">
      <div className="gsi-material-button-icon">
        <svg
          version="1.1"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 48 48"
          style={{ display: 'block' }}
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
          <path fill="none" d="M0 0h48v48H0z" />
        </svg>
      </div>
      <span className="gsi-material-button-contents">
        {loading ? '登入中...' : label}
      </span>
    </div>
  </button>
);

export const GoogleSyncSheet: React.FC<GoogleSyncSheetProps> = ({
  isOpen,
  user,
  hasToken,
  authError = '',
  isOnline,
  pendingSync,
  linkedSheet,
  transactions,
  tags,
  budgets,
  onAuthUpdated,
  onClearAuthError,
  onSheetLinked,
  onMarkSynced,
  onRestoreFromSheet,
  onClose,
}) => {
  const [authLoading, setAuthLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'push' | 'pull' | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  const displayedError = errorMessage || authError;
  const isAuthenticated = Boolean(user && hasToken);

  const handleSignIn = async () => {
    if (!isOnline) {
      setErrorMessage('目前為離線狀態，無法開啟 Google 登入，請先連上網路再試。');
      return;
    }
    setAuthLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    onClearAuthError?.();
    try {
      const res = await googleSignIn();
      if (res.redirected) {
        setStatusMessage('正在前往 Google 登入頁面...');
        return;
      }
      try {
        const sheetMeta = await findOrCreateBookkeepingSheet(
          res.accessToken,
          linkedSheet?.spreadsheetId
        );
        onAuthUpdated(res.user, true);
        onSheetLinked({ ...sheetMeta, lastSyncedAt: linkedSheet?.lastSyncedAt });
        setStatusMessage(`已登入並連結 Google 試算表「${sheetMeta.title}」`);
      } catch (sheetErr: unknown) {
        const detail = sheetErr instanceof Error ? sheetErr.message : '無法存取 Google Drive';
        if (detail.includes('insufficient') || detail.includes('403') || detail.includes('PERMISSION_DENIED')) {
          clearAccessToken();
          onAuthUpdated(res.user, false);
          setErrorMessage(
            '已登入 Google 帳號，但尚未勾選允許存取「Google Drive 與試算表」權限，請再點擊一次下方按鈕並勾選全部權限。'
          );
        } else {
          onAuthUpdated(res.user, true);
          setErrorMessage(`已登入帳號，但連結雲端試算表時發生錯誤：${detail}`);
        }
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Google 登入失敗');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await logoutGoogle();
    onAuthUpdated(null, false);
    setConfirmAction(null);
    setStatusMessage('已登出 Google 帳號（本機記帳資料仍完整保留）');
  };

  const executePushSync = async () => {
    if (!isOnline) {
      setErrorMessage('目前處於離線狀態，變更已安全保存在本機，連上網路後即可同步。');
      setConfirmAction(null);
      return;
    }
    const token = getAccessToken();
    if (!token) {
      setErrorMessage('Google 登入授權已過期，請重新登入後再同步。');
      onAuthUpdated(user, false);
      setConfirmAction(null);
      return;
    }
    setSyncLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const sheetMeta = await findOrCreateBookkeepingSheet(token, linkedSheet?.spreadsheetId);
      await syncLocalToGoogleSheet(token, sheetMeta.spreadsheetId, transactions, tags, budgets);
      const now = Date.now();
      onSheetLinked({ ...sheetMeta, lastSyncedAt: now });
      onMarkSynced();
      setStatusMessage(`已成功同步 ${transactions.length} 筆明細與類別預算至 Google 試算表！`);
      setConfirmAction(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '同步失敗';
      if (msg === 'AUTH_EXPIRED') {
        clearAccessToken();
        onAuthUpdated(user, false);
        setErrorMessage('Google 存取權杖已過期，請點擊下方按鈕重新授權登入。');
      } else {
        setErrorMessage(`同步失敗：${msg}`);
      }
      setConfirmAction(null);
    } finally {
      setSyncLoading(false);
    }
  };

  const executePullRestore = async () => {
    if (!isOnline) {
      setErrorMessage('目前處於離線狀態，無法從 Google 試算表下載資料。');
      setConfirmAction(null);
      return;
    }
    const token = getAccessToken();
    if (!token) {
      setErrorMessage('Google 登入授權已過期，請重新登入。');
      onAuthUpdated(user, false);
      setConfirmAction(null);
      return;
    }
    setSyncLoading(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const sheetMeta = await findOrCreateBookkeepingSheet(token, linkedSheet?.spreadsheetId);
      const restored = await loadFromGoogleSheet(token, sheetMeta.spreadsheetId);
      onRestoreFromSheet(restored);
      onSheetLinked({ ...sheetMeta, lastSyncedAt: Date.now() });
      onMarkSynced();
      setStatusMessage(`已從試算表還原 ${restored.transactions.length} 筆明細至本機！`);
      setConfirmAction(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '匯入失敗';
      if (msg === 'AUTH_EXPIRED') {
        clearAccessToken();
        onAuthUpdated(user, false);
        setErrorMessage('Google 存取權杖已過期，請重新登入。');
      } else {
        setErrorMessage(`匯入失敗：${msg}`);
      }
      setConfirmAction(null);
    } finally {
      setSyncLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#F6D24A] px-5 py-3.5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Cloud className="w-5 h-5 text-[#1C1917]" />
            ) : (
              <CloudOff className="w-5 h-5 text-[#1C1917]" />
            )}
            <h3 className="text-base font-bold text-[#1C1917]">Google Drive 試算表同步</h3>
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
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Network & Account Status */}
          <div className="p-3.5 rounded-2xl bg-[#FAF9F6] border border-stone-200 flex items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <div className="font-bold text-[#1C1917]">
                {!isOnline
                  ? '目前為離線狀態'
                  : !isAuthenticated
                    ? user
                      ? '需要重新授權 Google 帳號'
                      : '尚未登入 Google 帳號'
                    : '已連線至 Google 雲端試算表'}
              </div>
              <div className="text-stone-500 leading-relaxed">
                {!isOnline
                  ? '離線記帳已自動儲存在本機，連網後即可登入同步'
                  : !isAuthenticated
                    ? user
                      ? '重新整理後需點擊下方按鈕重新授權，才能讀取或備份試算表'
                      : '目前資料保存在本機，請點擊下方按鈕登入以開啟雲端備份'
                    : pendingSync
                      ? '本機有尚未上傳至雲端試算表的變更'
                      : '本機與雲端同步功能就緒'}
              </div>
            </div>
            <span
              className={`text-xs font-bold shrink-0 ${
                !isOnline || !isAuthenticated || pendingSync
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            >
              {!isOnline
                ? '離線儲存'
                : !isAuthenticated
                  ? user
                    ? '待授權'
                    : '未登入'
                  : pendingSync
                    ? '待同步'
                    : '已連線'}
            </span>
          </div>

          {displayedError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 leading-relaxed">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{displayedError}</span>
            </div>
          )}

          {statusMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMessage}</span>
            </div>
          )}

          {/* Auth Section */}
          {!user || !hasToken ? (
            <div className="space-y-3 pt-1">
              <p className="text-xs text-stone-600 leading-relaxed">
                登入您的 Google 帳號後，應用程式會在您的 Google Drive 建立專屬試算表「
                <strong className="text-[#1C1917]">{SPREADSHEET_TITLE}</strong>
                」，無網路時資料保存在本機，有網路時可一鍵同步寫入試算表。
              </p>
              <GoogleSignInButton
                onClick={handleSignIn}
                loading={authLoading}
                label={user ? '重新連結 Google 帳號以同步' : 'Sign in with Google'}
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Signed in user info */}
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-stone-200">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1C1917] truncate">
                    {user.displayName || 'Google 使用者'}
                  </div>
                  <div className="text-xs text-stone-500 truncate">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="h-9 px-3 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600 hover:bg-stone-100 flex items-center gap-1.5 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  登出
                </button>
              </div>

              {/* Linked Spreadsheet Info */}
              {linkedSheet && (
                <div className="p-3.5 rounded-2xl border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C1917] truncate">
                      試算表：{linkedSheet.title}
                    </span>
                    <a
                      href={linkedSheet.spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1 shrink-0"
                    >
                      開啟試算表
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  {linkedSheet.lastSyncedAt && (
                    <div className="text-[11px] text-stone-400 font-num">
                      上次同步：{new Date(linkedSheet.lastSyncedAt).toLocaleString('zh-TW')}
                    </div>
                  )}
                </div>
              )}

              {/* Confirmation Prompt for Mutating Operations */}
              {confirmAction ? (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                  <h4 className="text-sm font-bold text-[#1C1917]">
                    {confirmAction === 'push'
                      ? '確認同步覆寫至 Google 試算表？'
                      : '確認從 Google 試算表還原至本機？'}
                  </h4>
                  <p className="text-xs text-stone-700 leading-relaxed">
                    {confirmAction === 'push'
                      ? `將會把本機目前的 ${transactions.length} 筆明細、${tags.length} 個類別設定與預算寫入 Google Drive 的「${SPREADSHEET_TITLE}」試算表（更新試算表內原有內容）。`
                      : `將會讀取 Google Drive 的「${SPREADSHEET_TITLE}」試算表資料，並覆寫目前的本機記帳明細、類別與預算設定。`}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={syncLoading}
                      onClick={() => setConfirmAction(null)}
                      className="flex-1 h-10 rounded-xl border border-stone-300 bg-white text-xs font-bold text-stone-700 hover:bg-stone-50"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={syncLoading}
                      onClick={confirmAction === 'push' ? executePushSync : executePullRestore}
                      className="flex-1 h-10 rounded-xl bg-[#1C1917] text-[#F6D24A] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-stone-800 disabled:opacity-50"
                    >
                      {syncLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      {syncLoading ? '處理中...' : '確認執行'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={!isOnline || syncLoading}
                    onClick={() => setConfirmAction('push')}
                    className="w-full h-11 rounded-xl bg-[#1C1917] hover:bg-stone-800 disabled:opacity-45 text-[#F6D24A] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Upload className="w-4 h-4" />
                    同步本機記帳到 Google 試算表
                  </button>
                  <button
                    type="button"
                    disabled={!isOnline || syncLoading}
                    onClick={() => setConfirmAction('pull')}
                    className="w-full h-11 rounded-xl border border-stone-200 hover:bg-stone-50 disabled:opacity-45 text-stone-700 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    從 Google 試算表還原到本機
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 text-center text-[11px] text-stone-400 font-num">
            暖日記帳 {APP_VERSION}
          </div>
        </div>
      </div>
    </div>
  );
};
