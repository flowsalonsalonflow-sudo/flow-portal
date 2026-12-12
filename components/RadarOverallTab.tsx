import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  Sparkles,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Gift,
  CalendarClock,
  MessageCircle,
  ArrowRight,
  Users,
  Award,
  TrendingUp
} from 'lucide-react';

export interface RadarAiInsight {
  headline: string;
  healthStatus: string;
  whatIsHappening: string[];
  risks: string[];
  actionPlan: string[];
  generatedAt: string;
  periode?: string;
  branch?: string;
}

interface RadarOverallTabProps {
  radarData: any;
  kpis: any;
  teamAnalytics: any;
  effectivePayrollOmset: number;
  effectivePayrollRasio: number;
  effectivePayrollGaji: number;
  payrollModeLabel: string;
  trendConfig: {
    title: string;
    subtitle: string;
    data: any[];
    xKey: string;
    canToggleDailyWeekly: boolean;
    canToggleWeeklyMonthly: boolean;
    mode: 'hourly' | 'daily' | 'weekly' | 'monthly';
    onChangeMode: (m: 'hourly' | 'daily' | 'weekly' | 'monthly') => void;
  };
  aiInsight: RadarAiInsight | null;
  aiLoading: boolean;
  aiError: string | null;
  onRefreshAi: (force: boolean) => void;
  onNavigateTab: (tab: any, customerSubTab?: any) => void;
  fmtRp: (val: number) => string;
  fmtShortRp: (val: number) => string;
  fmtDateShort: (iso: string) => string;
  buildBirthdayWaLink: (waPhone: string, nama: string, branch: string, isToday: boolean) => string;
  buildTreatmentWaLink: (waPhone: string, nama: string, treatment: string, branch: string, daysSince: number) => string;
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const MIX_COLORS = ['#10b981', '#38bdf8', '#a78bfa'];
const CUST_COLORS = ['#10b981', '#64748b'];

export const RadarOverallTab: React.FC<RadarOverallTabProps> = ({
  radarData,
  kpis,
  teamAnalytics,
  effectivePayrollOmset,
  effectivePayrollRasio,
  effectivePayrollGaji,
  payrollModeLabel,
  trendConfig,
  aiInsight,
  aiLoading,
  aiError,
  onRefreshAi,
  onNavigateTab,
  fmtRp,
  fmtShortRp,
  fmtDateShort,
  buildBirthdayWaLink,
  buildTreatmentWaLink
}) => {
  // Hitung Skor Kesehatan Bisnis 0–100 secara transparan dari metrik nyata
  const gajiScore =
    effectivePayrollOmset > 0
      ? effectivePayrollRasio <= 35
        ? 30
        : effectivePayrollRasio <= 45
        ? 22
        : effectivePayrollRasio <= 55
        ? 14
        : 6
      : 18;
  const repeatScore = Math.min(25, Math.round(((Number(kpis.repeatRate) || 0) / 60) * 25));
  const voidScore =
    (Number(kpis.voidRate) || 0) <= 1
      ? 20
      : (Number(kpis.voidRate) || 0) <= 2.5
      ? 14
      : (Number(kpis.voidRate) || 0) <= 5
      ? 8
      : 3;
  const prodSharePct =
    (Number(kpis.totalOmset) || 0) > 0
      ? ((Number(kpis.omsetProduk) || 0) / Number(kpis.totalOmset)) * 100
      : 0;
  const mixScore = Math.min(10, Math.round((prodSharePct / 15) * 10));

  const rankedStaff = Array.isArray(teamAnalytics?.ranked) ? teamAnalytics.ranked : [];
  const bintangCount = rankedStaff.filter((s: any) => s.tier === 'Bintang').length;
  const solidCount = rankedStaff.filter((s: any) => s.tier === 'Solid').length;
  const evaluasiCount = rankedStaff.filter((s: any) => s.tier === 'Evaluasi').length;
  const totalRanked = rankedStaff.length;
  const teamHealthyRatio = totalRanked > 0 ? (bintangCount + solidCount) / totalRanked : 0.7;
  const teamScore = Math.round(teamHealthyRatio * 15);

  const hasData = (Number(kpis.totalOmset) || 0) > 0 || (Number(kpis.totalTransaksi) || 0) > 0;
  const healthScore = hasData ? Math.min(100, Math.max(0, gajiScore + repeatScore + voidScore + mixScore + teamScore)) : 0;
  const healthLabel =
    !hasData ? 'Menunggu Data' : healthScore >= 78 ? 'Bisnis Sehat' : healthScore >= 58 ? 'Perlu Optimasi' : 'Waspada';
  const healthColor =
    !hasData ? '#64748b' : healthScore >= 78 ? '#10b981' : healthScore >= 58 ? '#f59e0b' : '#f43f5e';

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - healthScore / 100);

