import React, { useState, useEffect, useRef } from 'react';
import { Page } from '../App';
import { User, canAccessHRHub } from '../types';
import { QuoteIcon } from '../components/Icons';
import * as htmlToImage from 'html-to-image';

interface DashboardProps {
  user: User;
  onNavigate: (p: Page) => void;
  pesanManager?: any;
  bgUrl?: string;
  onToggleFocus?: (isFocus: boolean) => void;
  isDataLoaded?: boolean;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  isOfflineFallback?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  onNavigate,
  pesanManager: allQuotesRaw,
  bgUrl,
  onToggleFocus,
  isDataLoaded = true,
  isLoading = false,
  error = null,
  onRetry,
  isOfflineFallback = false
}) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const quoteRef = useRef<HTMLDivElement>(null);

  const [bgBase64, setBgBase64] = useState<string | null>(null);
  const [bgBlurredBase64, setBgBlurredBase64] = useState<string | null>(null);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);

  const isAssetsReady =
    !!(bgBase64 && bgBlurredBase64 && logoBase64);

  /* ==========================
     LOAD ASSETS
  ========================== */
  useEffect(() => {
    const loadAssets = async () => {
      const targetBg = bgUrl || 'https://flowsalon.id/background/boat-1.jpg';

      const fetchImageAsDataUrl = async (rawUrl: string, outputType = 'jpg'): Promise<string | null> => {
        const candidates = [
          `https://wsrv.nl/?url=${encodeURIComponent(rawUrl)}&output=${outputType}&w=1080&q=85`,
          rawUrl
        ];
        for (const candidate of candidates) {
          try {
            const res = await fetch(candidate, { mode: 'cors' });
            if (!res.ok) continue;
            const blob = await res.blob();
            const dataUrl = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            if (dataUrl) return dataUrl;
          } catch (_) {}
        }
        return null;
      };

      const bgData = await fetchImageAsDataUrl(targetBg, 'jpg');
      if (bgData) {
        setBgBase64(bgData);
        setBgBlurredBase64(bgData);
      }

      const logoData = await fetchImageAsDataUrl('https://flowsalon.id/absenku/logo.png', 'png');
      if (logoData) {
        setLogoBase64(logoData);
      }
    };

    loadAssets();
  }, [bgUrl]);

  /* ==========================
     QUOTE
  ========================== */
  let allQuotes: any[] = [];

  if (
    Array.isArray(
      allQuotesRaw
    ) &&
    allQuotesRaw.length > 0
  ) {
    allQuotes =
      allQuotesRaw;
  } else if (
    allQuotesRaw &&
    typeof allQuotesRaw ===
      'object'
  ) {
    allQuotes = [
      allQuotesRaw
    ];
  }

  const currentQuote =
    allQuotes[0];

  const quoteText =
    currentQuote?.pesan ||
    currentQuote?.Pesan ||
    currentQuote?.quote ||
    currentQuote?._colA ||
    '';

  const quoteName =
    currentQuote?.nama ||
    currentQuote?.Nama ||
    '';

  const quoteRole =
    currentQuote?.jabatan ||
    currentQuote?.Jabatan ||
    '';

  /* ==========================
     DOWNLOAD (Direct Canvas Story Generator 1080x1920)
  ========================== */
  const renderQuoteToCanvasDataUrl = async (): Promise<string> => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;

    // 1. Background image or gradient fallback
    const loadImg = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 1080, 1920);

    if (bgBase64) {
      const bgImg = await loadImg(bgBase64);
      if (bgImg) {
        const scale = Math.max(1080 / bgImg.width, 1920 / bgImg.height);
        const w = bgImg.width * scale;
        const h = bgImg.height * scale;
        ctx.drawImage(bgImg, (1080 - w) / 2, (1920 - h) / 2, w, h);
      }
    }

    // 2. Dark overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.fillRect(0, 0, 1080, 1920);

    // 3. Header: QUOTE OF THE DAY + line + dots
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText('QUOTE OF THE DAY', 160, 200);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(445, 192);
    ctx.lineTo(880, 192);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(900, 192, 5, 0, Math.PI * 2);
    ctx.arc(920, 192, 5, 0, Math.PI * 2);
    ctx.fill();

    // 4. Wrap Quote Text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 600 42px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    const maxWidth = 760;
    const lineHeight = 68;
    const paragraphs = String(quoteText || '').split('\n');
    const lines: string[] = [];

    for (const para of paragraphs) {
      const words = para.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        lines.push('');
        continue;
      }
      let currentLine = words[0];
      for (let i = 1; i < words.length; i++) {
        const testLine = currentLine + ' ' + words[i];
        if (ctx.measureText(testLine).width > maxWidth) {
          lines.push(currentLine);
          currentLine = words[i];
        } else {
          currentLine = testLine;
        }
      }
      lines.push(currentLine);
    }

    const totalTextHeight = lines.length * lineHeight;
    let startY = Math.max(380, Math.min(820, 880 - totalTextHeight / 2));

    for (const line of lines) {
      ctx.fillText(line, 160, startY);
      startY += lineHeight;
    }

    // 5. Divider line
    const dividerY = startY + 50;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(160, dividerY);
    ctx.lineTo(920, dividerY);
    ctx.stroke();

    // 6. Author Name & Role
    const authorY = dividerY + 85;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText(quoteName || 'Flow Salon', 160, authorY);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText(String(quoteRole || '').toUpperCase(), 160, authorY + 40);

    // 7. Footer: coordinates + line + logo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '500 22px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText(`8° 41' 43" S, 115° 11' 36" E`, 160, 1740);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.beginPath();
    ctx.moveTo(470, 1732);
    ctx.lineTo(810, 1732);
    ctx.stroke();

    if (logoBase64) {
      const logoImg = await loadImg(logoBase64);
      if (logoImg) {
        const lw = 95;
        const lh = (logoImg.height / logoImg.width) * lw;
        ctx.drawImage(logoImg, 830, 1732 - lh / 2, lw, lh);
      }
    }

    return canvas.toDataURL('image/jpeg', 0.92);
  };

  const handleDownload = async () => {
    if (isDownloading || !quoteText) return;

    try {
      setIsDownloading(true);
      let dataUrl = '';

      // Prioritaskan Direct HTML5 Canvas agar 100% cepat dan bebas bug Safari/Chrome clone node
      try {
        dataUrl = await renderQuoteToCanvasDataUrl();
      } catch (_) {}

      if (!dataUrl && quoteRef.current) {
        dataUrl = await htmlToImage.toJpeg(quoteRef.current, {
          cacheBust: true,
          pixelRatio: 1.5,
          quality: 0.9,
          backgroundColor: '#000000',
          width: 1080,
          height: 1920,
          style: {
            transform: 'scale(1)',
            opacity: '1',
            visibility: 'visible',
          },
        });
      }

      if (!dataUrl) throw new Error('Gagal membuat gambar quote');

      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `flow-quote-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (e) {
      alert('Gagal mengunduh gambar quote. Silakan coba lagi.');
    } finally {
      setIsDownloading(false);
    }
  };

  const menuItems = [
    {
      label: 'Company',
      page: Page.Company,
      image: 'https://flowsalon.id/absenku/company.png'
    },
    {
      label:
        'Absen',
      page:
        Page.Attendance,
      image:
        'https://flowsalon.id/absenku/absen.png'
    },
    {
      label:
        'Gaji',
      page:
        Page.Salary,
      image:
        'https://flowsalon.id/absenku/gaji.png'
    },
    {
      label:
        'Tugas',
      page:
        Page.Checklist,
      image:
        'https://flowsalon.id/absenku/tugas.png'
    },
    {
      label:
        'SOP',
      page:
        Page.Knowledge,
      image:
        'https://flowsalon.id/absenku/sop.png'
    },
    {
      label:
        'Tips',
      page:
        Page.Tips,
      image:
        'https://flowsalon.id/absenku/tips.png'
    },
    ...(canAccessHRHub(user)
      ? [
          {
            label: 'HR Hub',
            page: Page.HRHub,
            image: 'https://flowsalon.id/absenku/gaji.png'
          }
        ]
      : []),
    {
      label:
        'Setting',
      page:
        Page.Settings,
      image:
        'https://flowsalon.id/absenku/setting.png'
    }
  ];

  return (
    <div className="w-full max-w-md mx-auto flex flex-col space-y-10 pb-32">

      {/* HEADER */}
      <header className="flex justify-between items-start px-2 pt-4">
        <div>
          <h2 className="text-3xl text-white font-medium">
            Halo, {user.nama.split(' ')[0]}
          </h2>

          <p className="text-emerald-400 text-sm mt-2">
            {user.jabatan}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {isLoading && (
            <div className="flex items-center gap-2">
              <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-[10px] text-white/50 font-medium uppercase tracking-widest">Syncing</span>
            </div>
          )}
          {isOfflineFallback && (
            <div className="flex items-center gap-1.5 bg-amber-400/10 border border-amber-400/20 px-2.5 py-1 rounded-full text-[9px] text-amber-300 font-bold uppercase tracking-wider shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
              Mode Cache
            </div>
          )}
        </div>
      </header>

      {error && !isDataLoaded && (
        <div className="mx-2 p-6 glass-card !rounded-3xl border-red-500/30 bg-red-500/10 text-center space-y-4">
          <div className="w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center mx-auto">
             <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
             </svg>
          </div>
          <p className="text-xs text-red-200/80 font-medium">{error}</p>
          <button 
            onClick={onRetry}
            className="px-6 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-200 text-[10px] uppercase font-black tracking-[0.2em] rounded-full border border-red-500/30 transition-all active:scale-95"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* MENU */}
      <div className="grid grid-cols-3 gap-y-10 gap-x-4 px-2 justify-items-center">
        {menuItems.map(
          (item, i) => (
            <button
              key={i}
              onClick={() =>
                onNavigate(
                  item.page
                )
              }
              className="flex flex-col items-center gap-3 active:scale-95"
            >
              <div className="ios-icon-frame shadow-2xl">
                <img
                  src={item.image}
                  className="w-full h-full object-contain"
                />
              </div>

              <span className="text-xs text-white/70">
                {
                  item.label
                }
              </span>
            </button>
          )
        )}
      </div>

      {/* QUOTE CARD */}
      {quoteText && (
        <section className="glass-card p-8 rounded-[2.5rem] relative overflow-hidden shadow-2xl">

          <div className="absolute -right-6 -top-6 opacity-[0.05] text-white">
            <QuoteIcon size={180} />
          </div>

          <div className="relative z-10">

            <p className="text-xs uppercase tracking-widest italic text-white/60">
              Quote of the day
            </p>

            <p className="text-lg text-white italic leading-relaxed mt-4 whitespace-pre-wrap">
              {quoteText}
            </p>

            <div className="pt-6 mt-6 border-t border-white/10 flex gap-3 items-center">

              <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center text-emerald-400">
                <QuoteIcon size={16} />
              </div>

              <div>
                <p className="text-sm text-white font-medium">
                  {quoteName}
                </p>

                <p className="text-xs text-emerald-400 uppercase mt-1">
                  {quoteRole}
                </p>
              </div>

            </div>

          </div>

        </section>
      )}

      {/* BUTTON */}
      <div className="flex justify-center">

        <button
          onClick={handleDownload}
          disabled={
            isDownloading ||
            !quoteText
          }
          className="flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-widest bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md shadow-lg active:scale-95 transition-all"
        >

          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#34d399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>

          <span className="text-emerald-400">
            {isDownloading
              ? 'MEMPROSES...'
              : 'DOWNLOAD QUOTE'}
          </span>

        </button>

      </div>

      {/* EXPORT NODE (1080x1920 Vertical Portrait) */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '0px',
          height: '0px',
          overflow: 'hidden',
          pointerEvents: 'none',
          zIndex: -100,
          opacity: 0.01
        }}
      >
        <div
          ref={quoteRef}
          style={{
            width: '1080px',
            height: '1920px',
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: '#000'
          }}
        >
          {/* Main Background (Sharp) */}
          {bgBase64 && (
            <img
              src={bgBase64}
              alt=""
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '1080px',
                height: '1920px',
                objectFit: 'cover',
                objectPosition: 'center',
                opacity: 1
              }}
            />
          )}

          {/* Dark Overlay for legibility */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '1080px',
              height: '1920px',
              backgroundColor: 'rgba(0, 0, 0, 0.45)',
              zIndex: 5
            }}
          />

          {/* MAIN CONTENT CONTAINER */}
          <div
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              zIndex: 10,
              fontFamily: 'system-ui, -apple-system, sans-serif'
            }}
          >
            {/* HEADER: QUOTE OF THE DAY + LINE + DOTS */}
            <div
              style={{
                position: 'absolute',
                top: '180px',
                left: '220px',
                right: '220px',
                display: 'flex',
                alignItems: 'center',
                gap: '40px'
              }}
            >
              <span style={{ 
                color: '#fff', 
                fontSize: '24px', 
                fontWeight: 900, 
                letterSpacing: '0.05em',
                textTransform: 'uppercase'
              }}>
                QUOTE OF THE DAY
              </span>
              <div style={{ flex: 1, height: '2px', background: 'rgba(255,255,255,0.3)' }} />
              <div style={{ display: 'flex', gap: '10px' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#fff' }} />
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#fff' }} />
              </div>
            </div>

            {/* MAIN CONTENT: QUOTE TEXT */}
            <div
              style={{
                position: 'absolute',
                left: '220px',
                right: '220px',
                top: '48%', // Golden ratio centered
                transform: 'translateY(-50%)',
                textAlign: 'left'
              }}
            >
              {/* Background Watermark Icon */}
              <div style={{ position: 'absolute', right: '0', top: '-110px', opacity: 0.06, color: '#fff', pointerEvents: 'none' }}>
                <QuoteIcon size={420} />
              </div>

              <p 
                style={{ 
                  fontSize: '44px', 
                  lineHeight: '1.6', 
                  fontStyle: 'italic',
                  color: '#fff',
                  fontWeight: 600,
                  whiteSpace: 'pre-wrap',
                  marginBottom: '100px',
                  textShadow: '0 4px 20px rgba(0,0,0,0.3)'
                }}
              >
                {quoteText}
              </p>

              {/* Middle Line */}
              <div style={{ width: '100%', height: '2px', background: 'rgba(255,255,255,0.25)', marginBottom: '80px' }} />

              {/* Author Info */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '40px' }}>
                <div 
                  style={{ 
                    width: '85px', 
                    height: '85px', 
                    borderRadius: '24px', 
                    background: 'rgba(255,255,255,0.12)', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    color: '#34d399',
                    border: '2px solid rgba(255,255,255,0.15)',
                    backdropFilter: 'blur(10px)'
                  }}
                >
                  <QuoteIcon size={40} />
                </div>
                <div>
                  <p style={{ fontSize: '34px', fontWeight: 900, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>
                    {quoteName}
                  </p>
                  <p style={{ fontSize: '18px', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 900, marginTop: '12px', letterSpacing: '0.25em' }}>
                    {quoteRole}
                  </p>
                </div>
              </div>
            </div>

            {/* FOOTER: COORDINATES + LINE + LOGO */}
            <div
              style={{
                position: 'absolute',
                bottom: '180px',
                left: '220px',
                right: '220px',
                display: 'flex',
                alignItems: 'center',
                gap: '40px'
              }}
            >
              <span style={{ 
                color: '#fff', 
                fontSize: '24px', 
                fontWeight: 500, 
                letterSpacing: 'normal',
                opacity: 0.9
              }}>
                8° 41' 43" S, 115° 11' 36" E
              </span>
              <div style={{ flex: 1, height: '2px', background: 'rgba(255,255,255,0.3)' }} />
              {logoBase64 && (
                <img
                  src={logoBase64}
                  style={{
                    width: '90px',
                    height: 'auto',
                    filter: 'brightness(300%) contrast(150%)'
                  }}
                />
              )}
                        </div>
          </div>
        </div>
      </div>

    </div>
  );
};