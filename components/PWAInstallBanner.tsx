import React, { useEffect, useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('flow_pwa_banner_dismissed') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (isInstalled || dismissed) return null;
  if (!deferredPrompt && !isIOS) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('flow_pwa_banner_dismissed', '1');
    } catch {}
  };

  return (
    <>
      <div className="w-full max-w-md mx-auto px-4 pt-3 relative z-30">
        <div className="p-3 rounded-2xl bg-emerald-950/75 backdrop-blur-2xl border border-emerald-400/30 shadow-xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="pwa-192x192.png"
              alt="Flow Port"
              className="w-10 h-10 rounded-xl border border-emerald-400/40 shrink-0"
            />
            <div className="min-w-0 text-left">
              <p className="text-xs font-bold text-white truncate">Pasang Aplikasi Flow Port</p>
              <p className="text-[10px] text-emerald-200/80 truncate">
                {isIOS ? 'Buka lebih cepat langsung dari Home Screen iPhone' : 'Instal aplikasi di layar utama HP'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-emerald-950 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Download size={12} />
              <span>Instal</span>
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-all"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      </div>

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-[3000] flex items-center justify-center bg-black/75 backdrop-blur-md p-6"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#041f1a] border border-emerald-500/30 p-6 shadow-2xl space-y-4 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img src="pwa-192x192.png" alt="Flow Port" className="w-11 h-11 rounded-2xl border border-emerald-400/30" />
                <div>
                  <h3 className="text-sm font-bold text-white">Pasang di iPhone / iPad</h3>
                  <p className="text-[11px] text-emerald-300">Safari Home Screen App</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1.5 rounded-xl bg-white/5 text-white/60 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs text-white/85 bg-black/30 p-4 rounded-2xl border border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                  <Share size={14} />
                </div>
                <p>
                  1. Ketuk tombol <b>Share (Bagikan)</b> di bagian bawah browser Safari.
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0">
                  <PlusSquare size={14} />
                </div>
                <p>
                  2. Geser ke bawah lalu pilih <b>Add to Home Screen (Tambah ke Layar Utama)</b>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-3 rounded-xl bg-emerald-500 text-emerald-950 text-xs font-bold uppercase tracking-wider"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
};
