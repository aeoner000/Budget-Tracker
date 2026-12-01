import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'mobile' | 'desktop' }> = ({
  variant = 'desktop',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  const currentAppUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(currentAppUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      {variant === 'mobile' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="下載安裝 App"
          className="h-9 px-2.5 rounded-xl bg-black/10 hover:bg-black/15 text-[#1C1917] flex items-center gap-1 text-xs font-bold whitespace-nowrap transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>安裝</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full h-11 px-3.5 rounded-xl border border-amber-300 bg-[#F6D24A]/25 hover:bg-[#F6D24A]/45 text-xs font-bold text-[#1C1917] flex items-center gap-2.5 transition-colors"
        >
          <Download className="w-4 h-4 text-amber-700" />
          <span>{isInstallable ? '立即安裝手機 App' : '手機下載安裝教學'}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/45 backdrop-blur-xs p-0 lg:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl lg:rounded-3xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#F6D24A] px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#1C1917]" />
                <h3 className="text-base font-bold text-[#1C1917]">下載安裝到手機桌面</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="關閉"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#1C1917]/80 hover:bg-black/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {isIOS ? (
                <div className="space-y-2.5 text-sm text-stone-700 leading-relaxed">
                  <p className="font-bold text-[#1C1917]">iPhone / iPad (Safari 瀏覽器)</p>
                  <p className="flex items-start gap-2">
                    <span className="font-bold text-amber-700">1.</span>
                    <span>
                      點擊下方工具列的{' '}
                      <span className="inline-flex items-center gap-1 font-bold text-[#1C1917]">
                        <Share className="w-4 h-4 inline" /> 分享
                      </span>{' '}
                      按鈕。
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-bold text-amber-700">2.</span>
                    <span>
                      往下滑動並點擊 <strong className="text-[#1C1917]">「加入主畫面」</strong>。
                    </span>
                  </p>
                  <p className="flex items-start gap-2">
                    <span className="font-bold text-amber-700">3.</span>
                    <span>點擊右上角「新增」，即可像原生 App 般全螢幕離線使用。</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-3 text-sm text-stone-700 leading-relaxed">
                  <div>
                    <p className="font-bold text-[#1C1917] mb-1">Android (Chrome 瀏覽器)</p>
                    <p className="text-xs text-stone-600">
                      使用手機 Chrome 開啟本網址後，點擊右上角選單 <strong>⋮</strong> →{' '}
                      <strong>「安裝應用程式」</strong> 或 <strong>「加到主畫面」</strong>，即可直接安裝到手機桌面。
                    </p>
                  </div>
                  <div className="pt-2 border-t border-stone-100">
                    <p className="font-bold text-[#1C1917] mb-1">iPhone (Safari 瀏覽器)</p>
                    <p className="text-xs text-stone-600">
                      使用 iPhone Safari 開啟本網址後，點擊底部 <strong>分享</strong> 圖示 →{' '}
                      <strong>「加入主畫面」</strong>，即會自動建立 App 圖示並支援全螢幕與離線使用。
                    </p>
                  </div>
                </div>
              )}

              <div className="p-3 rounded-2xl bg-[#FAF9F6] border border-stone-200 flex items-center justify-between gap-2">
                <span className="text-xs text-stone-500 truncate font-num">
                  {currentAppUrl}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="h-8 px-3 rounded-lg bg-[#1C1917] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 hover:bg-stone-800 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? '已複製' : '複製網址'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full h-11 rounded-xl bg-stone-100 hover:bg-stone-200 text-sm font-bold text-[#1C1917] transition-colors"
              >
                我知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#1C1917] text-[#F6D24A] px-3.5 py-2 text-xs font-bold shadow-lg">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>離線模式 · 本機記帳正常運作中</span>
    </div>
  );
};