  // Komposisi Omset Donut
  const mixData = [
    { name: 'Jasa', value: Math.max(0, Number(kpis.omsetLayanan) || 0) },
    { name: 'Produk', value: Math.max(0, Number(kpis.omsetProduk) || 0) },
    { name: 'Paket', value: Math.max(0, Number(kpis.omsetPaket) || 0) }
  ].filter((d) => d.value > 0);

  // Pelanggan Baru vs Repeat Donut
  const custPieData = [
    { name: 'Repeat', value: Math.max(0, Number(kpis.customerRepeatCount) || 0) },
    { name: 'Baru', value: Math.max(0, Number(kpis.customerBaruCount) || 0) }
  ].filter((d) => d.value > 0);

  // Top 6 Karyawan untuk Horizontal BarChart
  const topStaffChart = rankedStaff.slice(0, 6).map((s: any) => ({
    nama: String(s.nama || '').split(' ').slice(0, 2).join(' '),
    fullNama: s.nama,
    score: s.score,
    omset: s.totalOmset,
    tier: s.tier
  }));

  // Top 5 Layanan & Top 5 Produk (dipisah tegas)
  const topLayanan = (radarData?.menuPerformance?.layanan?.topByOmset || []).slice(0, 5);
  const topProduk = (radarData?.menuPerformance?.produk?.topByOmset || []).slice(0, 5);
  const maxLayananOmset = topLayanan[0]?.omset || 1;
  const maxProdukOmset = topProduk[0]?.omset || 1;

  // Pelanggan Funnel & Aksi Cepat
  const cr = radarData?.customerRadar || {};
  const br = radarData?.birthdayRadar || {};
  const birthdaysToday = Array.isArray(br.today) ? br.today : [];
  const birthdaysUpcoming7d = Array.isArray(br.upcoming7d) ? br.upcoming7d : [];
  const treatmentFollowUps = Array.isArray(cr.treatmentFollowUp) ? cr.treatmentFollowUp : [];
  const alertBirthdayCount = birthdaysToday.length + birthdaysUpcoming7d.length;

  const funnelRows = [
    { label: 'VIP Loyal (≥2x)', count: Number(cr.vipCount || 0), color: 'bg-emerald-400', seg: 'vip' },
    { label: 'Waktunya Treatment', count: Number(cr.treatmentFollowUpCount || 0), color: 'bg-sky-400', seg: 'followup' },
    { label: 'Mulai Dingin', count: Number(cr.coolingCount || 0), color: 'bg-amber-400', seg: 'cooling' },
    { label: 'Risiko Hilang', count: Number(cr.churnCount || 0), color: 'bg-rose-400', seg: 'churn' }
  ];
  const maxFunnel = Math.max(1, ...funnelRows.map((r) => r.count));

  const formatTrendTick = (val: string) => {
    if (trendConfig.mode === 'daily') return fmtDateShort(val);
    return val;
  };

  return (
    <div className="space-y-4">
      {/* ==================== ROW 1: EXECUTIVE HEALTH + 4 KPI STRIP ==================== */}
      <section className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center gap-6">
          {/* Health Score Ring */}
          <div className="flex items-center gap-4 lg:pr-6 lg:border-r lg:border-white/10 shrink-0">
            <div className="relative w-24 h-24 shrink-0">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="8"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  fill="none"
                  stroke={healthColor}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-700"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold font-mono tabular-nums text-white leading-none">
                  {hasData ? healthScore : '—'}
                </span>
                <span className="text-[9px] uppercase tracking-wider text-white/45 mt-1">Skor</span>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] uppercase tracking-widest text-white/45 block">
                Kesehatan Bisnis
              </span>
              <p className="text-base font-semibold" style={{ color: healthColor }}>
                {healthLabel}
              </p>
              <p className="text-[11px] text-white/55 leading-snug max-w-[175px]">
                Rasio gaji · Repeat · Void · Produk · Tim
              </p>
            </div>
          </div>

