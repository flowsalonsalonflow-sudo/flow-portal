import React, { useState, useEffect, useRef } from 'react';
import { Page } from '../App';
import { User, canAccessHRHub, canAccessRadar } from '../types';
import { QuoteIcon } from '../components/Icons';
import { Radar as RadarIcon } from 'lucide-react';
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
  const [previewQuoteUrl, setPreviewQuoteUrl] = useState<string | null>(null);
  const [previewQuoteBlob, setPreviewQuoteBlob] = useState<Blob | null>(null);

  const quoteRef = useRef<HTMLDivElement>(null);

  const [bgBase64, setBgBase64] = useState<string | null>(null);
  const [bgBlurredBase64, setBgBlurredBase64] = useState<string | null>(null);
  const [logoBase64, setLogoBase64] = useState<string | null>(null);

  /* ==========================
     LOAD ASSETS (Same-Origin Local + Proxy Fallback)
  ========================== */
  const fetchCandidatesAsDataUrl = async (candidates: string[]): Promise<string | null> => {
    for (const candidate of candidates) {
      if (!candidate) continue;
      if (candidate.startsWith('data:image')) return candidate;
      try {
        const res = await fetch(candidate, candidate.startsWith('http') ? { mode: 'cors' } : undefined);
        if (!res.ok) continue;
        const contentType = res.headers.get('content-type') || '';
        if (contentType.includes('text/html') || contentType.includes('application/json')) continue;
        const blob = await res.blob();
        if (!blob || blob.size < 200) continue;
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (dataUrl && dataUrl.startsWith('data:image')) return dataUrl;
      } catch (_) {}
    }
    return null;
  };

  const getBgCandidates = (customBg?: string) => {
    const raw = (customBg || './background/boat-1.jpg').trim();
    const fileMatch = raw.match(/\/background\/([^/?#]+)$/i);
    if (fileMatch) {
      const fileName = fileMatch[1];
      return [
        `./background/${fileName}`,
        `/absen/background/${fileName}`,
        `/background/${fileName}`,
        './quote-bg.jpg',
        '/absen/quote-bg.jpg'
      ];
    }
    if (raw.startsWith('./') || raw.startsWith('/')) {
      return [raw, './background/boat-1.jpg', './quote-bg.jpg'];
    }
    return [
      `./api/proxy-image?url=${encodeURIComponent(raw)}`,
      `/absen/api/proxy-image?url=${encodeURIComponent(raw)}`,
      `/api/proxy-image?url=${encodeURIComponent(raw)}`,
      './background/boat-1.jpg',
      './quote-bg.jpg'
    ];
  };

  const getLogoCandidates = () => {
    return [
      './icons/logo.png',
      '/absen/icons/logo.png',
      '/icons/logo.png',
      './quote-logo.png',
      '/absen/quote-logo.png',
      '/quote-logo.png'
    ];
  };

  useEffect(() => {
    let isMounted = true;
    const loadAssets = async () => {
      const bgData = await fetchCandidatesAsDataUrl(getBgCandidates(bgUrl));
      if (isMounted && bgData) {
        setBgBase64(bgData);
        setBgBlurredBase64(bgData);
      }

      const logoData = await fetchCandidatesAsDataUrl(getLogoCandidates());
      if (isMounted && logoData) {
        setLogoBase64(logoData);
      }
    };

    loadAssets();
    return () => {
      isMounted = false;
    };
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
  const drawQuoteIconOnCanvas = (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    color: string,
    alpha = 1
  ) => {
    ctx.save();
    ctx.translate(x, y);
    const scale = size / 24;
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.globalAlpha = alpha;
    const p = new Path2D(
      'M14.017 21L14.017 18C14.017 16.8954 14.9124 16 16.017 16H19.017C19.5693 16 20.017 15.5523 20.017 15V9C20.017 8.44772 19.5693 8 19.017 8H15.017C14.4647 8 14.017 8.44772 14.017 9V11C14.017 11.5523 13.5693 12 13.017 12H12.017V5H22.017V15C22.017 18.3137 19.3307 21 16.017 21H14.017ZM5.0166 21L5.0166 18C5.0166 16.8954 5.91203 16 7.0166 16H10.0166C10.5689 16 11.0166 15.5523 11.0166 15V9C11.0166 8.44772 10.5689 8 10.0166 8H6.0166C5.46432 8 5.0166 8.44772 5.0166 9V11C5.0166 11.5523 4.56889 12 4.0166 12H3.0166V5H13.0166V15C13.0166 18.3137 10.3303 21 7.0166 21H5.0166Z'
    );
    ctx.fill(p);
    ctx.restore();
  };

  const renderQuoteToCanvas = async (): Promise<{ dataUrl: string; blob: Blob | null }> => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d')!;

    const loadImg = (src: string): Promise<HTMLImageElement | null> =>
      new Promise((resolve) => {
        if (!src) return resolve(null);
        const img = new Image();
        // Jangan pasang crossOrigin pada data: URL karena Safari WebKit bisa gagal decode
        if (/^https?:\/\//i.test(src)) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            resolve(img);
          } else {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = src;
      });

    const loadFirstValidImage = async (sources: (string | null | undefined)[]): Promise<HTMLImageElement | null> => {
      for (const s of sources) {
        if (!s) continue;
        const img = await loadImg(s);
        if (img) return img;
      }
      return null;
    };

    // Pastikan data URL sudah tersedia bahkan jika tombol diklik sesaat setelah halaman dibuka
    let activeBgData = bgBase64;
    if (!activeBgData) {
      activeBgData = await fetchCandidatesAsDataUrl(getBgCandidates(bgUrl));
      if (activeBgData) {
        setBgBase64(activeBgData);
        setBgBlurredBase64(activeBgData);
      }
    }

    let activeLogoData = logoBase64;
    if (!activeLogoData) {
      activeLogoData = await fetchCandidatesAsDataUrl(getLogoCandidates());
      if (activeLogoData) {
        setLogoBase64(activeLogoData);
      }
    }

    // 1. Background image (or deep emerald ocean fallback)
    const grad = ctx.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, '#04221d');
    grad.addColorStop(0.5, '#07362e');
    grad.addColorStop(1, '#031714');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    const bgImg = await loadFirstValidImage([
      activeBgData,
      ...getBgCandidates(bgUrl)
    ]);

    if (bgImg) {
      const scale = Math.max(1080 / bgImg.naturalWidth, 1920 / bgImg.naturalHeight);
      const w = bgImg.naturalWidth * scale;
      const h = bgImg.naturalHeight * scale;
      ctx.drawImage(bgImg, (1080 - w) / 2, (1920 - h) / 2, w, h);
    }

    // 2. Dark overlay for legibility
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, 1080, 1920);

    // 3. Header: QUOTE OF THE DAY + line + dots
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText('QUOTE OF THE DAY', 220, 200);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(495, 192);
    ctx.lineTo(815, 192);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(840, 192, 5, 0, Math.PI * 2);
    ctx.arc(860, 192, 5, 0, Math.PI * 2);
    ctx.fill();

    // 4. Wrap Quote Text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic 600 44px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    const maxWidth = 640;
    const lineHeight = 70;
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

    const totalBlockHeight = lines.length * lineHeight + 265;
    let startY = Math.max(420, Math.min(820, 920 - totalBlockHeight / 2));

    // Watermark Quote Icon di belakang teks quote
    drawQuoteIconOnCanvas(ctx, 460, startY - 170, 420, '#ffffff', 0.06);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 4;
    for (const line of lines) {
      ctx.fillText(line, 220, startY);
      startY += lineHeight;
    }
    ctx.restore();

    // 5. Middle Divider line
    const dividerY = startY + 45;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(220, dividerY);
    ctx.lineTo(860, dividerY);
    ctx.stroke();

    // 6. Author Badge + Name & Role
    const badgeX = 220;
    const badgeY = dividerY + 65;
    const badgeSize = 85;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeSize, badgeSize, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.stroke();
    ctx.restore();

    drawQuoteIconOnCanvas(ctx, badgeX + 22, badgeY + 22, 40, '#34d399', 1);

    const authorTextX = badgeX + badgeSize + 36;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText(quoteName || 'Flow Salon', authorTextX, badgeY + 38);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = '900 18px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    const roleUpper = String(quoteRole || '').toUpperCase().split('').join(' ');
    ctx.fillText(roleUpper, authorTextX, badgeY + 72);

    // 7. Footer: coordinates + line + logo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.font = '500 24px "Futura PT", "Jost", system-ui, -apple-system, sans-serif';
    ctx.fillText(`8° 41' 43" S, 115° 11' 36" E`, 220, 1740);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(525, 1732);
    ctx.lineTo(745, 1732);
    ctx.stroke();

    const logoImg = await loadFirstValidImage([
      activeLogoData,
      ...getLogoCandidates()
    ]);
    if (logoImg) {
      const lw = 90;
      const lh = (logoImg.naturalHeight / logoImg.naturalWidth) * lw;
      ctx.drawImage(logoImg, 770, 1732 - lh / 2, lw, lh);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    return { dataUrl, blob };
  };

  const triggerBlobOrDataDownload = (blob: Blob | null, dataUrl: string) => {
    const fileName = `flow-quote-${Date.now()}.jpg`;
    if (blob && typeof URL !== 'undefined' && URL.createObjectURL) {
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
    } else {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  const handleShareOrSaveMobile = async () => {
    if (!previewQuoteBlob && !previewQuoteUrl) return;
    try {
      if (previewQuoteBlob && typeof navigator !== 'undefined' && navigator.share) {
        const file = new File([previewQuoteBlob], `flow-quote-${Date.now()}.jpg`, { type: 'image/jpeg' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Quote of the Day — Flow Salon'
          });
          return;
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
    if (previewQuoteUrl) {
      triggerBlobOrDataDownload(previewQuoteBlob, previewQuoteUrl);
    }
  };

  const handleDownload = async () => {
    if (isDownloading || !quoteText) return;

    try {
      setIsDownloading(true);
      let dataUrl = '';
      let blob: Blob | null = null;

      try {
        const res = await renderQuoteToCanvas();
        dataUrl = res.dataUrl;
        blob = res.blob;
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

      setPreviewQuoteUrl(dataUrl);
      setPreviewQuoteBlob(blob);

      // Di Mac / PC / Android browser biasa, langsung unduh file JPG secara otomatis
      const isIOS =
        typeof navigator !== 'undefined' &&
        (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

      if (!isIOS) {
        triggerBlobOrDataDownload(blob, dataUrl);
      }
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
      image: './icons/company.png'
    },
    {
      label: 'Absen',
      page: Page.Attendance,
      image: './icons/absen.png'
    },
    {
      label: 'Gaji',
      page: Page.Salary,
      image: './icons/gaji.png'
    },
    {
      label: 'Tugas',
      page: Page.Checklist,
      image: './icons/tugas.png'
    },
    {
      label: 'SOP',
      page: Page.Knowledge,
      image: './icons/sop.png'
    },
    {
      label: 'Tips',
      page: Page.Tips,
      image: './icons/tips.png'
    },
    ...(canAccessRadar(user)
      ? [
          {
            label: 'Radar',
            page: Page.Radar,
            image: '',
            isRadar: true
          }
        ]
      : []),
    ...(canAccessHRHub(user)
      ? [
          {
            label: 'HR Hub',
            page: Page.HRHub,
            image: './icons/gaji.png'
          }
        ]
      : []),
    {
      label: 'Setting',
      page: Page.Settings,
      image: './icons/setting.png'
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
              <div className="ios-icon-frame shadow-2xl flex items-center justify-center">
                {(item as any).isRadar ? (
                  <div className="w-full h-full rounded-[22px] bg-gradient-to-br from-emerald-500/30 via-teal-600/25 to-slate-900/80 border border-emerald-400/30 flex items-center justify-center">
                    <RadarIcon className="w-8 h-8 text-emerald-300" strokeWidth={1.8} />
                  </div>
                ) : (
                  <img
                    src={item.image}
                    className="w-full h-full object-contain"
                  />
                )}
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

      {/* PREVIEW & MOBILE SHARE/SAVE MODAL (iPhone, Android, Mac) */}
      {previewQuoteUrl && (
        <div
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPreviewQuoteUrl(null)}
        >
          <div
            className="glass-card p-5 !rounded-3xl max-w-sm w-full bg-[#041f1a]/95 border border-emerald-500/30 shadow-2xl space-y-4 flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between">
              <p className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                Hasil Quote Siap Disimpan
              </p>
              <button
                type="button"
                onClick={() => setPreviewQuoteUrl(null)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/70 hover:text-white text-xs font-bold"
              >
                Tutup ✕
              </button>
            </div>

            <div className="w-full max-h-[60vh] overflow-hidden rounded-2xl border border-white/15 bg-black flex items-center justify-center shadow-xl">
              <img
                src={previewQuoteUrl}
                alt="Flow Quote of the Day"
                className="max-h-[60vh] w-auto object-contain select-auto"
              />
            </div>

            <p className="text-[11px] text-white/70 text-center leading-relaxed">
              <b>iPhone / Android:</b> Klik tombol <b>Simpan / Bagikan</b> di bawah (atau tekan &amp; tahan gambar lalu pilih <b>Simpan ke Foto</b>).
            </p>

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleShareOrSaveMobile}
                className="py-3 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] font-black text-xs flex items-center justify-center gap-1.5 shadow-lg active:scale-95 transition-all"
              >
                <span>Simpan / Bagikan</span>
              </button>
              <button
                type="button"
                onClick={() => triggerBlobOrDataDownload(previewQuoteBlob, previewQuoteUrl)}
                className="py-3 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
              >
                <span>Unduh File JPG</span>
              </button>
            </div>
          </div>
        </div>
      )}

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