import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Radar as RadarIcon,
  RefreshCw,
  Bell,
  AlertTriangle,
  TrendingUp,
  Users,
  Award,
  Tag,
  MessageCircle,
  Search,
  CheckCircle2,
  X,
  Send,
  Calendar,
  Building2,
  ShieldAlert,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  Sparkles,
  Download
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { User, isStatusInactive, normalizeTipeGaji } from '../types';
import { api } from '../services/apiService';

interface RadarProps {
  user: User;
}

type RadarTab = 'ringkasan' | 'omset_gaji' | 'menu_promo' | 'ranking_tim' | 'pelanggan';
type DatePreset = 'today' | '7d' | '30d' | 'this_month' | 'last_month' | '90d';

const fmtRp = (val: number) => `Rp ${Math.round(Number(val) || 0).toLocaleString('id-ID')}`;
const fmtShortRp = (val: number) => {
  const n = Number(val) || 0;
  if (Math.abs(n) >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}jt`;
  if (Math.abs(n) >= 1_000) return `${Math.round(n / 1_000)}rb`;
  return String(Math.round(n));
};

const toDateISO = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getPresetRange = (preset: DatePreset) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (preset === 'today') {
    const iso = toDateISO(today);
    return { start: iso, end: iso };
  }
  if (preset === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 6);
    return { start: toDateISO(start), end: toDateISO(today) };
  }
  if (preset === '30d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    return { start: toDateISO(start), end: toDateISO(today) };
  }
  if (preset === '90d') {
    const start = new Date(today);
    start.setDate(start.getDate() - 89);
    return { start: toDateISO(start), end: toDateISO(today) };
  }
  if (preset === 'this_month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    return { start: toDateISO(start), end: toDateISO(today) };
  }
  // last_month
  const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const end = new Date(today.getFullYear(), today.getMonth(), 0);
  return { start: toDateISO(start), end: toDateISO(end) };
};

const fmtDateShort = (iso: string) => {
  if (!iso) return '-';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const mIdx = parseInt(p[1], 10) - 1;
  return `${parseInt(p[2], 10)} ${months[mIdx] || p[1]}`;
};

const buildWaLink = (waPhone: string, nama: string, lastItem: string, branch: string, segment: string) => {
  const cleanPhone = String(waPhone || '').replace(/[^\d]/g, '');
  if (!cleanPhone) return '';
  const firstName = String(nama || 'Kak').trim().split(' ')[0];
  const branchTxt = branch && branch !== '-' ? `Flow Salon ${branch}` : 'Flow Salon';
  const itemTxt = lastItem && lastItem !== '-' ? ` (${lastItem})` : '';
  let msg = '';
  if (segment === 'vip') {
    msg = `Halo Kak ${firstName}, terima kasih sudah menjadi pelanggan setia ${branchTxt}! Kami ada info promo spesial untuk treatment favorit Kakak${itemTxt}. Mau kami bantu jadwalkan kunjungan berikutnya?`;
  } else {
    msg = `Halo Kak ${firstName}, lama tidak berjumpa di ${branchTxt}! Terakhir Kakak perawatan${itemTxt}. Yuk manjakan diri lagi minggu ini, kami punya promo menarik khusus buat Kakak. Mau dibantu reservasi?`;
  }
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
};

const normalizeBranchClient = (raw: any): string => {
  const cleaned = String(raw || '')
    .replace(/^Flow\s*-\s*/i, '')
    .replace(/^Flow\s+Salon\s*-?\s*/i, '')
    .trim();
  if (!cleaned || /^utama$|^semua$|-/i.test(cleaned)) return 'Lainnya';
  if (/^cilegon$|^pagebangan$/i.test(cleaned)) return 'Pagebangan';
  if (/^cibeber$/i.test(cleaned)) return 'Cibeber';
  if (/^serang$/i.test(cleaned)) return 'Serang';
  return cleaned;
};

export const Radar: React.FC<RadarProps> = ({ user }) => {
  const initialRange = useMemo(() => getPresetRange('30d'), []);
  const [activeTab, setActiveTab] = useState<RadarTab>('ringkasan');
  const [datePreset, setDatePreset] = useState<DatePreset>('30d');
  const [startDate, setStartDate] = useState<string>(initialRange.start);
  const [endDate, setEndDate] = useState<string>(initialRange.end);
  const [branch, setBranch] = useState<string>('Semua');

  // Customer Radar thresholds
  const [coldDays, setColdDays] = useState<number>(45);
  const [churnDays] = useState<number>(90);
  const [minVisits, setMinVisits] = useState<number>(2);
  const [customerSegment, setCustomerSegment] = useState<'vip' | 'cooling' | 'churn' | 'onetime'>('cooling');
  const [customerSearch, setCustomerSearch] = useState<string>('');

  // Menu & Promo filters
  const [menuCategory, setMenuCategory] = useState<'all' | 'layanan' | 'produk' | 'paket'>('all');
  const [menuSort, setMenuSort] = useState<'omset' | 'qty'>('omset');

  // Ranking Tim division filter
  const [divisionFilter, setDivisionFilter] = useState<string>('Semua');

  // Data states
  const [radarData, setRadarData] = useState<any>(null);
  const [loadingRadar, setLoadingRadar] = useState<boolean>(true);
  const [radarError, setRadarError] = useState<string | null>(null);

  // Payroll / Team data (from existing HR backend for Omset vs Gaji & Ranking Tim)
  const [salaryRows, setSalaryRows] = useState<any[]>([]);
  const [historyData, setHistoryData] = useState<any>(null);
  const [loadingPayroll, setLoadingPayroll] = useState<boolean>(false);

  // Modals: Sync Kluto & Discord Config
  const [showSyncModal, setShowSyncModal] = useState<boolean>(false);
  const [syncStart, setSyncStart] = useState<string>(initialRange.start);
  const [syncEnd, setSyncEnd] = useState<string>(initialRange.end);
  const [syncRadarOnly, setSyncRadarOnly] = useState<boolean>(true);
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [syncTriggering, setSyncTriggering] = useState<boolean>(false);

  const [showDiscordModal, setShowDiscordModal] = useState<boolean>(false);
  const [discordCfg, setDiscordCfg] = useState<any>(null);
  const [webhookInput, setWebhookInput] = useState<string>('');
  const [dailyEnabled, setDailyEnabled] = useState<boolean>(false);
  const [dailyTime, setDailyTime] = useState<string>('21:30');
  const [weeklyEnabled, setWeeklyEnabled] = useState<boolean>(false);
  const [weeklyDay, setWeeklyDay] = useState<number>(1);
  const [weeklyTime, setWeeklyTime] = useState<string>('08:00');
  const [voidAlertEnabled, setVoidAlertEnabled] = useState<boolean>(true);
  const [discordSaving, setDiscordSaving] = useState<boolean>(false);
  const [discordSending, setDiscordSending] = useState<'daily' | 'weekly' | null>(null);
  const [discordFeedback, setDiscordFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const activePayrollMonth = useMemo(() => (endDate || toDateISO(new Date())).slice(0, 7), [endDate]);

  const fetchRadarSummary = useCallback(async () => {
    if (!user?.email) return;
    setLoadingRadar(true);
    setRadarError(null);
    try {
      const res = await api.getRadarSummary(user.email, {
        start: startDate,
        end: endDate,
        branch,
        coldDays,
        churnDays,
        minVisits
      });
      if (res && res.status === 'sukses') {
        setRadarData(res);
      } else if (res && res.status === 'preview_offline') {
        setRadarData(null);
        setRadarError(res.message || 'Server analitik Radar aktif di VPS app.flowsalon.id.');
      } else {
        setRadarError(res?.message || 'Gagal memuat data Radar.');
      }
    } catch (err: any) {
      setRadarError(err?.message || 'Gagal menghubungi server Radar.');
    } finally {
      setLoadingRadar(false);
    }
  }, [user?.email, startDate, endDate, branch, coldDays, churnDays, minVisits]);

  const fetchPayrollTeamData = useCallback(async () => {
    setLoadingPayroll(true);
    try {
      const [salRes, histRes] = await Promise.all([
        api.getAllSalaryData(activePayrollMonth).catch(() => null),
        historyData ? Promise.resolve(historyData) : api.getAllHistory().catch(() => null)
      ]);
      if (salRes && Array.isArray(salRes.data)) {
        setSalaryRows(salRes.data);
      } else if (Array.isArray(salRes)) {
        setSalaryRows(salRes);
      }
      if (histRes && !historyData) {
        setHistoryData(histRes);
      }
    } finally {
      setLoadingPayroll(false);
    }
  }, [activePayrollMonth, historyData]);

  useEffect(() => {
    fetchRadarSummary();
  }, [fetchRadarSummary]);

  useEffect(() => {
    if (activeTab === 'omset_gaji' || activeTab === 'ranking_tim') {
      fetchPayrollTeamData();
    }
  }, [activeTab, fetchPayrollTeamData]);

  // Poll sync status while sync modal is open or sync is running
  useEffect(() => {
    if (!showSyncModal && !syncStatus?.isRunning) return;
    if (!user?.email) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const st = await api.getRadarSyncStatus(user.email);
        if (!cancelled && st) {
          const wasRunning = syncStatus?.isRunning;
          setSyncStatus(st);
          if (wasRunning && !st.isRunning) {
            fetchRadarSummary();
          }
        }
      } catch (_) {}
    };
    poll();
    const timer = setInterval(poll, 3500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [showSyncModal, syncStatus?.isRunning, user?.email, fetchRadarSummary]);

  const openDiscordModal = async () => {
    setShowDiscordModal(true);
    setDiscordFeedback(null);
    if (!user?.email) return;
    try {
      const res = await api.getRadarDiscordConfig(user.email);
      if (res?.config) {
        setDiscordCfg(res.config);
        setDailyEnabled(Boolean(res.config.dailyEnabled));
        setDailyTime(res.config.dailyTime || '21:30');
        setWeeklyEnabled(Boolean(res.config.weeklyEnabled));
        setWeeklyDay(Number(res.config.weeklyDay ?? 1));
        setWeeklyTime(res.config.weeklyTime || '08:00');
        setVoidAlertEnabled(res.config.voidAlertEnabled !== false);
        setWebhookInput('');
      }
    } catch (_) {}
  };

  const handleSaveDiscord = async (clearWebhook = false) => {
    if (!user?.email) return;
    setDiscordSaving(true);
    setDiscordFeedback(null);
    try {
      const res = await api.saveRadarDiscordConfig(user.email, {
        webhookUrl: clearWebhook ? '' : webhookInput.trim() || undefined,
        clearWebhook,
        dailyEnabled,
        dailyTime,
        weeklyEnabled,
        weeklyDay,
        weeklyTime,
        voidAlertEnabled
      });
      if (res?.status === 'sukses') {
        setDiscordCfg(res.config);
        setWebhookInput('');
        setDiscordFeedback({
          type: 'ok',
          text: clearWebhook ? 'Webhook Discord berhasil dihapus.' : 'Pengaturan Discord berhasil disimpan.'
        });
      } else {
        setDiscordFeedback({ type: 'err', text: res?.message || 'Gagal menyimpan pengaturan Discord.' });
      }
    } catch (e: any) {
      setDiscordFeedback({ type: 'err', text: e?.message || 'Gagal menyimpan pengaturan Discord.' });
    } finally {
      setDiscordSaving(false);
    }
  };

  const handleSendDiscordNow = async (mode: 'daily' | 'weekly') => {
    if (!user?.email) return;
    setDiscordSending(mode);
    setDiscordFeedback(null);
    try {
      const res = await api.sendRadarDiscordReport(user.email, {
        mode,
        start: mode === 'daily' ? endDate : startDate,
        end: endDate,
        branch
      });
      if (res?.status === 'sukses') {
        setDiscordFeedback({ type: 'ok', text: res.message || 'Laporan berhasil dikirim ke Discord!' });
      } else {
        setDiscordFeedback({ type: 'err', text: res?.message || 'Gagal mengirim laporan ke Discord.' });
      }
    } catch (e: any) {
      setDiscordFeedback({ type: 'err', text: e?.message || 'Gagal mengirim ke Discord.' });
    } finally {
      setDiscordSending(null);
    }
  };

  const handleTriggerSync = async (customStart?: string, customEnd?: string, radarOnlyFlag = syncRadarOnly) => {
    if (!user?.email) return;
    const s = customStart || syncStart;
    const e = customEnd || syncEnd || s;
    setSyncTriggering(true);
    try {
      const res = await api.triggerRadarSync(user.email, s, e, radarOnlyFlag);
      if (res) {
        setSyncStatus({ ...res, isRunning: true });
      }
    } finally {
      setSyncTriggering(false);
    }
  };

  const handleSelectPreset = (preset: DatePreset) => {
    setDatePreset(preset);
    const r = getPresetRange(preset);
    setStartDate(r.start);
    setEndDate(r.end);
  };

  // Compute Payroll & Team Ranking metrics from existing HR data
  const teamAnalytics = useMemo(() => {
    const absenList = Array.isArray(historyData?.absensi)
      ? historyData.absensi
      : Array.isArray(historyData?.data)
      ? historyData.data
      : [];

    const absenByPerson = new Map<string, { hadir: number; telat: number }>();
    for (const a of absenList) {
      const tgl = String(a.tanggal || a.Tanggal || a.waktu || '').slice(0, 10);
      if (!tgl.startsWith(activePayrollMonth)) continue;
      const key = String(a.nama || a.Nama || a.email || '').toLowerCase().trim();
      if (!key) continue;
      const entry = absenByPerson.get(key) || { hadir: 0, telat: 0 };
      entry.hadir += 1;
      const statusStr = String(a.status || a.Status || a.keterangan || '').toLowerCase();
      if (statusStr.includes('telat') || Number(a.menit_telat || 0) > 0) {
        entry.telat += 1;
      }
      absenByPerson.set(key, entry);
    }

    const allActiveRows = (salaryRows || []).filter((row) => !isStatusInactive(row.status ?? row.Status));
    const branchSummaryMap = new Map<string, { cabang: string; omset: number; gaji: number; staff: number }>();

    const activeEmployees = allActiveRows
      .map((row) => {
        const nama = String(row.nama || row.Nama || 'Karyawan').trim();
        const jabatan = String(row.jabatan || row.Jabatan || '-').trim();
        const tipeGaji = normalizeTipeGaji(row.tipe_gaji ?? row.Tipe_Gaji);

        const ikList = Array.isArray(row.import_komisi) ? row.import_komisi : [];
        const tpList = Array.isArray(row.transaksi_prod) ? row.transaksi_prod : [];
        const fallbackBranch = normalizeBranchClient(row.cabang || row.Cabang || '');

        // Hitung omset per-hari & per-cabang (anti double-count produk, identik dengan HRHub Opsi 2)
        const dayBranchGroups: Record<
          string,
          { cabang: string; omset: number; prod: number; jmlLayanan: number; jmlProduk: number }
        > = {};
        const getDateKey = (raw: any) => String(raw || '').slice(0, 10) || 'all';

        for (const ik of ikList) {
          const cab = normalizeBranchClient(ik.cabang || ik.Cabang || fallbackBranch);
          const dk = `${getDateKey(ik.tanggalISO || ik.tanggal)}__${cab}`;
          if (!dayBranchGroups[dk]) {
            dayBranchGroups[dk] = { cabang: cab, omset: 0, prod: 0, jmlLayanan: 0, jmlProduk: 0 };
          }
          dayBranchGroups[dk].omset += Number(ik.omset || ik.omzet_netto || 0);
          dayBranchGroups[dk].jmlLayanan += Number(ik.jml_layanan || ik.jml_transaksi || 0);
        }

        for (const tp of tpList) {
          const cab = normalizeBranchClient(tp.cabang || tp.Cabang || fallbackBranch);
          const dk = `${getDateKey(tp.tanggalISO || tp.tanggal)}__${cab}`;
          if (!dayBranchGroups[dk]) {
            dayBranchGroups[dk] = { cabang: cab, omset: 0, prod: 0, jmlLayanan: 0, jmlProduk: 0 };
          }
          const qty = Number(tp.jumlah || 1);
          const prodVal = Number(tp.total_harga || 0) || Number(tp.harga_item || tp.harga || 0) * qty;
          dayBranchGroups[dk].prod += prodVal;
          dayBranchGroups[dk].jmlProduk += qty;
        }

        const perBranchStats: Record<
          string,
          { layanan: number; produk: number; total: number; jmlLayanan: number; jmlProduk: number }
        > = {};

        for (const g of Object.values(dayBranchGroups)) {
          const netLayanan = Math.max(0, g.omset - g.prod);
          if (!perBranchStats[g.cabang]) {
            perBranchStats[g.cabang] = { layanan: 0, produk: 0, total: 0, jmlLayanan: 0, jmlProduk: 0 };
          }
          perBranchStats[g.cabang].layanan += netLayanan;
          perBranchStats[g.cabang].produk += g.prod;
          perBranchStats[g.cabang].total += netLayanan + g.prod;
          perBranchStats[g.cabang].jmlLayanan += g.jmlLayanan;
          perBranchStats[g.cabang].jmlProduk += g.jmlProduk;
        }

        if (Object.keys(perBranchStats).length === 0) {
          const lay = Number(row.total_omset_layanan || 0);
          const prod = Number(row.total_omset_produk || 0);
          perBranchStats[fallbackBranch] = {
            layanan: lay,
            produk: prod,
            total: lay + prod,
            jmlLayanan: 0,
            jmlProduk: 0
          };
        }

        const totalAllLayanan = Object.values(perBranchStats).reduce((s, x) => s + x.layanan, 0);
        const totalAllProduk = Object.values(perBranchStats).reduce((s, x) => s + x.produk, 0);
        const totalAllOmset = totalAllLayanan + totalAllProduk;
        const totalAllJmlLayanan = Object.values(perBranchStats).reduce((s, x) => s + x.jmlLayanan, 0);
        const totalAllJmlProduk = Object.values(perBranchStats).reduce((s, x) => s + x.jmlProduk, 0);

        const fullGajiAktual =
          Number(row.gaji_aktual) ||
          Number(row.total_gaji) ||
          Number(row.sisa_gaji || 0) + Number(row.total_kasbon || 0) + Number(row.total_potongan_manual || 0) ||
          Number(row.gaji_pokok || 0);

        // Dominant branch
        let empBranch = fallbackBranch;
        const rankedBranches = Object.entries(perBranchStats).sort((a, b) => b[1].total - a[1].total);
        if (rankedBranches.length > 0 && rankedBranches[0][0] !== 'Lainnya' && rankedBranches[0][1].total > 0) {
          empBranch = rankedBranches[0][0];
        }

        // Akumulasi summary per cabang sesuai cabang asli transaksi (tanpa bocor lintas cabang)
        for (const [cabName, st] of Object.entries(perBranchStats)) {
          if (branch !== 'Semua' && cabName.toLowerCase() !== branch.toLowerCase()) continue;
          const cur = branchSummaryMap.get(cabName) || { cabang: cabName, omset: 0, gaji: 0, staff: 0 };
          cur.omset += st.total;
          if (totalAllOmset > 0) {
            cur.gaji += Math.round(fullGajiAktual * (st.total / totalAllOmset));
          } else if (cabName === empBranch) {
            cur.gaji += fullGajiAktual;
          }
          if (cabName === empBranch) {
            cur.staff += 1;
          }
          branchSummaryMap.set(cabName, cur);
        }

        // Saat filter cabang aktif, hitung strictly kontribusi di cabang tersebut saja
        let omsetLayanan = totalAllLayanan;
        let omsetProduk = totalAllProduk;
        let totalOmset = totalAllOmset;
        let jmlLayanan = totalAllJmlLayanan;
        let jmlProduk = totalAllJmlProduk;
        let gajiAktual = fullGajiAktual;
        let displayBranch = empBranch;

        if (branch !== 'Semua') {
          const matchedEntry = Object.entries(perBranchStats).find(
            ([cabName]) => cabName.toLowerCase() === branch.toLowerCase()
          );
          const isHomeBranch = empBranch.toLowerCase() === branch.toLowerCase();
          if (!matchedEntry && !isHomeBranch) return null;

          if (matchedEntry) {
            const [cabName, st] = matchedEntry;
            omsetLayanan = st.layanan;
            omsetProduk = st.produk;
            totalOmset = st.total;
            jmlLayanan = st.jmlLayanan;
            jmlProduk = st.jmlProduk;
            gajiAktual =
              totalAllOmset > 0
                ? Math.round(fullGajiAktual * (st.total / totalAllOmset))
                : isHomeBranch
                ? fullGajiAktual
                : 0;
            displayBranch = cabName;
          } else {
            omsetLayanan = 0;
            omsetProduk = 0;
            totalOmset = 0;
            jmlLayanan = 0;
            jmlProduk = 0;
            gajiAktual = totalAllOmset === 0 ? fullGajiAktual : 0;
            displayBranch = empBranch;
          }
        }

        const activeKlutoDates = new Set<string>();
        for (const ik of ikList) {
          const cab = normalizeBranchClient(ik.cabang || ik.Cabang || fallbackBranch);
          if (branch !== 'Semua' && cab.toLowerCase() !== branch.toLowerCase()) continue;
          const dk = getDateKey(ik.tanggalISO || ik.tanggal);
          if (dk && dk !== 'all') activeKlutoDates.add(dk);
        }

        const absInfo = absenByPerson.get(nama.toLowerCase()) || {
          hadir: Number(row.hadir || row.hari_masuk_manual || 0),
          telat: Number(row.telat || 0)
        };
        const effectiveDays = Math.max(absInfo.hadir, activeKlutoDates.size, 1);

        const divLow = jabatan.toLowerCase();
        let divisi = 'Lainnya';
        if (divLow.includes('stylist')) divisi = 'Stylist';
        else if (divLow.includes('therapist') || divLow.includes('terapis')) divisi = 'Therapist';
        else if (divLow.includes('kasir') || divLow.includes('admin')) divisi = 'Kasir';
        else if (divLow.includes('manager') || divLow.includes('supervisor')) divisi = 'Manager';
        else if (divLow.includes('cuci') || divLow.includes('parkir') || divLow.includes('ob') || divLow.includes('cleaning')) {
          divisi = 'Support';
        }

        const isNonOmset =
          divisi === 'Kasir' ||
          divisi === 'Manager' ||
          divisi === 'Support' ||
          (tipeGaji !== 'Reguler' && totalOmset === 0);

        const rasio = totalOmset > 0 ? (gajiAktual / totalOmset) * 100 : 0;
        const multiplier = gajiAktual > 0 ? totalOmset / gajiAktual : 0;
        const margin = totalOmset - gajiAktual;
        const omsetPerHari = totalOmset > 0 ? Math.round(totalOmset / effectiveDays) : 0;

        // Cocokkan data Retensi Pelanggan Repeat dari transaksi Radar Kluto
        const empNorm = nama.toLowerCase().replace(/\s+/g, ' ').trim();
        const retentionList = Array.isArray(radarData?.staffRetention) ? radarData.staffRetention : [];
        const matchedRet = retentionList.find((sr: any) => {
          const sn = String(sr?.normNama || '').trim();
          if (!sn) return false;
          if (sn === empNorm) return true;
          if (empNorm.length >= 4 && sn.length >= 4 && (sn.includes(empNorm) || empNorm.includes(sn))) return true;
          return false;
        });
        const repeatRate = Number(matchedRet?.repeatRate || 0);
        const retentionKnownTrx = Number(matchedRet?.repeatTrx || 0) + Number(matchedRet?.newTrx || 0);

        return {
          nama,
          jabatan,
          divisi,
          isNonOmset,
          tipeGaji,
          cabang: displayBranch,
          omsetLayanan,
          omsetProduk,
          totalOmset,
          omsetPerHari,
          gajiAktual,
          margin,
          rasio,
          multiplier,
          jmlLayanan,
          jmlProduk,
          hadir: absInfo.hadir,
          effectiveDays,
          telat: absInfo.telat,
          repeatRate,
          retentionKnownTrx
        };
      })
      .filter((e): e is NonNullable<typeof e> => Boolean(e));

    // Sinkronkan omset per cabang di BarChart dengan Kluto Report Transaksi Grand Total jika tersedia
    const klutoBranchOmsetMap = new Map<string, number>();
    for (const kb of radarData?.branchBreakdown || []) {
      const kName = String(kb?.cabang || '').trim();
      if (kName && Number(kb?.omset || 0) > 0) {
        klutoBranchOmsetMap.set(kName.toLowerCase(), Number(kb.omset));
      }
    }

    const branchSummary = Array.from(branchSummaryMap.values())
      .map((b) => {
        const klutoOmset = klutoBranchOmsetMap.get(b.cabang.toLowerCase());
        const omset = klutoOmset !== undefined ? klutoOmset : b.omset;
        return {
          ...b,
          omset,
          omsetKomisi: b.omset,
          margin: omset - b.gaji,
          rasio: omset > 0 ? (b.gaji / omset) * 100 : 0
        };
      })
      .sort((a, b) => b.omset - a.omset);

    const totalOmsetAll = activeEmployees.reduce((s, e) => s + e.totalOmset, 0);
    const totalGajiAll = activeEmployees.reduce((s, e) => s + e.gajiAktual, 0);
    const rasioAll = totalOmsetAll > 0 ? (totalGajiAll / totalOmsetAll) * 100 : 0;

    // Patokan P90 (rata-rata Top 2–3 di divisi) agar 1 superstar outlier tidak menjatuhkan skor staf bagus lainnya
    const getTopBenchmark = (values: number[]) => {
      const pos = values.filter((v) => v > 0).sort((a, b) => b - a);
      if (pos.length === 0) return 1;
      if (pos.length <= 2) return pos[0];
      const topN = Math.min(3, Math.max(2, Math.ceil(pos.length * 0.15)));
      const avg = pos.slice(0, topN).reduce((s, v) => s + v, 0) / topN;
      return Math.max(avg, 1);
    };

    const omsetEmployees = activeEmployees.filter((e) => !e.isNonOmset);
    const supportEmployees = activeEmployees.filter((e) => e.isNonOmset);

    const divFiltered = omsetEmployees.filter(
      (e) => divisionFilter === 'Semua' || e.divisi === divisionFilter
    );

    const hasRetentionData = divFiltered.some((e) => e.retentionKnownTrx > 0);
    const wOmset = hasRetentionData ? 35 : 45;
    const wMargin = 20;
    const wDaily = 15;
    const wRetention = hasRetentionData ? 10 : 0;
    const wProduk = 10;
    const wDisiplin = 10;

    const benchOmset = getTopBenchmark(divFiltered.map((e) => e.totalOmset));
    const benchMargin = getTopBenchmark(divFiltered.map((e) => Math.max(0, e.margin)));
    const benchDaily = getTopBenchmark(divFiltered.map((e) => e.omsetPerHari));
    const benchProduk = getTopBenchmark(divFiltered.map((e) => e.omsetProduk));

    const ranked = divFiltered
      .map((e) => {
        const sOmset = Math.min(1, e.totalOmset / benchOmset) * wOmset;
        const sMargin = Math.min(1, Math.max(0, e.margin) / benchMargin) * wMargin;
        const sDaily = Math.min(1, e.omsetPerHari / benchDaily) * wDaily;
        const sRetention = hasRetentionData
          ? (e.retentionKnownTrx > 0 ? Math.min(1, e.repeatRate / 70) : 0.5) * wRetention
          : 0;
        const sProduk = e.omsetProduk > 0 ? Math.min(1, e.omsetProduk / benchProduk) * wProduk : 0;
        // 22 hari aktif/bulan = kehadiran penuh (tidak menghukum staf yang mengambil jatah libur resmi 4–8 hr/bln)
        const presenceFactor = Math.min(1, e.effectiveDays / 22);
        const punctualityFactor = Math.max(0.3, 1 - e.telat * 0.08);
        const sDisiplin = presenceFactor * punctualityFactor * wDisiplin;

        const score = Math.round(Math.min(100, sOmset + sMargin + sDaily + sRetention + sProduk + sDisiplin));
        const tier: 'Bintang' | 'Solid' | 'Evaluasi' =
          score >= 82 ? 'Bintang' : score >= 62 ? 'Solid' : 'Evaluasi';
        return {
          ...e,
          score,
          tier,
          breakdown: {
            omset: Math.round(sOmset),
            margin: Math.round(sMargin),
            daily: Math.round(sDaily),
            retention: Math.round(sRetention),
            produk: Math.round(sProduk),
            disiplin: Math.round(sDisiplin)
          }
        };
      })
      .sort((a, b) => b.score - a.score || b.totalOmset - a.totalOmset || b.margin - a.margin);

    const supportRanked = supportEmployees
      .map((e) => {
        const presenceFactor = Math.min(1, e.effectiveDays / 22);
        const punctualityFactor = Math.max(0.3, 1 - e.telat * 0.08);
        const disiplinScore = Math.round(presenceFactor * punctualityFactor * 100);
        return { ...e, disiplinScore };
      })
      .sort((a, b) => b.disiplinScore - a.disiplinScore || b.effectiveDays - a.effectiveDays);

    return {
      employees: activeEmployees,
      branchSummary,
      totalOmsetAll,
      totalGajiAll,
      marginAll: totalOmsetAll - totalGajiAll,
      rasioAll,
      ranked,
      supportRanked,
      hasRetentionData,
      weights: { wOmset, wMargin, wDaily, wRetention, wProduk, wDisiplin }
    };
  }, [
    salaryRows,
    historyData,
    activePayrollMonth,
    branch,
    divisionFilter,
    radarData?.branchBreakdown,
    radarData?.staffRetention
  ]);

  const availableBranches: string[] = radarData?.meta?.availableBranches || ['Semua', 'Pagebangan', 'Cibeber', 'Serang'];
  const kpis = radarData?.kpis || {
    totalSubtotal: 0,
    totalChargeFee: 0,
    totalOmset: 0,
    omsetLayanan: 0,
    omsetProduk: 0,
    omsetPaket: 0,
    omsetNonTerapis: 0,
    nonTerapisQty: 0,
    totalTransaksi: 0,
    avgBasket: 0,
    totalPotongan: 0,
    discountRate: 0,
    totalTips: 0,
    totalDp: 0,
    totalPointUsed: 0,
    totalBelumBayar: 0,
    voidCount: 0,
    voidTotal: 0,
    voidRate: 0,
    customerBaruCount: 0,
    customerRepeatCount: 0,
    repeatRate: 0
  };
  const hasStoredTrx = (radarData?.meta?.totalStoredTransactions || 0) > 0;
  const periodHasData = Boolean(radarData?.meta?.periodHasData ?? (kpis.totalTransaksi > 0 || kpis.voidCount > 0));
  const minStoredDate: string = radarData?.meta?.minStoredDate || '';
  const maxStoredDate: string = radarData?.meta?.maxStoredDate || '';
  const isPeriodCovered = Boolean(
    radarData?.meta?.isPeriodCovered ??
      (hasStoredTrx && minStoredDate && maxStoredDate && minStoredDate <= startDate && maxStoredDate >= endDate)
  );
  const useKlutoCashierOmset = hasStoredTrx && periodHasData && Number(kpis.totalOmset || 0) > 0;
  const effectivePayrollOmset = useKlutoCashierOmset ? kpis.totalOmset : teamAnalytics.totalOmsetAll;
  const effectivePayrollRasio =
    effectivePayrollOmset > 0 ? (teamAnalytics.totalGajiAll / effectivePayrollOmset) * 100 : 0;
  const effectivePayrollMargin = effectivePayrollOmset - teamAnalytics.totalGajiAll;

  const activeMenuGroup = radarData?.menuPerformance?.[menuCategory] || {
    totalItems: 0,
    topByOmset: [],
    topByQty: [],
    bottomItems: []
  };
  const topMenus = menuSort === 'omset' ? activeMenuGroup.topByOmset : activeMenuGroup.topByQty;
  const bottomMenus = activeMenuGroup.bottomItems || [];

  const filteredCustomers = useMemo(() => {
    const cr = radarData?.customerRadar;
    if (!cr) return [];
    const list =
      customerSegment === 'vip'
        ? cr.vipLoyal || []
        : customerSegment === 'cooling'
        ? cr.coolingDown || []
        : customerSegment === 'churn'
        ? cr.atRiskChurn || []
        : cr.oneTimeGone || [];
    const q = customerSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c: any) =>
        String(c.nama || '').toLowerCase().includes(q) ||
        String(c.hp || '').toLowerCase().includes(q) ||
        String(c.favoriteItem || '').toLowerCase().includes(q)
    );
  }, [radarData, customerSegment, customerSearch]);

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-5 pb-28 text-white">
      {/* TOP BAR */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#041b16]/85 backdrop-blur-xl border border-white/10 rounded-3xl p-5">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
            <RadarIcon className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-white">Radar</h1>
              <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">
                Owner
              </span>
            </div>
            <p className="text-xs text-white/55 mt-0.5">
              Kesehatan bisnis, promo, performa tim & retensi pelanggan
              {maxStoredDate && (
                <span className="text-white/40 font-mono tabular-nums">
                  {' '}• Data VPS:{' '}
                  {minStoredDate && minStoredDate !== maxStoredDate
                    ? `${fmtDateShort(minStoredDate)} – ${fmtDateShort(maxStoredDate)}`
                    : fmtDateShort(maxStoredDate)}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setShowSyncModal(true)}
            className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncStatus?.isRunning ? 'animate-spin' : ''}`} />
            {syncStatus?.isRunning ? 'Menarik Kluto...' : 'Sync Kluto'}
          </button>
          <button
            type="button"
            onClick={openDiscordModal}
            className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Bell className="w-3.5 h-3.5 text-emerald-300" />
            Discord
          </button>
        </div>
      </header>

      {/* FILTER BAR */}
      <section className="bg-[#041b16]/80 backdrop-blur-xl border border-white/10 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Branch selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <Building2 className="w-3.5 h-3.5 text-white/40 shrink-0 mr-1" />
            {availableBranches.map((cab) => (
              <button
                key={cab}
                type="button"
                onClick={() => setBranch(cab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  branch === cab
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-white/[0.04] text-white/60 hover:text-white border border-transparent'
                }`}
              >
                {cab}
              </button>
            ))}
          </div>

          {/* Period quick presets */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {[
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
              { id: '30d', label: '30 Hari' },
              { id: 'this_month', label: 'Bulan Ini' },
              { id: 'last_month', label: 'Bulan Lalu' },
              { id: '90d', label: '90 Hari' }
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id as DatePreset)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                  datePreset === p.id
                    ? 'bg-white/15 text-white border border-white/20'
                    : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom date inputs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <Calendar className="w-3.5 h-3.5 text-white/40" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400/50"
            />
            <span className="text-white/40">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono tabular-nums focus:outline-none focus:border-emerald-400/50"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              fetchRadarSummary();
              if (activeTab === 'omset_gaji' || activeTab === 'ranking_tim') fetchPayrollTeamData();
            }}
            className="text-[11px] text-emerald-300 hover:text-emerald-200 flex items-center gap-1.5 font-medium"
          >
            <RefreshCw className={`w-3 h-3 ${loadingRadar ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </section>

      {/* 5 TABS */}
      <nav className="flex p-1 bg-[#041b16]/85 border border-white/10 rounded-2xl overflow-x-auto no-scrollbar gap-1">
        {[
          { id: 'ringkasan', label: 'Ringkasan & Void', icon: TrendingUp },
          { id: 'omset_gaji', label: 'Omset vs Gaji', icon: Layers },
          { id: 'menu_promo', label: 'Menu & Promo', icon: Tag },
          { id: 'ranking_tim', label: 'Ranking Tim', icon: Award },
          { id: 'pelanggan', label: 'Pelanggan', icon: Users }
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as RadarTab)}
              className={`flex-1 min-w-[115px] py-2.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                active
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                  : 'text-white/55 hover:text-white/85 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* EMPTY / MISSING-PERIOD SYNC BANNER */}
      {!loadingRadar &&
        (radarError || !hasStoredTrx || !periodHasData || !isPeriodCovered) &&
        activeTab !== 'ranking_tim' && (
          <div className="bg-[#041b16]/90 border border-amber-400/30 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0" />
                {radarError
                  ? 'Status Koneksi Radar'
                  : !hasStoredTrx
                  ? 'Data Transaksi Lengkap Kluto Belum Ditarik'
                  : !periodHasData
                  ? `Periode ${fmtDateShort(startDate)} – ${fmtDateShort(endDate)} Belum Ditarik ke Radar`
                  : `Cakupan Data VPS Belum Penuh untuk Periode Ini`}
              </h2>
              <p className="text-xs text-white/70 leading-relaxed max-w-2xl">
                {radarError
                  ? radarError
                  : !hasStoredTrx
                  ? 'Klik tombol di samping untuk menarik histori transaksi lengkap (Omset Real Salon, Void, Potongan, F&B Non-Terapis, Promo, & Customer) ke VPS tanpa membebani Google Sheets.'
                  : `Database Radar di VPS saat ini baru menyimpan data ${
                      minStoredDate && minStoredDate !== maxStoredDate
                        ? `${fmtDateShort(minStoredDate)} s/d ${fmtDateShort(maxStoredDate)}`
                        : fmtDateShort(maxStoredDate)
                    }. Klik tombol di samping untuk menarik periode ${fmtDateShort(startDate)} – ${fmtDateShort(
                      endDate
                    )} (Khusus Radar, tidak mengubah Google Sheets gaji).`}
              </p>
            </div>
            {!radarError && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    setSyncStart(startDate);
                    setSyncEnd(endDate);
                    setSyncRadarOnly(true);
                    setShowSyncModal(true);
                    handleTriggerSync(startDate, endDate, true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tarik {fmtDateShort(startDate)} – {fmtDateShort(endDate)}
                </button>
                {!hasStoredTrx && (
                  <button
                    type="button"
                    onClick={() => {
                      const r = getPresetRange('90d');
                      setSyncStart(r.start);
                      setSyncEnd(r.end);
                      setSyncRadarOnly(true);
                      setShowSyncModal(true);
                      handleTriggerSync(r.start, r.end, true);
                    }}
                    className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-medium whitespace-nowrap"
                  >
                    Tarik 90 Hari
                  </button>
                )}
              </div>
            )}
          </div>
        )}

      {/* ==================== TAB 1: RINGKASAN & VOID ==================== */}
      {activeTab === 'ringkasan' && (
        <div className="space-y-5">
          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-white/50 font-medium block">
                Omset Real Salon
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-emerald-400 font-mono tabular-nums tracking-tight">
                {fmtRp(kpis.totalOmset)}
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums">
                Jasa {fmtShortRp(kpis.omsetLayanan)} • Prod {fmtShortRp(kpis.omsetProduk)} • Paket {fmtShortRp(kpis.omsetPaket)}
              </p>
              {(kpis.omsetNonTerapis || 0) > 0 && (
                <p className="text-[10px] text-emerald-300/75 font-mono tabular-nums">
                  Termasuk Non-Terapis / F&B: {fmtRp(kpis.omsetNonTerapis)} ({kpis.nonTerapisQty || 0} item)
                </p>
              )}
            </div>

            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-white/50 font-medium block">
                Transaksi & Rata-rata Struk
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-white font-mono tabular-nums tracking-tight">
                {kpis.totalTransaksi.toLocaleString('id-ID')} <span className="text-xs font-normal text-white/50">trx</span>
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums">
                AOV: <span className="text-emerald-300">{fmtRp(kpis.avgBasket)}</span> / struk
              </p>
            </div>

            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-2">
              <span className="text-[11px] uppercase tracking-wider text-white/50 font-medium block">
                Pelanggan Repeat
              </span>
              <p className="text-xl sm:text-2xl font-semibold text-white font-mono tabular-nums tracking-tight">
                {kpis.repeatRate}%
              </p>
              <p className="text-[11px] text-white/55 font-mono tabular-nums">
                Baru: {kpis.customerBaruCount} • Repeat: {kpis.customerRepeatCount}
              </p>
            </div>

            <div
              className={`border rounded-2xl p-4 space-y-2 ${
                kpis.voidCount > 0
                  ? 'bg-rose-950/35 border-rose-500/35'
                  : 'bg-[#041b16]/85 border-white/10'
              }`}
            >
              <span className="text-[11px] uppercase tracking-wider text-white/50 font-medium flex items-center justify-between">
                <span>Void & Diskon</span>
                {kpis.voidCount > 0 ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                )}
              </span>
              <p
                className={`text-xl sm:text-2xl font-semibold font-mono tabular-nums tracking-tight ${
                  kpis.voidCount > 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {kpis.voidCount} <span className="text-xs font-normal text-white/60">void</span>
              </p>
              <p className="text-[11px] text-white/60 font-mono tabular-nums">
                Void {fmtShortRp(kpis.voidTotal)} • Diskon {fmtShortRp(kpis.totalPotongan)} ({kpis.discountRate}%)
              </p>
            </div>
          </div>

          {/* Kluto Reconciliation Strip (Subtotal + Charge - Void - Potongan = Grand Total) */}
          {hasStoredTrx && (kpis.totalSubtotal > 0 || kpis.totalOmset > 0) && (
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl px-4 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-xs">
                <div className="flex items-center gap-4 flex-wrap font-mono tabular-nums">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-white/45 block">Subtotal</span>
                    <span className="text-white/90 font-medium">{fmtRp(kpis.totalSubtotal || kpis.totalOmset)}</span>
                  </div>
                  <span className="text-white/25">+</span>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-white/45 block">Charge Fee</span>
                    <span className="text-white/80">{fmtRp(kpis.totalChargeFee || 0)}</span>
                  </div>
                  <span className="text-white/25">−</span>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-rose-300/70 block">Void</span>
                    <span className="text-rose-400">({fmtRp(kpis.voidTotal || 0)})</span>
                  </div>
                  <span className="text-white/25">−</span>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-amber-300/70 block">Potongan</span>
                    <span className="text-amber-300">({fmtRp(kpis.totalPotongan || 0)})</span>
                  </div>
                  {((kpis.totalDp || 0) + (kpis.totalTips || 0) + (kpis.totalPointUsed || 0) + (kpis.totalBelumBayar || 0)) > 0 && (
                    <>
                      <span className="text-white/25">−</span>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider text-white/45 block">DP/Tips/Point/Piutang</span>
                        <span className="text-white/75">
                          ({fmtRp((kpis.totalDp || 0) + (kpis.totalTips || 0) + (kpis.totalPointUsed || 0) + (kpis.totalBelumBayar || 0))})
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3 font-mono tabular-nums sm:border-l sm:border-white/10 sm:pl-4">
                  <span className="text-white/35">=</span>
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-emerald-300/80 block">
                      Grand Total Kluto
                    </span>
                    <span className="text-sm font-semibold text-emerald-400">{fmtRp(kpis.totalOmset)}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Daily Omset Trend */}
            <div className="lg:col-span-2 bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white">Tren Omset Harian</h3>
                  <p className="text-[11px] text-white/50">Perbandingan harian Jasa, Produk, dan Paket</p>
                </div>
              </div>
              <div className="h-64 w-full">
                {(radarData?.dailyTrend || []).length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={radarData.dailyTrend} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                      <defs>
                        <linearGradient id="radarOmsetGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={fmtDateShort}
                        tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }}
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
                        labelFormatter={(v) => `Tanggal ${fmtDateShort(String(v))}`}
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
                        fill="url(#radarOmsetGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-white/40">
                    Belum ada tren transaksi di periode ini.
                  </div>
                )}
              </div>
            </div>

            {/* Branch Breakdown */}
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Omset Per Cabang</h3>
                <p className="text-[11px] text-white/50">Kontribusi, rata-rata struk & void</p>
              </div>
              <div className="space-y-3">
                {(radarData?.branchBreakdown || []).length > 0 ? (
                  radarData.branchBreakdown.map((b: any) => {
                    const sharePct = kpis.totalOmset > 0 ? (b.omset / kpis.totalOmset) * 100 : 0;
                    return (
                      <div key={b.cabang} className="space-y-1.5 pb-3 border-b border-white/5 last:border-0 last:pb-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-white">{b.cabang}</span>
                          <span className="font-mono tabular-nums font-semibold text-emerald-400">
                            {fmtRp(b.omset)}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(2, sharePct))}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-white/50 font-mono tabular-nums">
                          <span>{b.transaksi} trx • AOV {fmtShortRp(b.avgBasket)}</span>
                          <span className={b.voidCount > 0 ? 'text-rose-400' : 'text-white/40'}>
                            {b.voidCount > 0 ? `${b.voidCount} void` : `${sharePct.toFixed(0)}%`}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-white/40 py-8 text-center">Belum ada data cabang.</p>
                )}
              </div>
            </div>
          </div>

          {/* Void Monitor Table */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className={`w-4 h-4 ${kpis.voidCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`} />
                <div>
                  <h3 className="text-sm font-semibold text-white">Monitor Transaksi Void</h3>
                  <p className="text-[11px] text-white/50">
                    Mendeteksi seluruh nota berstatus Void dari Report Transaksi Kluto
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums text-white/70">
                {kpis.voidCount} nota • {fmtRp(kpis.voidTotal)}
              </span>
            </div>

            {(radarData?.voidList || []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/45">
                      <th className="py-2.5 pr-3">Tanggal</th>
                      <th className="py-2.5 pr-3">Invoice</th>
                      <th className="py-2.5 pr-3">Cabang</th>
                      <th className="py-2.5 pr-3">Kasir</th>
                      <th className="py-2.5 pr-3">Pelanggan & Item</th>
                      <th className="py-2.5 text-right">Nominal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {radarData.voidList.slice(0, 30).map((v: any, idx: number) => (
                      <tr key={`${v.no_invoice}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-white/70 whitespace-nowrap">
                          {fmtDateShort(v.tanggalISO)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-rose-300 whitespace-nowrap">{v.no_invoice}</td>
                        <td className="py-2.5 pr-3 text-white/80 whitespace-nowrap">{v.cabang}</td>
                        <td className="py-2.5 pr-3 text-white/80 whitespace-nowrap">{v.kasir}</td>
                        <td className="py-2.5 pr-3 text-white/65 max-w-[280px]">
                          <div className="truncate">
                            <span className="text-white">{v.customer_nama}</span> — {v.itemsSummary}
                          </div>
                          {v.void_desc && (
                            <div className="text-[10px] text-rose-300/80 truncate mt-0.5">
                              Alasan: {v.void_desc}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-rose-400 font-medium whitespace-nowrap">
                          {fmtRp(v.total_harga)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-emerald-300/80 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
                Bersih — tidak ditemukan transaksi Void pada periode dan cabang ini.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: OMSET VS GAJI ==================== */}
      {activeTab === 'omset_gaji' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs text-white/60 px-1">
            <span>
              Periode Gaji Aktif: <b className="text-white font-mono">{activePayrollMonth}</b> (mengikuti bulan tanggal akhir filter)
            </span>
            {loadingPayroll && <span className="text-emerald-300">Memuat data gaji...</span>}
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-white/50">
                {useKlutoCashierOmset ? 'Omset Real Salon' : 'Omset Tim (Komisi)'}
              </span>
              <p className="text-xl font-semibold text-emerald-400 font-mono tabular-nums">
                {fmtRp(effectivePayrollOmset)}
              </p>
              <p className="text-[11px] text-white/50 font-mono tabular-nums">
                {useKlutoCashierOmset
                  ? `Omset Tim: ${fmtShortRp(teamAnalytics.totalOmsetAll)}${
                      (kpis.omsetNonTerapis || 0) > 0 ? ` • F&B: ${fmtShortRp(kpis.omsetNonTerapis)}` : ''
                    }`
                  : `Fallback Report Komisi • ${teamAnalytics.employees.length} staf`}
              </p>
            </div>
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-white/50">Total Beban Gaji</span>
              <p className="text-xl font-semibold text-white font-mono tabular-nums">
                {fmtRp(teamAnalytics.totalGajiAll)}
              </p>
              <p className="text-[11px] text-white/50">Termasuk staf Reguler, Flat & Harian</p>
            </div>
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-white/50">Rasio Gaji / Omset</span>
              <p
                className={`text-xl font-semibold font-mono tabular-nums ${
                  effectivePayrollRasio <= 35
                    ? 'text-emerald-400'
                    : effectivePayrollRasio <= 48
                    ? 'text-amber-400'
                    : 'text-rose-400'
                }`}
              >
                {effectivePayrollRasio.toFixed(1)}%
              </p>
              <p className="text-[11px] text-white/50">Target sehat salon ≤ 35%</p>
            </div>
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1.5">
              <span className="text-[11px] uppercase tracking-wider text-white/50">Kontribusi Bersih</span>
              <p
                className={`text-xl font-semibold font-mono tabular-nums ${
                  effectivePayrollMargin >= 0 ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {fmtRp(effectivePayrollMargin)}
              </p>
              <p className="text-[11px] text-white/50">Omset aktual dikurangi beban gaji</p>
            </div>
          </div>

          {/* Branch Bar Chart */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Perbandingan Omset vs Beban Gaji Per Cabang</h3>
              <p className="text-[11px] text-white/50">
                Hijau = {useKlutoCashierOmset ? 'Omset Kasir Aktual (Kluto Grand Total)' : 'Omset Komisi Cabang'} • Abu/Biru = Total Gaji Aktual
              </p>
            </div>
            <div className="h-64 w-full">
              {teamAnalytics.branchSummary.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={teamAnalytics.branchSummary} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="cabang" tick={{ fill: 'rgba(255,255,255,0.7)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={fmtShortRp} tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#031511',
                        borderColor: 'rgba(255,255,255,0.12)',
                        borderRadius: '12px',
                        fontSize: '12px'
                      }}
                      formatter={(val: any, name: any) => [fmtRp(Number(val)), name === 'omset' ? 'Omset' : 'Beban Gaji']}
                    />
                    <Bar dataKey="omset" fill="#10b981" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="gaji" fill="#64748b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-white/40">
                  Belum ada data omset & gaji untuk bulan {activePayrollMonth}.
                </div>
              )}
            </div>
          </div>

          {/* Employee Omset vs Gaji Table */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-white">Rincian Produktivitas Per Karyawan</h3>
              <p className="text-[11px] text-white/45 mt-0.5">
                Omset per karyawan berasal dari Report Komisi Kluto (basis resmi hitung gaji, bebas Void), sedangkan Omset Aktual Kasir mengikuti Grand Total Report Transaksi Kluto.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/45">
                    <th className="py-2.5 pr-3">Karyawan</th>
                    <th className="py-2.5 pr-3">Cabang</th>
                    <th className="py-2.5 pr-3 text-right">Omset</th>
                    <th className="py-2.5 pr-3 text-right">Gaji Aktual</th>
                    <th className="py-2.5 pr-3 text-right">Rasio</th>
                    <th className="py-2.5 text-right">Selisih Bersih</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {[...teamAnalytics.employees]
                    .sort((a, b) => b.totalOmset - a.totalOmset)
                    .map((emp) => (
                      <tr key={`${emp.nama}-${emp.cabang}`} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-white">{emp.nama}</div>
                          <div className="text-[10px] text-white/45">
                            {emp.jabatan} {emp.tipeGaji !== 'Reguler' ? `• ${emp.tipeGaji}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-white/75">{emp.cabang}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-400">
                          {fmtRp(emp.totalOmset)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/85">
                          {fmtRp(emp.gajiAktual)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {emp.totalOmset > 0 ? (
                            <span
                              className={
                                emp.rasio <= 35
                                  ? 'text-emerald-400'
                                  : emp.rasio <= 50
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }
                            >
                              {emp.rasio.toFixed(1)}%
                            </span>
                          ) : (
                            <span className="text-white/35">Non-Omset</span>
                          )}
                        </td>
                        <td
                          className={`py-2.5 text-right font-mono tabular-nums font-medium ${
                            emp.margin >= 0 ? 'text-emerald-300' : 'text-rose-400'
                          }`}
                        >
                          {emp.margin >= 0 ? '+' : '-'}
                          {fmtRp(Math.abs(emp.margin))}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: MENU & PROMO ==================== */}
      {activeTab === 'menu_promo' && (
        <div className="space-y-5">
          {/* Category & Sort Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#041b16]/85 border border-white/10 rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'all', label: 'Semua' },
                { id: 'layanan', label: 'Layanan' },
                { id: 'produk', label: 'Produk' },
                { id: 'paket', label: 'Paket' }
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setMenuCategory(c.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    menuCategory === c.id
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-white/45 text-[11px]">Urutkan:</span>
              <button
                type="button"
                onClick={() => setMenuSort('omset')}
                className={`px-2.5 py-1 rounded-lg text-xs ${
                  menuSort === 'omset' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white'
                }`}
              >
                Omset
              </button>
              <button
                type="button"
                onClick={() => setMenuSort('qty')}
                className={`px-2.5 py-1 rounded-lg text-xs ${
                  menuSort === 'qty' ? 'bg-white/15 text-white' : 'text-white/50 hover:text-white'
                }`}
              >
                Qty Terjual
              </button>
            </div>
          </div>

          {/* Top 10 vs Bottom 10 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top 10 */}
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <ArrowUpRight className="w-4 h-4 text-emerald-400" />
                    Top 10 Paling Laku
                  </h3>
                  <p className="text-[11px] text-white/50">Penghasil penjualan tertinggi di periode ini</p>
                </div>
              </div>
              {topMenus.length > 0 ? (
                <div className="space-y-2.5">
                  {topMenus.slice(0, 10).map((item: any, idx: number) => {
                    const maxVal = menuSort === 'omset' ? topMenus[0]?.omset || 1 : topMenus[0]?.qty || 1;
                    const curVal = menuSort === 'omset' ? item.omset : item.qty;
                    const pct = Math.max(4, Math.min(100, (curVal / maxVal) * 100));
                    return (
                      <div key={`top-${item.nama}-${idx}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-white/90 font-medium">
                            <span className="text-emerald-400 font-mono mr-1.5">{idx + 1}.</span>
                            {item.nama}
                          </span>
                          <span className="font-mono tabular-nums text-emerald-300 shrink-0">
                            {fmtRp(item.omset)} <span className="text-white/50">({item.qty}x)</span>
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
                <p className="text-xs text-white/40 py-8 text-center">Belum ada data penjualan menu.</p>
              )}
            </div>

            {/* Bottom 10 */}
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white flex items-center gap-1.5">
                  <ArrowDownRight className="w-4 h-4 text-amber-400" />
                  Bottom 10 Kurang Laku
                </h3>
                <p className="text-[11px] text-white/50">
                  Kandidat evaluasi harga, bundling paket, atau promosi kasir
                </p>
              </div>
              {bottomMenus.length > 0 ? (
                <div className="divide-y divide-white/5">
                  {bottomMenus.slice(0, 10).map((item: any, idx: number) => (
                    <div key={`bot-${item.nama}-${idx}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate text-white/85">{item.nama}</p>
                        <p className="text-[10px] text-white/40 uppercase">{item.tipe} • Top: {item.cabangTop}</p>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <span className="text-amber-300 font-medium">{item.qty}x</span>
                        <span className="text-white/50 ml-2">{fmtRp(item.omset)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/40 py-8 text-center">Belum ada data menu.</p>
              )}
            </div>
          </div>

          {/* Promo Effectiveness Ranking */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-white">Efektivitas Promo & Paket Layanan</h3>
                <p className="text-[11px] text-white/50">
                  Mengukur omset, efek upsell terhadap rata-rata struk non-promo ({fmtRp(radarData?.promoRadar?.nonPromoAvgBasket || 0)}), dan daya tarik pelanggan baru
                </p>
              </div>
            </div>

            {(radarData?.promoRadar?.promoPerformance || []).length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/45">
                      <th className="py-2.5 pr-3">Nama Promo / Paket</th>
                      <th className="py-2.5 pr-3 text-right">Dipakai</th>
                      <th className="py-2.5 pr-3 text-right">Omset</th>
                      <th className="py-2.5 pr-3 text-right">AOV & Upsell</th>
                      <th className="py-2.5 pr-3 text-right">Cust Baru</th>
                      <th className="py-2.5 text-right">Rasio Diskon</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {radarData.promoRadar.promoPerformance.slice(0, 20).map((p: any, i: number) => (
                      <tr key={`${p.nama}-${i}`} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-white">{p.nama}</div>
                          <div className="text-[10px] text-white/45">
                            {p.jenis} • {p.status}
                            {p.periode ? ` • ${p.periode}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white">{p.usageCount}x</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-400 font-medium">
                          {fmtRp(p.omsetGenerated)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          <div className="text-white/85">{fmtShortRp(p.avgBasket)}</div>
                          <div className={`text-[10px] ${p.upsellDiffPct >= 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {p.upsellDiffPct >= 0 ? '+' : ''}
                            {p.upsellDiffPct}% vs normal
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/80">
                          {p.newCustomerPct}% <span className="text-white/40">({p.newCustomerCount})</span>
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-white/75">
                          {p.discountRatioPct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-white/45 py-6 text-center">
                Belum ada transaksi promo/paket tercatat pada periode ini.
              </p>
            )}
          </div>

          {/* Active Kluto Promos & Zero Usage Alert */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Promo & Paket Sedang Aktif di Kluto</h3>
                <span className="text-xs font-mono text-emerald-400">
                  {(radarData?.promoRadar?.activePromos?.length || 0) + (radarData?.promoRadar?.activePackages?.length || 0)} aktif
                </span>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-white/5 pr-1">
                {[...(radarData?.promoRadar?.activePromos || []), ...(radarData?.promoRadar?.activePackages || [])].length >
                0 ? (
                  [...(radarData?.promoRadar?.activePromos || []), ...(radarData?.promoRadar?.activePackages || [])]
                    .slice(0, 30)
                    .map((m: any) => (
                      <div key={m.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate text-white font-medium">{m.nama}</p>
                          <p className="text-[10px] text-white/45">
                            {m.kind === 'paket' ? 'Paket' : 'Promo'} • {m.cabang} • {m.periode || 'Tanpa batas'}
                          </p>
                        </div>
                        {m.daysRemaining !== null && (
                          <span
                            className={`text-[10px] font-mono shrink-0 ${
                              m.daysRemaining <= 3 ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {m.daysRemaining} hr lagi
                          </span>
                        )}
                      </div>
                    ))
                ) : (
                  <p className="text-xs text-white/40 py-6 text-center">
                    Jalankan Sync Kluto untuk membaca daftar Promo & Paket Aktif.
                  </p>
                )}
              </div>
            </div>

            <div className="bg-[#041b16]/85 border border-amber-500/20 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-amber-300">Promo Aktif Belum Ada Pembelinya (0x)</h3>
                <span className="text-xs font-mono text-amber-300">
                  {radarData?.promoRadar?.zeroUsageActivePromos?.length || 0}
                </span>
              </div>
              <p className="text-[11px] text-white/50">
                Promo/Paket ini berstatus Aktif di Kluto tetapi belum menghasilkan transaksi di periode ini.
              </p>
              <div className="max-h-56 overflow-y-auto divide-y divide-white/5 pr-1">
                {(radarData?.promoRadar?.zeroUsageActivePromos || []).length > 0 ? (
                  radarData.promoRadar.zeroUsageActivePromos.slice(0, 25).map((m: any) => (
                    <div key={m.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate text-white/85">{m.nama}</p>
                        <p className="text-[10px] text-white/45">
                          {m.jenis} • {m.cabang}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono text-amber-300/80 shrink-0">
                        {m.periode || 'Aktif'}
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-white/40 py-6 text-center">
                    Semua promo aktif sudah mencatatkan pemakaian (atau belum ada data promo tersinkron).
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: RANKING TIM ==================== */}
      {activeTab === 'ranking_tim' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#041b16]/85 border border-white/10 rounded-2xl p-4">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-white">Ranking Kinerja Tim Penghasil Omset ({activePayrollMonth})</h3>
              <p className="text-[11px] text-white/55">
                Bebas bias Qty (Coloring vs Cuci adil) • Patokan P90 per divisi: Omset {teamAnalytics.weights.wOmset}% • Margin {teamAnalytics.weights.wMargin}% • Omset/Hari {teamAnalytics.weights.wDaily}%
                {teamAnalytics.hasRetentionData ? ` • Repeat ${teamAnalytics.weights.wRetention}%` : ''} • Produk {teamAnalytics.weights.wProduk}% • Disiplin {teamAnalytics.weights.wDisiplin}%
              </p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {['Semua', 'Stylist', 'Therapist', 'Lainnya'].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDivisionFilter(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    divisionFilter === d
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          {/* Top 3 Podium */}
          {teamAnalytics.ranked.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {teamAnalytics.ranked.slice(0, 3).map((emp, idx) => (
                <div
                  key={`podium-${emp.nama}-${idx}`}
                  className={`border rounded-2xl p-4 space-y-2.5 ${
                    idx === 0
                      ? 'bg-emerald-500/10 border-emerald-400/40'
                      : 'bg-[#041b16]/85 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold text-emerald-400">
                      #{idx + 1} • {emp.tier}
                    </span>
                    <span className="text-lg font-mono font-bold text-white tabular-nums">{emp.score}/100</span>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white truncate">{emp.nama}</p>
                    <p className="text-[11px] text-white/50 truncate">
                      {emp.jabatan} • {emp.cabang}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-white/10 grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-white/40 block text-[10px]">Omset</span>
                      <span className="text-emerald-300">{fmtShortRp(emp.totalOmset)}</span>
                    </div>
                    <div>
                      <span className="text-white/40 block text-[10px]">Omset/Hr</span>
                      <span className="text-white">{fmtShortRp(emp.omsetPerHari)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-white/40 block text-[10px]">Margin</span>
                      <span className={emp.margin >= 0 ? 'text-emerald-200' : 'text-rose-400'}>
                        {fmtShortRp(emp.margin)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Full Ranking Table */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/45">
                    <th className="py-2.5 pr-3">#</th>
                    <th className="py-2.5 pr-3">Nama & Divisi</th>
                    <th className="py-2.5 pr-3">Cabang</th>
                    <th className="py-2.5 pr-3 text-right">Omset & /Hari</th>
                    <th className="py-2.5 pr-3 text-right">Margin Bersih</th>
                    <th className="py-2.5 pr-3 text-right">Produk</th>
                    {teamAnalytics.hasRetentionData && <th className="py-2.5 pr-3 text-right">Repeat</th>}
                    <th className="py-2.5 pr-3 text-right">Disiplin</th>
                    <th className="py-2.5 text-right">Skor & Rincian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {teamAnalytics.ranked.map((emp, idx) => (
                    <tr key={`${emp.nama}-${idx}`} className="hover:bg-white/[0.02]">
                      <td className="py-2.5 pr-3 font-mono text-white/50">{idx + 1}</td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">{emp.nama}</span>
                          <span
                            className={`text-[10px] font-medium ${
                              emp.tier === 'Bintang'
                                ? 'text-emerald-400'
                                : emp.tier === 'Solid'
                                ? 'text-sky-300'
                                : 'text-amber-400'
                            }`}
                          >
                            {emp.tier}
                          </span>
                        </div>
                        <div className="text-[10px] text-white/45">{emp.jabatan}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-white/75">{emp.cabang}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                        <div className="text-emerald-400 font-medium">{fmtRp(emp.totalOmset)}</div>
                        <div className="text-[10px] text-white/45">{fmtShortRp(emp.omsetPerHari)}/hr</div>
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right font-mono tabular-nums ${
                          emp.margin >= 0 ? 'text-white/85' : 'text-rose-400'
                        }`}
                      >
                        {fmtRp(emp.margin)}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/75">
                        {fmtShortRp(emp.omsetProduk)}
                      </td>
                      {teamAnalytics.hasRetentionData && (
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/80">
                          {emp.retentionKnownTrx > 0 ? `${emp.repeatRate}%` : '-'}
                        </td>
                      )}
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/75 whitespace-nowrap">
                        {emp.effectiveDays} hr{' '}
                        {emp.telat > 0 && <span className="text-amber-400">({emp.telat} tlt)</span>}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        <div
                          className={`font-semibold ${
                            emp.tier === 'Bintang'
                              ? 'text-emerald-300'
                              : emp.tier === 'Solid'
                              ? 'text-sky-300'
                              : 'text-amber-300'
                          }`}
                        >
                          {emp.score}
                        </div>
                        <div className="text-[9px] text-white/40 whitespace-nowrap">
                          O:{emp.breakdown.omset} M:{emp.breakdown.margin} H:{emp.breakdown.daily}
                          {teamAnalytics.hasRetentionData ? ` R:${emp.breakdown.retention}` : ''} P:{emp.breakdown.produk} D:{emp.breakdown.disiplin}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {teamAnalytics.ranked.length === 0 && (
                    <tr>
                      <td colSpan={teamAnalytics.hasRetentionData ? 9 : 8} className="py-8 text-center text-white/40">
                        {loadingPayroll ? 'Memuat ranking karyawan...' : 'Tidak ada data karyawan di filter ini.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Separate Support / Non-Omset Team Section */}
          {teamAnalytics.supportRanked.length > 0 && (
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-5 space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Tim Support / Non-Omset (Kasir, Cuci, Parkir, Manager)</h3>
                <p className="text-[11px] text-white/50">
                  Dipisahkan dari ranking omset — dievaluasi berdasarkan konsistensi kehadiran & ketepatan waktu.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-white/45">
                      <th className="py-2 pr-3">Nama & Jabatan</th>
                      <th className="py-2 pr-3">Cabang</th>
                      <th className="py-2 pr-3">Tipe Gaji</th>
                      <th className="py-2 pr-3 text-right">Hadir / Telat</th>
                      <th className="py-2 text-right">Skor Disiplin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {teamAnalytics.supportRanked.map((emp, idx) => (
                      <tr key={`sup-${emp.nama}-${idx}`} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-white">{emp.nama}</div>
                          <div className="text-[10px] text-white/45">{emp.jabatan}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-white/75">{emp.cabang}</td>
                        <td className="py-2.5 pr-3 text-white/65">{emp.tipeGaji}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white/75">
                          {emp.effectiveDays} hr {emp.telat > 0 && <span className="text-amber-400">({emp.telat} tlt)</span>}
                        </td>
                        <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-emerald-300">
                          {emp.disiplinScore}/100
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 5: PELANGGAN & WIN-BACK ==================== */}
      {activeTab === 'pelanggan' && (
        <div className="space-y-5">
          {/* 4 Customer Health KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-white/50">VIP Loyal (≥ 2x)</span>
              <p className="text-2xl font-semibold text-emerald-400 font-mono tabular-nums">
                {(radarData?.customerRadar?.vipCount || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-white/45">
                Dari {(radarData?.customerRadar?.totalUniqueCustomers || 0).toLocaleString('id-ID')} pelanggan
              </p>
            </div>
            <div className="bg-[#041b16]/85 border border-amber-500/25 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-amber-300/80">
                Mulai Dingin ({coldDays}–{churnDays - 1} hr)
              </span>
              <p className="text-2xl font-semibold text-amber-400 font-mono tabular-nums">
                {(radarData?.customerRadar?.coolingCount || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-white/50">Prioritas utama di-follow up WA</p>
            </div>
            <div className="bg-[#041b16]/85 border border-rose-500/25 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-rose-300/80">
                Risiko Hilang (≥ {churnDays} hr)
              </span>
              <p className="text-2xl font-semibold text-rose-400 font-mono tabular-nums">
                {(radarData?.customerRadar?.churnCount || 0).toLocaleString('id-ID')}
              </p>
              <p className="text-[11px] text-white/50">Pelanggan repeat lama belum kembali</p>
            </div>
            <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-1">
              <span className="text-[11px] uppercase tracking-wider text-white/50">Potensi Win-Back</span>
              <p className="text-xl font-semibold text-white font-mono tabular-nums">
                {fmtRp(radarData?.customerRadar?.potentialWinBackValue || 0)}
              </p>
              <p className="text-[11px] text-white/45">Estimasi 1x kunjungan kembali</p>
            </div>
          </div>

          {/* Segment Selector + Threshold Controls */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { id: 'cooling', label: `Mulai Dingin (${radarData?.customerRadar?.coolingCount || 0})` },
                  { id: 'churn', label: `Risiko Hilang (${radarData?.customerRadar?.churnCount || 0})` },
                  { id: 'vip', label: `VIP Loyal (${radarData?.customerRadar?.vipLoyal?.length || 0})` },
                  { id: 'onetime', label: `1x Tidak Balik (${radarData?.customerRadar?.oneTimeCount || 0})` }
                ].map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setCustomerSegment(seg.id as any)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      customerSegment === seg.id
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-xs flex-wrap">
                <label className="text-white/50 flex items-center gap-1.5">
                  Batas hari:
                  <select
                    value={coldDays}
                    onChange={(e) => setColdDays(Number(e.target.value))}
                    className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value={30}>30 hari</option>
                    <option value={45}>45 hari</option>
                    <option value={60}>60 hari</option>
                  </select>
                </label>
                <label className="text-white/50 flex items-center gap-1.5">
                  Min kunjungan:
                  <select
                    value={minVisits}
                    onChange={(e) => setMinVisits(Number(e.target.value))}
                    className="bg-black/40 border border-white/10 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value={1}>≥ 1x</option>
                    <option value={2}>≥ 2x</option>
                    <option value={3}>≥ 3x</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-white/35 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Cari nama pelanggan, nomor HP, atau layanan favorit..."
                className="w-full bg-black/30 border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-emerald-400/50"
              />
            </div>
          </div>

          {/* Customer List */}
          <div className="bg-[#041b16]/85 border border-white/10 rounded-2xl divide-y divide-white/5 overflow-hidden">
            {filteredCustomers.length > 0 ? (
              filteredCustomers.slice(0, 60).map((c: any) => {
                const waUrl = buildWaLink(
                  c.waPhone,
                  c.nama,
                  c.lastItems?.[0] || c.favoriteItem,
                  c.favoriteBranch,
                  customerSegment
                );
                return (
                  <div
                    key={c.key}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.02]"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-white">{c.nama}</span>
                        <span className="text-[11px] font-mono text-white/45">{c.hp || 'Tanpa HP'}</span>
                        <span className="text-[11px] text-emerald-300/85">• {c.favoriteBranch}</span>
                      </div>
                      <p className="text-xs text-white/60 truncate">
                        Terakhir: <span className="text-white/85">{fmtDateShort(c.lastVisitISO)}</span> (
                        <span
                          className={
                            c.daysSince >= churnDays
                              ? 'text-rose-400 font-medium'
                              : c.daysSince >= coldDays
                              ? 'text-amber-300 font-medium'
                              : 'text-emerald-400'
                          }
                        >
                          {c.daysSince} hari lalu
                        </span>
                        ) • Layanan: <span className="text-white/80">{c.lastItems?.join(', ') || c.favoriteItem}</span>
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                      <div className="text-left sm:text-right font-mono tabular-nums">
                        <div className="text-xs font-semibold text-emerald-400">{fmtRp(c.totalSpend)}</div>
                        <div className="text-[11px] text-white/50">{c.visitCount}x kunjungan</div>
                      </div>
                      {waUrl ? (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          Chat WA
                        </a>
                      ) : (
                        <span className="text-[11px] text-white/30 px-2">No WA -</span>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-10 text-center text-xs text-white/45 px-4">
                {hasStoredTrx
                  ? 'Tidak ada pelanggan yang cocok pada segmen & filter ini.'
                  : 'Tarik data Kluto terlebih dahulu (disarankan 90 hari terakhir) agar Radar Pelanggan terisi otomatis.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODAL: SYNC KLUTO RADAR ==================== */}
      {showSyncModal && (
        <div
          className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowSyncModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#05211b] border border-white/15 rounded-3xl p-6 space-y-5 max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y"
            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-semibold text-white">Tarik Data Kluto ke Radar</h3>
                <p className="text-xs text-white/55 mt-0.5">
                  Menarik transaksi lengkap, Void, Promo Aktif, Paket & WA Pelanggan ke lokal VPS
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                className="p-1.5 text-white/50 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Hari Ini', p: 'today' as DatePreset },
                { label: '7 Hari', p: '7d' as DatePreset },
                { label: '30 Hari', p: '30d' as DatePreset },
                { label: '90 Hari (Backfill Pelanggan)', p: '90d' as DatePreset }
              ].map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={() => {
                    const r = getPresetRange(b.p);
                    setSyncStart(r.start);
                    setSyncEnd(r.end);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs text-white/85"
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-white/55 block mb-1">Tanggal Mulai</label>
                <input
                  type="date"
                  value={syncStart}
                  onChange={(e) => setSyncStart(e.target.value)}
                  className="w-full bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-white/55 block mb-1">Tanggal Akhir</label>
                <input
                  type="date"
                  value={syncEnd}
                  onChange={(e) => setSyncEnd(e.target.value)}
                  className="w-full bg-black/35 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                />
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-white/75 cursor-pointer bg-white/[0.03] border border-white/10 rounded-xl p-3">
              <input
                type="checkbox"
                checked={syncRadarOnly}
                onChange={(e) => setSyncRadarOnly(e.target.checked)}
                className="mt-0.5 accent-emerald-500"
              />
              <span>
                <b className="text-white block">Mode Cepat Khusus Radar (Disarankan)</b>
                Simpan hanya ke database analitik lokal VPS tanpa mengubah sheet komisi/gaji di Google Sheets.
              </span>
            </label>

            {syncStatus && (
              <div className="bg-black/40 border border-white/10 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className={syncStatus.isRunning ? 'text-emerald-300 font-medium' : 'text-white/70'}>
                    {syncStatus.isRunning
                      ? `Berjalan: Hari ${syncStatus.currentDayIndex || 0}/${syncStatus.totalDays || '?'} (${syncStatus.currentDateDisplay || '...'})`
                      : syncStatus.lastError
                      ? `Error: ${syncStatus.lastError}`
                      : 'Siap / Selesai'}
                  </span>
                </div>
                {Array.isArray(syncStatus.logs) && syncStatus.logs.length > 0 && (
                  <div className="max-h-36 overflow-y-auto text-[11px] font-mono text-white/60 space-y-1">
                    {syncStatus.logs.slice(-12).map((line: string, i: number) => (
                      <div key={i}>{line}</div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={syncTriggering || syncStatus?.isRunning}
              onClick={() => handleTriggerSync(syncStart, syncEnd, syncRadarOnly)}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#031a15] text-xs font-semibold flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${syncStatus?.isRunning ? 'animate-spin' : ''}`} />
              {syncStatus?.isRunning ? 'Sedang Menarik Data Kluto...' : 'Mulai Tarik Data Sekarang'}
            </button>
          </div>
        </div>
      )}

      {/* ==================== MODAL: DISCORD WEBHOOK SETTINGS ==================== */}
      {showDiscordModal && (
        <div
          className="fixed inset-0 z-[150] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setShowDiscordModal(false)}
        >
          <div
            className="w-full max-w-lg bg-[#05211b] border border-white/15 rounded-3xl p-6 space-y-5 max-h-[88dvh] overflow-y-auto overscroll-contain touch-pan-y"
            style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-semibold text-white">Laporan Otomatis Discord</h3>
                <p className="text-xs text-white/55 mt-0.5">
                  Kirim ringkasan harian, alert Void & rekap mingguan ke channel Discord Owner
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDiscordModal(false)}
                className="p-1.5 text-white/50 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-medium text-white/80 block">Discord Webhook URL</label>
              {discordCfg?.hasWebhook && (
                <div className="flex items-center justify-between gap-2 text-[11px] bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2">
                  <span className="font-mono text-emerald-300 truncate">{discordCfg.webhookMasked}</span>
                  <button
                    type="button"
                    onClick={() => handleSaveDiscord(true)}
                    className="text-rose-300 hover:text-rose-200 shrink-0 font-medium"
                  >
                    Hapus
                  </button>
                </div>
              )}
              <input
                type="url"
                value={webhookInput}
                onChange={(e) => setWebhookInput(e.target.value)}
                placeholder={
                  discordCfg?.hasWebhook
                    ? 'Tempel URL baru jika ingin mengganti webhook...'
                    : 'https://discord.com/api/webhooks/...'
                }
                className="w-full bg-black/35 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-emerald-400/50"
              />
              <p className="text-[11px] text-white/45">
                Cara ambil: Discord Channel → Edit Channel → Integrations → Webhooks → Copy Webhook URL.
              </p>
            </div>

            <div className="space-y-3 bg-white/[0.03] border border-white/10 rounded-2xl p-4">
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dailyEnabled}
                    onChange={(e) => setDailyEnabled(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Ringkasan Harian Otomatis (WIB)</span>
                </label>
                <input
                  type="time"
                  value={dailyTime}
                  onChange={(e) => setDailyTime(e.target.value)}
                  className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/5">
                <label className="flex items-center gap-2 text-xs text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={weeklyEnabled}
                    onChange={(e) => setWeeklyEnabled(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  <span>Rekap Mingguan Otomatis</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={weeklyDay}
                    onChange={(e) => setWeeklyDay(Number(e.target.value))}
                    className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white"
                  >
                    <option value={1}>Senin</option>
                    <option value={2}>Selasa</option>
                    <option value={3}>Rabu</option>
                    <option value={4}>Kamis</option>
                    <option value={5}>Jumat</option>
                    <option value={6}>Sabtu</option>
                    <option value={0}>Minggu</option>
                  </select>
                  <input
                    type="time"
                    value={weeklyTime}
                    onChange={(e) => setWeeklyTime(e.target.value)}
                    className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs text-white font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-white/80 pt-2 border-t border-white/5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={voidAlertEnabled}
                  onChange={(e) => setVoidAlertEnabled(e.target.checked)}
                  className="accent-emerald-500"
                />
                <span>Sertakan rincian nota Void jika ada transaksi dibatalkan</span>
              </label>
            </div>

            {discordFeedback && (
              <div
                className={`text-xs rounded-xl px-3.5 py-2.5 border ${
                  discordFeedback.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                }`}
              >
                {discordFeedback.text}
              </div>
            )}

            <button
              type="button"
              disabled={discordSaving}
              onClick={() => handleSaveDiscord(false)}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-[#031a15] text-xs font-semibold"
            >
              {discordSaving ? 'Menyimpan...' : 'Simpan Pengaturan Discord'}
            </button>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <p className="text-[11px] text-white/50">Kirim uji coba / laporan manual sekarang:</p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!discordCfg?.hasWebhook || discordSending !== null}
                  onClick={() => handleSendDiscordNow('daily')}
                  className="py-2.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-40 border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-300" />
                  {discordSending === 'daily' ? 'Mengirim...' : 'Kirim Harian'}
                </button>
                <button
                  type="button"
                  disabled={!discordCfg?.hasWebhook || discordSending !== null}
                  onClick={() => handleSendDiscordNow('weekly')}
                  className="py-2.5 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-40 border border-white/10 text-xs font-medium text-white flex items-center justify-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5 text-emerald-300" />
                  {discordSending === 'weekly' ? 'Mengirim...' : 'Kirim Mingguan'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