          {/* 4 Core KPIs */}
          <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4 divide-y sm:divide-y-0">
            <div className="space-y-1 pt-2 sm:pt-0">
              <span className="text-[10px] uppercase tracking-wider text-white/45 block">Omset Real Salon</span>
              <p className="text-lg sm:text-xl font-semibold text-emerald-400 font-mono tabular-nums tracking-tight">
                {fmtRp(kpis.totalOmset)}
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums">
                {kpis.totalTransaksi.toLocaleString('id-ID')} trx · AOV {fmtShortRp(kpis.avgBasket)}
              </p>
            </div>

            <div className="space-y-1 pt-2 sm:pt-0 sm:border-l sm:border-white/10 sm:pl-4">
              <span className="text-[10px] uppercase tracking-wider text-white/45 block">Rasio Gaji / Omset</span>
              <p
                className={`text-lg sm:text-xl font-semibold font-mono tabular-nums tracking-tight ${
                  effectivePayrollRasio <= 35
                    ? 'text-emerald-400'
                    : effectivePayrollRasio <= 48
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {effectivePayrollOmset > 0 ? `${effectivePayrollRasio.toFixed(1)}%` : '—'}
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums truncate" title={payrollModeLabel}>
                Gaji {fmtShortRp(effectivePayrollGaji)} · Target ≤35%
              </p>
            </div>

            <div className="space-y-1 pt-2 sm:pt-0 md:border-l md:border-white/10 md:pl-4">
              <span className="text-[10px] uppercase tracking-wider text-white/45 block">Pelanggan Repeat</span>
              <p className="text-lg sm:text-xl font-semibold text-white font-mono tabular-nums tracking-tight">
                {kpis.repeatRate}%
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums">
                Repeat {kpis.customerRepeatCount} · Baru {kpis.customerBaruCount}
              </p>
            </div>

            <div className="space-y-1 pt-2 sm:pt-0 sm:border-l sm:border-white/10 sm:pl-4">
              <span className="text-[10px] uppercase tracking-wider text-white/45 block">Alert & Peluang</span>
              <div className="flex flex-col gap-1 text-[11px] font-mono tabular-nums">
                <button
                  type="button"
                  onClick={() => onNavigateTab('ringkasan')}
                  className={`text-left flex items-center justify-between hover:underline ${
                    kpis.voidCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  <span>Void</span>
                  <span>
                    {kpis.voidCount} ({fmtShortRp(kpis.voidTotal)})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pelanggan', 'birthday')}
                  className={`text-left flex items-center justify-between hover:underline ${
                    birthdaysToday.length > 0 ? 'text-amber-300 font-semibold' : 'text-white/70'
                  }`}
                >
                  <span>Ultah (7 hr)</span>
                  <span>{alertBirthdayCount} org</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pelanggan', 'followup')}
                  className="text-left flex items-center justify-between text-sky-300 hover:underline"
                >
                  <span>Follow-Up</span>
                  <span>{treatmentFollowUps.length} org</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== ROW 2: PANEL ANALISIS AI OWNER ==================== */}
      <section className="bg-[#041b16]/85 border border-emerald-400/20 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-semibold text-white">Analisis AI Owner</h2>
                {aiInsight?.healthStatus && (
                  <span
                    className={`text-[11px] font-medium ${
                      /sehat/i.test(aiInsight.healthStatus)
                        ? 'text-emerald-400'
                        : /waspada/i.test(aiInsight.healthStatus)
                        ? 'text-rose-400'
                        : 'text-amber-300'
                    }`}
                  >
                    · {aiInsight.healthStatus}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/60 mt-0.5">
                {aiInsight?.headline ||
                  'Ringkasan kondisi omset, rasio gaji, kebocoran void, performa tim & langkah aksi konkret periode ini.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={() => onRefreshAi(Boolean(aiInsight))}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 border border-emerald-400/35 text-emerald-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
            {aiLoading ? 'Menganalisa...' : aiInsight ? 'Analisa Ulang' : 'Analisa Sekarang'}
          </button>
        </div>

        {aiError && (
          <div className="text-xs text-amber-300/90 bg-amber-500/10 border border-amber-400/25 rounded-xl px-3.5 py-2.5">
            {aiError}
          </div>
        )}

        {aiLoading && !aiInsight && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/10">
            {[0, 1, 2].map((i) => (
              <div key={i} className="space-y-2">
                <div className="h-3 w-28 bg-white/10 rounded" />
                <div className="h-3 w-full bg-white/5 rounded" />
                <div className="h-3 w-5/6 bg-white/5 rounded" />
              </div>
            ))}
          </div>
        )}

        {aiInsight && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-white/10 text-xs">
            <div className="space-y-2">
              <h3 className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" />
                Apa yang Sedang Terjadi
              </h3>
              <ul className="space-y-1.5 text-white/80 leading-relaxed">
                {(aiInsight.whatIsHappening || []).map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-emerald-400 font-mono">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 md:border-l md:border-white/10 md:pl-5">
              <h3 className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Risiko & Perlu Diwaspadai
              </h3>
              <ul className="space-y-1.5 text-white/80 leading-relaxed">
                {(aiInsight.risks || []).map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-amber-400 font-mono">•</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 md:border-l md:border-white/10 md:pl-5">
              <h3 className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Aksi Prioritas Owner
              </h3>
              <ol className="space-y-1.5 text-white/85 leading-relaxed">
                {(aiInsight.actionPlan || []).map((line, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-sky-300 font-mono font-semibold">{i + 1}.</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </section>

      {/* ==================== ROW 3: ADAPTIVE TREND + REVENUE MIX DONUT ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">{trendConfig.title}</h3>
              <p className="text-[11px] text-white/50">{trendConfig.subtitle}</p>
            </div>
            {(trendConfig.canToggleDailyWeekly || trendConfig.canToggleWeeklyMonthly) && (
              <div className="flex items-center gap-1 bg-black/30 border border-white/10 rounded-lg p-0.5 text-[11px]">
                {trendConfig.canToggleDailyWeekly && (
                  <>
                    <button
                      type="button"
                      onClick={() => trendConfig.onChangeMode('daily')}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                        trendConfig.mode === 'daily'
                          ? 'bg-emerald-500/25 text-emerald-300 font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      Harian
                    </button>
                    <button
                      type="button"
                      onClick={() => trendConfig.onChangeMode('weekly')}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                        trendConfig.mode === 'weekly'
                          ? 'bg-emerald-500/25 text-emerald-300 font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      Mingguan
                    </button>
                  </>
                )}
                {trendConfig.canToggleWeeklyMonthly && (
                  <>
                    <button
                      type="button"
                      onClick={() => trendConfig.onChangeMode('weekly')}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                        trendConfig.mode === 'weekly'
                          ? 'bg-emerald-500/25 text-emerald-300 font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      Mingguan
                    </button>
                    <button
                      type="button"
                      onClick={() => trendConfig.onChangeMode('monthly')}
                      className={`px-2.5 py-1 rounded-md whitespace-nowrap transition-colors ${
                        trendConfig.mode === 'monthly'
                          ? 'bg-emerald-500/25 text-emerald-300 font-medium'
                          : 'text-white/55 hover:text-white'
                      }`}
                    >
                      Bulanan
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="h-60 w-full">
            {trendConfig.data.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendConfig.data} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="overallOmsetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey={trendConfig.xKey}
                    tickFormatter={formatTrendTick}
                    tick={{ fill: 'rgba(255,255,255,0.55)', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={fmtShortRp}
                    tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#031511',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                    labelFormatter={(v) =>
                      trendConfig.mode === 'hourly'
                        ? `Jam ${v}`
                        : trendConfig.mode === 'daily'
                        ? `Tanggal ${fmtDateShort(String(v))}`
                        : String(v)
                    }
                    formatter={(val: any, name: any) => [
                      fmtRp(Number(val)),
                      name === 'omset' ? 'Total Omset' : name === 'layanan' ? 'Jasa' : name === 'produk' ? 'Produk' : 'Paket'
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="omset"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#overallOmsetGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-white/40">
                Belum ada data tren di periode ini.
              </div>
            )}
          </div>
        </div>

        {/* Komposisi Omset + Metode Bayar */}
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white">Komposisi Omset</h3>
            <p className="text-[11px] text-white/50">Proporsi Jasa, Produk & Paket</p>
          </div>

          <div className="h-40 w-full relative">
            {mixData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mixData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={44}
                    outerRadius={66}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {mixData.map((_, idx) => (
                      <Cell key={idx} fill={MIX_COLORS[idx % MIX_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#031511',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                    formatter={(val: any) => [fmtRp(Number(val)), 'Omset']}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-white/40">Belum ada data</div>
            )}
          </div>

          <div className="space-y-1.5 text-xs font-mono tabular-nums border-t border-white/10 pt-3">
            {[
              { label: 'Jasa', val: kpis.omsetLayanan, color: 'bg-emerald-400' },
              { label: 'Produk', val: kpis.omsetProduk, color: 'bg-sky-400' },
              { label: 'Paket', val: kpis.omsetPaket, color: 'bg-violet-400' }
            ].map((row) => {
              const pct = kpis.totalOmset > 0 ? ((Number(row.val) || 0) / kpis.totalOmset) * 100 : 0;
              return (
                <div key={row.label} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-white/75 font-sans">
                    <span className={`w-2 h-2 rounded-full ${row.color}`} />
                    {row.label}
                  </span>
                  <span className="text-white/90">
                    {fmtShortRp(row.val)} <span className="text-white/45">({pct.toFixed(0)}%)</span>
                  </span>
                </div>
              );
            })}
            {(radarData?.paymentBreakdown || []).length > 0 && (
              <div className="pt-2 mt-1 border-t border-white/5 text-[10px] text-white/50 font-sans truncate">
                Bayar utama:{' '}
                {radarData.paymentBreakdown
                  .slice(0, 3)
                  .map((p: any) => `${p.metode} (${fmtShortRp(p.total)})`)
                  .join(' · ')}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== ROW 4: CABANG (OMSET VS GAJI) + KINERJA TIM VISUAL ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Perbandingan 3 Cabang */}
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Omset vs Gaji Per Cabang</h3>
              <p className="text-[11px] text-white/50">{payrollModeLabel}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('omset_gaji')}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Rincian <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="h-56 w-full">
            {(teamAnalytics?.branchSummary || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={teamAnalytics.branchSummary} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="cabang" tick={{ fill: 'rgba(255,255,255,0.75)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={fmtShortRp} tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#031511',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                    formatter={(val: any, name: any) => [fmtRp(Number(val)), name === 'omset' ? 'Omset Real' : 'Beban Gaji']}
                  />
                  <Bar dataKey="omset" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="gaji" fill="#64748b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-white/40">
                Memuat perbandingan cabang...
              </div>
            )}
          </div>

          {(teamAnalytics?.branchSummary || []).length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono tabular-nums">
              {teamAnalytics.branchSummary.map((b: any) => (
                <div key={b.cabang} className="flex items-center gap-1.5">
                  <span className="text-white/75 font-sans">{b.cabang}:</span>
                  <span
                    className={
                      b.rasio <= 35 ? 'text-emerald-400' : b.rasio <= 48 ? 'text-amber-300' : 'text-rose-400'
                    }
                  >
                    {b.rasio.toFixed(0)}% gaji
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Kinerja Tim Visual (Top 6 + Sebaran Tier) */}
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Award className="w-4 h-4 text-emerald-400" />
                Kinerja Tim (Top 6 Skor Adil)
              </h3>
              <p className="text-[11px] text-white/50">
                Skor 0–100 berbasis Omset, Margin, Produktivitas/Hari, Repeat & Disiplin
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('ranking_tim')}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Semua Tim <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Visual Tier Stacked Bar */}
          {totalRanked > 0 && (
            <div className="space-y-1.5">
              <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden flex">
                {bintangCount > 0 && (
                  <div
                    className="bg-emerald-400 h-full"
                    style={{ width: `${(bintangCount / totalRanked) * 100}%` }}
                  />
                )}
                {solidCount > 0 && (
                  <div
                    className="bg-sky-400 h-full"
                    style={{ width: `${(solidCount / totalRanked) * 100}%` }}
                  />
                )}
                {evaluasiCount > 0 && (
                  <div
                    className="bg-amber-400 h-full"
                    style={{ width: `${(evaluasiCount / totalRanked) * 100}%` }}
                  />
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/65">
                <span className="text-emerald-400">Bintang: {bintangCount}</span>
                <span className="text-sky-300">Solid: {solidCount}</span>
                <span className="text-amber-300">Evaluasi: {evaluasiCount}</span>
              </div>
            </div>
          )}

          <div className="h-44 w-full">
            {topStaffChart.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topStaffChart} layout="vertical" margin={{ top: 2, right: 16, left: 4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: 'rgba(255,255,255,0.45)', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="nama"
                    width={92}
                    tick={{ fill: 'rgba(255,255,255,0.8)', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#031511',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}
                    formatter={(val: any, _name: any, item: any) => [
                      `${val}/100 (${fmtShortRp(item?.payload?.omset || 0)})`,
                      item?.payload?.fullNama || 'Skor'
                    ]}
                  />
                  <Bar dataKey="score" radius={[0, 6, 6, 0]} barSize={16}>
                    {topStaffChart.map((entry: any, index: number) => (
                      <Cell
                        key={index}
                        fill={
                          entry.tier === 'Bintang' ? '#10b981' : entry.tier === 'Solid' ? '#38bdf8' : '#f59e0b'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-white/40">
                Memuat grafik performa karyawan...
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== ROW 5: TOP 5 LAYANAN VS TOP 5 PRODUK (DIPISAH) ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Top 5 Layanan Terlaris</h3>
              <p className="text-[11px] text-white/50">Treatment penyumbang omset jasa tertinggi</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('menu_promo')}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Lihat Semua <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {topLayanan.length > 0 ? (
            <div className="space-y-2.5">
              {topLayanan.map((m: any, idx: number) => {
                const pct = Math.max(6, Math.min(100, (m.omset / maxLayananOmset) * 100));
                return (
                  <div key={`ov-lay-${m.nama}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-white/90">
                        <span className="text-emerald-400 font-mono mr-1.5">{idx + 1}.</span>
                        {m.nama}
                      </span>
                      <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                        {fmtShortRp(m.omset)} <span className="text-white/45">({m.qty}x)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-white/40 py-6 text-center">Belum ada data layanan di periode ini.</p>
          )}
        </div>

        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Top 5 Produk Retail Terlaris</h3>
              <p className="text-[11px] text-white/50">Penjualan produk fisik & homecare tertinggi</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('menu_promo')}
              className="text-[11px] text-sky-300 hover:text-sky-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Lihat Semua <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {topProduk.length > 0 ? (
            <div className="space-y-2.5">
              {topProduk.map((m: any, idx: number) => {
                const pct = Math.max(6, Math.min(100, (m.omset / maxProdukOmset) * 100));
                return (
                  <div key={`ov-prod-${m.nama}-${idx}`} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-white/90">
                        <span className="text-sky-400 font-mono mr-1.5">{idx + 1}.</span>
                        {m.nama}
                      </span>
                      <span className="font-mono tabular-nums text-sky-300 shrink-0">
                        {fmtShortRp(m.omset)} <span className="text-white/45">({m.qty}x)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full bg-sky-400 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-white/40 py-6 text-center">Belum ada data produk di periode ini.</p>
          )}
        </div>
      </div>

      {/* ==================== ROW 6: KESEHATAN PELANGGAN + AKSI CEPAT WA (ULTAH & FOLLOW-UP) ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Customer Health Visual */}
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Users className="w-4 h-4 text-emerald-400" />
                Kesehatan & Retensi Pelanggan
              </h3>
              <p className="text-[11px] text-white/50">
                Total {(cr.totalUniqueCustomers || 0).toLocaleString('id-ID')} pelanggan · Potensi win-back{' '}
                <span className="font-mono text-emerald-300">{fmtShortRp(cr.potentialWinBackValue || 0)}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('pelanggan', 'cooling')}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Kelola <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-center">
            <div className="sm:col-span-2 h-36 relative">
              {custPieData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={custPieData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={34}
                      outerRadius={52}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {custPieData.map((_, idx) => (
                        <Cell key={idx} fill={CUST_COLORS[idx % CUST_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#031511',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '10px',
                        fontSize: '11px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-white/40">—</div>
              )}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-sm font-bold font-mono text-emerald-400">{kpis.repeatRate}%</span>
                <span className="text-[9px] text-white/45">Repeat</span>
              </div>
            </div>

            <div className="sm:col-span-3 space-y-2.5">
              {funnelRows.map((row) => {
                const pct = Math.max(4, Math.min(100, (row.count / maxFunnel) * 100));
                return (
                  <button
                    key={row.label}
                    type="button"
                    onClick={() => onNavigateTab('pelanggan', row.seg)}
                    className="w-full text-left space-y-1 group"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/80 group-hover:text-white transition-colors">{row.label}</span>
                      <span className="font-mono tabular-nums text-white/90 font-medium">
                        {row.count.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Quick Action Strip: Ulang Tahun + Waktunya Treatment */}
        <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">Aksi Cepat WA Hari Ini</h3>
              <p className="text-[11px] text-white/50">Ulang tahun pelanggan & pengingat jadwal treatment</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('pelanggan', birthdaysToday.length > 0 ? 'birthday' : 'followup')}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Buka Semua <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="space-y-3 divide-y divide-white/10">
            {/* Birthday mini-list */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-amber-300 font-medium flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5" />
                  Ulang Tahun ({birthdaysToday.length} hari ini · {birthdaysUpcoming7d.length} dlm 7 hr)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pelanggan', 'birthday')}
                  className="text-white/50 hover:text-white"
                >
                  Lihat
                </button>
              </div>
              {[...birthdaysToday, ...birthdaysUpcoming7d].length > 0 ? (
                <div className="space-y-1.5">
                  {[...birthdaysToday, ...birthdaysUpcoming7d].slice(0, 3).map((b: any) => {
                    const waUrl = buildBirthdayWaLink(b.waPhone, b.nama, b.favoriteBranch, b.isToday);
                    return (
                      <div
                        key={`ov-bd-${b.key}`}
                        className="flex items-center justify-between gap-2 text-xs py-1"
                      >
                        <div className="min-w-0">
                          <span className="text-white font-medium truncate block">
                            {b.nama}{' '}
                            <span className={`font-mono text-[10px] ${b.isToday ? 'text-amber-300' : 'text-white/50'}`}>
                              · {b.day} {MONTH_SHORT[(b.month || 1) - 1]} ({b.isToday ? 'Hari Ini!' : `H-${b.daysUntil}`})
                            </span>
                          </span>
                        </div>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Ucapan WA
                          </a>
                        ) : (
                          <span className="text-[10px] text-white/35">No WA -</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-white/45">
                  Belum ada ulang tahun 7 hari ke depan (Sync Kluto atau catat Tgl/Bln di tab Pelanggan).
                </p>
              )}
            </div>

            {/* Follow-up Treatment mini-list */}
            <div className="pt-3 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-sky-300 font-medium flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Waktunya Treatment ({treatmentFollowUps.length} pelanggan)
                </span>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pelanggan', 'followup')}
                  className="text-white/50 hover:text-white"
                >
                  Lihat
                </button>
              </div>
              {treatmentFollowUps.length > 0 ? (
                <div className="space-y-1.5">
                  {treatmentFollowUps.slice(0, 3).map((c: any) => {
                    const waUrl = buildTreatmentWaLink(
                      c.waPhone,
                      c.nama,
                      c.lastTreatment,
                      c.favoriteBranch,
                      c.daysSince
                    );
                    return (
                      <div key={`ov-fu-${c.key}`} className="flex items-center justify-between gap-2 text-xs py-1">
                        <div className="min-w-0">
                          <span className="text-white font-medium truncate block">{c.nama}</span>
                          <span className="text-[10px] text-white/50 truncate block">
                            {c.lastTreatment} · {c.daysSince} hr lalu
                          </span>
                        </div>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Follow-Up WA
                          </a>
                        ) : (
                          <span className="text-[10px] text-white/35">No WA -</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[11px] text-white/45">
                  Daftar pelanggan siap follow-up muncul otomatis setelah data transaksi ditarik.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
