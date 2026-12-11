import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  RefreshCw, 
  MapPin, 
  Filter, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  TrendingUp, 
  Users, 
  DollarSign, 
  Wallet,
  ChevronRight,
  ChevronDown,
  Search,
  Calendar,
  X,
  Pencil,
  Trash2,
  Plus,
  Info,
  Star,
  BarChart3,
  Building2,
  Percent,
  Award,
  UserCheck,
  UserX,
  UserPlus,
  SlidersHorizontal
} from 'lucide-react';
import { 
  api 
} from '../services/apiService';
import { getAllowedLibur, getStandardWorkDays } from '../services/policyConfig';
import { User, isOwner, isStatusInactive, normalizeTipeGaji, TipeGaji } from '../types';

const SkeletonItem = ({ className = "" }: { className?: string }) => (
  <div className={`skeleton-shimmer rounded-xl ${className}`} />
);

export function getEmployeeRoles(jabatanStr: string) {
  if (!jabatanStr) return { isPKL: false, isStylist: false };
  const roles = String(jabatanStr).split(",").map(r => r.toLowerCase().trim());
  const isPKL = roles.some(r => r.indexOf("pkl") !== -1);
  const isStylist = roles.some(r => r === "stylist");
  return { isPKL, isStylist };
}

export const DEFAULT_POINT_PRODUK = [
  { produk: "Celana Dalam", komisi: 2000, point: 0.5 },
  { produk: "Sisir Bulu Mata", komisi: 5000, point: 0.5 },
  { produk: "Vitamin Kuku", komisi: 5000, point: 1 },
  { produk: "Mylea Hair Tonic", komisi: 15000, point: 1 },
  { produk: "Oshine", komisi: 10000, point: 2 },
  { produk: "Serum Eyelash Lashboost", komisi: 10000, point: 1 },
  { produk: "Morphosis Bundling Treatment", komisi: 100000, point: 10 },
  { produk: "Morphosis Sublimis Oil", komisi: 100000, point: 10 },
  { produk: "Morphosis Sublimis Shine", komisi: 100000, point: 10 },
  { produk: "Collagen S", komisi: 5000, point: 0.5 },
  { produk: "Collagen M", komisi: 10000, point: 1 },
  { produk: "Collagen L", komisi: 15000, point: 1.5 },
  { produk: "Collagen XL", komisi: 20000, point: 2 },
  { produk: "Collagen XXL", komisi: 25000, point: 2.5 }
];

export function getProductPointAndKomisi(entry: any, pointProdukList?: any[]) {
  const listToUse = (pointProdukList && pointProdukList.length > 0) ? pointProdukList : DEFAULT_POINT_PRODUK;
  
  const itemText = entry.item || entry.Item || entry.produk || entry.Produk || "";
  const skuText = entry.sku || entry.SKU || "";
  
  const normItem = itemText.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
  const normSku = skuText.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
  
  const info = listToUse.find((p: any) => {
    const pName = (p.produk || "").toLowerCase().trim().replace(/[^a-z0-9]/g, "");
    return pName && (
      (normItem && normItem === pName) || 
      (normItem && normItem.indexOf(pName) !== -1) || 
      (normItem && pName.indexOf(normItem) !== -1) || 
      (normSku && normSku === pName) || 
      (normSku && normSku.indexOf(pName) !== -1)
    );
  });
  
  if (info) {
    return { point: Number(info.point || 0), komisi: Number(info.komisi || 0) };
  }
  
  const cleanSku = skuText.toLowerCase().trim();
  const isBeautyProduct = 
    cleanSku.indexOf("prd-clg") === 0 || 
    cleanSku === "prd-osh" ||         
    cleanSku === "prd-selb" ||        
    cleanSku === "prd-vtk" ||         
    cleanSku === "prd-ssal" ||        
    cleanSku === "prd-cd";
  
  let fallbackKomisi = 0;
  let fallbackPoint = 1;
  
  if (cleanSku === "prd-osh") {
    fallbackKomisi = 10000;
    fallbackPoint = 2;
  } else if (cleanSku === "prd-cd") {
    fallbackKomisi = 2000;
    fallbackPoint = 0.5;
  } else if (cleanSku === "prd-ssal") {
    fallbackKomisi = 5000;
    fallbackPoint = 0.5;
  } else if (cleanSku === "prd-vtk") {
    fallbackKomisi = 5000;
    fallbackPoint = 1;
  } else if (cleanSku === "prd-selb") {
    fallbackKomisi = 10000;
    fallbackPoint = 1;
  } else if (cleanSku.indexOf("prd-clg-s") === 0) {
    fallbackKomisi = 5000;
    fallbackPoint = 0.5;
  } else if (cleanSku.indexOf("prd-clg-m") === 0) {
    fallbackKomisi = 10000;
    fallbackPoint = 1;
  } else if (cleanSku.indexOf("prd-clg-l") === 0) {
    fallbackKomisi = 15000;
    fallbackPoint = 1.5;
  } else if (cleanSku.indexOf("prd-clg-xl") === 0) {
    fallbackKomisi = 20000;
    fallbackPoint = 2;
  } else if (cleanSku.indexOf("prd-clg-xxl") === 0) {
    fallbackKomisi = 25000;
    fallbackPoint = 2.5;
  } else if (isBeautyProduct) {
    fallbackKomisi = Math.round((Number(entry.harga_item || entry.Harga_Item || entry.harga || 0)) * 0.10);
  }
  
  return { point: fallbackPoint, komisi: fallbackKomisi };
}

interface StudentPerformance {
  nama: string;
  totalHadir: number;
  totalTelat: number;
  totalAbsen: number;
  quotaLibur: number;
  isBolos: boolean;
  kepatuhan: number;
}

interface EmployeeProfile {
  nama: string;
  divisi: string;
  jabatan?: string;
  cabang: string;
  gaji_akhir: number;
  kasbon: number;
}

interface StudentStatus {
  nama: string;
  status: string;
  time: string;
  isLate: boolean;
  isHalfDay: boolean;
  cabang: string;
}

interface DashboardData {
  summary: {
    totalKaryawan: number;
    hadirHariIni: number;
    telatHariIni: number;
    liburHariIni: number;
  };
  stats: StudentPerformance[];
  dailyStatus: StudentStatus[];
  analytics: {
    topDisiplin: { nama: string; kepatuhan: number }[];
    topTelat: { nama: string; totalTelat: number }[];
    topBolos: { nama: string; totalAbsen: number; quotaLibur: number }[];
  };
  gajiStats: (EmployeeProfile & { 
    sisa_gaji: number;
    gaji_aktual: number;
    gaji_pokok?: number;
    hadir?: number;
    total_kasbon: number;
    total_potongan?: number;
    potongan_list?: any[];
    tipe_gaji?: TipeGaji;
    hari_masuk_manual?: number;
    bonus_absen: number;
    total_komisi: number;
    total_point: number;
    point_rp: number;
    email: string;
    libur_points: number;
    total_transferred: number;
    hariLibur?: number;
    gaji_harian_precise?: number;
    komisi_layanan?: number;
    komisi_produk?: number;
    komisi_tambahan?: number;
    komisi_tambahan_list?: any[];
    kasbon_list?: any[];
    import_komisi?: any[];
    transaksi_prod?: any[];
    point_produk?: any[];
    _hasFullDetails?: boolean;
    gaji_treatment_all?: number;
    gaji_kehadiran_net?: number;
    total_products_sold?: number;
    total_omset_layanan: number;
    total_omset_produk: number;
    total_omset: number;
    rasio_gaji_omset: number;
    multiplier_omset: number;
    margin_kontribusi: number;
  })[];
}

const hrHubMemoryCache: {
  attendanceData: any[];
  employeeData: any[];
  masterGajiData: any[];
  potonganData: any[];
  harianManualData: any[];
  hariKhusus: any[];
  hariLibur: any[];
  hariIzin: any[];
  salaryDetails: any[];
  salaryMonthCache: Record<string, any[]>;
  lastFetchTime: number;
} = {
  attendanceData: [],
  employeeData: [],
  masterGajiData: [],
  potonganData: [],
  harianManualData: [],
  hariKhusus: [],
  hariLibur: [],
  hariIzin: [],
  salaryDetails: [],
  salaryMonthCache: {},
  lastFetchTime: 0
};

export const HRHub: React.FC<{ user?: User | null, externalSelectedStat?: any, onExternalSelect?: (val: any) => void, onSalaryDetailToggle?: (isOpen: boolean) => void }> = ({ user, externalSelectedStat, onExternalSelect, onSalaryDetailToggle }) => {
  const isOwnerUser = isOwner(user);
  const [activeTab, setActiveTab] = useState<'harian' | 'performa' | 'gaji' | 'omset' | 'karyawan'>('harian');

  useEffect(() => {
    if (!isOwnerUser && activeTab === 'omset') {
      setActiveTab('harian');
    }
  }, [isOwnerUser, activeTab]);
  
  // Safe LocalStorage Wrapper
  const safeSetItem = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      console.warn(`LocalStorage write failed for ${key}:`, e);
    }
  };

  const [attendanceData, setAttendanceData] = useState<any[]>(() => {
    if (hrHubMemoryCache.attendanceData.length > 0) return hrHubMemoryCache.attendanceData;
    try {
      const saved = localStorage.getItem('glow_attendance_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.attendanceData = parsed;
      }
      return parsed;
    } catch (e) { return []; }
  });
  const [employeeData, setEmployeeData] = useState<any[]>(() => {
    if (hrHubMemoryCache.employeeData.length > 0) return hrHubMemoryCache.employeeData;
    try {
      const saved = localStorage.getItem('glow_employee_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.employeeData = parsed;
      }
      return parsed;
    } catch (e) { return []; }
  });
  const [hariKhusus, setHariKhusus] = useState<any[]>(() => {
    if (hrHubMemoryCache.hariKhusus.length > 0) return hrHubMemoryCache.hariKhusus;
    try {
      const saved = localStorage.getItem('glow_hari_khusus_cache');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });
  const [hariLibur, setHariLibur] = useState<any[]>(() => {
    if (hrHubMemoryCache.hariLibur.length > 0) return hrHubMemoryCache.hariLibur;
    try {
      const saved = localStorage.getItem('glow_hari_libur_cache');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });
  const [hariIzin, setHariIzin] = useState<any[]>(() => {
    if (hrHubMemoryCache.hariIzin.length > 0) return hrHubMemoryCache.hariIzin;
    try {
      const saved = localStorage.getItem('glow_hari_izin_cache');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });
  const [masterGajiData, setMasterGajiData] = useState<any[]>(() => {
    if (hrHubMemoryCache.masterGajiData.length > 0) return hrHubMemoryCache.masterGajiData;
    try {
      const saved = localStorage.getItem('glow_master_gaji_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.masterGajiData = parsed;
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  });
  const [potonganData, setPotonganData] = useState<any[]>(() => {
    if (hrHubMemoryCache.potonganData.length > 0) return hrHubMemoryCache.potonganData;
    try {
      const saved = localStorage.getItem('glow_potongan_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.potonganData = parsed;
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  });
  const [harianManualData, setHarianManualData] = useState<any[]>(() => {
    if (hrHubMemoryCache.harianManualData.length > 0) return hrHubMemoryCache.harianManualData;
    try {
      const saved = localStorage.getItem('glow_harian_manual_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.harianManualData = parsed;
      }
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  });
  const [empStatusFilter, setEmpStatusFilter] = useState<'Aktif' | 'Tidak Aktif' | 'Semua'>('Aktif');
  const [empBranchFilter, setEmpBranchFilter] = useState<string>('Semua');
  const [empSearchTerm, setEmpSearchTerm] = useState<string>('');
  const [editingEmployee, setEditingEmployee] = useState<{
    nama: string;
    email: string;
    status: 'Aktif' | 'Tidak Aktif';
    keluar_tgl: string;
    jabatan: string;
    jam_khusus: string;
    id_pegawai: string;
    tipe_gaji: TipeGaji;
    cabang: string;
  } | null>(null);
  const [isSavingEmployee, setIsSavingEmployee] = useState(false);
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [addEmployeeForm, setAddEmployeeForm] = useState<{
    nama: string;
    jabatan: string;
    cabang: string;
    tipe_gaji: TipeGaji;
    bulan_berlaku: string;
    gaji_pokok: string;
    uang_makan: string;
    email: string;
    password: string;
  }>({
    nama: '',
    jabatan: 'Cuci / OB',
    cabang: 'Pagebangan',
    tipe_gaji: 'Flat',
    bulan_berlaku: new Date().toLocaleDateString('en-CA').slice(0, 7),
    gaji_pokok: '',
    uang_makan: '',
    email: '',
    password: ''
  });
  const [isAddingEmployee, setIsAddingEmployee] = useState(false);
  const [potonganDialog, setPotonganDialog] = useState<{
    show: boolean;
    isEdit: boolean;
    data: {
      tanggal: string;
      item: string;
      nominal: string;
      email: string;
      nama: string;
      oldData?: { tanggal: string; item: string; nominal: number };
    };
  }>({
    show: false,
    isEdit: false,
    data: { tanggal: new Date().toISOString().slice(0, 10), item: '', nominal: '', email: '', nama: '' }
  });
  const [isSubmittingPotongan, setIsSubmittingPotongan] = useState(false);
  const [harianManualDraft, setHarianManualDraft] = useState<string>('');
  const [isSavingHarianManual, setIsSavingHarianManual] = useState(false);
  const [editingSalaryTarget, setEditingSalaryTarget] = useState<{
    nama: string;
    email: string;
    id_pegawai: string;
    jabatan: string;
    tipe_gaji: TipeGaji;
  } | null>(null);
  const [salaryForm, setSalaryForm] = useState<{
    bulan_berlaku: string;
    old_bulan_berlaku: string;
    gaji_pokok: string;
    uang_makan: string;
    bonus_disiplin: string;
    target_omset: string;
    isEditingExisting: boolean;
  }>({
    bulan_berlaku: new Date().toISOString().slice(0, 7),
    old_bulan_berlaku: '',
    gaji_pokok: '',
    uang_makan: '',
    bonus_disiplin: '',
    target_omset: '',
    isEditingExisting: false
  });
  const [isSavingMasterGaji, setIsSavingMasterGaji] = useState(false);
  const [confirmDeleteMasterBulan, setConfirmDeleteMasterBulan] = useState<string | null>(null);
  const [karyawanToast, setKaryawanToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [loading, setLoading] = useState(!attendanceData.length && !employeeData.length);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [dailyFilter, setDailyFilter] = useState<'Hadir' | 'Libur' | 'Telat' | null>(null);
  const [reportSort, setReportSort] = useState<'skor' | 'hadir' | 'telat' | 'bolos'>('skor');
  const [gajiSort, setGajiSort] = useState<'total' | 'komisi' | 'point' | 'absen'>('total');
  const [omsetSort, setOmsetSort] = useState<'omset_tinggi' | 'efisien' | 'beban_tinggi' | 'gaji_tinggi'>('omset_tinggi');
  const [omsetChartMode, setOmsetChartMode] = useState<'total' | 'treatment' | 'produk'>('total');
  const [isMockData, setIsMockData] = useState(false);
  const [localSelectedStat, setLocalSelectedStat] = useState<StudentPerformance | null>(null);
  
  const [salaryDetails, setSalaryDetails] = useState<any[]>(() => {
    if (hrHubMemoryCache.salaryDetails.length > 0) return hrHubMemoryCache.salaryDetails;
    try {
      const saved = localStorage.getItem('glow_salary_details_cache');
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        hrHubMemoryCache.salaryDetails = parsed;
        parsed.forEach((item: any) => {
          const m = item.sourceMonth || item.periode;
          if (m) {
            const key = `${m}_0`;
            if (!hrHubMemoryCache.salaryMonthCache[key]) {
              hrHubMemoryCache.salaryMonthCache[key] = [];
            }
            hrHubMemoryCache.salaryMonthCache[key].push({ ...item, sourceMonth: m });
          }
        });
      }
      return parsed;
    } catch (e) { return []; }
  });
  const salaryMonthCacheRef = useRef<Record<string, any[]>>(hrHubMemoryCache.salaryMonthCache);
  const [loadingSalary, setLoadingSalary] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState<number>(hrHubMemoryCache.lastFetchTime);
  
  const [selectedSalaryStat, setSelectedSalaryStat] = useState<any | null>(null);
  const [loadingDetailPayload, setLoadingDetailPayload] = useState<boolean>(false);
  const [showPointDetails, setShowPointDetails] = useState<boolean>(false);
  const [showCommissionDetails, setShowCommissionDetails] = useState<boolean>(false);
  const [commissionTab, setCommissionTab] = useState<'treatment' | 'produk' | 'tambahan'>('treatment');
  const [transferInput, setTransferInput] = useState<{empEmail: string, month: string} | null>(null);
  const [transferAmount, setTransferAmount] = useState("");
  const [transferDate, setTransferDate] = useState(new Date().toISOString().slice(0, 10));

  const [transfers, setTransfers] = useState<Record<string, {amount: number, date: string}[]>>(() => {
    try {
      const saved = localStorage.getItem('glow_salary_transfers');
      return saved ? JSON.parse(saved) : {};
    } catch (e) { return {}; }
  });

  const [kasbonDialog, setKasbonDialog] = useState<{
    show: boolean;
    isEdit: boolean;
    data: {
      tanggal: string;
      item: string;
      nominal: string;
      email: string;
      nama: string;
      oldData?: any;
    };
  }>({
    show: false,
    isEdit: false,
    data: { tanggal: new Date().toISOString().slice(0, 10), item: "", nominal: "", email: "", nama: "" }
  });

  const [isSubmittingKasbon, setIsSubmittingKasbon] = useState(false);
  const [kasbonAdjustMode, setKasbonAdjustMode] = useState<'direct' | 'add' | 'subtract'>('direct');
  const [kasbonAdjustAmount, setKasbonAdjustAmount] = useState<string>('');
  const [bulkKasbonDialog, setBulkKasbonDialog] = useState<{
    show: boolean;
    tanggal: string;
    item: string;
    defaultNominal: string;
    branchFilter: string;
    searchQuery: string;
    selectedMap: Record<string, string>;
  }>({
    show: false,
    tanggal: new Date().toISOString().slice(0, 10),
    item: '',
    defaultNominal: '150000',
    branchFilter: 'All',
    searchQuery: '',
    selectedMap: {}
  });

  const [izinDialog, setIzinDialog] = useState<{
    show: boolean;
    isEdit: boolean;
    data: {
      tanggal: string;
      oldTanggal?: string;
      keterangan: string;
      nama: string;
      email: string;
    };
  }>({
    show: false,
    isEdit: false,
    data: { tanggal: new Date().toISOString().slice(0, 10), keterangan: "Sakit", nama: "", email: "" }
  });
  const [isSubmittingIzin, setIsSubmittingIzin] = useState(false);

  const [komisiTambahanDialog, setKomisiTambahanDialog] = useState<{
    show: boolean;
    isEdit: boolean;
    data: {
      tanggal: string;
      item: string;
      nominal: string;
      email: string;
      nama: string;
      oldData?: any;
    };
  }>({
    show: false,
    isEdit: false,
    data: { tanggal: new Date().toISOString().slice(0, 10), item: "", nominal: "", email: "", nama: "" }
  });
  const [isSubmittingKomisiTambahan, setIsSubmittingKomisiTambahan] = useState(false);
  const [showBulkMenu, setShowBulkMenu] = useState(false);
  const [bulkKomisiTambahanDialog, setBulkKomisiTambahanDialog] = useState<{
    show: boolean;
    tanggal: string;
    item: string;
    defaultNominal: string;
    branchFilter: string;
    searchQuery: string;
    selectedMap: Record<string, string>;
  }>({
    show: false,
    tanggal: new Date().toISOString().slice(0, 10),
    item: '',
    defaultNominal: '50000',
    branchFilter: 'All',
    searchQuery: '',
    selectedMap: {}
  });
  const [isUpdatingTime, setIsUpdatingTime] = useState(false);

  // State untuk Tarik Rentang POS Kluto & Anti-Double
  const [showKlutoSyncModal, setShowKlutoSyncModal] = useState(false);
  const [klutoStartDate, setKlutoStartDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [klutoEndDate, setKlutoEndDate] = useState(() => {
    return new Date().toISOString().slice(0, 10);
  });
  const [klutoStatus, setKlutoStatus] = useState<any>({
    isRunning: false,
    currentDayIndex: 0,
    totalDays: 0,
    currentDateDisplay: '',
    totalKomisiSaved: 0,
    totalProdukSaved: 0,
    lastSuccessDate: null,
    lastError: null,
    logs: []
  });
  const [isTriggeringKluto, setIsTriggeringKluto] = useState(false);
  const [isDeduplicatingSheet, setIsDeduplicatingSheet] = useState(false);
  const [klutoActionFeedback, setKlutoActionFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const forceRefreshAllSalaryAndHistory = () => {
    setLastFetchTime(0);
    setRefreshKey((prev) => prev + 1);
  };

  useEffect(() => {
    if (!showKlutoSyncModal) return;
    let isMounted = true;
    let wasRunning = false;

    const pollStatus = async () => {
      const res = await api.getKlutoSyncStatus();
      if (!isMounted || !res) return;
      setKlutoStatus((prev: any) => ({ ...prev, ...res }));
      if (wasRunning && !res.isRunning) {
        setKlutoActionFeedback({
          type: res.lastError ? 'error' : 'success',
          text: res.lastError
            ? `Tarik Kluto berhenti: ${res.lastError}`
            : `Selesai menarik data Kluto! Tersimpan ${res.totalKomisiSaved || 0} baris komisi & ${res.totalProdukSaved || 0} baris produk.`
        });
        forceRefreshAllSalaryAndHistory();
      }
      wasRunning = !!res.isRunning;
    };

    pollStatus();
    const timer = setInterval(pollStatus, 3500);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [showKlutoSyncModal]);

  const handleStartKlutoRangeSync = async () => {
    if (!klutoStartDate || !klutoEndDate) return;
    setIsTriggeringKluto(true);
    setKlutoActionFeedback({
      type: 'info',
      text: `Memulai Robot POS Kluto untuk rentang ${klutoStartDate} s/d ${klutoEndDate}...`
    });
    try {
      const res = await api.triggerKlutoSync(klutoStartDate, klutoEndDate);
      if (res && res.status === 'error') {
        setKlutoActionFeedback({
          type: 'error',
          text: res.message || 'Gagal memulai Robot Kluto. Pastikan server VPS & Playwright aktif.'
        });
      } else {
        setKlutoStatus((prev: any) => ({ ...prev, ...res, isRunning: true }));
        setKlutoActionFeedback({
          type: 'info',
          text:
            res?.message ||
            `Robot POS Kluto sedang berjalan menarik data ${klutoStartDate} s/d ${klutoEndDate} di latar belakang.`
        });
      }
    } catch (err: any) {
      setKlutoActionFeedback({
        type: 'error',
        text: err?.message || 'Gagal menghubungi endpoint Robot Kluto di VPS.'
      });
    } finally {
      setIsTriggeringKluto(false);
    }
  };

  const handleDeduplicateKluto = async () => {
    setIsDeduplicatingSheet(true);
    setKlutoActionFeedback({
      type: 'info',
      text: 'Memindai & membersihkan baris dobel di tab Import Komisi & Transaksi Prod...'
    });
    try {
      const res = await api.deduplicateKlutoSheet();
      if (res && res.status === 'sukses') {
        setKlutoActionFeedback({
          type: 'success',
          text:
            res.message ||
            `Berhasil membersihkan ${res.removedKomisi || 0} baris komisi dobel & ${res.removedProduk || 0} baris produk dobel.`
        });
        forceRefreshAllSalaryAndHistory();
      } else {
        setKlutoActionFeedback({
          type: 'error',
          text: res?.message || 'Gagal membersihkan duplikat. Pastikan backend_script.gs terbaru sudah di-Deploy New Version.'
        });
      }
    } catch (err: any) {
      setKlutoActionFeedback({
        type: 'error',
        text: err?.message || 'Gagal menghubungi Google Sheets.'
      });
    } finally {
      setIsDeduplicatingSheet(false);
    }
  };

  useEffect(() => {
    safeSetItem('glow_salary_transfers', JSON.stringify(transfers));
  }, [transfers]);

  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);
  const addTransfer = async () => {
    if (!transferInput || !transferAmount) return;
    const amount = parseInt(transferAmount.replace(/[^\d]/g, ''));
    if (isNaN(amount)) return;

    const emp = dashboardData.gajiStats.find(e => e.email === transferInput.empEmail);
    if (!emp) return;

    try {
      setIsSubmittingTransfer(true);
      const res = await api.submitTransfer({
        email: transferInput.empEmail,
        nama: emp.nama,
        periode: transferInput.month,
        nominal: amount,
        tanggal: transferDate
      });
      if (res.status === 'sukses') {
        const key = `${transferInput.empEmail.toLowerCase().trim()}_${transferInput.month}`;
        setTransfers(prev => {
          const updated = { ...prev };
          if (!updated[key]) updated[key] = [];
          updated[key] = [...updated[key], { amount, date: transferDate }];
          return updated;
        });
        setTransferInput(null);
        setTransferAmount("");
        alert("Input transfer telah disimpan");
      } else {
        alert(res.message || "Gagal menyimpan transfer");
      }
    } catch (e) {
      alert("Terjadi kesalahan.");
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  const handleKasbonSubmit = async () => {
    if (!kasbonDialog.data.item || !kasbonDialog.data.nominal) {
      alert("Harap isi keterangan dan nominal kasbon.");
      return;
    }
    const cleanNominal = Number(String(kasbonDialog.data.nominal).replace(/[^\d]/g, '')) || 0;
    const activePeriod =
      selectedSalaryStat?.month ||
      selectedSalaryStat?.periode ||
      selectedSalaryStat?.sourceMonth ||
      Array.from(filterMonths)[0] ||
      new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(kasbonDialog.data.tanggal, activePeriod) ||
      kasbonDialog.data.tanggal ||
      `${activePeriod}-01`;
    const targetPeriod = normalizedTanggal.slice(0, 7) || activePeriod;

    try {
      setIsSubmittingKasbon(true);
      const res = await api.submitKasbon({
        ...kasbonDialog.data,
        tanggal: normalizedTanggal,
        nominal: cleanNominal,
        isEdit: kasbonDialog.isEdit
      });

      if (res && res.status === 'sukses') {
        const targetEmailLow = (kasbonDialog.data.email || selectedSalaryStat?.email || '').toLowerCase().trim();
        const targetNamaLow = (kasbonDialog.data.nama || selectedSalaryStat?.nama || '').toLowerCase().trim();

        const isSameKasbonEntry = (it: any, od: any) => {
          if (!it || !od) return false;
          if (it === od) return true;
          const itDate = parseSheetDate(it.tanggal, activePeriod) || String(it.tanggal || '');
          const odDate = parseSheetDate(od.tanggal, activePeriod) || String(od.tanggal || '');
          const itItem = String(it.item || it.keterangan || '').toLowerCase().trim();
          const odItem = String(od.item || od.keterangan || '').toLowerCase().trim();
          return (
            itItem === odItem &&
            Math.abs((Number(it.nominal) || 0) - (Number(od.nominal) || 0)) < 1 &&
            (!itDate || !odDate || itDate === odDate)
          );
        };

        const applyKasbonUpdateToList = (oldListRaw: any[], rowPeriod?: string) => {
          const effPeriod = rowPeriod || activePeriod;
          const oldList = Array.isArray(oldListRaw) ? [...oldListRaw] : [];
          if (kasbonDialog.isEdit && kasbonDialog.data.oldData) {
            const od = kasbonDialog.data.oldData;
            let matched = false;
            const updated: any[] = [];
            for (const it of oldList) {
              if (!matched && isSameKasbonEntry(it, od)) {
                matched = true;
                if (!effPeriod || effPeriod === targetPeriod) {
                  updated.push({
                    ...it,
                    item: kasbonDialog.data.item,
                    keterangan: kasbonDialog.data.item,
                    nominal: cleanNominal,
                    tanggal: normalizedTanggal
                  });
                }
              } else {
                updated.push(it);
              }
            }
            if (!matched && (!effPeriod || effPeriod === targetPeriod)) {
              updated.push({
                item: kasbonDialog.data.item,
                keterangan: kasbonDialog.data.item,
                nominal: cleanNominal,
                tanggal: normalizedTanggal
              });
            }
            return updated;
          }
          if (effPeriod && effPeriod !== targetPeriod) {
            return oldList;
          }
          return [
            ...oldList,
            {
              item: kasbonDialog.data.item,
              keterangan: kasbonDialog.data.item,
              nominal: cleanNominal,
              tanggal: normalizedTanggal
            }
          ];
        };

        const updateEmpSalaryRow = (row: any) => {
          const rowPer = row.month || row.periode || row.sourceMonth || activePeriod;
          const nextList = applyKasbonUpdateToList(row.kasbon_list, rowPer);
          const newTotalKasbon = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const oldTotalKasbon = Number(row.total_kasbon) || 0;
          const diff = newTotalKasbon - oldTotalKasbon;
          return {
            ...row,
            kasbon_list: nextList,
            total_kasbon: newTotalKasbon,
            sisa_gaji:
              typeof row.gaji_aktual === 'number'
                ? Math.round(row.gaji_aktual - newTotalKasbon)
                : (Number(row.sisa_gaji) || 0) - diff
          };
        };

        setSelectedSalaryStat((prev: any) => {
          if (!prev) return prev;
          return updateEmpSalaryRow(prev);
        });

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => {
            const sEmail = (s.email || s.Email || '').toLowerCase().trim();
            const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
            const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
            if (!isSameUser) return s;
            return updateEmpSalaryRow(s);
          });
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        // Sinkronkan juga cache per bulan (salaryMonthCacheRef) agar saat ganti bulan/tab tidak tertimpa data lama
        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => {
              const sEmail = (s.email || s.Email || '').toLowerCase().trim();
              const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
              const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
              if (!isSameUser) return s;
              return updateEmpSalaryRow(s);
            });
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });

        setKasbonDialog((prev) => ({ ...prev, show: false }));
        setKasbonAdjustMode('direct');
        setKasbonAdjustAmount('');
      } else {
        alert(res?.message || "Gagal menyimpan kasbon");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsSubmittingKasbon(false);
    }
  };

  const handleKasbonDelete = async (kasbonItem: any) => {
    if (!kasbonItem) return;
    if (!confirm(`Hapus kasbon "${kasbonItem.item}" senilai Rp ${parseFloat(kasbonItem.nominal || 0).toLocaleString('id-ID')}?`)) return;

    const activePeriod =
      selectedSalaryStat?.month ||
      selectedSalaryStat?.periode ||
      selectedSalaryStat?.sourceMonth ||
      Array.from(filterMonths)[0] ||
      new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(kasbonItem.tanggal, activePeriod) ||
      String(kasbonItem.tanggal || `${activePeriod}-01`);

    try {
      setIsSyncing(true);
      const targetEmail = selectedSalaryStat?.email || '';
      const targetNama = selectedSalaryStat?.nama || '';
      const res = await api.deleteKasbon({
        email: targetEmail,
        nama: targetNama,
        tanggal: normalizedTanggal,
        item: kasbonItem.item,
        nominal: kasbonItem.nominal
      });

      if (res && res.status === 'sukses') {
        const targetEmailLow = targetEmail.toLowerCase().trim();
        const targetNamaLow = targetNama.toLowerCase().trim();

        const removeKasbonFromList = (oldListRaw: any[]) => {
          const oldList = Array.isArray(oldListRaw) ? [...oldListRaw] : [];
          let removedOne = false;
          return oldList.filter((it: any) => {
            if (removedOne) return true;
            const itDate = parseSheetDate(it.tanggal, activePeriod) || String(it.tanggal || '');
            const itItem = String(it.item || it.keterangan || '').toLowerCase().trim();
            const targetItem = String(kasbonItem.item || kasbonItem.keterangan || '').toLowerCase().trim();
            const isMatch =
              it === kasbonItem ||
              (itItem === targetItem &&
                Math.abs((Number(it.nominal) || 0) - (Number(kasbonItem.nominal) || 0)) < 1 &&
                (!itDate || !normalizedTanggal || itDate === normalizedTanggal));
            if (isMatch) {
              removedOne = true;
              return false;
            }
            return true;
          });
        };

        const updateEmpAfterDelete = (row: any) => {
          const nextList = removeKasbonFromList(row.kasbon_list);
          const newTotalKasbon = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const diff = newTotalKasbon - (Number(row.total_kasbon) || 0);
          return {
            ...row,
            kasbon_list: nextList,
            total_kasbon: newTotalKasbon,
            sisa_gaji:
              typeof row.gaji_aktual === 'number'
                ? Math.round(row.gaji_aktual - newTotalKasbon)
                : (Number(row.sisa_gaji) || 0) - diff
          };
        };

        setSelectedSalaryStat((prev: any) => {
          if (!prev) return prev;
          return updateEmpAfterDelete(prev);
        });

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => {
            const sEmail = (s.email || s.Email || '').toLowerCase().trim();
            const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
            const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
            if (!isSameUser) return s;
            return updateEmpAfterDelete(s);
          });
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => {
              const sEmail = (s.email || s.Email || '').toLowerCase().trim();
              const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
              const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
              if (!isSameUser) return s;
              return updateEmpAfterDelete(s);
            });
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });
      } else {
        alert(res?.message || "Gagal menghapus kasbon");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleBulkKasbonSubmit = async () => {
    const cleanItem = bulkKasbonDialog.item.trim();
    if (!cleanItem) {
      alert("Harap isi keterangan kasbon (contoh: warna / smoothing).");
      return;
    }
    const selectedKeys = Object.keys(bulkKasbonDialog.selectedMap);
    if (selectedKeys.length === 0) {
      alert("Harap centang minimal 1 karyawan.");
      return;
    }

    const activePeriod = Array.from(filterMonths)[0] || new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(bulkKasbonDialog.tanggal, activePeriod) ||
      bulkKasbonDialog.tanggal ||
      `${activePeriod}-01`;
    const targetPeriod = normalizedTanggal.slice(0, 7) || activePeriod;

    // Kumpulkan daftar karyawan dari gajiStats atau employeeData
    const candidateMap = new Map<string, { email: string; nama: string }>();
    dashboardData.gajiStats.forEach((g: any) => {
      const k = (g.email || g.nama || '').toLowerCase().trim();
      if (k) candidateMap.set(k, { email: g.email || '', nama: g.nama || '' });
    });
    employeeData.forEach((e: any) => {
      const email = e.Email || e.email || '';
      const nama = e.Nama || e.nama || '';
      const k = (email || nama).toLowerCase().trim();
      if (k && !candidateMap.has(k)) {
        candidateMap.set(k, { email, nama });
      }
    });

    const entries: Array<{ email: string; nama: string; nominal: number; item: string; tanggal: string }> = [];
    for (const key of selectedKeys) {
      const empInfo = candidateMap.get(key);
      const nom = Number(String(bulkKasbonDialog.selectedMap[key] || bulkKasbonDialog.defaultNominal || 0).replace(/[^\d]/g, '')) || 0;
      if (empInfo && nom > 0) {
        entries.push({
          email: empInfo.email,
          nama: empInfo.nama,
          nominal: nom,
          item: cleanItem,
          tanggal: normalizedTanggal
        });
      }
    }

    if (entries.length === 0) {
      alert("Nominal kasbon harus lebih dari 0.");
      return;
    }

    try {
      setIsSubmittingKasbon(true);
      const res = await api.submitKasbonBatch({
        tanggal: normalizedTanggal,
        item: cleanItem,
        entries
      });

      if (res && res.status === 'sukses') {
        const entryByEmail = new Map<string, { nominal: number; item: string; tanggal: string }>();
        const entryByNama = new Map<string, { nominal: number; item: string; tanggal: string }>();
        entries.forEach((en) => {
          if (en.email) entryByEmail.set(en.email.toLowerCase().trim(), en);
          if (en.nama) entryByNama.set(en.nama.toLowerCase().trim(), en);
        });

        const applyBulkToRow = (row: any) => {
          const rowPer = row.month || row.periode || row.sourceMonth || activePeriod;
          if (rowPer && rowPer !== targetPeriod) return row;
          const rEmail = (row.email || row.Email || '').toLowerCase().trim();
          const rNama = (row.nama || row.Nama || '').toLowerCase().trim();
          const matchedEntry = (rEmail && entryByEmail.get(rEmail)) || (rNama && entryByNama.get(rNama));
          if (!matchedEntry) return row;

          const oldList = Array.isArray(row.kasbon_list) ? [...row.kasbon_list] : [];
          const nextList = [
            ...oldList,
            {
              item: matchedEntry.item,
              keterangan: matchedEntry.item,
              nominal: matchedEntry.nominal,
              tanggal: matchedEntry.tanggal
            }
          ];
          const newTotalKasbon = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const diff = newTotalKasbon - (Number(row.total_kasbon) || 0);
          return {
            ...row,
            kasbon_list: nextList,
            total_kasbon: newTotalKasbon,
            sisa_gaji:
              typeof row.gaji_aktual === 'number'
                ? Math.round(row.gaji_aktual - newTotalKasbon)
                : (Number(row.sisa_gaji) || 0) - diff
          };
        };

        setSelectedSalaryStat((prev: any) => (prev ? applyBulkToRow(prev) : prev));

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => applyBulkToRow(s));
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => applyBulkToRow(s));
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });

        setBulkKasbonDialog((prev) => ({
          ...prev,
          show: false,
          selectedMap: {}
        }));
      } else {
        alert(res?.message || "Gagal menyimpan kasbon massal");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsSubmittingKasbon(false);
    }
  };

  const handleIzinSubmit = async () => {
    if (!izinDialog.data.nama || !izinDialog.data.tanggal || !izinDialog.data.keterangan) {
      alert("Harap lengkapi tanggal dan keterangan izin/sakit.");
      return;
    }
    try {
      setIsSubmittingIzin(true);
      const res = await api.submitIzin(izinDialog.data);
      if (res && res.status === 'sukses') {
        const targetNamaLow = izinDialog.data.nama.toLowerCase().trim();
        const targetDate = izinDialog.data.tanggal;
        const oldDate = izinDialog.data.oldTanggal || targetDate;
        setHariIzin(prev => {
          const filtered = prev.filter(hi => {
            const hiName = (hi.Nama || hi.nama || '').toLowerCase().trim();
            const hiDate = parseSheetDate(hi.tanggal || hi.Tanggal);
            return !(hiName === targetNamaLow && (hiDate === targetDate || hiDate === oldDate));
          });
          const next = [
            ...filtered,
            {
              Tanggal: targetDate,
              tanggal: targetDate,
              Nama: izinDialog.data.nama,
              nama: izinDialog.data.nama,
              Keterangan: izinDialog.data.keterangan,
              keterangan: izinDialog.data.keterangan,
              Email: izinDialog.data.email,
              email: izinDialog.data.email
            }
          ];
          hrHubMemoryCache.hariIzin = next;
          safeSetItem('glow_hari_izin_cache', JSON.stringify(next));
          return next;
        });
        setIzinDialog(prev => ({ ...prev, show: false }));
        forceRefreshAllSalaryAndHistory();
      } else {
        alert(res?.message || "Gagal menyimpan data Izin/Sakit.");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + (err?.message || "Gagal menyimpan Izin"));
    } finally {
      setIsSubmittingIzin(false);
    }
  };

  const handleIzinDelete = async (nama: string, tanggal: string) => {
    if (!confirm(`Hapus status Izin/Sakit untuk ${nama} pada tanggal ${tanggal}?`)) return;
    try {
      setIsSubmittingIzin(true);
      const res = await api.deleteIzin({ nama, tanggal });
      if (res && res.status === 'sukses') {
        const targetNamaLow = nama.toLowerCase().trim();
        const targetDate = parseSheetDate(tanggal);
        setHariIzin(prev => {
          const next = prev.filter(hi => {
            const hiName = (hi.Nama || hi.nama || '').toLowerCase().trim();
            const hiDate = parseSheetDate(hi.tanggal || hi.Tanggal);
            return !(hiName === targetNamaLow && hiDate === targetDate);
          });
          hrHubMemoryCache.hariIzin = next;
          safeSetItem('glow_hari_izin_cache', JSON.stringify(next));
          return next;
        });
        setIzinDialog(prev => ({ ...prev, show: false }));
        forceRefreshAllSalaryAndHistory();
      } else {
        alert(res?.message || "Gagal menghapus data Izin/Sakit.");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + (err?.message || "Gagal menghapus Izin"));
    } finally {
      setIsSubmittingIzin(false);
    }
  };

  const handleKomisiTambahanSubmit = async () => {
    if (!komisiTambahanDialog.data.item || !komisiTambahanDialog.data.nominal) {
      alert("Harap isi keterangan dan nominal komisi tambahan.");
      return;
    }
    const cleanNominal = Number(String(komisiTambahanDialog.data.nominal).replace(/[^\d]/g, '')) || 0;
    const activePeriod =
      selectedSalaryStat?.month ||
      selectedSalaryStat?.periode ||
      selectedSalaryStat?.sourceMonth ||
      Array.from(filterMonths)[0] ||
      new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(komisiTambahanDialog.data.tanggal, activePeriod) ||
      komisiTambahanDialog.data.tanggal ||
      `${activePeriod}-01`;
    const targetPeriod = normalizedTanggal.slice(0, 7) || activePeriod;

    try {
      setIsSubmittingKomisiTambahan(true);
      const res = await api.submitKomisiTambahan({
        ...komisiTambahanDialog.data,
        tanggal: normalizedTanggal,
        nominal: cleanNominal,
        isEdit: komisiTambahanDialog.isEdit
      });
      if (res && res.status === 'sukses') {
        const targetEmailLow = (komisiTambahanDialog.data.email || selectedSalaryStat?.email || '').toLowerCase().trim();
        const targetNamaLow = (komisiTambahanDialog.data.nama || selectedSalaryStat?.nama || '').toLowerCase().trim();

        const updateEmpKomisiTambahanRow = (row: any) => {
          const rowPer = row.month || row.periode || row.sourceMonth || activePeriod;
          if (rowPer && rowPer !== targetPeriod && !komisiTambahanDialog.isEdit) return row;

          const oldList = Array.isArray(row.komisi_tambahan_list) ? [...row.komisi_tambahan_list] : [];
          let nextList = oldList;
          if (komisiTambahanDialog.isEdit && komisiTambahanDialog.data.oldData) {
            const od = komisiTambahanDialog.data.oldData;
            nextList = oldList.map((it: any) =>
              it === od ||
              ((it.item || it.keterangan) === (od.item || od.keterangan) &&
                Number(it.nominal) === Number(od.nominal) &&
                it.tanggal === od.tanggal)
                ? {
                    item: komisiTambahanDialog.data.item,
                    keterangan: komisiTambahanDialog.data.item,
                    nominal: cleanNominal,
                    tanggal: normalizedTanggal
                  }
                : it
            );
          } else {
            nextList = [
              ...oldList,
              {
                item: komisiTambahanDialog.data.item,
                keterangan: komisiTambahanDialog.data.item,
                nominal: cleanNominal,
                tanggal: normalizedTanggal
              }
            ];
          }
          const newTotalTambahan = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const oldTotalTambahan =
            typeof row.komisi_tambahan === 'number'
              ? Number(row.komisi_tambahan) || 0
              : oldList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const diff = newTotalTambahan - oldTotalTambahan;
          return {
            ...row,
            komisi_tambahan_list: nextList,
            komisi_tambahan: newTotalTambahan,
            total_komisi: (Number(row.total_komisi) || 0) + diff,
            gaji_aktual: (Number(row.gaji_aktual) || 0) + diff,
            sisa_gaji: (Number(row.sisa_gaji) || 0) + diff
          };
        };

        setSelectedSalaryStat((prev: any) => (prev ? updateEmpKomisiTambahanRow(prev) : prev));

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => {
            const sEmail = (s.email || s.Email || '').toLowerCase().trim();
            const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
            const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
            if (!isSameUser) return s;
            return updateEmpKomisiTambahanRow(s);
          });
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => {
              const sEmail = (s.email || s.Email || '').toLowerCase().trim();
              const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
              const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
              if (!isSameUser) return s;
              return updateEmpKomisiTambahanRow(s);
            });
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });

        setKomisiTambahanDialog((prev) => ({ ...prev, show: false }));
      } else {
        alert(res?.message || "Gagal menyimpan komisi tambahan.");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + (err?.message || "Gagal menyimpan komisi tambahan"));
    } finally {
      setIsSubmittingKomisiTambahan(false);
    }
  };

  const handleKomisiTambahanDelete = async (komItem: any) => {
    if (!confirm(`Hapus komisi tambahan "${komItem.item || komItem.keterangan}" senilai Rp ${Number(komItem.nominal || 0).toLocaleString('id-ID')}?`)) return;
    const activePeriod =
      selectedSalaryStat?.month ||
      selectedSalaryStat?.periode ||
      selectedSalaryStat?.sourceMonth ||
      Array.from(filterMonths)[0] ||
      new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(komItem.tanggal, activePeriod) ||
      String(komItem.tanggal || `${activePeriod}-01`);

    try {
      setIsSubmittingKomisiTambahan(true);
      const targetEmail = selectedSalaryStat?.email || '';
      const targetNama = selectedSalaryStat?.nama || '';
      const res = await api.deleteKomisiTambahan({
        email: targetEmail,
        nama: targetNama,
        tanggal: normalizedTanggal,
        item: komItem.item || komItem.keterangan,
        nominal: komItem.nominal
      });
      if (res && res.status === 'sukses') {
        const targetEmailLow = targetEmail.toLowerCase().trim();
        const targetNamaLow = targetNama.toLowerCase().trim();

        const updateEmpAfterDeleteKomisi = (row: any) => {
          const oldList = Array.isArray(row.komisi_tambahan_list) ? [...row.komisi_tambahan_list] : [];
          let removedOne = false;
          const nextList = oldList.filter((it: any) => {
            if (removedOne) return true;
            const itDate = parseSheetDate(it.tanggal, activePeriod) || String(it.tanggal || '');
            const itItem = String(it.item || it.keterangan || '').toLowerCase().trim();
            const targetItem = String(komItem.item || komItem.keterangan || '').toLowerCase().trim();
            const isMatch =
              it === komItem ||
              (itItem === targetItem &&
                Math.abs((Number(it.nominal) || 0) - (Number(komItem.nominal) || 0)) < 1 &&
                (!itDate || !normalizedTanggal || itDate === normalizedTanggal));
            if (isMatch) {
              removedOne = true;
              return false;
            }
            return true;
          });
          const newTotalTambahan = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const oldTotalTambahan =
            typeof row.komisi_tambahan === 'number'
              ? Number(row.komisi_tambahan) || 0
              : oldList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const diff = newTotalTambahan - oldTotalTambahan;
          return {
            ...row,
            komisi_tambahan_list: nextList,
            komisi_tambahan: newTotalTambahan,
            total_komisi: (Number(row.total_komisi) || 0) + diff,
            gaji_aktual: (Number(row.gaji_aktual) || 0) + diff,
            sisa_gaji: (Number(row.sisa_gaji) || 0) + diff
          };
        };

        setSelectedSalaryStat((prev: any) => (prev ? updateEmpAfterDeleteKomisi(prev) : prev));

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => {
            const sEmail = (s.email || s.Email || '').toLowerCase().trim();
            const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
            const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
            if (!isSameUser) return s;
            return updateEmpAfterDeleteKomisi(s);
          });
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => {
              const sEmail = (s.email || s.Email || '').toLowerCase().trim();
              const sNama = (s.nama || s.Nama || '').toLowerCase().trim();
              const isSameUser = (targetEmailLow && sEmail === targetEmailLow) || (targetNamaLow && sNama === targetNamaLow);
              if (!isSameUser) return s;
              return updateEmpAfterDeleteKomisi(s);
            });
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });

        setKomisiTambahanDialog((prev) => ({ ...prev, show: false }));
      } else {
        alert(res?.message || "Gagal menghapus komisi tambahan.");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + (err?.message || "Gagal menghapus komisi tambahan"));
    } finally {
      setIsSubmittingKomisiTambahan(false);
    }
  };

  const handleBulkKomisiTambahanSubmit = async () => {
    const cleanItem = bulkKomisiTambahanDialog.item.trim();
    if (!cleanItem) {
      alert("Harap isi keterangan komisi tambahan (contoh: Lembur / Bonus Target / Event).");
      return;
    }
    const selectedKeys = Object.keys(bulkKomisiTambahanDialog.selectedMap);
    if (selectedKeys.length === 0) {
      alert("Harap centang minimal 1 karyawan.");
      return;
    }

    const activePeriod = Array.from(filterMonths)[0] || new Date().toISOString().slice(0, 7);
    const normalizedTanggal =
      parseSheetDate(bulkKomisiTambahanDialog.tanggal, activePeriod) ||
      bulkKomisiTambahanDialog.tanggal ||
      `${activePeriod}-01`;
    const targetPeriod = normalizedTanggal.slice(0, 7) || activePeriod;

    const candidateMap = new Map<string, { email: string; nama: string }>();
    dashboardData.gajiStats.forEach((g: any) => {
      const k = (g.email || g.nama || '').toLowerCase().trim();
      if (k) candidateMap.set(k, { email: g.email || '', nama: g.nama || '' });
    });
    employeeData.forEach((e: any) => {
      const email = e.Email || e.email || '';
      const nama = e.Nama || e.nama || '';
      const k = (email || nama).toLowerCase().trim();
      if (k && !candidateMap.has(k)) {
        candidateMap.set(k, { email, nama });
      }
    });

    const entries: Array<{ email: string; nama: string; nominal: number; item: string; tanggal: string }> = [];
    for (const key of selectedKeys) {
      const empInfo = candidateMap.get(key);
      const nom =
        Number(
          String(
            bulkKomisiTambahanDialog.selectedMap[key] || bulkKomisiTambahanDialog.defaultNominal || 0
          ).replace(/[^\d]/g, '')
        ) || 0;
      if (empInfo && nom > 0) {
        entries.push({
          email: empInfo.email,
          nama: empInfo.nama,
          nominal: nom,
          item: cleanItem,
          tanggal: normalizedTanggal
        });
      }
    }

    if (entries.length === 0) {
      alert("Nominal komisi tambahan harus lebih dari 0.");
      return;
    }

    try {
      setIsSubmittingKomisiTambahan(true);
      const res = await api.submitKomisiTambahanBatch({
        tanggal: normalizedTanggal,
        item: cleanItem,
        entries
      });

      if (res && res.status === 'sukses') {
        const entryByEmail = new Map<string, { nominal: number; item: string; tanggal: string }>();
        const entryByNama = new Map<string, { nominal: number; item: string; tanggal: string }>();
        entries.forEach((en) => {
          if (en.email) entryByEmail.set(en.email.toLowerCase().trim(), en);
          if (en.nama) entryByNama.set(en.nama.toLowerCase().trim(), en);
        });

        const applyBulkKomisiToRow = (row: any) => {
          const rowPer = row.month || row.periode || row.sourceMonth || activePeriod;
          if (rowPer && rowPer !== targetPeriod) return row;
          const rEmail = (row.email || row.Email || '').toLowerCase().trim();
          const rNama = (row.nama || row.Nama || '').toLowerCase().trim();
          const matchedEntry = (rEmail && entryByEmail.get(rEmail)) || (rNama && entryByNama.get(rNama));
          if (!matchedEntry) return row;

          const oldList = Array.isArray(row.komisi_tambahan_list) ? [...row.komisi_tambahan_list] : [];
          const nextList = [
            ...oldList,
            {
              item: matchedEntry.item,
              keterangan: matchedEntry.item,
              nominal: matchedEntry.nominal,
              tanggal: matchedEntry.tanggal
            }
          ];
          const newTotalTambahan = nextList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const oldTotalTambahan =
            typeof row.komisi_tambahan === 'number'
              ? Number(row.komisi_tambahan) || 0
              : oldList.reduce((acc: number, cur: any) => acc + (Number(cur.nominal) || 0), 0);
          const diff = newTotalTambahan - oldTotalTambahan;
          return {
            ...row,
            komisi_tambahan_list: nextList,
            komisi_tambahan: newTotalTambahan,
            total_komisi: (Number(row.total_komisi) || 0) + diff,
            gaji_aktual: (Number(row.gaji_aktual) || 0) + diff,
            sisa_gaji: (Number(row.sisa_gaji) || 0) + diff
          };
        };

        setSelectedSalaryStat((prev: any) => (prev ? applyBulkKomisiToRow(prev) : prev));

        setSalaryDetails((prev) => {
          const next = prev.map((s: any) => applyBulkKomisiToRow(s));
          hrHubMemoryCache.salaryDetails = next;
          safeSetItem('glow_salary_details_cache', JSON.stringify(next));
          return next;
        });

        Object.keys(salaryMonthCacheRef.current || {}).forEach((cacheKey) => {
          const arr = salaryMonthCacheRef.current[cacheKey];
          if (Array.isArray(arr)) {
            salaryMonthCacheRef.current[cacheKey] = arr.map((s: any) => applyBulkKomisiToRow(s));
            hrHubMemoryCache.salaryMonthCache[cacheKey] = salaryMonthCacheRef.current[cacheKey];
          }
        });

        setBulkKomisiTambahanDialog((prev) => ({
          ...prev,
          show: false,
          selectedMap: {}
        }));
      } else {
        alert(res?.message || "Gagal menyimpan komisi tambahan massal");
      }
    } catch (err: any) {
      alert("Terjadi kesalahan: " + err.message);
    } finally {
      setIsSubmittingKomisiTambahan(false);
    }
  };
  
  const selectedStat = externalSelectedStat || localSelectedStat;
  const setSelectedStat = (val: any) => {
    setLocalSelectedStat(val);
    if (onExternalSelect) onExternalSelect(val);
  };
  const [editingEntry, setEditingEntry] = useState<{nama: string, waktu: string, jenis: string, current: string, email?: string, existingCabang?: string} | null>(null);
  const [newTimeVal, setNewTimeVal] = useState("");
  const [selectedEditCabang, setSelectedEditCabang] = useState("");
  
  // Filters
  const [selectedDivisions, setSelectedDivisions] = useState<Set<string>>(new Set(['Semua']));
  const [selectedBranches, setSelectedBranches] = useState<Set<string>>(new Set(['Semua']));
  const [filterMonths, setFilterMonths] = useState<Set<string>>(new Set([new Date().toISOString().slice(0, 7)]));
  const [searchTerm, setSearchTerm] = useState("");

  // Format dates gracefully to Indonesian (e.g., "1 Mei")
  const formatIndoDate = (dateVal: string | number): string => {
    if (!dateVal) return '';
    let valStr = String(dateVal);
    // If it is in YYYY-MM-DD format, replace '-' with '/' to force local time parsing and avoid timezone shifts
    if (/^\d{4}-\d{2}-\d{2}$/.test(valStr)) {
      valStr = valStr.replace(/-/g, '/');
    }
    const d = new Date(valStr);
    if (isNaN(d.getTime())) return String(dateVal);
    const indonesianMonths = [
      "Januari", "Februari", "Maret", "April", "Mei", "Juni",
      "Juli", "Agustus", "September", "Oktober", "November", "Desember"
    ];
    return `${d.getDate()} ${indonesianMonths[d.getMonth()]}`;
  };

  const formatIndoDateShort = (dateVal: string | number): string => {
    if (!dateVal) return '';
    let valStr = String(dateVal);
    if (/^\d{4}-\d{2}-\d{2}$/.test(valStr)) {
      valStr = valStr.replace(/-/g, '/');
    }
    const d = new Date(valStr);
    if (isNaN(d.getTime())) return String(dateVal);
    const indonesianMonthsShort = [
      "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
      "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
    ];
    return `${d.getDate()} ${indonesianMonthsShort[d.getMonth()]}`;
  };

  // Utility for robust date parsing from sheet formats (YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, Month/DD/YYYY, with timestamps & full ID/EN support)
  const parseSheetDate = (dateStr: any, targetMonthStr?: string): string => {
    if (!dateStr) return '';
    const trimmed = String(dateStr).trim();
    if (!trimmed) return '';

    // 1. Direct ISO date or ISO timestamp prefix: YYYY-MM-DD or YYYY/MM/DD
    const isoMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (isoMatch) {
      const y = isoMatch[1];
      const m = isoMatch[2].padStart(2, '0');
      const d = isoMatch[3].padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // Indonesian & English Month list (with abbreviations)
    const monthMap: Record<string, string> = {
      'jan': '01', 'januari': '01', 'january': '01',
      'feb': '02', 'februari': '02', 'february': '02',
      'mar': '03', 'maret': '03', 'march': '03',
      'apr': '04', 'april': '04',
      'mei': '05', 'may': '05',
      'jun': '06', 'juni': '06', 'june': '06',
      'jul': '07', 'juli': '07', 'july': '07',
      'agu': '08', 'agt': '08', 'agustus': '08', 'aug': '08', 'august': '08',
      'sep': '09', 'september': '09',
      'okt': '10', 'oktober': '10', 'oct': '10', 'october': '10',
      'nov': '11', 'november': '11',
      'des': '12', 'desember': '12', 'dec': '12', 'december': '12'
    };

    // Strip trailing time part (e.g., "14:23:10", "T08:30:00.000Z", "09.15") so time digits aren't mistaken for date tokens
    const dateOnly = trimmed
      .replace(/T\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z?$/i, '')
      .replace(/\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:\s*[ap]m)?$/i, '')
      .trim();

    // Replace all slashes, dashes, commas, dots with space
    const cleaned = dateOnly.replace(/[/|,.T\-]/g, ' ').replace(/\s+/g, ' ').toLowerCase().trim();
    const tokens = cleaned.split(' ').filter(Boolean);

    if (tokens.length >= 3) {
      // Find year, which is a 4-digit number (or 2-digit fallback at end)
      const yIdx = tokens.findIndex(t => /^\d{4}$/.test(t));
      let y = '';
      const remaining = [...tokens];
      if (yIdx !== -1) {
        y = tokens[yIdx];
        remaining.splice(yIdx, 1);
      } else {
        const last = tokens[tokens.length - 1];
        if (/^\d{2,4}$/.test(last)) {
          y = last.length === 2 ? `20${last}` : last;
          remaining.pop();
        }
      }

      if (y) {
        let m = '';
        let d = '';

        // Check if there is an alphabetical month name
        const mIdx = remaining.findIndex(t => monthMap[t] !== undefined || monthMap[t.slice(0, 3)] !== undefined);
        if (mIdx !== -1) {
          m = monthMap[remaining[mIdx]] || monthMap[remaining[mIdx].slice(0, 3)];
          remaining.splice(mIdx, 1);
          const dToken = remaining.find(t => /^\d{1,2}$/.test(t));
          if (dToken) {
            d = dToken.padStart(2, '0');
          }
        } else {
          // Both are numbers. E.g. ["5", "29"] or ["29", "5"] or ["08", "11"]
          const numTokens = remaining.filter(t => /^\d{1,2}$/.test(t));
          if (numTokens.length >= 2) {
            const first = parseInt(numTokens[0], 10);
            const second = parseInt(numTokens[1], 10);

            if (first > 12) {
              d = String(first).padStart(2, '0');
              m = String(second).padStart(2, '0');
            } else if (second > 12) {
              m = String(first).padStart(2, '0');
              d = String(second).padStart(2, '0');
            } else if (targetMonthStr && /^\d{4}-\d{2}$/.test(targetMonthStr)) {
              const targetM = parseInt(targetMonthStr.split('-')[1], 10);
              if (first === targetM && second !== targetM) {
                m = String(first).padStart(2, '0');
                d = String(second).padStart(2, '0');
              } else if (second === targetM && first !== targetM) {
                d = String(first).padStart(2, '0');
                m = String(second).padStart(2, '0');
              } else {
                // Default to DD/MM when targetMonth matches both or neither
                d = String(first).padStart(2, '0');
                m = String(second).padStart(2, '0');
              }
            } else {
              // Default to MM/DD when no targetMonthStr is provided
              m = String(first).padStart(2, '0');
              d = String(second).padStart(2, '0');
            }
          }
        }

        if (y && m && d) {
          return `${y}-${m}-${d}`;
        }
      }
    }

    // Fallback to standard JS Date parser
    const parsedDate = new Date(trimmed);
    if (!isNaN(parsedDate.getTime())) {
      const y = parsedDate.getFullYear();
      const m = String(parsedDate.getMonth() + 1).padStart(2, '0');
      const dd = String(parsedDate.getDate()).padStart(2, '0');
      return `${y}-${m}-${dd}`;
    }

    return trimmed;
  };

  // Extract raw registration/join date from employee object (prioritizing Column A of "Karyawan" tab)
  const getEmpJoinDateRaw = (emp: any): string => {
    if (!emp) return '';
    const candidates = [
      emp._colA_iso,
      emp.masuk_tgl_iso,
      emp.join_date_iso,
      emp.timestamp_iso,
      emp.daftar_iso,
      emp.waktu_iso,
      emp.tanggal_iso,
      emp.JoinDateRaw,
      emp.masuk_tgl,
      emp.Masuk_Tgl,
      emp.join_date,
      emp.Join_Date,
      emp.joinDate,
      emp.JoinDate,
      emp['Join Date'],
      emp['Tgl Masuk'],
      emp['Tanggal Bergabung'],
      emp.timestamp,
      emp.Timestamp,
      emp.waktu,
      emp.Waktu,
      emp.daftar,
      emp.Daftar,
      emp.tanggal,
      emp.Tanggal,
      emp._colA
    ];
    for (const c of candidates) {
      if (c !== undefined && c !== null && String(c).trim() !== '') {
        return String(c).trim();
      }
    }
    // Fallback: in getSheetData("Karyawan"), the first key after "rowId" is Column A (registration timestamp)
    const keys = Object.keys(emp).filter(k => k !== 'rowId');
    if (keys.length > 0) {
      const firstVal = emp[keys[0]];
      if (firstVal !== undefined && firstVal !== null) {
        const s = String(firstVal).trim();
        if (s && /\d{4}/.test(s) && (/[-/.]/.test(s) || /\b(?:jan|feb|mar|apr|mei|may|jun|jul|agu|agt|aug|sep|okt|oct|nov|des|dec)/i.test(s))) {
          return s;
        }
      }
    }
    return '';
  };

  const getEmpJoinDateStr = (emp: any, targetMonthStr?: string): string => {
    const raw = getEmpJoinDateRaw(emp);
    if (!raw) return '';
    return parseSheetDate(raw, targetMonthStr);
  };

  const getEmpOutDateStr = (emp: any, targetMonthStr?: string): string => {
    if (!emp) return '';
    const raw =
      emp.keluar_tgl_iso ||
      emp.resign_date_iso ||
      emp.OutDateRaw ||
      emp.OutDate ||
      emp.outDate ||
      emp.keluar_tgl ||
      emp.Keluar_Tgl ||
      emp.resign_date ||
      emp.Resign_Date ||
      '';
    if (!raw) return '';
    return parseSheetDate(raw, targetMonthStr);
  };

  const isEmpStatusInactive = (emp: any): boolean => {
    if (!emp) return false;
    return isStatusInactive(emp.status ?? emp.Status ?? emp.status_aktif ?? emp.Status_Aktif);
  };

  const getEmpTipeGaji = (emp: any): TipeGaji => {
    if (!emp) return 'Reguler';
    return normalizeTipeGaji(emp.tipe_gaji ?? emp.Tipe_Gaji ?? emp.sistem_gaji ?? 'Reguler');
  };

  const getEmpPotonganForMonth = (
    emp: { email?: string; Email?: string; nama?: string; Nama?: string } | null | undefined,
    monthStr: string,
    sheetDetail?: any
  ) => {
    const eLow = String(emp?.email || emp?.Email || '').toLowerCase().trim();
    const nLow = String(emp?.nama || emp?.Nama || '').toLowerCase().trim();
    const m = String(monthStr || '').slice(0, 7);

    const fromPotonganState = potonganData
      .filter((r: any) => {
        const rE = String(r.email || r.Email || '').toLowerCase().trim();
        const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
        const sameUser = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
        if (!sameUser) return false;
        const rPer = String(r.periode || parseSheetDate(r.tanggal || '')).slice(0, 7);
        return !m || rPer === m;
      })
      .map((r: any) => ({
        tanggal: parseSheetDate(r.tanggal || '', m) || `${m}-01`,
        item: String(r.item || r.keterangan || 'Potongan').trim(),
        nominal: Number(r.nominal || 0) || 0
      }));

    if (fromPotonganState.length > 0) return fromPotonganState;
    if (Array.isArray(sheetDetail?.potongan_list) && sheetDetail.potongan_list.length > 0) {
      return sheetDetail.potongan_list.map((r: any) => ({
        tanggal: parseSheetDate(r.tanggal || '', m) || `${m}-01`,
        item: String(r.item || r.keterangan || 'Potongan').trim(),
        nominal: Number(r.nominal || 0) || 0
      }));
    }
    return [];
  };

  const getEmpHariMasukManual = (
    emp: { email?: string; Email?: string; nama?: string; Nama?: string } | null | undefined,
    monthStr: string,
    sheetDetail?: any
  ): number => {
    const eLow = String(emp?.email || emp?.Email || '').toLowerCase().trim();
    const nLow = String(emp?.nama || emp?.Nama || '').toLowerCase().trim();
    const m = String(monthStr || '').slice(0, 7);

    const matched = harianManualData.filter((r: any) => {
      const rE = String(r.email || r.Email || '').toLowerCase().trim();
      const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
      const sameUser = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
      return sameUser && String(r.periode || '').slice(0, 7) === m;
    });
    if (matched.length > 0) {
      return Math.max(0, Number(matched[matched.length - 1].hari_masuk) || 0);
    }
    if (sheetDetail && sheetDetail.hari_masuk_manual !== undefined && sheetDetail.hari_masuk_manual !== null) {
      return Math.max(0, Number(sheetDetail.hari_masuk_manual) || 0);
    }
    return 0;
  };

  const getEmployeeMasterGajiHistory = (emp: { email?: string; Email?: string; nama?: string; Nama?: string } | null | undefined) => {
    if (!emp) return [];
    const eLow = String(emp.email || emp.Email || '').toLowerCase().trim();
    const nLow = String(emp.nama || emp.Nama || '').toLowerCase().trim();

    const mapByMonth = new Map<
      string,
      {
        bulan_berlaku: string;
        gaji_pokok: number;
        uang_makan: number;
        bonus_disiplin: number;
        target_omset: number;
      }
    >();

    // 1. Dari salaryDetails.salary_history (jika sudah termuat dari endpoint gaji)
    salaryDetails.forEach((s: any) => {
      const sE = String(s.email || s.Email || '').toLowerCase().trim();
      const sN = String(s.nama || s.Nama || '').toLowerCase().trim();
      const match = (eLow && sE && sE === eLow) || (nLow && sN && sN === nLow);
      if (!match) return;
      if (Array.isArray(s.salary_history)) {
        s.salary_history.forEach((h: any) => {
          const b = String(h.bulan_berlaku || '').slice(0, 7);
          if (!/^\d{4}-\d{2}$/.test(b)) return;
          mapByMonth.set(b, {
            bulan_berlaku: b,
            gaji_pokok: Number(h.gaji_pokok) || 0,
            uang_makan: Number(h.uang_makan) || 0,
            bonus_disiplin: Number(h.bonus_disiplin) || 0,
            target_omset: Number(h.target_omset) || 0
          });
        });
      }
    });

    // 2. Dari masterGajiData (sumber utama + override optimistik terbaru)
    masterGajiData.forEach((r: any) => {
      const rE = String(r.email || r.Email || '').toLowerCase().trim();
      const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
      const match = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
      if (!match) return;
      const b = String(r.bulan_berlaku || r.Bulan_Berlaku || r.periode || '').slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(b)) return;
      mapByMonth.set(b, {
        bulan_berlaku: b,
        gaji_pokok: Number(r.gaji_pokok) || 0,
        uang_makan: Number(r.uang_makan) || 0,
        bonus_disiplin: Number(r.bonus_disiplin) || 0,
        target_omset: Number(r.target_omset) || 0
      });
    });

    return Array.from(mapByMonth.values()).sort((a, b) => b.bulan_berlaku.localeCompare(a.bulan_berlaku));
  };

  const getEffectiveMasterGajiForMonth = (
    emp: { email?: string; Email?: string; nama?: string; Nama?: string } | null | undefined,
    targetMonth: string
  ) => {
    const hist = getEmployeeMasterGajiHistory(emp);
    if (!hist.length) return null;
    const m = String(targetMonth || '').slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(m)) {
      const matched = hist.find((h) => h.bulan_berlaku <= m);
      if (matched) return matched;
    }
    return null;
  };

  const isEmployeeRegisteredInFilter = (emp: any, filterMonthsSet: Set<string>): boolean => {
    const empNameNorm = (emp?.Nama || emp?.nama || '').toLowerCase().trim();
    const empEmailNorm = (emp?.email || emp?.Email || '').toLowerCase().trim();
    const inactive = isEmpStatusInactive(emp);

    if (inactive) {
      const outDateStr = getEmpOutDateStr(emp);
      const nowYM = new Date().toLocaleDateString('en-CA').slice(0, 7);
      const outMonth = outDateStr && /^\d{4}-\d{2}-\d{2}$/.test(outDateStr) ? outDateStr.slice(0, 7) : nowYM;
      // Karyawan Tidak Aktif hanya tampil untuk bulan historis SEBELUM bulan non-aktif (m < outMonth)
      const hasEligibleHistoricalMonth = Array.from(filterMonthsSet).some((m) => m < outMonth);
      if (!hasEligibleHistoricalMonth) {
        return false;
      }
    }

    // Jika karyawan memiliki data komisi, omset, poin, atau absensi di bulan yang dipilih, wajib tetap ditampilkan
    for (const m of Array.from(filterMonthsSet)) {
      const hasSalaryActivity = salaryDetails.some((s: any) => {
        const sMonth = s.sourceMonth || s.periode || '';
        if (sMonth && sMonth !== m) return false;
        const sName = (s.nama || s.Nama || '').toLowerCase().trim();
        const sEmail = (s.email || s.Email || '').toLowerCase().trim();
        if ((empNameNorm && sName === empNameNorm) || (empEmailNorm && sEmail === empEmailNorm)) {
          return (
            (Array.isArray(s.import_komisi) && s.import_komisi.length > 0) ||
            Number(s.total_omset_layanan || 0) > 0 ||
            Number(s.total_komisi || 0) > 0 ||
            Number(s.total_point || 0) > 0 ||
            Number(s.hadir || 0) > 0
          );
        }
        return false;
      });
      if (hasSalaryActivity) return true;

      const hasAttActivity = attendanceData.some((a: any) => {
        const aName = (a.Nama || a.nama || '').toLowerCase().trim();
        const aDate = String(a.Tanggal || a.tanggal || '');
        return aName === empNameNorm && aDate.startsWith(m);
      });
      if (hasAttActivity) return true;
    }

    const raw = getEmpJoinDateRaw(emp);
    if (!raw) return true;

    for (const m of Array.from(filterMonthsSet)) {
      const regDateParsed = parseSheetDate(raw, m);
      if (!regDateParsed || !/^\d{4}-\d{2}-\d{2}$/.test(regDateParsed)) return true;
      const regMonth = regDateParsed.slice(0, 7); // "YYYY-MM"
      if (regMonth <= m) {
        return true;
      }
    }
    return false;
  };

  const getTimeMinutes = (timeStr: any): number => {
    if (!timeStr) return 0;
    const strVal = String(timeStr);
    const [h, m] = strVal.split(/[:.]/).map(n => parseInt(n, 10) || 0);
    return h * 60 + m;
  };

  const getShiftTargets = (shiftName: string, jamKhususStr: string) => {
    let t_m_p = 9 * 60,   t_p_p = 17 * 60;
    let t_m_s = 13 * 60,  t_p_s = 21 * 60;
    let t_m_f = 9 * 60,   t_p_f = 21 * 60;

    if (jamKhususStr) {
      jamKhususStr.split(',').forEach(rule => {
        const ruleTrim = rule.trim();
        if (!ruleTrim) return;
        const parts = ruleTrim.split(':').map(s => s.trim());
        const isShiftRule = parts.length >= 2 && isNaN(Number(parts[0]));
        if (isShiftRule) {
          const sName = parts[0].toLowerCase();
          const timeRangeStr = parts.slice(1).join(':');
          const rangeParts = timeRangeStr.split('-').map(s => s.trim());
          if (rangeParts.length >= 2) {
            const mStr = rangeParts[0];
            const pStr = rangeParts[1];
            const toMins = (s: string) => {
              if (!s) return -1;
              const b = s.split(/[:.]/).map(v => parseInt(v, 10));
              return b.length >= 2 ? b[0] * 60 + b[1] : -1;
            };
            const mM = toMins(mStr);
            const pM = toMins(pStr);
            if (sName === 'pagi') { 
              if (mM !== -1) t_m_p = mM; 
              if (pM !== -1) t_p_p = pM; 
            } else if (sName === 'siang') { 
              if (mM !== -1) t_m_s = mM; 
              if (pM !== -1) t_p_s = pM; 
            } else if (sName.includes('full')) { 
              if (mM !== -1) t_m_f = mM; 
              if (pM !== -1) t_p_f = pM; 
            }
          }
        } else {
          const matchRange = ruleTrim.match(/^(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})$/);
          if (matchRange) {
            const m = parseInt(matchRange[1], 10) * 60 + parseInt(matchRange[2], 10);
            const p = parseInt(matchRange[3], 10) * 60 + parseInt(matchRange[4], 10);
            t_m_p = m; t_p_p = p;
            t_m_s = m; t_p_s = p;
            t_m_f = m; t_p_f = p;
          } else {
            const matchSingle = ruleTrim.match(/^(\d{1,2})[:.](\d{2})$/);
            if (matchSingle) {
              const m = parseInt(matchSingle[1], 10) * 60 + parseInt(matchSingle[2], 10);
              t_m_p = m; t_m_s = m; t_m_f = m;
            }
          }
        }
      });
    }

    const sL = (shiftName || '').toLowerCase().trim();
    let jM = 9 * 60;
    let jP = 17 * 60;
    if (sL === 'pagi') {
      jM = t_m_p;
      jP = t_p_p;
    } else if (sL === 'siang') {
      jM = t_m_s;
      jP = t_p_s;
    } else if (sL.includes('full')) {
      jM = t_m_f;
      jP = t_p_f;
    } else {
      jM = t_m_p;
      jP = t_p_p;
    }

    return { jM, jP };
  };

// Removed paidEmployees state

// Removed clearPaid

  const parseCurrency = (val: any) => {
    if (typeof val === 'number') return val;
    if (!val) return 0;
    // Remove symbols like Rp, dots, and spaces
    const cleaned = String(val).replace(/[^\d]/g, '');
    return parseFloat(cleaned) || 0;
  };

  useEffect(() => {
    const fetchData = async (force = false) => {
      // Simple cache check: only re-fetch if forced or > 5 minutes since last fetch
      const now = Date.now();
      if (!force && lastFetchTime > 0 && (now - lastFetchTime) < 300000) {
        return;
      }

      // Only show full-screen blocking loader if we have no cached data yet
      if (attendanceData.length === 0 && employeeData.length === 0) {
        setLoading(true);
      }
      setIsSyncing(true);
      setErrorMessage(null);
      try {
        const response = await api.getAllHistory();
        console.log("Portal Data Response:", response);
        
        if (response && !response.error) {
          const rawHistory = response.history || [];
          const rawEmployees = response.employees || [];

          setLastFetchTime(now);

          const normalizedEmp = rawEmployees.map((emp: any) => {
            const rawJoin = getEmpJoinDateRaw(emp);
            const parsedJoin = parseSheetDate(rawJoin);
            const resolvedStatus = isStatusInactive(emp.status ?? emp.Status ?? emp.status_aktif ?? emp.Status_Aktif)
              ? 'Tidak Aktif'
              : 'Aktif';
            const resolvedTipeGaji = normalizeTipeGaji(emp.tipe_gaji ?? emp.Tipe_Gaji ?? emp.sistem_gaji ?? 'Reguler');
            return {
              ...emp,
              Nama: (emp.Nama || emp.nama || '').trim(),
              Divisi: emp.Divisi || emp.divisi || emp.Jabatan || emp.jabatan || 'Stylist',
              Jabatan: emp.Jabatan || emp.jabatan || emp.Divisi || emp.divisi || 'Stylist',
              status: resolvedStatus,
              Status: resolvedStatus,
              tipe_gaji: resolvedTipeGaji,
              Tipe_Gaji: resolvedTipeGaji,
              id_pegawai: emp.id_pegawai || emp['ID Pegawai'] || emp.id_pos || emp.id || '',
              Cabang: (() => {
                const rawC = String(emp.Cabang || emp.cabang || '')
                  .replace(/^Flow\s*-\s*/i, '')
                  .replace(/^Flow\s+Salon\s*-?\s*/i, '')
                  .trim();
                if (!rawC || rawC === '-' || /^utama$/i.test(rawC) || /^flow\s*salon$/i.test(rawC)) return '';
                if (/^cilegon$/i.test(rawC)) return 'Pagebangan';
                return rawC;
              })(),
              JoinDateRaw: rawJoin,
              JoinDate: parsedJoin,
              Daftar: parsedJoin,
              OutDateRaw: emp.keluar_tgl_iso || emp.keluar_tgl || emp.Keluar_Tgl || emp.resign_date || emp.Resign_Date || '',
              OutDate: getEmpOutDateStr(emp),
              JamKhusus: emp.Jam_Khusus || emp.jam_khusus || emp['Jam Khusus'] || '',
              gaji_akhir: parseCurrency(emp.gaji_akhir || emp.gaji || 0),
              kasbon: parseCurrency(emp.kasbon || 0)
            };
          });

          // Normalisasi History
          const resolvedLupaMap = getLocalResolvedLupaMap();
          const normalizedAtt = rawHistory.map((att: any) => {
            const timeVal = att.Waktu || att.waktu || att.timestamp || '';
            const jenisVal = att.Jenis || att.jenis || '';
            let dateStr = att.Tanggal || att.tanggal || '';
            let clockStr = att.Jam || att.jam || '';

            if (timeVal) {
              const d = new Date(timeVal);
              if (!isNaN(d.getTime())) {
                const y = d.getFullYear();
                const m = String(d.getMonth() + 1).padStart(2, '0');
                const dd = String(d.getDate()).padStart(2, '0');
                dateStr = `${y}-${m}-${dd}`;
                if (!clockStr) clockStr = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
              }
            }
            
            // Final check and robust parsing for dateStr to ensure it becomes YYYY-MM-DD
            dateStr = parseSheetDate(dateStr);

            const namaTrim = (att.Nama || att.nama || '').trim();
            const emailLow = String(att.email || att.Email || '').toLowerCase().trim();
            let stLok = att.status_lokasi || att.Status_Lokasi || '';

            if (jenisVal.toLowerCase().trim() === 'masuk' && String(stLok).toLowerCase().includes('pending lupa absen masuk')) {
              const resolved =
                (emailLow && resolvedLupaMap[`${emailLow}__${dateStr}`]) ||
                (namaTrim && resolvedLupaMap[`${namaTrim.toLowerCase()}__${dateStr}`]);
              if (resolved) {
                clockStr = resolved.newTime || clockStr;
                stLok = resolved.statusLokasi || stLok;
              }
            }

            return {
              ...att,
              Nama: namaTrim,
              Tanggal: dateStr,
              Jam: clockStr,
              Jenis: jenisVal,
              ...(stLok ? { status_lokasi: stLok, Status_Lokasi: stLok } : {}),
              Status: att.Status || (jenisVal.toLowerCase() === 'masuk' ? 'Hadir' : 'Pulang')
            };
          });

          setAttendanceData(normalizedAtt);
          setEmployeeData(normalizedEmp);
          setHariKhusus(response.hariKhusus || []);
          setHariLibur(response.hariLibur || []);
          setHariIzin(response.hariIzin || []);
          if (Array.isArray(response.masterGaji)) {
            setMasterGajiData(response.masterGaji);
            hrHubMemoryCache.masterGajiData = response.masterGaji;
            safeSetItem('glow_master_gaji_cache', JSON.stringify(response.masterGaji));
          }
          if (Array.isArray(response.potongan)) {
            setPotonganData(response.potongan);
            hrHubMemoryCache.potonganData = response.potongan;
            safeSetItem('glow_potongan_cache', JSON.stringify(response.potongan));
          }
          if (Array.isArray(response.harianManual)) {
            setHarianManualData(response.harianManual);
            hrHubMemoryCache.harianManualData = response.harianManual;
            safeSetItem('glow_harian_manual_cache', JSON.stringify(response.harianManual));
          }

          // Simpan di memori aplikasi agar berpindah halaman 0ms tanpa loading
          hrHubMemoryCache.attendanceData = normalizedAtt;
          hrHubMemoryCache.employeeData = normalizedEmp;
          hrHubMemoryCache.hariKhusus = response.hariKhusus || [];
          hrHubMemoryCache.hariLibur = response.hariLibur || [];
          hrHubMemoryCache.hariIzin = response.hariIzin || [];
          hrHubMemoryCache.lastFetchTime = now;
          
          if (response.transfers && Array.isArray(response.transfers)) {
            const parsedTransfers: Record<string, {amount: number, date: string}[]> = {};
            response.transfers.forEach((t: any) => {
               const email = (t.email || "").toString().toLowerCase().trim();
               const periode = (t.periode || "").toString().trim();
               if(!email || !periode) return;
               const key = `${email}_${periode}`;
               if(!parsedTransfers[key]) parsedTransfers[key] = [];
               parsedTransfers[key].push({
                   amount: Number(t.nominal || 0),
                   date: t.tanggal || t.waktu || t.date || new Date().toISOString()
               });
            });
            setTransfers(parsedTransfers);
            safeSetItem('glow_salary_transfers', JSON.stringify(parsedTransfers));
          }

          // Simpan versi ramping ke localStorage (maks 4000 baris terbaru) agar tidak pernah melebihi batas kuota 5MB browser
          const slimForLocalStorage = normalizedAtt.slice(0, 4000).map((a: any) => ({
            Nama: a.Nama,
            email: a.email || a.Email || '',
            Tanggal: a.Tanggal,
            Jam: a.Jam,
            Waktu: a.Waktu || a.waktu || '',
            Jenis: a.Jenis,
            Cabang: a.Cabang || a.cabang || '',
            Shift: a.Shift || a.shift || '',
            Status: a.Status
          }));
          safeSetItem('glow_attendance_cache', JSON.stringify(slimForLocalStorage));
          safeSetItem('glow_employee_cache', JSON.stringify(normalizedEmp));
          safeSetItem('glow_hari_khusus_cache', JSON.stringify(response.hariKhusus || []));
          safeSetItem('glow_hari_libur_cache', JSON.stringify(response.hariLibur || []));
          safeSetItem('glow_hari_izin_cache', JSON.stringify(response.hariIzin || []));
          setIsMockData(response._isMock || false);
          
          console.log("Portal Connected. Employees:", normalizedEmp.length, "History:", normalizedAtt.length);
          
          if (normalizedEmp.length === 0) {
            console.warn("Sheet Karyawan kosong atau tidak ditemukan.");
          }
        } else if (response && response.error) {
           setErrorMessage(response.error);
        }
      } catch (err: any) {
        setErrorMessage(err.message || 'Gagal terhubung ke server');
      } finally {
        setLoading(false);
        setIsSyncing(false);
      }
    };
    fetchData();
  }, [refreshKey]);

  useEffect(() => {
    const fetchSalary = async () => {
      if (filterMonths.size === 0) return;

      const months = Array.from(filterMonths);
      const missingMonths = months.filter(m => !salaryMonthCacheRef.current[`${m}_${refreshKey}`]);

      // If all selected months are already cached in memory for this refreshKey, assemble immediately without network fetch
      if (missingMonths.length === 0) {
        const cachedCombined: any[] = [];
        months.forEach(m => {
          const entries = salaryMonthCacheRef.current[`${m}_${refreshKey}`] || [];
          cachedCombined.push(...entries);
        });
        setSalaryDetails(cachedCombined);
        hrHubMemoryCache.salaryDetails = cachedCombined;
        return;
      }

      if ((activeTab === 'gaji' || activeTab === 'omset') && salaryDetails.length === 0) {
        setLoadingSalary(true);
      }

      try {
        const fetchedRes = await Promise.all(missingMonths.map(m => api.getAllSalaryData(m)));
        fetchedRes.forEach((res, idx) => {
          const monthStr = missingMonths[idx];
          if (res && res.status === 'sukses' && Array.isArray(res.data)) {
            const dataWithMonth = res.data.map((item: any) => ({
              ...item,
              sourceMonth: monthStr
            }));
            salaryMonthCacheRef.current[`${monthStr}_${refreshKey}`] = dataWithMonth;
            hrHubMemoryCache.salaryMonthCache[`${monthStr}_${refreshKey}`] = dataWithMonth;
          }
        });

        const combined: any[] = [];
        months.forEach(m => {
          const entries = salaryMonthCacheRef.current[`${m}_${refreshKey}`];
          if (entries) {
            combined.push(...entries);
          }
        });

        if (combined.length > 0) {
          setSalaryDetails(combined);
          hrHubMemoryCache.salaryDetails = combined;
          safeSetItem('glow_salary_details_cache', JSON.stringify(combined));
        }
      } catch (e) {
        console.error("Error fetching salary details:", e);
      } finally {
        setLoadingSalary(false);
      }
    };
    fetchSalary();
  }, [activeTab, filterMonths, refreshKey]);

  useEffect(() => {
    const fetchIndividualDetails = async () => {
      if (!selectedSalaryStat) return;
      // If full details were already loaded from getAllSalaryData, skip the redundant network call
      if (selectedSalaryStat._hasFullDetails) {
        setLoadingDetailPayload(false);
        return;
      }
      const email = selectedSalaryStat.email;
      const periode = selectedSalaryStat.month || selectedSalaryStat.periode || Array.from(filterMonths)[0] || '';
      
      if (email && periode) {
        setLoadingDetailPayload(true);
        try {
          const res = await api.getSalaryData(email, periode);
          if (res && res.status === 'sukses') {
            const extraData = res;
            setSelectedSalaryStat((prev: any) => {
              if (!prev || prev.email !== email) return prev;
              
              const pointProdukList = extraData.point_produk || [];
              const userImportKomisi = extraData.import_komisi || [];
              const userTransaksiProd = extraData.transaksi_prod || [];
              
              const parseToDateKey = (dateStr: any): string => {
                if (!dateStr) return '';
                return parseSheetDate(dateStr, periode);
              };
              
              const dailyGroups: { [key: string]: any } = {};
              userImportKomisi.forEach((item: any) => {
                const rawDate = item.tanggal || item.dateKey || '';
                const dateKey = parseToDateKey(rawDate);
                if (!dateKey) return;
                
                if (!dailyGroups[dateKey]) {
                  dailyGroups[dateKey] = {
                    tanggal: item.tanggal || dateKey,
                    omset: 0,
                    komisi: 0,
                    prod: 0,
                    prodEntries: []
                  };
                }
                dailyGroups[dateKey].omset += Number(item.omset || 0);
                dailyGroups[dateKey].komisi += Number(item.komisi || 0);
              });
              
              userTransaksiProd.forEach((item: any) => {
                const rawDate = item.tanggal || item.dateKey || '';
                const dateKey = parseToDateKey(rawDate);
                if (!dateKey) return;
                
                if (!dailyGroups[dateKey]) {
                  dailyGroups[dateKey] = {
                    tanggal: item.tanggal || dateKey,
                    omset: 0,
                    komisi: 0,
                    prod: 0,
                    prodEntries: []
                  };
                }
                const price = Number(item.harga_item || item.harga || 0);
                const qty = Number(item.jumlah || item.qty || 1);
                dailyGroups[dateKey].prod += (price * qty);
                dailyGroups[dateKey].prodEntries.push({
                  sku: item.sku || item.SKU || '',
                  item: item.item || item.Item || item.produk || item.Produk || '',
                  harga: price,
                  qty: qty,
                  komisi: Number(item.komisi || 0)
                });
              });
              
              const computedList = Object.keys(dailyGroups).sort().map(key => {
                const group = dailyGroups[key];
                const netLayanan = Math.max(0, group.omset - group.prod);
                const p = Math.floor(netLayanan / 500000);
                
                let dailyKomisiProduk = 0;
                group.prodEntries.forEach((entry: any) => {
                  if (entry.komisi && entry.komisi > 0) {
                    dailyKomisiProduk += entry.komisi;
                  } else {
                    const info = getProductPointAndKomisi(entry, pointProdukList);
                    dailyKomisiProduk += info.komisi * entry.qty;
                  }
                });
                
                const komisiLayanan = Math.max(0, group.komisi - dailyKomisiProduk);
                return {
                  tanggal: group.tanggal,
                  dateKey: key,
                  omset: group.omset,
                  prod_omset: group.prod,
                  net_layanan: netLayanan,
                  komisi: group.komisi,
                  komisi_produk: dailyKomisiProduk,
                  komisi_layanan: komisiLayanan,
                  point: p
                };
              });

              let totalOmsetLayananMonth = 0;
              let totalKomisiLayananMonth = 0;
              let totalKomisiProdukMonth = 0;

              computedList.forEach(item => {
                totalOmsetLayananMonth += item.net_layanan;
                totalKomisiLayananMonth += item.komisi_layanan;
                totalKomisiProdukMonth += item.komisi_produk;
              });

              let totalProductPointsSold = 0;
              userTransaksiProd.forEach((item: any) => {
                const info = getProductPointAndKomisi(item, pointProdukList);
                const qty = Number(item.jumlah || item.qty || 1);
                totalProductPointsSold += (info.point * qty);
              });

              const rolesInfo = getEmployeeRoles(prev.jabatan || prev.divisi);
              const isPKL = rolesInfo.isPKL;
              const isStylist = rolesInfo.isStylist;

              const targetOmsetMaster = prev.target_omset_master || 0;
              let targetLayananVal = 0;
              let hasReachedTarget = false;
              
              if (!isPKL) {
                if (targetOmsetMaster === 0) {
                   hasReachedTarget = true;
                   targetLayananVal = 0;
                } else {
                   targetLayananVal = totalProductPointsSold >= 10 ? Math.min(6000000, targetOmsetMaster) : targetOmsetMaster;
                   hasReachedTarget = (totalOmsetLayananMonth >= targetOmsetMaster) || (totalProductPointsSold >= 10 && totalOmsetLayananMonth >= 6000000);
                }
              }

              const finalKomisiLayanan = hasReachedTarget ? totalKomisiLayananMonth : 0;
              const finalKomisiProduk = isPKL ? 0 : totalKomisiProdukMonth;
              
              const komisiTambahanRawList = extraData.komisi_tambahan_list || extraData.komisi_tambahan || [];
              const komisiTambahanList = Array.isArray(komisiTambahanRawList) ? komisiTambahanRawList : [];
              const totalKomisiTambahan = typeof extraData.komisi_tambahan === 'number'
                ? extraData.komisi_tambahan
                : komisiTambahanList.reduce((sum: number, item: any) => sum + Number(item.nominal || 0), 0);

              const finalKomisi = finalKomisiLayanan + finalKomisiProduk + totalKomisiTambahan;

              return {
                ...prev,
                total_omset_layanan: totalOmsetLayananMonth,
                total_products_sold: totalProductPointsSold,
                has_reached_target: hasReachedTarget,
                target_layanan_val: targetLayananVal,
                is_stylist: isStylist,
                is_pkl: isPKL,
                komisi_layanan: finalKomisiLayanan,
                komisi_produk: finalKomisiProduk,
                komisi_tambahan: totalKomisiTambahan,
                komisi_tambahan_list: komisiTambahanList,
                total_komisi: finalKomisi,
                import_komisi: computedList,
                transaksi_prod: userTransaksiProd,
                point_produk: pointProdukList,
                point_list: extraData.point_list || prev.point_list || []
              };
            });
          }
        } catch (e) {
          console.error("Error loading extra salary breakdown:", e);
        } finally {
          setLoadingDetailPayload(false);
        }
      }
    };
    
    fetchIndividualDetails();
  }, [selectedSalaryStat?.email, selectedSalaryStat?.month, selectedSalaryStat?.periode]);

  const handleTimeUpdate = async () => {
    if (!editingEntry || !newTimeVal) return;

    // Check if branch selection is needed for new entry
    if ((editingEntry.current === '-:-' || editingEntry.current === '--:--') && !editingEntry.existingCabang && !selectedEditCabang) {
      alert("Silakan pilih cabang terlebih dahulu.");
      return;
    }

    try {
      setIsUpdatingTime(true);
      const parsedTanggal = parseSheetDate(editingEntry.waktu);
      const chosenCabang = editingEntry.existingCabang || selectedEditCabang || '';
      const res = await api.updateAbsen({
        nama: editingEntry.nama,
        email: editingEntry.email || '',
        tanggal: parsedTanggal,
        waktu: editingEntry.waktu,
        jenis: editingEntry.jenis,
        newTime: newTimeVal,
        cabang: chosenCabang
      });

      if (res && res.status === 'sukses') {
        const targetNameLow = editingEntry.nama.toLowerCase().trim();
        const targetJenisLow = editingEntry.jenis.toLowerCase().trim();

        setAttendanceData((prev) => {
          let matchedAny = false;
          const next = prev.map((a) => {
            const isTarget =
              (a.Nama || a.nama || '').toLowerCase().trim() === targetNameLow &&
              (a.Waktu === editingEntry.waktu ||
                a.waktu === editingEntry.waktu ||
                a.timestamp === editingEntry.waktu ||
                (parsedTanggal && a.Tanggal === parsedTanggal)) &&
              (a.Jenis || a.jenis || '').toLowerCase().trim() === targetJenisLow;

            if (isTarget) {
              matchedAny = true;
              return {
                ...a,
                Jam: newTimeVal,
                ...(parsedTanggal
                  ? {
                      Waktu: `${parsedTanggal}T${newTimeVal}:00`,
                      waktu: `${parsedTanggal}T${newTimeVal}:00`
                    }
                  : {}),
                ...(chosenCabang ? { Cabang: chosenCabang, cabang: chosenCabang } : {})
              };
            }
            return a;
          });

          if (!matchedAny && parsedTanggal) {
            next.unshift({
              Waktu: `${parsedTanggal}T${newTimeVal}:00`,
              waktu: `${parsedTanggal}T${newTimeVal}:00`,
              Tanggal: parsedTanggal,
              Jam: newTimeVal,
              Nama: editingEntry.nama,
              nama: editingEntry.nama,
              email: editingEntry.email || '',
              Jenis: editingEntry.jenis,
              jenis: editingEntry.jenis,
              Shift: 'Pagi',
              shift: 'Pagi',
              Cabang: chosenCabang,
              cabang: chosenCabang,
              Status: targetJenisLow === 'masuk' ? 'Hadir' : 'Pulang'
            });
          }

          hrHubMemoryCache.attendanceData = next;
          return next;
        });

        setEditingEntry(null);
      } else {
        alert("Gagal: " + (res?.message || "Tidak dapat menyimpan jam absen"));
      }
    } catch (e: any) {
      alert("Error: " + e.message);
    } finally {
      setIsUpdatingTime(false);
    }
  };

  const getLocalResolvedLupaMap = (): Record<string, { newTime: string; statusLokasi: string }> => {
    try {
      const raw = localStorage.getItem('flow_resolved_lupa_absen_v1');
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  };

  const saveLocalResolvedLupa = (nama: string, email: string, tanggal: string, newTime: string, statusLokasi: string) => {
    try {
      const current = getLocalResolvedLupaMap();
      const nameKey = `${(nama || '').toLowerCase().trim()}__${tanggal}`;
      current[nameKey] = { newTime, statusLokasi };
      if (email) {
        const emailKey = `${email.toLowerCase().trim()}__${tanggal}`;
        current[emailKey] = { newTime, statusLokasi };
      }
      safeSetItem('flow_resolved_lupa_absen_v1', JSON.stringify(current));
    } catch (_) {}
  };

  const pendingLupaAbsenList = useMemo(() => {
    const resolvedMap = getLocalResolvedLupaMap();
    const list: {
      nama: string;
      email: string;
      tanggal: string;
      waktu: string;
      jamSementara: string;
      accTime: string;
      cabang: string;
      shift: string;
      statusLokasi: string;
    }[] = [];

    const seenKeys = new Set<string>();

    attendanceData.forEach((att) => {
      const stLok = String(att.status_lokasi || att.Status_Lokasi || att.Status || '');
      if (!stLok.toLowerCase().includes('pending lupa absen masuk')) return;

      const attNameLow = String(att.Nama || att.nama || '').toLowerCase().trim();
      const attEmailLow = String(att.email || att.Email || '').toLowerCase().trim();
      const attDate = att.Tanggal || '';

      // Jika sudah pernah di-ACC atau Ditolak oleh HR, jangan tampilkan lagi
      if (
        (attNameLow && resolvedMap[`${attNameLow}__${attDate}`]) ||
        (attEmailLow && resolvedMap[`${attEmailLow}__${attDate}`])
      ) {
        return;
      }

      const dedupKey = `${attEmailLow || attNameLow}__${attDate}`;
      if (seenKeys.has(dedupKey)) return;

      // Jika di tanggal yang sama karyawan tersebut sudah punya absen Masuk asli (bukan Lupa Absen Masuk), abaikan klaim duplikat ini
      const hasRealMasukOnSameDay = attendanceData.some((other) => {
        if (other === att) return false;
        const otherName = String(other.Nama || other.nama || '').toLowerCase().trim();
        const otherEmail = String(other.email || other.Email || '').toLowerCase().trim();
        const otherJenis = String(other.Jenis || other.jenis || '').toLowerCase().trim();
        const otherStLok = String(other.status_lokasi || other.Status_Lokasi || other.Status || '').toLowerCase();
        const samePerson = (attEmailLow && otherEmail === attEmailLow) || (attNameLow && otherName === attNameLow);
        return (
          samePerson &&
          other.Tanggal === attDate &&
          otherJenis === 'masuk' &&
          !otherStLok.includes('pending lupa absen masuk')
        );
      });
      if (hasRealMasukOnSameDay) return;

      seenKeys.add(dedupKey);

      const accMatch = stLok.match(/ACC=(\d{1,2}:\d{2})/i);
      const shiftStr = String(att.Shift || att.shift || 'Pagi');
      const defaultAcc = shiftStr.toLowerCase().includes('siang') ? '13:15' : '09:15';
      const accTime = accMatch ? accMatch[1] : defaultAcc;

      list.push({
        nama: att.Nama || att.nama || '',
        email: att.email || att.Email || '',
        tanggal: att.Tanggal || '',
        waktu: att.Waktu || att.waktu || att.timestamp || '',
        jamSementara: att.Jam || '12:01',
        accTime,
        cabang: att.Cabang || att.cabang || 'FLOW Salon',
        shift: shiftStr,
        statusLokasi: stLok
      });
    });

    return list;
  }, [attendanceData]);

  const handleVerifyLupaAbsen = async (
    item: {
      nama: string;
      email: string;
      tanggal: string;
      waktu: string;
      jamSementara: string;
      accTime: string;
      cabang: string;
      shift: string;
    },
    decision: 'acc' | 'reject'
  ) => {
    const targetTime = decision === 'acc' ? item.accTime : item.jamSementara;
    const newStatusLok =
      decision === 'acc'
        ? 'Lupa Absen Masuk (Di-ACC HR +15m)'
        : 'Lupa Absen Masuk (Ditolak HR - 1/2 Hari)';

    try {
      setIsSyncing(true);
      // Simpan status selesai verifikasi di penyimpanan lokal browser & VPS agar tidak pernah muncul lagi saat reload
      saveLocalResolvedLupa(item.nama, item.email, item.tanggal, targetTime, newStatusLok);

      // Optimistic update agar antrean langsung hilang & status absen langsung berubah (0ms)
      setAttendanceData((prev) => {
        const next = prev.map((a) => {
          const aNameLow = (a.Nama || a.nama || '').toLowerCase().trim();
          const aEmailLow = (a.email || a.Email || '').toLowerCase().trim();
          const itemNameLow = item.nama.toLowerCase().trim();
          const itemEmailLow = (item.email || '').toLowerCase().trim();
          const samePerson = (itemEmailLow && aEmailLow === itemEmailLow) || (itemNameLow && aNameLow === itemNameLow);
          const isTarget =
            samePerson &&
            (a.Tanggal === item.tanggal || a.Waktu === item.waktu || a.waktu === item.waktu) &&
            (a.Jenis || a.jenis || '').toLowerCase() === 'masuk';
          if (isTarget) {
            return {
              ...a,
              Jam: targetTime,
              Waktu: `${item.tanggal}T${targetTime}:00`,
              waktu: `${item.tanggal}T${targetTime}:00`,
              status_lokasi: newStatusLok,
              Status_Lokasi: newStatusLok
            };
          }
          return a;
        });
        hrHubMemoryCache.attendanceData = next;
        return next;
      });

      const res = await api.updateAbsen({
        nama: item.nama,
        email: item.email,
        tanggal: item.tanggal,
        waktu: item.waktu,
        jenis: 'Masuk',
        newTime: targetTime,
        cabang: item.cabang,
        statusLokasi: newStatusLok
      });

      if (res.status !== 'sukses') {
        alert('Gagal memproses verifikasi: ' + (res.message || 'Kesalahan server'));
      }
    } catch (e: any) {
      alert('Error: ' + e.message);
    } finally {
      setIsSyncing(false);
    }
  };

  const attendanceByUser = useMemo(() => {
    const map = new Map<string, any[]>();
    attendanceData.forEach(att => {
      const name = (att.Nama || '').toLowerCase().trim();
      if (!name) return;
      if (!map.has(name)) map.set(name, []);
      map.get(name)!.push(att);
    });
    return map;
  }, [attendanceData]);

  const normalizeKlutoBranchName = (rawVal: any): string => {
    if (!rawVal) return '';
    const cleaned = String(rawVal)
      .replace(/^Flow\s*-\s*/i, '')
      .replace(/^Flow\s+Salon\s*-?\s*/i, '')
      .trim();
    if (
      !cleaned ||
      cleaned === '-' ||
      /^utama$/i.test(cleaned) ||
      /^flow\s*salon$/i.test(cleaned) ||
      /^flow\s*pusat$/i.test(cleaned) ||
      /^semua$/i.test(cleaned)
    ) {
      return '';
    }
    if (/^cilegon$/i.test(cleaned) || /^pagebangan$/i.test(cleaned)) return 'Pagebangan';
    if (/^cibeber$/i.test(cleaned)) return 'Cibeber';
    if (/^serang$/i.test(cleaned)) return 'Serang';
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  };

  const klutoBranchDirectory = useMemo(() => {
    // 1. Daftar Cabang Resmi HANYA dari POS Kluto (Pagebangan, Cibeber, Serang + cabang baru Kluto jika ada)
    // Lokasi GPS kegiatan luar (BMW, Yukata Suite, Trembesi, Flow Mall Area, dll.) TIDAK dimasukkan ke sini.
    const officialBranchSet = new Set<string>(['Pagebangan', 'Cibeber', 'Serang']);

    const allSalaryRows: any[] = [...salaryDetails];
    Object.values(salaryMonthCacheRef.current || {}).forEach((monthArr) => {
      if (Array.isArray(monthArr)) {
        monthArr.forEach((row) => allSalaryRows.push(row));
      }
    });

    allSalaryRows.forEach((s: any) => {
      if (!s) return;
      const ikList = Array.isArray(s.import_komisi) ? s.import_komisi : [];
      ikList.forEach((ik: any) => {
        const br = normalizeKlutoBranchName(ik.cabang || ik.Cabang);
        if (br) officialBranchSet.add(br);
      });
      const tpList = Array.isArray(s.transaksi_prod || s.transaksiProd)
        ? s.transaksi_prod || s.transaksiProd
        : [];
      tpList.forEach((tp: any) => {
        const br = normalizeKlutoBranchName(tp.cabang || tp.Cabang);
        if (br) officialBranchSet.add(br);
      });
    });

    const isOfficialBranch = (rawVal: any): boolean => {
      const br = normalizeKlutoBranchName(rawVal);
      return Boolean(br && officialBranchSet.has(br));
    };

    // 2. Hitung bobot kehadiran & transaksi Kluto per karyawan per bulan (dan sepanjang waktu) HANYA pada cabang resmi Kluto
    const empMonthBranchWeights = new Map<string, Map<string, number>>();
    const empPeriodBranchWeights = new Map<string, Map<string, number>>();
    const empAllTimeBranchWeights = new Map<string, Map<string, number>>();
    // Map tanggal spesifik -> cabang resmi tempat karyawan absen pada tanggal tersebut
    const empDateOfficialBranch = new Map<string, string>();

    const addMapWeight = (map: Map<string, Map<string, number>>, key: string, branch: string, w: number) => {
      if (!key || !branch || !officialBranchSet.has(branch)) return;
      let bMap = map.get(key);
      if (!bMap) {
        bMap = new Map<string, number>();
        map.set(key, bMap);
      }
      bMap.set(branch, (bMap.get(branch) || 0) + w);
    };

    const recordWeight = (nKey: string, eKey: string, monthStr: string, branch: string, w: number) => {
      if (!branch || !officialBranchSet.has(branch)) return;
      const inPeriod = !monthStr || filterMonths.has(monthStr);
      if (nKey) {
        if (monthStr) addMapWeight(empMonthBranchWeights, `n:${nKey}__${monthStr}`, branch, w);
        if (inPeriod) addMapWeight(empPeriodBranchWeights, `n:${nKey}`, branch, w);
        addMapWeight(empAllTimeBranchWeights, `n:${nKey}`, branch, w);
      }
      if (eKey) {
        if (monthStr) addMapWeight(empMonthBranchWeights, `e:${eKey}__${monthStr}`, branch, w);
        if (inPeriod) addMapWeight(empPeriodBranchWeights, `e:${eKey}`, branch, w);
        addMapWeight(empAllTimeBranchWeights, `e:${eKey}`, branch, w);
      }
    };

    // Prioritas utama penentu cabang induk karyawan di suatu bulan: frekuensi absen hadir di cabang resmi Kluto
    const seenAttDay = new Set<string>();
    attendanceData.forEach((att: any) => {
      if (!att) return;
      const jenis = String(att.Jenis || att.jenis || '').toLowerCase().trim();
      if (jenis && jenis !== 'masuk') return;
      const br = normalizeKlutoBranchName(att.Cabang || att.cabang);
      if (!br || !officialBranchSet.has(br)) return;
      const nKey = String(att.Nama || att.nama || '').toLowerCase().trim();
      const eKey = String(att.email || att.Email || '').toLowerCase().trim();
      const dateStr = String(att.Tanggal || '').trim();
      const monthStr = dateStr.slice(0, 7);
      if (!nKey && !eKey) return;

      const dedupKey = `${nKey || eKey}__${dateStr}`;
      if (dateStr && seenAttDay.has(dedupKey)) return;
      if (dateStr) {
        seenAttDay.add(dedupKey);
        if (nKey) empDateOfficialBranch.set(`n:${nKey}__${dateStr}`, br);
        if (eKey) empDateOfficialBranch.set(`e:${eKey}__${dateStr}`, br);
      }
      // 1 hari hadir di cabang resmi = bobot 1000
      recordWeight(nKey, eKey, monthStr, br, 1000);
    });

    // Prioritas pendukung / tie-breaker: transaksi komisi & produk di POS Kluto pada bulan tersebut
    const seenSalaryMonth = new Set<string>();
    allSalaryRows.forEach((s: any) => {
      if (!s) return;
      const nKey = String(s.nama || s.Nama || '').toLowerCase().trim();
      const eKey = String(s.email || s.Email || '').toLowerCase().trim();
      const sMonth = String(s.sourceMonth || s.periode || '').trim();
      const rowDedup = `${nKey || eKey}__${sMonth}`;
      if (sMonth && seenSalaryMonth.has(rowDedup)) return;
      if (sMonth) seenSalaryMonth.add(rowDedup);

      const ikList = Array.isArray(s.import_komisi) ? s.import_komisi : [];
      ikList.forEach((ik: any) => {
        const br = normalizeKlutoBranchName(ik.cabang || ik.Cabang);
        if (br && officialBranchSet.has(br)) {
          const rawD = String(ik.dateKey || ik.tanggal || '');
          const mStr = /^\d{4}-\d{2}/.test(rawD) ? rawD.slice(0, 7) : sMonth;
          const omsetBonus = Math.min(50, Number(ik.omset || ik.omzet_netto || 0) / 100000);
          recordWeight(nKey, eKey, mStr, br, 250 + omsetBonus);
        }
      });

      const tpList = Array.isArray(s.transaksi_prod || s.transaksiProd)
        ? s.transaksi_prod || s.transaksiProd
        : [];
      tpList.forEach((tp: any) => {
        const br = normalizeKlutoBranchName(tp.cabang || tp.Cabang);
        if (br && officialBranchSet.has(br)) {
          const rawD = String(tp.dateKey || tp.tanggal || '');
          const mStr = /^\d{4}-\d{2}/.test(rawD) ? rawD.slice(0, 7) : sMonth;
          recordWeight(nKey, eKey, mStr, br, 120);
        }
      });
    });

    // Fallback ringan dari sheet Karyawan jika cabangnya termasuk cabang resmi Kluto
    employeeData.forEach((emp: any) => {
      const br = normalizeKlutoBranchName(emp?.Cabang || emp?.cabang);
      if (br && officialBranchSet.has(br)) {
        const nKey = String(emp?.Nama || emp?.nama || '').toLowerCase().trim();
        const eKey = String(emp?.Email || emp?.email || '').toLowerCase().trim();
        if (nKey) addMapWeight(empAllTimeBranchWeights, `n:${nKey}`, br, 5);
        if (eKey) addMapWeight(empAllTimeBranchWeights, `e:${eKey}`, br, 5);
      }
    });

    const pickBestFromMap = (map: Map<string, Map<string, number>>, key: string): string => {
      const bMap = map.get(key);
      if (!bMap) return '';
      let bestBr = '';
      let bestW = -1;
      bMap.forEach((w, br) => {
        if (officialBranchSet.has(br) && w > bestW) {
          bestW = w;
          bestBr = br;
        }
      });
      return bestBr;
    };

    const extractKeys = (empOrName: any, emailOpt?: string) => {
      const nKey =
        typeof empOrName === 'string'
          ? empOrName.toLowerCase().trim()
          : String(empOrName?.Nama || empOrName?.nama || '').toLowerCase().trim();
      const eKey = (
        emailOpt ||
        (typeof empOrName === 'object' ? empOrName?.Email || empOrName?.email || '' : '')
      )
        .toLowerCase()
        .trim();
      return { nKey, eKey };
    };

    // Menentukan Cabang Induk (Dominan) karyawan pada bulan tertentu
    const resolveEmpBranchInMonth = (empOrName: any, monthStr?: string, emailOpt?: string): string => {
      if (!empOrName) return 'Pagebangan';
      const { nKey, eKey } = extractKeys(empOrName, emailOpt);

      if (monthStr) {
        const inMonth =
          (nKey && pickBestFromMap(empMonthBranchWeights, `n:${nKey}__${monthStr}`)) ||
          (eKey && pickBestFromMap(empMonthBranchWeights, `e:${eKey}__${monthStr}`)) ||
          '';
        if (inMonth) return inMonth;
      }

      const inPeriod =
        (nKey && pickBestFromMap(empPeriodBranchWeights, `n:${nKey}`)) ||
        (eKey && pickBestFromMap(empPeriodBranchWeights, `e:${eKey}`)) ||
        '';
      if (inPeriod) return inPeriod;

      const inAllTime =
        (nKey && pickBestFromMap(empAllTimeBranchWeights, `n:${nKey}`)) ||
        (eKey && pickBestFromMap(empAllTimeBranchWeights, `e:${eKey}`)) ||
        '';
      if (inAllTime) return inAllTime;

      if (typeof empOrName === 'object') {
        const fromObj = normalizeKlutoBranchName(empOrName.Cabang || empOrName.cabang);
        if (fromObj && officialBranchSet.has(fromObj)) return fromObj;
      }

      const matchedEmp = nKey
        ? employeeData.find((e) => String(e.Nama || e.nama || '').toLowerCase().trim() === nKey)
        : null;
      if (matchedEmp) {
        const fromEmp = normalizeKlutoBranchName(matchedEmp.Cabang || matchedEmp.cabang);
        if (fromEmp && officialBranchSet.has(fromEmp)) return fromEmp;
      }

      return 'Pagebangan';
    };

    const resolveEmpBranch = (empOrName: any, emailOpt?: string): string => {
      const firstMonth = Array.from(filterMonths)[0] || '';
      return resolveEmpBranchInMonth(empOrName, filterMonths.size === 1 ? firstMonth : undefined, emailOpt);
    };

    // Opsi 2: Jika absen di cabang resmi (Pagebangan/Cibeber/Serang), hitung apa adanya di cabang tsb.
    // Jika absen di lokasi kegiatan luar (Yukata Suite, BMW, Trembesi, dll.) atau kosong, otomatis masuk ke Cabang Induk bulan itu.
    const getEffectiveAttBranch = (att: any, empOrName: any, monthStr?: string, emailOpt?: string): string => {
      const rawBr = normalizeKlutoBranchName(att?.Cabang || att?.cabang);
      if (rawBr && officialBranchSet.has(rawBr)) {
        return rawBr;
      }
      const mStr = monthStr || String(att?.Tanggal || '').slice(0, 7);
      return resolveEmpBranchInMonth(empOrName, mStr, emailOpt);
    };

    // Menentukan cabang resmi untuk baris transaksi Kluto (import_komisi / transaksi_prod)
    const getEffectiveKlutoTxBranch = (
      txCabang: any,
      dateKey: string,
      empOrName: any,
      monthStr?: string,
      emailOpt?: string
    ): string => {
      const rawBr = normalizeKlutoBranchName(txCabang);
      if (rawBr && officialBranchSet.has(rawBr)) {
        return rawBr;
      }
      const { nKey, eKey } = extractKeys(empOrName, emailOpt);
      if (dateKey) {
        const fromAttDate =
          (nKey && empDateOfficialBranch.get(`n:${nKey}__${dateKey}`)) ||
          (eKey && empDateOfficialBranch.get(`e:${eKey}__${dateKey}`)) ||
          '';
        if (fromAttDate && officialBranchSet.has(fromAttDate)) return fromAttDate;
      }
      const mStr = monthStr || (dateKey ? dateKey.slice(0, 7) : '');
      return resolveEmpBranchInMonth(empOrName, mStr, emailOpt);
    };

    // Daftar cabang resmi tempat karyawan benar-benar punya kehadiran / transaksi pada periode yang dipilih
    const empActiveBranchesInPeriod = new Map<string, Set<string>>();
    const addActiveBranch = (key: string, br: string) => {
      if (!key || !br || !officialBranchSet.has(br)) return;
      let s = empActiveBranchesInPeriod.get(key);
      if (!s) {
        s = new Set<string>();
        empActiveBranchesInPeriod.set(key, s);
      }
      s.add(br);
    };

    attendanceData.forEach((att: any) => {
      if (!att) return;
      const jenis = String(att.Jenis || att.jenis || '').toLowerCase().trim();
      if (jenis && jenis !== 'masuk') return;
      const dateStr = String(att.Tanggal || '').trim();
      const mStr = dateStr.slice(0, 7);
      if (!mStr || !filterMonths.has(mStr)) return;
      const nKey = String(att.Nama || att.nama || '').toLowerCase().trim();
      const eKey = String(att.email || att.Email || '').toLowerCase().trim();
      const effBr = getEffectiveAttBranch(att, nKey || eKey, mStr, eKey);
      if (nKey) addActiveBranch(`n:${nKey}`, effBr);
      if (eKey) addActiveBranch(`e:${eKey}`, effBr);
    });

    salaryDetails.forEach((s: any) => {
      if (!s) return;
      const sMonth = String(s.sourceMonth || s.periode || '').trim();
      if (sMonth && !filterMonths.has(sMonth)) return;
      const nKey = String(s.nama || s.Nama || '').toLowerCase().trim();
      const eKey = String(s.email || s.Email || '').toLowerCase().trim();
      const ikList = Array.isArray(s.import_komisi) ? s.import_komisi : [];
      ikList.forEach((ik: any) => {
        const dKey = String(ik.dateKey || ik.tanggal || '').slice(0, 10);
        const effBr = getEffectiveKlutoTxBranch(ik.cabang || ik.Cabang, dKey, nKey || eKey, sMonth, eKey);
        if (nKey) addActiveBranch(`n:${nKey}`, effBr);
        if (eKey) addActiveBranch(`e:${eKey}`, effBr);
      });
      const tpList = Array.isArray(s.transaksi_prod || s.transaksiProd)
        ? s.transaksi_prod || s.transaksiProd
        : [];
      tpList.forEach((tp: any) => {
        const dKey = String(tp.dateKey || tp.tanggal || '').slice(0, 10);
        const effBr = getEffectiveKlutoTxBranch(tp.cabang || tp.Cabang, dKey, nKey || eKey, sMonth, eKey);
        if (nKey) addActiveBranch(`n:${nKey}`, effBr);
        if (eKey) addActiveBranch(`e:${eKey}`, effBr);
      });
    });

    const getEmpBranchesInPeriod = (empOrName: any, emailOpt?: string): Set<string> => {
      const res = new Set<string>();
      const { nKey, eKey } = extractKeys(empOrName, emailOpt);
      if (nKey && empActiveBranchesInPeriod.has(`n:${nKey}`)) {
        empActiveBranchesInPeriod.get(`n:${nKey}`)!.forEach((b) => res.add(b));
      }
      if (eKey && empActiveBranchesInPeriod.has(`e:${eKey}`)) {
        empActiveBranchesInPeriod.get(`e:${eKey}`)!.forEach((b) => res.add(b));
      }
      if (res.size === 0) {
        const primary = resolveEmpBranch(empOrName, emailOpt);
        if (primary) res.add(primary);
      }
      return res;
    };

    const preferredOrder = ['Pagebangan', 'Cibeber', 'Serang'];
    const allBranches = Array.from(officialBranchSet).sort((a, b) => {
      const iA = preferredOrder.findIndex((p) => p.toLowerCase() === a.toLowerCase());
      const iB = preferredOrder.findIndex((p) => p.toLowerCase() === b.toLowerCase());
      if (iA !== -1 && iB !== -1) return iA - iB;
      if (iA !== -1) return -1;
      if (iB !== -1) return 1;
      return a.localeCompare(b, 'id-ID');
    });

    return {
      allBranches,
      officialBranchSet,
      isOfficialBranch,
      resolveEmpBranch,
      resolveEmpBranchInMonth,
      getEffectiveAttBranch,
      getEffectiveKlutoTxBranch,
      getEmpBranchesInPeriod
    };
  }, [salaryDetails, employeeData, attendanceData, filterMonths, refreshKey]);

  // Helper for consistent stats calculation (plus per-branch attendance breakdown for Option 2)
  const getDetailedStats = (empNama: string, monthStrings: string[]) => {
    let totalStats = {
        hadir: 0, libur: 0, elite: 0, standard: 0, warning: 0, partial: 0, 
        partialWeekday: 0, partialKrusial: 0,
        telatReguler: 0, telatKrusial: 0,
        liburReguler: 0, liburKrusial: 0,
        absenPenalty: 0,
        totalPointsReg: 0, totalPointsKrusial: 0, workedDays: 0,
        liburWeekend: 0, liburWeekday: 0,
        liburPoints: 0,
        hariLiburCount: 0,
        hariIzinCount: 0
    };

    const byBranch: Record<
      string,
      {
        hadir: number;
        telat: number;
        disiplin: number;
        tepat: number;
        partialWeekday: number;
        partialKrusial: number;
        hariLiburCount: number;
        pointsReg: number;
        pointsKrusial: number;
      }
    > = {};

    const ensureBranchBucket = (br: string) => {
      if (!byBranch[br]) {
        byBranch[br] = {
          hadir: 0,
          telat: 0,
          disiplin: 0,
          tepat: 0,
          partialWeekday: 0,
          partialKrusial: 0,
          hariLiburCount: 0,
          pointsReg: 0,
          pointsKrusial: 0
        };
      }
      return byBranch[br];
    };

    const normalizedTargetName = empNama.toLowerCase().trim();
    const empInfo = employeeData.find(e => (e.Nama || '').toLowerCase().trim() === normalizedTargetName);
    const isPKL = (empInfo?.Divisi || '').toUpperCase().includes('PKL');
    
    // Jam Khusus Parsing (e.g. "Full:11:00-21:00" or "11:00")
    let targetMinutes = 10 * 60; // 10:00
    if (empInfo?.JamKhusus) {
        const match = String(empInfo.JamKhusus).match(/(\d{1,2})[:.](\d{2})/);
        if (match) {
            targetMinutes = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
        }
    }

    const userHistory = attendanceByUser.get(normalizedTargetName) || [];

    monthStrings.forEach(monthStr => {
        const year = parseInt(monthStr.split('-')[0]);
        const month = parseInt(monthStr.split('-')[1]) - 1;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const today = new Date();
        today.setHours(0,0,0,0);

        const salMatch = salaryDetails.find(s => (s.nama || s.Nama || '').toLowerCase().trim() === normalizedTargetName);
        const joinDateParsed = getEmpJoinDateStr(empInfo, monthStr) || getEmpJoinDateStr(salMatch, monthStr);
        let joinDate: Date | null = null;
        if (joinDateParsed && /^\d{4}-\d{2}-\d{2}$/.test(joinDateParsed)) {
            const [y, m, d] = joinDateParsed.split('-').map(Number);
            joinDate = new Date(y, m - 1, d);
        }
        if (joinDate && !isNaN(joinDate.getTime())) {
            joinDate.setHours(0, 0, 0, 0);
        } else {
            joinDate = null;
        }

        const outDateParsed = getEmpOutDateStr(empInfo, monthStr) || getEmpOutDateStr(salMatch, monthStr);
        let outDate: Date | null = null;
        if (outDateParsed && /^\d{4}-\d{2}-\d{2}$/.test(outDateParsed)) {
            const [y, m, d] = outDateParsed.split('-').map(Number);
            outDate = new Date(y, m - 1, d);
        }
        if (outDate && !isNaN(outDate.getTime())) {
            outDate.setHours(0, 0, 0, 0);
        } else {
            outDate = null;
        }
        
        for (let i = 1; i <= daysInMonth; i++) {
            const dateObj = new Date(year, month, i);
            dateObj.setHours(0, 0, 0, 0);
            if (joinDate && dateObj < joinDate) continue;
            if (outDate && dateObj >= outDate) continue;

            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
            const dayOfWeek = dateObj.getDay(); // 0: Sun, 6: Sat
            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
            const isLateMonth = i >= 24;
            
            const isHK = hariKhusus.some(hk => {
                const hkDate = parseSheetDate(hk.tanggal || hk.Tanggal);
                return hkDate === dateStr;
            });

            const isHL = hariLibur.some(hl => {
                const hlDate = parseSheetDate(hl.tanggal || hl.Tanggal);
                return hlDate === dateStr;
            });

            const isIzin = hariIzin.some(hi => {
                const hiName = (hi.Nama || hi.nama || '').toLowerCase().trim();
                const hiDate = parseSheetDate(hi.tanggal || hi.Tanggal);
                return hiName === normalizedTargetName && hiDate === dateStr;
            });

            if (isIzin) {
                totalStats.hariIzinCount++;
            }

            const isKrusial = isWeekend || isLateMonth || isHK || isHL;

            const dayAtt = userHistory.filter(a => a.Tanggal === dateStr);
            const checkIn = [...dayAtt]
              .filter(a => (a.Jenis || a.jenis || '').toLowerCase() === 'masuk')
              .sort((a, b) => {
                const stA = String(a.status_lokasi || a.Status_Lokasi || a.Status || '').toLowerCase();
                const stB = String(b.status_lokasi || b.Status_Lokasi || b.Status || '').toLowerCase();
                const lupaA = stA.includes('lupa absen') ? 1 : 0;
                const lupaB = stB.includes('lupa absen') ? 1 : 0;
                if (lupaA !== lupaB) return lupaA - lupaB;
                return getTimeMinutes(a.Jam) - getTimeMinutes(b.Jam);
              })[0];
            const checkOut = dayAtt.find(a => (a.Jenis || a.jenis || '').toLowerCase() === 'pulang');
            
            if (isHL) {
                const effBr = klutoBranchDirectory.resolveEmpBranchInMonth(empInfo || empNama, monthStr);
                const bStat = ensureBranchBucket(effBr);
                totalStats.hadir++;
                totalStats.workedDays++;
                bStat.hadir++;
                bStat.hariLiburCount++;
                if (isKrusial) {
                    totalStats.totalPointsKrusial += 10;
                    bStat.pointsKrusial += 10;
                } else {
                    totalStats.totalPointsReg += 10;
                    bStat.pointsReg += 10;
                }
                totalStats.hariLiburCount++;
            } else if (checkIn) {
                const effBr = klutoBranchDirectory.getEffectiveAttBranch(checkIn, empInfo || empNama, monthStr);
                const bStat = ensureBranchBucket(effBr);
                totalStats.hadir++;
                totalStats.workedDays++;
                bStat.hadir++;
                const checkInMinutes = getTimeMinutes(checkIn.Jam);
                const { jM, jP } = getShiftTargets(checkIn.Shift || checkIn.shift || '', empInfo?.JamKhusus || '');
                const entryMinutes = jM;
                const targetExitMinutes = jP;
                
                let isEarlyOut = false;
                if (checkOut) {
                    const outMinutes = getTimeMinutes(checkOut.Jam);
                    if (targetExitMinutes - outMinutes >= 180) isEarlyOut = true; 
                }

                const hoursLate = (checkInMinutes - entryMinutes) / 60;
                const isLateNormal = checkInMinutes > entryMinutes;
                const diff = entryMinutes - checkInMinutes;

                // 1/2 Hari Priority Check (Universal)
                if (isEarlyOut || (isLateNormal && hoursLate >= 3)) {
                    // Partial / 1/2 Hari
                    if (isKrusial) {
                        totalStats.totalPointsKrusial -= 5;
                        totalStats.partialKrusial++;
                        totalStats.liburPoints += 1.0; // 1/2 hari krusial = 1 point
                        bStat.pointsKrusial -= 5;
                        bStat.partialKrusial++;
                    } else {
                        totalStats.totalPointsReg += 1;
                        totalStats.partialWeekday++;
                        totalStats.liburPoints += 0.5; // 1/2 hari biasa = 0.5 point
                        bStat.pointsReg += 1;
                        bStat.partialWeekday++;
                    }
                    totalStats.partial++;
                } else if (isPKL) {
                    const hour = parseInt(checkIn.Jam?.split(':')[0] || '0');
                    const isAfternoon = hour >= 12;
                    const isLatePKL = isAfternoon ? (checkInMinutes > 12 * 60 + 30) : (checkInMinutes > 8 * 60 + 30);
                    
                    if (isKrusial) {
                        totalStats.totalPointsKrusial += isLatePKL ? 5 : 10;
                        bStat.pointsKrusial += isLatePKL ? 5 : 10;
                    } else {
                        totalStats.totalPointsReg += isLatePKL ? 5 : 10;
                        bStat.pointsReg += isLatePKL ? 5 : 10;
                    }
                    
                    if (isLatePKL) {
                        totalStats.warning++;
                        bStat.telat++;
                        if (isKrusial) {
                            totalStats.telatKrusial++;
                        } else {
                            totalStats.telatReguler++;
                        }
                    } else {
                        totalStats.standard++;
                        bStat.tepat++;
                    }
                } else {
                    if (isLateNormal && hoursLate < 3) {
                        // Warning / Telat
                        if (isKrusial) {
                            totalStats.totalPointsKrusial += 1;
                            totalStats.telatKrusial++;
                            bStat.pointsKrusial += 1;
                        } else {
                            totalStats.totalPointsReg += 3;
                            totalStats.telatReguler++;
                            bStat.pointsReg += 3;
                        }
                        totalStats.warning++;
                        bStat.telat++;
                    } else if (!isLateNormal && diff >= 15) {
                        // Elite / Disiplin
                        if (isKrusial) {
                            totalStats.totalPointsKrusial += 10;
                            bStat.pointsKrusial += 10;
                        } else {
                            totalStats.totalPointsReg += 10;
                            bStat.pointsReg += 10;
                        }
                        totalStats.elite++;
                        bStat.disiplin++;
                    } else if (!isLateNormal && diff < 15) {
                        // Standard / Tepat
                        if (isKrusial) {
                            totalStats.totalPointsKrusial += 8;
                            bStat.pointsKrusial += 8;
                        } else {
                            totalStats.totalPointsReg += 8;
                            bStat.pointsReg += 8;
                        }
                        totalStats.standard++;
                        bStat.tepat++;
                    }
                }
            } else if (dateObj < today) {
                // Only apply penalty if the date has passed
                if (isIzin) {
                    // Approved leave - no penalty or deduction, synced with backend calculateStatsBackend
                    totalStats.liburWeekday++;
                    totalStats.liburReguler++;
                    totalStats.liburPoints += 1;
                } else {
                    totalStats.libur++;
                    if (isKrusial) {
                        totalStats.liburWeekend++;
                        totalStats.liburKrusial++;
                        totalStats.totalPointsKrusial -= 10;
                        totalStats.absenPenalty++;
                        totalStats.liburPoints += 2;
                    } else {
                        totalStats.liburWeekday++;
                        totalStats.liburReguler++;
                        totalStats.liburPoints += 1;
                    }
                }
            }
        }
    });
    
    const maxFreeLibur = (isPKL ? 4 : 3) * monthStrings.length;
    const actualLiburWorkdays = totalStats.liburWeekday;
    const bolosCount = Math.max(0, actualLiburWorkdays - maxFreeLibur);
    
    let totalHariKerja = 0;
    const jatahLibur = isPKL ? 4 : 3;
    monthStrings.forEach(ms => {
      const [y, m] = ms.split('-').map(Number);
      const days = new Date(y, m, 0).getDate();
      totalHariKerja += Math.max(1, days - jatahLibur);
    });
    const hariKerja = totalHariKerja;
    const benchmark = hariKerja * 10; 
    
    const totalActualPoints = totalStats.totalPointsReg + totalStats.totalPointsKrusial;
    const finalScore = benchmark > 0 ? Math.round((totalActualPoints / benchmark) * 100) : 100;

    return { 
      ...totalStats, 
      byBranch,
      totalPoints: totalActualPoints,
      targetDays: hariKerja, 
      kepatuhan: finalScore,
      breakdown: `${totalActualPoints} / (${hariKerja} x 10) x 100`,
      telat: totalStats.warning, 
      tepat: totalStats.standard, 
      disiplin: totalStats.elite,
      telatKrusial: totalStats.telatKrusial,
      telatReguler: totalStats.telatReguler,
      partialKrusial: totalStats.partialKrusial,
      partialReguler: totalStats.partialWeekday,
      liburKrusial: totalStats.liburKrusial,
      liburReguler: totalStats.liburReguler
    };
  };

  const dashboardData = useMemo(() => {
    const getValSafe = (val: any, fallback: number): number => {
      if (val === undefined || val === null || String(val).trim() === '') return fallback;
      const cleaned = String(val).replace(/[^\d.-]/g, '');
      const num = Number(cleaned);
      return isNaN(num) ? fallback : num;
    };

    const data: DashboardData = {
      summary: { totalKaryawan: 0, hadirHariIni: 0, telatHariIni: 0, liburHariIni: 0 },
      stats: [],
      dailyStatus: [],
      analytics: { topDisiplin: [], topTelat: [], topBolos: [] },
      gajiStats: []
    };

    if (!employeeData.length) return data;

    const isBranchFiltered = !selectedBranches.has('Semua') && selectedBranches.size > 0;
    const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
    const todayAtt = attendanceData.filter(att => att.Tanggal === todayStr);

    // 1. Process Employees and Filters
    const filteredEmployees = employeeData.filter(emp => {
      if (!emp) return false;
      const empName = emp.Nama || emp.nama || '';
      if (!empName) return false;
      const empDivisions = (emp.Divisi || '').split(',').map((s: string) => s.trim()).filter(Boolean);
      const matchDivisi = selectedDivisions.has('Semua') || empDivisions.some(d => selectedDivisions.has(d));

      let matchCabang = true;
      if (isBranchFiltered) {
        if (activeTab === 'harian') {
          const attToday = todayAtt.find(a => (a.Nama || '').toLowerCase().trim() === empName.toLowerCase().trim());
          const todayBranch = attToday
            ? klutoBranchDirectory.getEffectiveAttBranch(attToday, emp, todayStr.slice(0, 7))
            : klutoBranchDirectory.resolveEmpBranch(emp);
          matchCabang = Boolean(todayBranch && selectedBranches.has(todayBranch));
        } else {
          const empBranchSet = klutoBranchDirectory.getEmpBranchesInPeriod(emp);
          matchCabang = Array.from(empBranchSet).some((b) => selectedBranches.has(b));
        }
      }

      const matchSearch = !searchTerm || empName.toLowerCase().includes(searchTerm.toLowerCase());
      const isNonApp = getEmpTipeGaji(emp) !== 'Reguler';
      if ((activeTab === 'harian' || activeTab === 'performa') && isNonApp) {
        return false;
      }
      const isRegistered =
        activeTab === 'harian'
          ? !isEmpStatusInactive(emp)
          : isEmployeeRegisteredInFilter(emp, filterMonths);
      return matchDivisi && matchCabang && matchSearch && isRegistered;
    });

    data.summary.totalKaryawan = filteredEmployees.length;

    const employeeMap = new Map<string, EmployeeProfile>();
    filteredEmployees.forEach(emp => {
      const getVal = (obj: any, keys: string[]) => {
        for (const k of keys) {
           if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
        }
        return 0;
      };

      const gaji = getVal(emp, ['gaji_akhir', 'Gaji Akhir', 'Gaji Pokok', 'gaji', 'Gaji', 'Total Gaji', 'total_gaji']);
      const kasbonValue = getVal(emp, ['kasbon', 'Kasbon', 'Kasbon Karyawan', 'Potongan Kasbon']);
      const resolvedCabang = klutoBranchDirectory.resolveEmpBranch(emp);
      
      employeeMap.set(emp.Nama, {
        nama: emp.Nama,
        divisi: emp.Divisi,
        jabatan: emp.Jabatan || emp.jabatan || emp.Divisi || '',
        cabang: resolvedCabang || '-',
        gaji_akhir: parseCurrency(gaji),
        kasbon: parseCurrency(kasbonValue)
      });
    });

    // 2. Process Attendance for Daily Status
    filteredEmployees.forEach(emp => {
      const att = todayAtt.find(a => (a.Nama || '').toLowerCase().trim() === emp.Nama.toLowerCase().trim());
      const resolvedCabang = att
        ? klutoBranchDirectory.getEffectiveAttBranch(att, emp, todayStr.slice(0, 7))
        : klutoBranchDirectory.resolveEmpBranch(emp) || '-';
      const rawAttCabang = normalizeKlutoBranchName(att?.Cabang || att?.cabang);
      const isOutdoorAtt = Boolean(rawAttCabang && !klutoBranchDirectory.isOfficialBranch(rawAttCabang));
      const displayCabang = isOutdoorAtt ? `${resolvedCabang} (${rawAttCabang})` : resolvedCabang;
      
      let entryMin = 10 * 60;
      if (emp.JamKhusus) {
          const match = String(emp.JamKhusus).match(/(\d{1,2})[:.](\d{2})/);
          if (match) entryMin = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
      }

      if (att) {
        const { jM } = getShiftTargets(att.Shift || att.shift || '', emp.JamKhusus || '');
        entryMin = jM;
        const checkInMin = getTimeMinutes(att.Jam);
        const isLate = checkInMin > entryMin;
        const isHalfDay = checkInMin >= (entryMin + 180);
        
        data.dailyStatus.push({
          nama: emp.Nama,
          status: isHalfDay ? 'Setengah Hari' : (isLate ? 'Terlambat' : 'Hadir'),
          time: att.Jam || '-:-',
          isLate,
          isHalfDay,
          cabang: displayCabang
        });
        
        data.summary.hadirHariIni++;
        if (isLate) data.summary.telatHariIni++;
      } else {
        data.summary.liburHariIni++;
        data.dailyStatus.push({
          nama: emp.Nama,
          status: 'Belum Hadir',
          time: '-:-',
          isLate: false,
          isHalfDay: false,
          cabang: resolvedCabang
        });
      }
    });

    const statsMemo = new Map<string, ReturnType<typeof getDetailedStats>>();
    const getCachedDetailedStats = (empName: string, months: string[]) => {
      const key = `${empName.toLowerCase().trim()}__${months.join(',')}`;
      let cached = statsMemo.get(key);
      if (!cached) {
        cached = getDetailedStats(empName, months);
        statsMemo.set(key, cached);
      }
      return cached;
    };

    // 3. Process Performance Stats (Monthly)
    const filterMonthsArr = Array.from(filterMonths);
    const performanceStats: StudentPerformance[] = filteredEmployees.map(emp => {
      const stats = getCachedDetailedStats(emp.Nama, filterMonthsArr);
      const isPKL = (emp.Divisi || '').toUpperCase().includes('PKL');

      let totalHadir = stats.hadir;
      let totalTelat = stats.telat;
      if (isBranchFiltered && stats.byBranch) {
        let branchHadir = 0;
        let branchTelat = 0;
        selectedBranches.forEach((b) => {
          if (stats.byBranch[b]) {
            branchHadir += stats.byBranch[b].hadir;
            branchTelat += stats.byBranch[b].telat;
          }
        });
        totalHadir = branchHadir;
        totalTelat = branchTelat;
      }
      
      return {
        nama: emp.Nama,
        totalHadir,
        totalTelat,
        totalAbsen: stats.libur,
        quotaLibur: (isPKL ? 4 : 3) * filterMonths.size,
        isBolos: stats.liburWeekday > ((isPKL ? 4 : 3) * filterMonths.size), 
        kepatuhan: stats.kepatuhan
      };
    });

    data.stats = performanceStats.sort((a, b) => {
      if (reportSort === 'skor') return b.kepatuhan - a.kepatuhan;
      if (reportSort === 'hadir') return b.totalHadir - a.totalHadir;
      if (reportSort === 'telat') return b.totalTelat - a.totalTelat;
      if (reportSort === 'bolos') return b.totalAbsen - a.totalAbsen;
      return 0;
    });
    
    // Analytics
    data.analytics.topDisiplin = [...performanceStats].sort((a,b) => b.kepatuhan - a.kepatuhan).slice(0, 3).map(s => ({ nama: s.nama, kepatuhan: s.kepatuhan }));
    data.analytics.topTelat = [...performanceStats]
      .filter(s => s.totalTelat > 0)
      .sort((a, b) => b.totalTelat - a.totalTelat)
      .slice(0, 3)
      .map(s => ({ nama: s.nama, totalTelat: s.totalTelat }));
    data.analytics.topBolos = [...performanceStats]
      .filter(s => s.isBolos)
      .sort((a, b) => b.totalAbsen - a.totalAbsen)
      .slice(0, 3)
      .map(s => ({ nama: s.nama, totalAbsen: s.totalAbsen, quotaLibur: s.quotaLibur }));

    // 4. Salary Stats
    data.gajiStats = Array.from(employeeMap.values())
      .map(emp => {
        const normalizedEmpName = emp.nama.toLowerCase().trim();
        const empSource = employeeData.find(e => (e.Nama || '').toLowerCase().trim() === normalizedEmpName);
        const empEmail = (empSource?.email || emp.nama).toLowerCase().trim();
        
        const isEligibleForBonus = (monthStr: string): boolean => {
          const joinDateStr = getEmpJoinDateStr(empSource, monthStr);
          if (joinDateStr && /^\d{4}-\d{2}-\d{2}$/.test(joinDateStr)) {
            if (joinDateStr.slice(0, 7) > monthStr) return false;
            if (joinDateStr.slice(0, 7) === monthStr) {
              const day = parseInt(joinDateStr.split('-')[2], 10);
              if (day > 1) return false;
            }
          }
          const outDateStr = getEmpOutDateStr(empSource, monthStr);
          if (outDateStr && /^\d{4}-\d{2}-\d{2}$/.test(outDateStr)) {
            if (outDateStr.slice(0, 7) < monthStr) return false;
            if (outDateStr.slice(0, 7) === monthStr) {
              const [y, m] = monthStr.split('-').map(Number);
              const lastDay = new Date(y, m, 0).getDate();
              const outDay = parseInt(outDateStr.split('-')[2], 10);
              if (outDay < lastDay) return false;
            }
          }
          return true;
        };

        const monthsArr = filterMonthsArr;
        const monthSummaries = monthsArr.map(currentMonthStr => {
          const stats = getCachedDetailedStats(emp.nama, [currentMonthStr]);
          const dominantBranchMonth = klutoBranchDirectory.resolveEmpBranchInMonth(empSource || emp.nama, currentMonthStr, empEmail);
          
          // Find in salaryDetails (synced from sheet) for THIS month
          const monthDetails = salaryDetails.filter(s => {
            const nameMatch = ((s.nama || s.Nama || '').toLowerCase().trim() === normalizedEmpName) || 
                              ((s.email || s.Email || '').toLowerCase().trim() === empEmail);
            const monthMatch = !s.sourceMonth || s.sourceMonth === currentMonthStr;
            return nameMatch && monthMatch;
          });
          
          const sheetDetail = monthDetails[0];

          // Bonus Absen Logic (Fallback if not in sheet)
          const [year, month] = currentMonthStr.split('-').map(Number);
          const daysInMonth = new Date(year, month, 0).getDate();
          const jabatanStr = empSource?.Jabatan || empSource?.jabatan || emp.divisi || '';
          const rolesInfo = getEmployeeRoles(jabatanStr);
          const isPKL = rolesInfo.isPKL;
          const jatahLibur = isPKL ? 4 : 3;

          const ptsThisMonth = stats.liburPoints;
          let bonus_absen = 0;
          
          const todayDate = new Date();
          const isMonthEnded = (year < todayDate.getFullYear()) || 
                               (year === todayDate.getFullYear() && month < todayDate.getMonth() + 1) || 
                               (year === todayDate.getFullYear() && month === todayDate.getMonth() + 1 && todayDate.getDate() === daysInMonth);

          if (isEligibleForBonus(currentMonthStr) && ptsThisMonth <= jatahLibur && isMonthEnded) {
              const isEndOfQuarter = month % 3 === 0;
              if (isEndOfQuarter) {
                  const m1 = month - 1;
                  const m2 = month - 2;
                  const m1Str = `${year}-${String(m1).padStart(2, '0')}`;
                  const m2Str = `${year}-${String(m2).padStart(2, '0')}`;
                  const ptsM1 = getCachedDetailedStats(emp.nama, [m1Str]).liburPoints;
                  const ptsM2 = getCachedDetailedStats(emp.nama, [m2Str]).liburPoints;
                  
                  const qualifiedM1 = isEligibleForBonus(m1Str) && ptsM1 <= jatahLibur;
                  const qualifiedM2 = isEligibleForBonus(m2Str) && ptsM2 <= jatahLibur;
                  
                  bonus_absen = (qualifiedM1 && qualifiedM2) ? 300000 : 100000;
              } else {
                  bonus_absen = 100000;
              }
          }
          
          const getSheetVal = (detail: any, keys: string[]) => {
            if (!detail) return undefined;
            for (const key of keys) {
              if (detail[key] !== undefined && detail[key] !== null && detail[key] !== '') {
                const val = String(detail[key]).replace(/[^\d.-]/g, '');
                const numVal = Number(val);
                return isNaN(numVal) ? detail[key] : numVal;
              }
            }
            return undefined;
          };

          const sheetBonus = getSheetVal(sheetDetail, ['bonus_absen', 'Bonus', 'Bonus Absen', 'Bonus_Absen']);
          const final_bonus = !isEligibleForBonus(currentMonthStr) ? 0 : (sheetBonus !== undefined ? Number(sheetBonus) : bonus_absen);

          const sheetKomisi = getSheetVal(sheetDetail, ['total_komisi', 'Komisi', 'Total Komisi']);
          
          const userImportKomisi = sheetDetail?.import_komisi || [];
          const userTransaksiProd = sheetDetail?.transaksi_prod || sheetDetail?.transaksiProd || [];

          const pointProdukList = sheetDetail?.point_produk || [];
          const parseToDateKey = (dateStr: any): string => {
            if (!dateStr) return '';
            return parseSheetDate(dateStr, currentMonthStr);
          };

          let computed_points = 0;
          let computed_import_komisi_list: any[] = [];
          let computed_komisi = 0;
          let computed_komisi_layanan = 0;
          let computed_komisi_produk = 0;
          let totalRawKomisiMonth = 0;

          const dailyGroups: { 
            [key: string]: { 
              tanggal: string; 
              omset: number; 
              komisi: number; 
              prod: number; 
              prodEntries: any[] 
            } 
          } = {};

          // Kelompok harian per cabang resmi Kluto (Opsi 2: omset & komisi sesuai cabang transaksi asli di Kluto)
          const branchDailyGroups: Record<
            string,
            Record<
              string,
              {
                tanggal: string;
                omset: number;
                komisi: number;
                prod: number;
                prodEntries: any[];
                productsSold: number;
              }
            >
          > = {};

          const ensureBranchDayGroup = (br: string, dateKey: string, tanggalLabel: string) => {
            if (!branchDailyGroups[br]) branchDailyGroups[br] = {};
            if (!branchDailyGroups[br][dateKey]) {
              branchDailyGroups[br][dateKey] = {
                tanggal: tanggalLabel,
                omset: 0,
                komisi: 0,
                prod: 0,
                prodEntries: [],
                productsSold: 0
              };
            }
            return branchDailyGroups[br][dateKey];
          };

          if (Array.isArray(userImportKomisi)) {
            userImportKomisi.forEach((item: any) => {
              const rawDate = item.dateKey || item.tanggal || '';
              const dateKey = parseToDateKey(rawDate);
              if (!dateKey || !dateKey.startsWith(currentMonthStr)) return;
              
              if (!dailyGroups[dateKey]) {
                dailyGroups[dateKey] = {
                  tanggal: item.tanggal || dateKey,
                  omset: 0,
                  komisi: 0,
                  prod: 0,
                  prodEntries: []
                };
              }
              
              const omsetVal = Number(item.omset || 0);
              const komisiVal = Number(item.komisi || 0);
              
              dailyGroups[dateKey].omset += omsetVal;
              dailyGroups[dateKey].komisi += komisiVal;
              totalRawKomisiMonth += komisiVal;

              const effBr = klutoBranchDirectory.getEffectiveKlutoTxBranch(
                item.cabang || item.Cabang,
                dateKey,
                empSource || emp.nama,
                currentMonthStr,
                empEmail
              );
              const bGroup = ensureBranchDayGroup(effBr, dateKey, item.tanggal || dateKey);
              bGroup.omset += omsetVal;
              bGroup.komisi += komisiVal;
            });
          }

          if (Array.isArray(userTransaksiProd)) {
            userTransaksiProd.forEach((item: any) => {
              const rawDate = item.dateKey || item.tanggal || '';
              const dateKey = parseToDateKey(rawDate);
              if (!dateKey || !dateKey.startsWith(currentMonthStr)) return;
              
              if (!dailyGroups[dateKey]) {
                dailyGroups[dateKey] = {
                  tanggal: item.tanggal || dateKey,
                  omset: 0,
                  komisi: 0,
                  prod: 0,
                  prodEntries: []
                };
              }
              
              const price = Number(item.harga_item || item.Harga_Item || item.harga || item.total_harga || item.total || 0);
              const qty = Number(item.jumlah || item.Jumlah || item.qty || item.Qty || 1);
              const komisiOverride = item.komisi !== undefined && item.komisi !== null ? Number(item.komisi) : 0;
              const entryObj = {
                sku: item.sku || item.SKU || '',
                item: item.item || item.Item || item.produk || item.Produk || '',
                harga: price,
                qty: qty,
                komisi: komisiOverride
              };
              
              dailyGroups[dateKey].prod += (price * qty);
              dailyGroups[dateKey].prodEntries.push(entryObj);

              const effBr = klutoBranchDirectory.getEffectiveKlutoTxBranch(
                item.cabang || item.Cabang,
                dateKey,
                empSource || emp.nama,
                currentMonthStr,
                empEmail
              );
              const bGroup = ensureBranchDayGroup(effBr, dateKey, item.tanggal || dateKey);
              bGroup.prod += (price * qty);
              bGroup.prodEntries.push(entryObj);
              bGroup.productsSold += qty;
            });
          }

          let totalOmsetLayananMonth = 0;
          let totalOmsetProdukMonth = 0;
          let totalProductsSold = 0;
          let totalKomisiLayananMonth = 0;
          let totalKomisiProdukMonth = 0;

          const daysKeys = Object.keys(dailyGroups).sort();
          
          if (daysKeys.length > 0) {
            computed_import_komisi_list = daysKeys.map(key => {
              const group = dailyGroups[key];
              const netLayanan = Math.max(0, group.omset - group.prod);
              const p = Math.floor(netLayanan / 500000);
              computed_points += p;
              
              totalOmsetLayananMonth += netLayanan;
              totalOmsetProdukMonth += group.prod;
              
              let dailyKomisiProduk = 0;
              if (group.prodEntries && group.prodEntries.length > 0) {
                group.prodEntries.forEach(entry => {
                  if (entry.komisi && entry.komisi > 0) {
                    dailyKomisiProduk += entry.komisi;
                  } else {
                    const info = getProductPointAndKomisi(entry, pointProdukList);
                    dailyKomisiProduk += info.komisi * entry.qty;
                  }
                });
              }
              
              const komisiLayanan = Math.max(0, group.komisi - dailyKomisiProduk);
              
              totalKomisiLayananMonth += komisiLayanan;
              totalKomisiProdukMonth += dailyKomisiProduk;
              
              return {
                tanggal: group.tanggal,
                dateKey: key,
                omset: group.omset,
                prod_omset: group.prod,
                net_layanan: netLayanan,
                komisi: group.komisi,
                komisi_produk: dailyKomisiProduk,
                komisi_layanan: komisiLayanan,
                point: p
              };
            });
          } else {
            if (sheetDetail?.total_omset_layanan !== undefined) {
              totalOmsetLayananMonth = Number(sheetDetail.total_omset_layanan) || 0;
            }
            if (sheetDetail?.total_omset_produk !== undefined) {
              totalOmsetProdukMonth = Number(sheetDetail.total_omset_produk) || 0;
            }
          }

          let totalProductPointsSold = 0;
          if (Array.isArray(userTransaksiProd)) {
            userTransaksiProd.forEach((item: any) => {
              const rawDate = item.dateKey || item.tanggal || '';
              const dateKey = parseToDateKey(rawDate);
              if (!dateKey || !dateKey.startsWith(currentMonthStr)) return;
              const info = getProductPointAndKomisi(item, pointProdukList);
              const qty = Number(item.jumlah || item.Jumlah || item.qty || item.Qty || 1);
              totalProductPointsSold += (info.point * qty);
              totalProductsSold += qty;
            });
          }

          const isStylist = rolesInfo.isStylist;
          const isTherapist = jabatanStr.toLowerCase().includes('therapist');

          const effectiveMasterGaji = getEffectiveMasterGajiForMonth(empSource || { nama: emp.nama, email: empEmail }, currentMonthStr);
          const sheetTargetOmset = getSheetVal(sheetDetail, ['target_omset', 'Target_Omset', 'Target Omset', 'target omset']);
          const targetOmsetMaster =
            effectiveMasterGaji !== null
              ? Number(effectiveMasterGaji.target_omset || 0)
              : sheetTargetOmset !== undefined
              ? Number(sheetTargetOmset)
              : 0;

          let targetLayananVal = 0;
          let hasReachedTarget = false;

          if (!isPKL) {
            if (targetOmsetMaster === 0) {
               hasReachedTarget = true;
               targetLayananVal = 0;
            } else {
               targetLayananVal = totalProductPointsSold >= 10 ? Math.min(6000000, targetOmsetMaster) : targetOmsetMaster;
               hasReachedTarget = (totalOmsetLayananMonth >= targetOmsetMaster) || (totalProductPointsSold >= 10 && totalOmsetLayananMonth >= 6000000);
            }
          }

          computed_komisi_layanan = hasReachedTarget ? totalKomisiLayananMonth : 0;
          computed_komisi_produk = isPKL ? 0 : totalKomisiProdukMonth;
          const computed_komisi_tambahan = sheetDetail?.komisi_tambahan !== undefined ? Number(sheetDetail.komisi_tambahan) : 0;
          computed_komisi = computed_komisi_layanan + computed_komisi_produk + computed_komisi_tambahan;

          const final_points = sheetDetail?.total_point !== undefined ? Number(sheetDetail.total_point) : computed_points;

          const getPointRpVal = (pts: number) => {
            if (pts >= 1 && pts <= 10) return pts * 5000;
            if (pts >= 11 && pts <= 20) return pts * 10000;
            if (pts > 20) return pts * 15000;
            return 0;
          };

          const final_point_rp = sheetDetail?.point_rp !== undefined ? Number(sheetDetail.point_rp) : getPointRpVal(final_points);

          const final_komisi = sheetKomisi !== undefined ? Number(sheetKomisi) : computed_komisi;
          const final_komisi_layanan = sheetDetail?.komisi_layanan !== undefined ? Number(sheetDetail.komisi_layanan) : computed_komisi_layanan;
          const final_komisi_produk = sheetDetail?.komisi_produk !== undefined ? Number(sheetDetail.komisi_produk) : computed_komisi_produk;
          const final_komisi_tambahan = sheetDetail?.komisi_tambahan !== undefined ? Number(sheetDetail.komisi_tambahan) : computed_komisi_tambahan;

          const sheetGajiPokok = getSheetVal(sheetDetail, ['gaji_pokok', 'Gaji Pokok', 'Gaji']);
          const final_gaji_pokok =
            effectiveMasterGaji !== null
              ? Number(effectiveMasterGaji.gaji_pokok || 0)
              : sheetGajiPokok !== undefined
              ? Number(sheetGajiPokok)
              : emp.gaji_akhir;

          const empTipeGaji = getEmpTipeGaji(empSource || sheetDetail);
          const isNonAppEmp = empTipeGaji !== 'Reguler';
          const monthPotonganList = getEmpPotonganForMonth(empSource || { nama: emp.nama, email: empEmail }, currentMonthStr, sheetDetail);
          const final_potongan = monthPotonganList.reduce((acc: number, it: any) => acc + (Number(it.nominal) || 0), 0);
          const monthHariMasukManual = empTipeGaji === 'Harian'
            ? getEmpHariMasukManual(empSource || { nama: emp.nama, email: empEmail }, currentMonthStr, sheetDetail)
            : 0;

          const sheetKasbon = getSheetVal(sheetDetail, ['total_kasbon', 'kasbon', 'Kasbon', 'Potongan Kasbon']);
          const final_kasbon = sheetKasbon !== undefined ? Number(sheetKasbon) : emp.kasbon;

          const fallback_hari_kerja = getStandardWorkDays(daysInMonth, isPKL, currentMonthStr);
          const computed_hari_kerja = (sheetDetail?.hari_kerja !== undefined && sheetDetail?.hari_kerja !== null && sheetDetail?.hari_kerja !== '') ? Number(sheetDetail.hari_kerja) : fallback_hari_kerja;

          const cal_gaji_harian_precise = empTipeGaji === 'Harian' ? final_gaji_pokok : (final_gaji_pokok / computed_hari_kerja);
          const cal_hadir_over = empTipeGaji === 'Harian' ? monthHariMasukManual : (stats.hadir || 0);
          const cal_disiplin_over = isNonAppEmp ? 0 : (stats.disiplin || 0);
          const cal_telat_over = isNonAppEmp ? 0 : (stats.telat || 0);
          const cal_hariLibur_over = isNonAppEmp ? 0 : (stats.hariLiburCount || 0);
          const cal_uang_makan_val =
            effectiveMasterGaji !== null
              ? Number(effectiveMasterGaji.uang_makan || 0)
              : (sheetDetail?.uang_makan !== undefined && sheetDetail?.uang_makan !== null && sheetDetail?.uang_makan !== '')
              ? Number(sheetDetail.uang_makan)
              : (isNonAppEmp ? 0 : 20000);
          const cal_bonus_disiplin_val = isNonAppEmp
            ? 0
            : effectiveMasterGaji !== null
            ? Number(effectiveMasterGaji.bonus_disiplin || 0)
            : (sheetDetail?.bonus_disiplin !== undefined && sheetDetail?.bonus_disiplin !== null && sheetDetail?.bonus_disiplin !== '')
            ? Number(sheetDetail.bonus_disiplin)
            : 5000;

          const cal_partial_weekday_over = isNonAppEmp ? 0 : (stats.partialReguler || 0);
          const cal_partial_weekend_over = isNonAppEmp ? 0 : (stats.partialKrusial || 0);
          const total_partial_days = cal_partial_weekday_over + cal_partial_weekend_over;

          const cal_pendapatanKehadiran_precise = cal_hadir_over === computed_hari_kerja ? final_gaji_pokok : (cal_hadir_over * cal_gaji_harian_precise);
          const cal_pendapatanDisiplin_precise = cal_disiplin_over * cal_bonus_disiplin_val;
          const cal_pendapatanUangMakan_precise = Math.max(0, cal_hadir_over - cal_telat_over - cal_hariLibur_over - total_partial_days) * cal_uang_makan_val;
          const cal_potonganWeekend_precise = isNonAppEmp ? 0 : ((stats.liburWeekend || 0) * cal_gaji_harian_precise);
          const cal_potongan12Weekday_precise = isNonAppEmp ? 0 : ((stats.partialWeekday || 0) * (cal_gaji_harian_precise / 2));
          const cal_potongan12Weekend_precise = isNonAppEmp ? 0 : ((stats.partialKrusial || 0) * cal_gaji_harian_precise);
          const effective_final_bonus = isNonAppEmp ? 0 : final_bonus;

          let cal_gaji_aktual_precise = 0;
          if (empTipeGaji === 'Flat') {
            cal_gaji_aktual_precise = (final_gaji_pokok + final_komisi + final_point_rp) - final_potongan;
          } else if (empTipeGaji === 'Harian') {
            cal_gaji_aktual_precise = (monthHariMasukManual * (final_gaji_pokok + cal_uang_makan_val) + final_komisi + final_point_rp) - final_potongan;
          } else {
            cal_gaji_aktual_precise = (cal_pendapatanKehadiran_precise + cal_pendapatanDisiplin_precise + cal_pendapatanUangMakan_precise + final_komisi + final_point_rp + effective_final_bonus) - (cal_potonganWeekend_precise + cal_potongan12Weekday_precise + cal_potongan12Weekend_precise + final_potongan);
          }
          const cal_gaji_aktual = Math.round(cal_gaji_aktual_precise);

          const final_gaji_aktual = cal_gaji_aktual;
          const final_sisa_gaji = final_gaji_aktual - final_kasbon;

          const monthGajiTreatment = Math.max(0, final_gaji_aktual - final_komisi_produk);
          const monthGajiKehadiranNet = Math.max(
            0,
            monthGajiTreatment - final_point_rp - final_komisi_layanan - final_komisi_tambahan
          );

          // Hitung rincian per cabang resmi Kluto untuk bulan ini (Opsi 2: Kehadiran & Omset/Komisi per cabang riil, 100% klop dengan total)
          const monthBranchBreakdown: Record<
            string,
            {
              hadir: number;
              disiplin: number;
              telat: number;
              omsetLayanan: number;
              omsetProduk: number;
              totalOmset: number;
              komisiLayanan: number;
              komisiProduk: number;
              komisiTambahan: number;
              totalKomisi: number;
              points: number;
              pointRp: number;
              gajiPokok: number;
              bonusAbsen: number;
              gajiKehadiranNet: number;
              gajiTreatment: number;
              gajiAktual: number;
              productsSold: number;
            }
          > = {};

          const rawBrMetrics: Record<
            string,
            {
              omsetLayanan: number;
              omsetProduk: number;
              rawKomisiLayanan: number;
              rawKomisiProduk: number;
              rawPoints: number;
              productsSold: number;
            }
          > = {};

          klutoBranchDirectory.allBranches.forEach((b) => {
            rawBrMetrics[b] = {
              omsetLayanan: 0,
              omsetProduk: 0,
              rawKomisiLayanan: 0,
              rawKomisiProduk: 0,
              rawPoints: 0,
              productsSold: 0
            };
            const bDays = branchDailyGroups[b] || {};
            Object.keys(bDays).forEach((dKey) => {
              const grp = bDays[dKey];
              const netLay = Math.max(0, grp.omset - grp.prod);
              const pts = Math.floor(netLay / 500000);
              rawBrMetrics[b].omsetLayanan += netLay;
              rawBrMetrics[b].omsetProduk += grp.prod;
              rawBrMetrics[b].rawPoints += pts;
              rawBrMetrics[b].productsSold += grp.productsSold || 0;

              let dKomProd = 0;
              if (grp.prodEntries && grp.prodEntries.length > 0) {
                grp.prodEntries.forEach((entry: any) => {
                  if (entry.komisi && entry.komisi > 0) {
                    dKomProd += entry.komisi;
                  } else {
                    const info = getProductPointAndKomisi(entry, pointProdukList);
                    dKomProd += info.komisi * entry.qty;
                  }
                });
              }
              const dKomLay = Math.max(0, grp.komisi - dKomProd);
              rawBrMetrics[b].rawKomisiProduk += dKomProd;
              rawBrMetrics[b].rawKomisiLayanan += dKomLay;
            });
          });

          // Jika data omset hanya dari ringkasan sheet tanpa baris harian, masukkan ke cabang induk bulan ini
          if (daysKeys.length === 0 && (totalOmsetLayananMonth > 0 || totalOmsetProdukMonth > 0)) {
            if (!rawBrMetrics[dominantBranchMonth]) {
              rawBrMetrics[dominantBranchMonth] = {
                omsetLayanan: 0,
                omsetProduk: 0,
                rawKomisiLayanan: 0,
                rawKomisiProduk: 0,
                rawPoints: 0,
                productsSold: 0
              };
            }
            rawBrMetrics[dominantBranchMonth].omsetLayanan += totalOmsetLayananMonth;
            rawBrMetrics[dominantBranchMonth].omsetProduk += totalOmsetProdukMonth;
          }

          const sumRawKomLay = Object.values(rawBrMetrics).reduce((s, x) => s + x.rawKomisiLayanan, 0);
          const sumRawKomProd = Object.values(rawBrMetrics).reduce((s, x) => s + x.rawKomisiProduk, 0);
          const sumRawPoints = Object.values(rawBrMetrics).reduce((s, x) => s + x.rawPoints, 0);

          klutoBranchDirectory.allBranches.forEach((b) => {
            const bAtt = stats.byBranch?.[b];
            const bHadir = bAtt?.hadir || 0;
            const attShare =
              cal_hadir_over > 0 ? bHadir / cal_hadir_over : b === dominantBranchMonth ? 1 : 0;

            const rbm = rawBrMetrics[b] || {
              omsetLayanan: 0,
              omsetProduk: 0,
              rawKomisiLayanan: 0,
              rawKomisiProduk: 0,
              rawPoints: 0,
              productsSold: 0
            };

            const komLayShare =
              sumRawKomLay > 0
                ? rbm.rawKomisiLayanan / sumRawKomLay
                : b === dominantBranchMonth
                ? 1
                : 0;
            const komProdShare =
              sumRawKomProd > 0
                ? rbm.rawKomisiProduk / sumRawKomProd
                : b === dominantBranchMonth
                ? 1
                : 0;
            const pointShare =
              sumRawPoints > 0 ? rbm.rawPoints / sumRawPoints : attShare;

            const bKomLay = Math.round(final_komisi_layanan * komLayShare);
            const bKomProd = Math.round(final_komisi_produk * komProdShare);
            const bKomTamb = Math.round(final_komisi_tambahan * attShare);
            const bPoints = Math.round(final_points * pointShare);
            const bPointRp = Math.round(final_point_rp * pointShare);
            const bGajiKehadiran = Math.round(monthGajiKehadiranNet * attShare);
            const bGajiPokok = Math.round(final_gaji_pokok * attShare);
            const bBonusAbsen = Math.round(final_bonus * attShare);
            const bGajiTreatment = bGajiKehadiran + bPointRp + bKomLay + bKomTamb;
            const bGajiAktual = bGajiTreatment + bKomProd;

            monthBranchBreakdown[b] = {
              hadir: bHadir,
              disiplin: bAtt?.disiplin || 0,
              telat: bAtt?.telat || 0,
              omsetLayanan: rbm.omsetLayanan,
              omsetProduk: rbm.omsetProduk,
              totalOmset: rbm.omsetLayanan + rbm.omsetProduk,
              komisiLayanan: bKomLay,
              komisiProduk: bKomProd,
              komisiTambahan: bKomTamb,
              totalKomisi: bKomLay + bKomProd + bKomTamb,
              points: bPoints,
              pointRp: bPointRp,
              gajiPokok: bGajiPokok,
              bonusAbsen: bBonusAbsen,
              gajiKehadiranNet: bGajiKehadiran,
              gajiTreatment: bGajiTreatment,
              gajiAktual: bGajiAktual,
              productsSold: rbm.productsSold
            };
          });

          // Rekonsiliasi selisih pembulatan 1 rupiah ke cabang dominan bulan ini agar jumlah antar cabang 100% klop
          const targetRecBr =
            monthBranchBreakdown[dominantBranchMonth]
              ? dominantBranchMonth
              : klutoBranchDirectory.allBranches[0];
          if (targetRecBr && monthBranchBreakdown[targetRecBr]) {
            const sumKomLay = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.komisiLayanan, 0);
            const sumKomProd = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.komisiProduk, 0);
            const sumKomTamb = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.komisiTambahan, 0);
            const sumPointRp = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.pointRp, 0);
            const sumPoints = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.points, 0);
            const sumGajiKehadiran = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.gajiKehadiranNet, 0);
            const sumGajiPokok = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.gajiPokok, 0);
            const sumBonusAbsen = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.bonusAbsen, 0);

            monthBranchBreakdown[targetRecBr].komisiLayanan += final_komisi_layanan - sumKomLay;
            monthBranchBreakdown[targetRecBr].komisiProduk += final_komisi_produk - sumKomProd;
            monthBranchBreakdown[targetRecBr].komisiTambahan += final_komisi_tambahan - sumKomTamb;
            monthBranchBreakdown[targetRecBr].totalKomisi =
              monthBranchBreakdown[targetRecBr].komisiLayanan +
              monthBranchBreakdown[targetRecBr].komisiProduk +
              monthBranchBreakdown[targetRecBr].komisiTambahan;
            monthBranchBreakdown[targetRecBr].pointRp += final_point_rp - sumPointRp;
            monthBranchBreakdown[targetRecBr].points += final_points - sumPoints;
            monthBranchBreakdown[targetRecBr].gajiKehadiranNet += monthGajiKehadiranNet - sumGajiKehadiran;
            monthBranchBreakdown[targetRecBr].gajiPokok += final_gaji_pokok - sumGajiPokok;
            monthBranchBreakdown[targetRecBr].bonusAbsen += final_bonus - sumBonusAbsen;
            monthBranchBreakdown[targetRecBr].gajiTreatment =
              monthBranchBreakdown[targetRecBr].gajiKehadiranNet +
              monthBranchBreakdown[targetRecBr].pointRp +
              monthBranchBreakdown[targetRecBr].komisiLayanan +
              monthBranchBreakdown[targetRecBr].komisiTambahan;
            monthBranchBreakdown[targetRecBr].gajiAktual =
              monthBranchBreakdown[targetRecBr].gajiTreatment +
              monthBranchBreakdown[targetRecBr].komisiProduk;

            const sumGajiAktual = Object.values(monthBranchBreakdown).reduce((s, x) => s + x.gajiAktual, 0);
            if (sumGajiAktual !== final_gaji_aktual) {
              const diff = final_gaji_aktual - sumGajiAktual;
              monthBranchBreakdown[targetRecBr].gajiKehadiranNet += diff;
              monthBranchBreakdown[targetRecBr].gajiTreatment += diff;
              monthBranchBreakdown[targetRecBr].gajiAktual += diff;
            }
          }

          // Calculate transfers for this month
          const transferKey = `${empEmail}_${currentMonthStr}`;
          const monthTransfers = transfers[transferKey] || [];
          const totalTransferred = monthTransfers.reduce((sum, t) => sum + t.amount, 0);

          return {
            month: currentMonthStr,
            sheetDetail,
            tipe_gaji: empTipeGaji,
            hari_masuk_manual: monthHariMasukManual,
            potongan_list: monthPotonganList,
            final_potongan,
            cal_uang_makan_val,
            cal_bonus_disiplin_val,
            totalTransferred,
            final_gaji_pokok,
            final_bonus_absen: effective_final_bonus,
            final_points: final_points,
            final_point_rp: final_point_rp,
            final_komisi: final_komisi,
            komisi_manual: sheetDetail?.komisi_manual !== undefined ? Number(sheetDetail.komisi_manual) : totalRawKomisiMonth,
            komisi_layanan: final_komisi_layanan,
            komisi_produk: final_komisi_produk,
            komisi_tambahan: final_komisi_tambahan,
            komisi_tambahan_list: sheetDetail?.komisi_tambahan_list || [],
            total_omset_layanan: totalOmsetLayananMonth,
            total_omset_produk: totalOmsetProdukMonth,
            total_omset: totalOmsetLayananMonth + totalOmsetProdukMonth,
            total_products_sold: totalProductsSold,
            has_reached_target: hasReachedTarget,
            target_layanan_val: targetLayananVal,
            target_omset_master: targetOmsetMaster,
            is_stylist: isStylist,
            is_therapist: isTherapist,
            total_komisi_layanan_raw: totalKomisiLayananMonth,
            final_gaji_aktual: final_gaji_aktual,
            final_kasbon: final_kasbon,
            gaji_harian_precise: cal_gaji_harian_precise,
            final_sisa_gaji_calculated: final_sisa_gaji - totalTransferred,
            final_sisa_gaji: final_sisa_gaji - totalTransferred,
            libur_points: ptsThisMonth,
            hariLiburCount: stats.hariLiburCount,
            stats,
            hari_kerja: computed_hari_kerja,
            import_komisi: (Array.isArray(userImportKomisi) && userImportKomisi.length > 0) ? computed_import_komisi_list : (sheetDetail?.import_komisi || []),
            point_list: sheetDetail?.point_list || [],
            monthBranchBreakdown
          };
        });

        // Gabungkan breakdown per cabang resmi lintas bulan yang dipilih
        const combinedBranchBreakdown: Record<
          string,
          {
            hadir: number;
            disiplin: number;
            telat: number;
            omsetLayanan: number;
            omsetProduk: number;
            totalOmset: number;
            komisiLayanan: number;
            komisiProduk: number;
            komisiTambahan: number;
            totalKomisi: number;
            points: number;
            pointRp: number;
            gajiPokok: number;
            bonusAbsen: number;
            gajiKehadiranNet: number;
            gajiTreatment: number;
            gajiAktual: number;
            productsSold: number;
          }
        > = {};

        klutoBranchDirectory.allBranches.forEach((b) => {
          combinedBranchBreakdown[b] = {
            hadir: 0,
            disiplin: 0,
            telat: 0,
            omsetLayanan: 0,
            omsetProduk: 0,
            totalOmset: 0,
            komisiLayanan: 0,
            komisiProduk: 0,
            komisiTambahan: 0,
            totalKomisi: 0,
            points: 0,
            pointRp: 0,
            gajiPokok: 0,
            bonusAbsen: 0,
            gajiKehadiranNet: 0,
            gajiTreatment: 0,
            gajiAktual: 0,
            productsSold: 0
          };
        });

        monthSummaries.forEach((m) => {
          Object.entries(m.monthBranchBreakdown || {}).forEach(([b, bd]) => {
            if (!combinedBranchBreakdown[b]) return;
            combinedBranchBreakdown[b].hadir += bd.hadir;
            combinedBranchBreakdown[b].disiplin += bd.disiplin;
            combinedBranchBreakdown[b].telat += bd.telat;
            combinedBranchBreakdown[b].omsetLayanan += bd.omsetLayanan;
            combinedBranchBreakdown[b].omsetProduk += bd.omsetProduk;
            combinedBranchBreakdown[b].totalOmset += bd.totalOmset;
            combinedBranchBreakdown[b].komisiLayanan += bd.komisiLayanan;
            combinedBranchBreakdown[b].komisiProduk += bd.komisiProduk;
            combinedBranchBreakdown[b].komisiTambahan += bd.komisiTambahan;
            combinedBranchBreakdown[b].totalKomisi += bd.totalKomisi;
            combinedBranchBreakdown[b].points += bd.points;
            combinedBranchBreakdown[b].pointRp += bd.pointRp;
            combinedBranchBreakdown[b].gajiPokok += bd.gajiPokok;
            combinedBranchBreakdown[b].bonusAbsen += bd.bonusAbsen;
            combinedBranchBreakdown[b].gajiKehadiranNet += bd.gajiKehadiranNet;
            combinedBranchBreakdown[b].gajiTreatment += bd.gajiTreatment;
            combinedBranchBreakdown[b].gajiAktual += bd.gajiAktual;
            combinedBranchBreakdown[b].productsSold += bd.productsSold;
          });
        });

        // Sum up across all selected months (or selected branches when branch filter is active)
        let total_gaji_pokok = monthSummaries.reduce((sum, m) => sum + m.final_gaji_pokok, 0);
        let total_bonus_absen = monthSummaries.reduce((sum, m) => sum + m.final_bonus_absen, 0);
        let total_points = monthSummaries.reduce((sum, m) => sum + m.final_points, 0);
        let total_point_rp = monthSummaries.reduce((sum, m) => sum + m.final_point_rp, 0);
        let total_komisi = monthSummaries.reduce((sum, m) => sum + m.final_komisi, 0);
        let total_gaji_aktual = monthSummaries.reduce((sum, m) => sum + m.final_gaji_aktual, 0);
        const total_kasbon = monthSummaries.reduce((sum, m) => sum + m.final_kasbon, 0);
        let total_sisa_gaji = monthSummaries.reduce((sum, m) => sum + m.final_sisa_gaji, 0);
        let total_sisa_gaji_calculated = monthSummaries.reduce((sum, m) => sum + m.final_sisa_gaji_calculated, 0);
        const total_transferred = monthSummaries.reduce((sum, m) => sum + m.totalTransferred, 0);
        const total_libur_points = monthSummaries.reduce((sum, m) => sum + m.libur_points, 0);
        let total_omset_layanan_all = monthSummaries.reduce((sum, m) => sum + m.total_omset_layanan, 0);
        let total_omset_produk_all = monthSummaries.reduce((sum, m) => sum + m.total_omset_produk, 0);
        let total_omset_all = total_omset_layanan_all + total_omset_produk_all;
        let total_products_sold_all = monthSummaries.reduce((sum, m) => sum + m.total_products_sold, 0);
        let total_komisi_layanan_all = monthSummaries.reduce((sum, m) => sum + (m.komisi_layanan || 0), 0);
        let total_komisi_produk_all = monthSummaries.reduce((sum, m) => sum + (m.komisi_produk || 0), 0);
        let total_komisi_tambahan_all = monthSummaries.reduce((sum, m) => sum + (m.komisi_tambahan || 0), 0);
        let total_gaji_treatment_all = Math.max(0, total_gaji_aktual - total_komisi_produk_all);
        let total_gaji_kehadiran_net = Math.max(
          0,
          total_gaji_treatment_all - total_point_rp - total_komisi_layanan_all - total_komisi_tambahan_all
        );

        const firstM = monthSummaries[0];
        const detail = firstM?.sheetDetail || {};
        const resolvedEmpTipeGaji: TipeGaji = firstM?.tipe_gaji || getEmpTipeGaji(empSource);
        const total_potongan = monthSummaries.reduce((sum, m) => sum + (m.final_potongan || 0), 0);
        const combined_potongan_list = monthSummaries.flatMap((m) => m.potongan_list || []);
        const total_hari_masuk_manual = monthSummaries.reduce((sum, m) => sum + (m.hari_masuk_manual || 0), 0);
        let displayHadir = resolvedEmpTipeGaji === 'Harian' ? total_hari_masuk_manual : (firstM?.stats?.hadir || 0);
        let displayDisiplin = resolvedEmpTipeGaji === 'Reguler' ? (firstM?.stats?.disiplin || 0) : 0;
        let displayTelat = resolvedEmpTipeGaji === 'Reguler' ? (firstM?.stats?.telat || 0) : 0;

        // Daftar cabang tempat karyawan aktif di periode ini (untuk label badge)
        const activeBranchesForEmp = klutoBranchDirectory.allBranches.filter((b) => {
          const bd = combinedBranchBreakdown[b];
          return bd && (bd.hadir > 0 || bd.totalOmset > 0);
        });
        let displayCabangLabel =
          activeBranchesForEmp.length > 1
            ? activeBranchesForEmp.join(' • ')
            : activeBranchesForEmp[0] || emp.cabang;

        // Jika user sedang memfilter cabang spesifik (bukan "Semua"), tampilkan porsi gaji, kehadiran, omset & komisi sesuai cabang yang dipilih
        if (isBranchFiltered) {
          let fGajiPokok = 0;
          let fBonusAbsen = 0;
          let fPoints = 0;
          let fPointRp = 0;
          let fKomisi = 0;
          let fKomLay = 0;
          let fKomProd = 0;
          let fKomTamb = 0;
          let fGajiAktual = 0;
          let fGajiTreatment = 0;
          let fGajiKehadiran = 0;
          let fOmsetLay = 0;
          let fOmsetProd = 0;
          let fProdSold = 0;
          let fHadir = 0;
          let fDisiplin = 0;
          let fTelat = 0;
          const selectedActiveLabels: string[] = [];

          selectedBranches.forEach((b) => {
            const bd = combinedBranchBreakdown[b];
            if (!bd) return;
            fGajiPokok += bd.gajiPokok;
            fBonusAbsen += bd.bonusAbsen;
            fPoints += bd.points;
            fPointRp += bd.pointRp;
            fKomisi += bd.totalKomisi;
            fKomLay += bd.komisiLayanan;
            fKomProd += bd.komisiProduk;
            fKomTamb += bd.komisiTambahan;
            fGajiAktual += bd.gajiAktual;
            fGajiTreatment += bd.gajiTreatment;
            fGajiKehadiran += bd.gajiKehadiranNet;
            fOmsetLay += bd.omsetLayanan;
            fOmsetProd += bd.omsetProduk;
            fProdSold += bd.productsSold;
            fHadir += bd.hadir;
            fDisiplin += bd.disiplin;
            fTelat += bd.telat;
            if (bd.hadir > 0 || bd.totalOmset > 0) {
              selectedActiveLabels.push(b);
            }
          });

          total_gaji_pokok = fGajiPokok;
          total_bonus_absen = fBonusAbsen;
          total_points = fPoints;
          total_point_rp = fPointRp;
          total_komisi = fKomisi;
          total_komisi_layanan_all = fKomLay;
          total_komisi_produk_all = fKomProd;
          total_komisi_tambahan_all = fKomTamb;
          total_gaji_aktual = fGajiAktual;
          total_gaji_treatment_all = fGajiTreatment;
          total_gaji_kehadiran_net = fGajiKehadiran;
          total_omset_layanan_all = fOmsetLay;
          total_omset_produk_all = fOmsetProd;
          total_omset_all = fOmsetLay + fOmsetProd;
          total_products_sold_all = fProdSold;
          displayHadir = fHadir;
          displayDisiplin = fDisiplin;
          displayTelat = fTelat;
          total_sisa_gaji = total_gaji_aktual - total_kasbon - total_transferred;
          total_sisa_gaji_calculated = total_sisa_gaji;
          displayCabangLabel =
            selectedActiveLabels.length > 0
              ? selectedActiveLabels.join(' • ')
              : Array.from(selectedBranches)[0] || emp.cabang;
        }

        const rasio_gaji_omset = total_omset_all > 0 ? (total_gaji_aktual / total_omset_all) * 100 : 0;
        const multiplier_omset = total_gaji_aktual > 0 ? total_omset_all / total_gaji_aktual : 0;
        const margin_kontribusi = total_omset_all - total_gaji_aktual;

        return {
          ...emp,
          cabang: displayCabangLabel,
          primaryCabang: emp.cabang,
          branchBreakdown: combinedBranchBreakdown,
          tipe_gaji: resolvedEmpTipeGaji,
          hari_masuk_manual: total_hari_masuk_manual,
          total_potongan: total_potongan,
          potongan_list: combined_potongan_list,
          gaji_pokok: total_gaji_pokok,
          bonus_absen: total_bonus_absen,
          total_point: total_points,
          point_rp: total_point_rp,
          total_komisi: total_komisi,
          gaji_aktual: total_gaji_aktual,
          total_kasbon: total_kasbon,
          sisa_gaji: total_sisa_gaji,
          sisa_gaji_calculated: total_sisa_gaji_calculated,
          total_transferred: total_transferred,
          email: empSource?.email || emp.nama,
          libur_points: total_libur_points,
          
          // Additional detailed info for modal & Omset Comparison
          hadir: displayHadir,
          gaji_harian: resolvedEmpTipeGaji === 'Harian'
            ? Math.round(firstM?.final_gaji_pokok || 0)
            : getValSafe(detail.gaji_harian, Math.round((firstM?.final_gaji_pokok || 1500000) / (firstM?.hari_kerja || 28))),
          gaji_harian_precise: firstM?.gaji_harian_precise || getValSafe(detail.gaji_harian, (firstM?.final_gaji_pokok || 1500000) / (firstM?.hari_kerja || 28)),
          bonus_disiplin: firstM?.cal_bonus_disiplin_val ?? getValSafe(detail.bonus_disiplin, resolvedEmpTipeGaji === 'Reguler' ? 5000 : 0),
          uang_makan: firstM?.cal_uang_makan_val ?? getValSafe(detail.uang_makan, resolvedEmpTipeGaji === 'Reguler' ? 20000 : 0),
          disiplin: displayDisiplin,
          telat: displayTelat,
          libur_krusial: resolvedEmpTipeGaji === 'Reguler' ? (firstM?.stats?.liburWeekend || 0) : 0,
          setengah_hari_weekday: resolvedEmpTipeGaji === 'Reguler' ? (firstM?.stats?.partialReguler || 0) : 0,
          setengah_hari_weekend: resolvedEmpTipeGaji === 'Reguler' ? (firstM?.stats?.partialKrusial || 0) : 0,
          hariLibur: resolvedEmpTipeGaji === 'Reguler' ? (firstM?.hariLiburCount || 0) : 0,
          hariIzinCount: firstM?.stats?.hariIzinCount || 0,
          komisi_list: detail.komisi_list || [],
          komisi_tambahan_list: firstM?.komisi_tambahan_list || detail.komisi_tambahan_list || [],
          kasbon_list: detail.kasbon_list || [],
          komisi_manual: firstM?.komisi_manual !== undefined ? firstM.komisi_manual : (detail.komisi_manual || 0),
          komisi_layanan: total_komisi_layanan_all,
          komisi_produk: total_komisi_produk_all,
          komisi_tambahan: total_komisi_tambahan_all,
          gaji_treatment_all: total_gaji_treatment_all,
          gaji_kehadiran_net: total_gaji_kehadiran_net,
          total_omset_layanan: total_omset_layanan_all,
          total_omset_produk: total_omset_produk_all,
          total_omset: total_omset_all,
          rasio_gaji_omset,
          multiplier_omset,
          margin_kontribusi,
          total_products_sold: total_products_sold_all,
          has_reached_target: firstM?.has_reached_target || false,
          target_layanan_val: firstM?.target_layanan_val || 0,
          target_omset_master: firstM?.target_omset_master || 0,
          is_stylist: firstM?.is_stylist || false,
          is_therapist: firstM?.is_therapist || false,
          total_komisi_layanan_raw: firstM?.total_komisi_layanan_raw || 0,
          import_komisi: firstM?.import_komisi || [],
          transaksi_prod: detail.transaksi_prod || [],
          point_produk: detail.point_produk || [],
          _hasFullDetails: !!detail._hasFullDetails,
          point_list: detail.point_list || firstM?.point_list || [],
          hari_kerja: (detail.hari_kerja !== undefined && detail.hari_kerja !== null && detail.hari_kerja !== '') ? Number(detail.hari_kerja) : (firstM?.hari_kerja || 28),
          periode_label: monthsArr.length > 1 ? `${monthsArr.length} Bulan` : (detail.periode || monthsArr[0]),
          month: firstM?.month || monthsArr[0],
          periode: firstM?.month || monthsArr[0]
        };
      })
      .sort((a, b) => {
        if (gajiSort === 'total') return b.gaji_aktual - a.gaji_aktual;
        if (gajiSort === 'komisi') return b.total_komisi - a.total_komisi;
        if (gajiSort === 'point') return b.total_point - a.total_point;
        if (gajiSort === 'absen') return b.bonus_absen - a.bonus_absen;
        return b.gaji_aktual - a.gaji_aktual;
      });

    return data;
  }, [attendanceData, employeeData, masterGajiData, potonganData, harianManualData, selectedDivisions, selectedBranches, filterMonths, reportSort, gajiSort, salaryDetails, searchTerm, transfers, activeTab, klutoBranchDirectory]);

  const showKaryawanToast = (type: 'success' | 'error', text: string) => {
    setKaryawanToast({ type, text });
    setTimeout(() => setKaryawanToast((prev) => (prev?.text === text ? null : prev)), 4000);
  };

  const formatRupiahInput = (val: string | number) => {
    const digits = String(val ?? '').replace(/[^\d]/g, '');
    if (!digits) return '';
    return Number(digits).toLocaleString('id-ID');
  };

  const parseRupiahInput = (val: string | number) => {
    const digits = String(val ?? '').replace(/[^\d]/g, '');
    return digits ? Number(digits) : 0;
  };

  const openEditEmployeeModal = (emp: any) => {
    const isInactive = isEmpStatusInactive(emp);
    const outDate = getEmpOutDateStr(emp) || '';
    const resolvedCabang = emp.Cabang || emp.cabang || klutoBranchDirectory.resolveEmpBranch(emp) || 'Pagebangan';
    setEditingEmployee({
      nama: emp.Nama || emp.nama || '',
      email: emp.email || emp.Email || '',
      status: isInactive ? 'Tidak Aktif' : 'Aktif',
      keluar_tgl: outDate,
      jabatan: emp.Jabatan || emp.jabatan || emp.Divisi || '',
      jam_khusus: emp.JamKhusus || emp.jam_khusus || emp.Jam_Khusus || '',
      id_pegawai: String(emp.id_pegawai || emp['ID Pegawai'] || emp.id_pos || ''),
      tipe_gaji: getEmpTipeGaji(emp),
      cabang: resolvedCabang
    });
  };

  const handleSaveEmployee = async () => {
    if (!editingEmployee) return;
    setIsSavingEmployee(true);
    try {
      const todayISO = new Date().toLocaleDateString('en-CA');
      const finalKeluarTgl =
        editingEmployee.status === 'Tidak Aktif'
          ? (editingEmployee.keluar_tgl || todayISO)
          : '';

      const payload = {
        email: editingEmployee.email,
        nama: editingEmployee.nama,
        status: editingEmployee.status,
        keluar_tgl: finalKeluarTgl,
        jabatan: editingEmployee.jabatan.trim(),
        jam_khusus: editingEmployee.jam_khusus.trim(),
        id_pegawai: editingEmployee.id_pegawai.trim(),
        tipe_gaji: editingEmployee.tipe_gaji,
        cabang: editingEmployee.cabang.trim()
      };

      const res = await api.updateEmployee(payload);
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal memperbarui data karyawan.');
        return;
      }

      // Optimistic update employeeData & caches
      const eLow = payload.email.toLowerCase().trim();
      const nLow = payload.nama.toLowerCase().trim();
      const updatedEmployees = employeeData.map((emp) => {
        const empE = String(emp.email || emp.Email || '').toLowerCase().trim();
        const empN = String(emp.Nama || emp.nama || '').toLowerCase().trim();
        const match = (eLow && empE && empE === eLow) || (nLow && empN && empN === nLow);
        if (!match) return emp;
        return {
          ...emp,
          status: payload.status,
          Status: payload.status,
          keluar_tgl: finalKeluarTgl,
          Keluar_Tgl: finalKeluarTgl,
          OutDateRaw: finalKeluarTgl,
          OutDate: finalKeluarTgl,
          jabatan: payload.jabatan || emp.jabatan,
          Jabatan: payload.jabatan || emp.Jabatan,
          Divisi: payload.jabatan || emp.Divisi,
          jam_khusus: payload.jam_khusus,
          Jam_Khusus: payload.jam_khusus,
          JamKhusus: payload.jam_khusus,
          id_pegawai: payload.id_pegawai,
          tipe_gaji: payload.tipe_gaji,
          Tipe_Gaji: payload.tipe_gaji,
          cabang: payload.cabang || emp.cabang,
          Cabang: payload.cabang || emp.Cabang
        };
      });
      setEmployeeData(updatedEmployees);
      hrHubMemoryCache.employeeData = updatedEmployees;
      safeSetItem('glow_employee_cache', JSON.stringify(updatedEmployees));

      setEditingEmployee(null);
      showKaryawanToast(
        'success',
        payload.status === 'Tidak Aktif'
          ? `${payload.nama} dinonaktifkan & tidak tampil di daftar gaji.`
          : `Data ${payload.nama} berhasil diperbarui.`
      );
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menyimpan perubahan.');
    } finally {
      setIsSavingEmployee(false);
    }
  };

  const openSalaryMasterModal = (emp: any) => {
    const nama = emp.Nama || emp.nama || '';
    const email = emp.email || emp.Email || '';
    const idPeg = String(emp.id_pegawai || emp['ID Pegawai'] || emp.id_pos || '');
    const jabatan = emp.Jabatan || emp.jabatan || emp.Divisi || '';
    const tipeGaji = getEmpTipeGaji(emp);
    const isNonApp = tipeGaji !== 'Reguler';
    const nowYM = new Date().toLocaleDateString('en-CA').slice(0, 7);
    const hist = getEmployeeMasterGajiHistory({ nama, email });
    const latest = hist[0] || null;
    const salFallback = salaryDetails.find((s: any) => {
      const sE = String(s.email || s.Email || '').toLowerCase().trim();
      const sN = String(s.nama || s.Nama || '').toLowerCase().trim();
      return (email && sE === email.toLowerCase().trim()) || (nama && sN === nama.toLowerCase().trim());
    });

    const initGP = latest ? latest.gaji_pokok : Number(salFallback?.gaji_pokok ?? emp.gaji_akhir ?? 0);
    const initUM = latest ? latest.uang_makan : Number(salFallback?.uang_makan ?? (isNonApp ? 0 : 20000));
    const initBD = latest ? latest.bonus_disiplin : Number(salFallback?.bonus_disiplin ?? (isNonApp ? 0 : 5000));
    const initTO = latest ? latest.target_omset : Number(salFallback?.target_omset ?? 0);

    setConfirmDeleteMasterBulan(null);
    setEditingSalaryTarget({ nama, email, id_pegawai: idPeg, jabatan, tipe_gaji: tipeGaji });
    setSalaryForm({
      bulan_berlaku: nowYM,
      old_bulan_berlaku: '',
      gaji_pokok: formatRupiahInput(initGP),
      uang_makan: formatRupiahInput(initUM),
      bonus_disiplin: formatRupiahInput(initBD),
      target_omset: formatRupiahInput(initTO),
      isEditingExisting: Boolean(latest && latest.bulan_berlaku === nowYM)
    });
  };

  const handleSaveMasterGaji = async () => {
    if (!editingSalaryTarget) return;
    const targetMonth = String(salaryForm.bulan_berlaku || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(targetMonth)) {
      showKaryawanToast('error', 'Pilih bulan berlaku gaji yang valid (YYYY-MM).');
      return;
    }

    setIsSavingMasterGaji(true);
    try {
      const payload = {
        email: editingSalaryTarget.email,
        nama: editingSalaryTarget.nama,
        id_pegawai: editingSalaryTarget.id_pegawai,
        bulan_berlaku: targetMonth,
        old_bulan_berlaku: salaryForm.isEditingExisting ? (salaryForm.old_bulan_berlaku || targetMonth) : targetMonth,
        gaji_pokok: parseRupiahInput(salaryForm.gaji_pokok),
        uang_makan: parseRupiahInput(salaryForm.uang_makan),
        bonus_disiplin: parseRupiahInput(salaryForm.bonus_disiplin),
        target_omset: parseRupiahInput(salaryForm.target_omset)
      };

      const res = await api.upsertMasterGaji(payload);
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menyimpan pengaturan gaji.');
        return;
      }

      const eLow = payload.email.toLowerCase().trim();
      const nLow = payload.nama.toLowerCase().trim();
      const nextMaster = masterGajiData.filter((r) => {
        const rE = String(r.email || r.Email || '').toLowerCase().trim();
        const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
        const sameUser = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
        const rB = String(r.bulan_berlaku || r.Bulan_Berlaku || r.periode || '').slice(0, 7);
        if (sameUser && (rB === targetMonth || (salaryForm.isEditingExisting && salaryForm.old_bulan_berlaku && rB === salaryForm.old_bulan_berlaku))) {
          return false;
        }
        return true;
      });
      nextMaster.push({
        email: eLow,
        nama: payload.nama,
        id_pegawai: payload.id_pegawai,
        bulan_berlaku: targetMonth,
        gaji_pokok: payload.gaji_pokok,
        uang_makan: payload.uang_makan,
        bonus_disiplin: payload.bonus_disiplin,
        target_omset: payload.target_omset
      });

      setMasterGajiData(nextMaster);
      hrHubMemoryCache.masterGajiData = nextMaster;
      safeSetItem('glow_master_gaji_cache', JSON.stringify(nextMaster));

      // Sinkronkan juga cache salaryDetails untuk bulan >= bulan_berlaku
      const updateSalaryRecord = (s: any) => {
        const sE = String(s.email || s.Email || '').toLowerCase().trim();
        const sN = String(s.nama || s.Nama || '').toLowerCase().trim();
        const sameUser = (eLow && sE && sE === eLow) || (nLow && sN && sN === nLow);
        if (!sameUser) return s;
        const m = String(s.sourceMonth || s.periode || '').slice(0, 7);
        if (!m || m < targetMonth) return s;
        return {
          ...s,
          gaji_pokok: payload.gaji_pokok,
          uang_makan: payload.uang_makan,
          bonus_disiplin: payload.bonus_disiplin,
          target_omset: payload.target_omset,
          effective_salary_since: targetMonth
        };
      };

      setSalaryDetails((prev) => {
        const next = prev.map(updateSalaryRecord);
        hrHubMemoryCache.salaryDetails = next;
        safeSetItem('glow_salary_details_cache', JSON.stringify(next));
        return next;
      });
      Object.keys(salaryMonthCacheRef.current || {}).forEach((k) => {
        if (Array.isArray(salaryMonthCacheRef.current[k])) {
          salaryMonthCacheRef.current[k] = salaryMonthCacheRef.current[k].map(updateSalaryRecord);
        }
      });

      setSalaryForm((prev) => ({ ...prev, old_bulan_berlaku: targetMonth, isEditingExisting: true }));
      showKaryawanToast(
        'success',
        `Gaji ${payload.nama} berlaku mulai ${getMonthLabel(targetMonth)} berhasil disimpan.`
      );
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menyimpan pengaturan gaji.');
    } finally {
      setIsSavingMasterGaji(false);
    }
  };

  const handleDeleteMasterGaji = async (bulanBerlaku: string) => {
    if (!editingSalaryTarget) return;
    setIsSavingMasterGaji(true);
    try {
      const res = await api.deleteMasterGaji({
        email: editingSalaryTarget.email,
        nama: editingSalaryTarget.nama,
        bulan_berlaku: bulanBerlaku
      });
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menghapus riwayat gaji.');
        return;
      }
      const eLow = editingSalaryTarget.email.toLowerCase().trim();
      const nLow = editingSalaryTarget.nama.toLowerCase().trim();
      const nextMaster = masterGajiData.filter((r) => {
        const rE = String(r.email || r.Email || '').toLowerCase().trim();
        const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
        const sameUser = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
        const rB = String(r.bulan_berlaku || r.Bulan_Berlaku || r.periode || '').slice(0, 7);
        return !(sameUser && rB === bulanBerlaku);
      });
      setMasterGajiData(nextMaster);
      hrHubMemoryCache.masterGajiData = nextMaster;
      safeSetItem('glow_master_gaji_cache', JSON.stringify(nextMaster));
      setConfirmDeleteMasterBulan(null);
      showKaryawanToast('success', `Aturan gaji mulai ${getMonthLabel(bulanBerlaku)} berhasil dihapus.`);
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menghapus riwayat gaji.');
    } finally {
      setIsSavingMasterGaji(false);
    }
  };

  // Sinkronkan draft input hari masuk harian saat modal rincian gaji dibuka / berpindah karyawan
  useEffect(() => {
    if (!selectedSalaryStat) return;
    setHarianManualDraft(String(selectedSalaryStat.hari_masuk_manual ?? selectedSalaryStat.hadir ?? 0));
  }, [selectedSalaryStat?.nama, selectedSalaryStat?.email, selectedSalaryStat?.month, selectedSalaryStat?.periode]);

  // Sinkronkan angka live di modal rincian gaji jika potongan / hari masuk / master gaji berubah
  useEffect(() => {
    if (!selectedSalaryStat) return;
    const selEmail = String(selectedSalaryStat.email || '').toLowerCase().trim();
    const selNama = String(selectedSalaryStat.nama || '').toLowerCase().trim();
    const updated = dashboardData.gajiStats.find((g: any) => {
      const gE = String(g.email || '').toLowerCase().trim();
      const gN = String(g.nama || '').toLowerCase().trim();
      return (selEmail && gE && gE === selEmail) || (selNama && gN && gN === selNama);
    });
    if (!updated) return;
    const sameCore =
      updated.gaji_aktual === selectedSalaryStat.gaji_aktual &&
      updated.sisa_gaji === selectedSalaryStat.sisa_gaji &&
      updated.total_potongan === selectedSalaryStat.total_potongan &&
      updated.hari_masuk_manual === selectedSalaryStat.hari_masuk_manual &&
      updated.total_kasbon === selectedSalaryStat.total_kasbon &&
      updated.gaji_pokok === selectedSalaryStat.gaji_pokok &&
      updated.tipe_gaji === selectedSalaryStat.tipe_gaji &&
      (updated.potongan_list?.length || 0) === (selectedSalaryStat.potongan_list?.length || 0);
    if (sameCore) return;
    setSelectedSalaryStat((prev: any) => {
      if (!prev) return prev;
      return {
        ...prev,
        ...updated,
        _hasFullDetails: prev._hasFullDetails || updated._hasFullDetails,
        kasbon_list: (updated.kasbon_list && updated.kasbon_list.length > 0) ? updated.kasbon_list : prev.kasbon_list,
        import_komisi: (updated.import_komisi && updated.import_komisi.length > 0) ? updated.import_komisi : prev.import_komisi,
        transaksi_prod: (updated.transaksi_prod && updated.transaksi_prod.length > 0) ? updated.transaksi_prod : prev.transaksi_prod,
        point_produk: (updated.point_produk && updated.point_produk.length > 0) ? updated.point_produk : prev.point_produk
      };
    });
  }, [dashboardData.gajiStats]);

  const handleAddEmployee = async () => {
    const nama = addEmployeeForm.nama.trim();
    if (!nama) {
      showKaryawanToast('error', 'Nama karyawan wajib diisi.');
      return;
    }
    const tipeGaji = addEmployeeForm.tipe_gaji;
    if (tipeGaji === 'Reguler' && !addEmployeeForm.email.trim()) {
      showKaryawanToast('error', 'Email wajib diisi untuk karyawan Reguler (absen di aplikasi).');
      return;
    }
    const gajiPokok = parseRupiahInput(addEmployeeForm.gaji_pokok);
    const uangMakan = parseRupiahInput(addEmployeeForm.uang_makan);
    const bulanBerlaku = (addEmployeeForm.bulan_berlaku || new Date().toLocaleDateString('en-CA').slice(0, 7)).slice(0, 7);

    setIsAddingEmployee(true);
    try {
      const payload = {
        nama,
        jabatan: addEmployeeForm.jabatan.trim() || (tipeGaji === 'Harian' ? 'Harian' : tipeGaji === 'Flat' ? 'Staff Non-App' : 'Staff'),
        cabang: addEmployeeForm.cabang.trim() || 'Pagebangan',
        tipe_gaji: tipeGaji,
        email: addEmployeeForm.email.trim().toLowerCase(),
        password: addEmployeeForm.password.trim(),
        bulan_berlaku: bulanBerlaku,
        gaji_pokok: gajiPokok,
        uang_makan: tipeGaji === 'Reguler' ? (uangMakan || 20000) : uangMakan,
        bonus_disiplin: tipeGaji === 'Reguler' ? 5000 : 0,
        target_omset: 0
      };

      const res = await api.addEmployee(payload);
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menambah karyawan.');
        return;
      }

      const returnedEmp = res?.employee || {};
      const finalEmail = String(returnedEmp.email || payload.email || '').toLowerCase().trim();
      const newEmpRecord: any = {
        Nama: payload.nama,
        nama: payload.nama,
        email: finalEmail,
        Email: finalEmail,
        Jabatan: payload.jabatan,
        jabatan: payload.jabatan,
        Divisi: payload.jabatan,
        Cabang: payload.cabang,
        cabang: payload.cabang,
        Status: 'Aktif',
        status: 'Aktif',
        Tipe_Gaji: payload.tipe_gaji,
        tipe_gaji: payload.tipe_gaji,
        Masuk_Tgl: new Date().toLocaleDateString('en-CA'),
        Keluar_Tgl: '',
        keluar_tgl: '',
        gaji_akhir: payload.gaji_pokok
      };

      const nextEmployees = [...employeeData, newEmpRecord];
      setEmployeeData(nextEmployees);
      hrHubMemoryCache.employeeData = nextEmployees;
      safeSetItem('glow_employee_cache', JSON.stringify(nextEmployees));

      if (payload.gaji_pokok > 0 || payload.uang_makan > 0) {
        const nextMaster = [
          ...masterGajiData,
          {
            email: finalEmail,
            nama: payload.nama,
            id_pegawai: '',
            bulan_berlaku: payload.bulan_berlaku,
            gaji_pokok: payload.gaji_pokok,
            uang_makan: payload.uang_makan,
            bonus_disiplin: payload.bonus_disiplin,
            target_omset: 0
          }
        ];
        setMasterGajiData(nextMaster);
        hrHubMemoryCache.masterGajiData = nextMaster;
        safeSetItem('glow_master_gaji_cache', JSON.stringify(nextMaster));
      }

      setShowAddEmployeeModal(false);
      setAddEmployeeForm({
        nama: '',
        jabatan: 'Cuci / OB',
        cabang: availableCabang[0] || 'Pagebangan',
        tipe_gaji: 'Flat',
        bulan_berlaku: new Date().toLocaleDateString('en-CA').slice(0, 7),
        gaji_pokok: '',
        uang_makan: '',
        email: '',
        password: ''
      });
      showKaryawanToast(
        'success',
        `${payload.nama} (${payload.tipe_gaji === 'Flat' ? 'Bulanan Flat' : payload.tipe_gaji === 'Harian' ? 'Harian' : 'Reguler'}) berhasil ditambahkan.`
      );
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menambah karyawan.');
    } finally {
      setIsAddingEmployee(false);
    }
  };

  const handleSaveHarianManual = async (empStat: any, daysInput?: number) => {
    const activePeriod =
      empStat?.month ||
      empStat?.periode ||
      empStat?.sourceMonth ||
      Array.from(filterMonths)[0] ||
      new Date().toISOString().slice(0, 7);
    const parsedDays =
      typeof daysInput === 'number'
        ? Math.max(0, Math.min(31, Number(daysInput)))
        : Math.max(0, Math.min(31, Number(String(harianManualDraft || '0').replace(',', '.')) || 0));

    setIsSavingHarianManual(true);
    try {
      const payload = {
        email: String(empStat?.email || '').toLowerCase().trim(),
        nama: String(empStat?.nama || '').trim(),
        periode: String(activePeriod).slice(0, 7),
        hari_masuk: parsedDays
      };
      const res = await api.upsertHarianManual(payload);
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menyimpan jumlah hari masuk.');
        return;
      }

      const eLow = payload.email;
      const nLow = payload.nama.toLowerCase().trim();
      const nextList = harianManualData.filter((r) => {
        const rE = String(r.email || r.Email || '').toLowerCase().trim();
        const rN = String(r.nama || r.Nama || '').toLowerCase().trim();
        const rP = String(r.periode || r.Periode || '').slice(0, 7);
        const sameUser = (eLow && rE && rE === eLow) || (nLow && rN && rN === nLow);
        return !(sameUser && rP === payload.periode);
      });
      nextList.push({
        email: payload.email,
        nama: payload.nama,
        periode: payload.periode,
        hari_masuk: payload.hari_masuk
      });

      setHarianManualData(nextList);
      hrHubMemoryCache.harianManualData = nextList;
      safeSetItem('glow_harian_manual_cache', JSON.stringify(nextList));
      setHarianManualDraft(String(parsedDays));
      showKaryawanToast('success', `Hari masuk ${payload.nama} (${getMonthLabel(payload.periode)}) disimpan: ${parsedDays} hari.`);
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menyimpan hari masuk.');
    } finally {
      setIsSavingHarianManual(false);
    }
  };

  const handlePotonganSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data, isEdit } = potonganDialog;
    const nominalNum = parseRupiahInput(data.nominal);
    if (!data.nama || nominalNum <= 0) {
      showKaryawanToast('error', 'Nominal potongan harus lebih dari Rp 0.');
      return;
    }

    setIsSubmittingPotongan(true);
    try {
      const payload = {
        email: String(data.email || '').toLowerCase().trim(),
        nama: String(data.nama || '').trim(),
        tanggal: data.tanggal || new Date().toISOString().slice(0, 10),
        item: data.item.trim() || 'Potongan',
        nominal: nominalNum,
        isEdit,
        oldData: isEdit ? data.oldData : undefined
      };
      const res = await api.submitPotongan(payload);
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menyimpan potongan.');
        return;
      }

      const eLow = payload.email;
      const nLow = payload.nama.toLowerCase().trim();
      let nextList = [...potonganData];
      if (isEdit && data.oldData) {
        let removed = false;
        nextList = nextList.filter((p) => {
          if (removed) return true;
          const pE = String(p.email || p.Email || '').toLowerCase().trim();
          const pN = String(p.nama || p.Nama || '').toLowerCase().trim();
          const sameUser = (eLow && pE && pE === eLow) || (nLow && pN && pN === nLow);
          const pDate = parseSheetDate(p.tanggal || p.Tanggal);
          const pItem = String(p.item || p.keterangan || 'Potongan').trim();
          const pNom = Number(p.nominal || p.Nominal || 0);
          if (sameUser && pDate === data.oldData!.tanggal && pItem === data.oldData!.item && pNom === Number(data.oldData!.nominal)) {
            removed = true;
            return false;
          }
          return true;
        });
      }
      nextList.push({
        email: payload.email,
        nama: payload.nama,
        tanggal: payload.tanggal,
        item: payload.item,
        nominal: payload.nominal
      });

      setPotonganData(nextList);
      hrHubMemoryCache.potonganData = nextList;
      safeSetItem('glow_potongan_cache', JSON.stringify(nextList));
      setPotonganDialog((prev) => ({ ...prev, show: false }));
      showKaryawanToast('success', `Potongan ${payload.nama} (Rp ${payload.nominal.toLocaleString('id-ID')}) berhasil disimpan.`);
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menyimpan potongan.');
    } finally {
      setIsSubmittingPotongan(false);
    }
  };

  const handlePotonganDelete = async (item: { tanggal: string; item: string; nominal: number; email?: string; nama?: string }) => {
    const targetEmail = String(item.email || selectedSalaryStat?.email || '').toLowerCase().trim();
    const targetNama = String(item.nama || selectedSalaryStat?.nama || '').trim();
    if (!targetNama) return;

    try {
      const res = await api.deletePotongan({
        email: targetEmail,
        nama: targetNama,
        tanggal: item.tanggal,
        item: item.item,
        nominal: Number(item.nominal || 0)
      });
      if (res && res.status === 'error') {
        showKaryawanToast('error', res.message || 'Gagal menghapus potongan.');
        return;
      }

      const nLow = targetNama.toLowerCase().trim();
      let removed = false;
      const nextList = potonganData.filter((p) => {
        if (removed) return true;
        const pE = String(p.email || p.Email || '').toLowerCase().trim();
        const pN = String(p.nama || p.Nama || '').toLowerCase().trim();
        const sameUser = (targetEmail && pE && pE === targetEmail) || (nLow && pN && pN === nLow);
        const pDate = parseSheetDate(p.tanggal || p.Tanggal);
        const pItem = String(p.item || p.keterangan || 'Potongan').trim();
        const pNom = Number(p.nominal || p.Nominal || 0);
        if (sameUser && pDate === item.tanggal && pItem === item.item && pNom === Number(item.nominal || 0)) {
          removed = true;
          return false;
        }
        return true;
      });
      setPotonganData(nextList);
      hrHubMemoryCache.potonganData = nextList;
      safeSetItem('glow_potongan_cache', JSON.stringify(nextList));
      showKaryawanToast('success', `Potongan "${item.item}" berhasil dihapus.`);
    } catch (err: any) {
      showKaryawanToast('error', err?.message || 'Gagal menghapus potongan.');
    }
  };

  const directorySummary = useMemo(() => {
    let aktif = 0;
    let tidakAktif = 0;
    employeeData.forEach((emp) => {
      if (!emp || !(emp.Nama || emp.nama)) return;
      if (isEmpStatusInactive(emp)) tidakAktif++;
      else aktif++;
    });
    return { total: aktif + tidakAktif, aktif, tidakAktif };
  }, [employeeData]);

  const filteredDirectoryEmployees = useMemo(() => {
    const q = empSearchTerm.toLowerCase().trim();
    return employeeData
      .filter((emp) => {
        if (!emp || !(emp.Nama || emp.nama)) return false;
        const inactive = isEmpStatusInactive(emp);
        if (empStatusFilter === 'Aktif' && inactive) return false;
        if (empStatusFilter === 'Tidak Aktif' && !inactive) return false;

        if (empBranchFilter !== 'Semua') {
          const br = klutoBranchDirectory.resolveEmpBranch(emp) || emp.Cabang || '';
          if (br.toLowerCase() !== empBranchFilter.toLowerCase()) return false;
        }

        if (q) {
          const hay = `${emp.Nama || emp.nama || ''} ${emp.email || emp.Email || ''} ${emp.Jabatan || emp.jabatan || emp.Divisi || ''} ${emp.id_pegawai || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const aInact = isEmpStatusInactive(a) ? 1 : 0;
        const bInact = isEmpStatusInactive(b) ? 1 : 0;
        if (aInact !== bInact) return aInact - bInact;
        return String(a.Nama || a.nama || '').localeCompare(String(b.Nama || b.nama || ''), 'id-ID');
      });
  }, [employeeData, empStatusFilter, empBranchFilter, empSearchTerm, klutoBranchDirectory]);

  const availableDivisions = useMemo(() => {
    const divisions = new Set<string>();
    employeeData.forEach(emp => {
      if (emp.Divisi) {
        emp.Divisi.split(',').forEach((s: string) => {
          const trimmed = s.trim();
          if (trimmed) divisions.add(trimmed);
        });
      }
    });
    return Array.from(divisions).sort();
  }, [employeeData]);

  const availableCabang = useMemo(() => {
    return klutoBranchDirectory.allBranches;
  }, [klutoBranchDirectory]);

  const availableMonths = useMemo(() => {
    const months = new Set(attendanceData.filter(att => att.Tanggal && typeof att.Tanggal === 'string').map(att => att.Tanggal.slice(0, 7)));
    return Array.from(months).sort().reverse();
  }, [attendanceData]);

  const getMonthLabel = (isoDate: string) => {
    if (!isoDate || typeof isoDate !== 'string' || !isoDate.includes('-')) return isoDate;
    const [year, month] = isoDate.split('-');
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthIdx = parseInt(month) - 1;
    if (isNaN(monthIdx) || monthIdx < 0 || monthIdx > 11) return isoDate;
    return `${names[monthIdx]} ${year}`;
  };

  const toggleFilter = (set: Set<string>, val: string, setter: (s: Set<string>) => void, allOptions: string[]) => {
    const next = new Set(set);
    if (val === 'Semua') {
      if (next.has('Semua')) {
        setter(new Set());
      } else {
        setter(new Set(['Semua', ...allOptions]));
      }
      return;
    }
    
    if (next.has(val)) {
      next.delete(val);
      next.delete('Semua');
    } else {
      next.add(val);
      if (allOptions.every(opt => next.has(opt))) {
        next.add('Semua');
      }
    }
    setter(next);
  };

  useEffect(() => {
    if (employeeData.length > 0 && availableDivisions.length > 0) {
      if (selectedDivisions.has('Semua')) {
        const missingDiv = availableDivisions.some((d) => !selectedDivisions.has(d));
        if (missingDiv || selectedDivisions.size === 1) {
          setSelectedDivisions(new Set(['Semua', ...availableDivisions]));
        }
      }
    }
    if (availableCabang.length > 0) {
      const validSet = new Set(['Semua', ...availableCabang]);
      const hasInvalid = Array.from(selectedBranches).some((b) => !validSet.has(b));
      if (selectedBranches.has('Semua') || hasInvalid || selectedBranches.size === 0) {
        const expectedSize = availableCabang.length + 1;
        const missingBr = availableCabang.some((b) => !selectedBranches.has(b));
        if (hasInvalid || missingBr || selectedBranches.size !== expectedSize) {
          setSelectedBranches(new Set(['Semua', ...availableCabang]));
        }
      }
    }
  }, [employeeData, availableDivisions, availableCabang, selectedDivisions, selectedBranches]);

  const isAnyModalOpen = !!(selectedStat || selectedSalaryStat);

  useEffect(() => {
    if (onSalaryDetailToggle) {
      onSalaryDetailToggle(!!selectedSalaryStat);
    }
  }, [selectedSalaryStat, onSalaryDetailToggle]);

  if (loading && !attendanceData.length) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full mb-4"
        />
        <p className="text-white/40 text-[10px] font-medium uppercase tracking-[0.3em]">Connecting Portal...</p>
      </div>
    );
  }

  return (
    <>
      <div className={`flex flex-col gap-5 pb-24 transition-opacity duration-300 ${isAnyModalOpen ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
        
        {/* NAVIGATION TABS */}
        {!selectedStat && (
        <div className="px-1">
          <div className="flex p-1.5 bg-white/[0.03] backdrop-blur-3xl rounded-[28px] border border-white/5 overflow-x-auto no-scrollbar gap-1">
             <button 
                onClick={() => setActiveTab('harian')}
                className={`flex-1 min-w-[60px] py-3 px-2 rounded-[22px] text-[10px] font-medium uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'harian' ? 'bg-white/10 text-white shadow-xl border border-white/10' : 'text-white/30 hover:text-white/50'}`}
             >
                Daily
             </button>
             <button 
                onClick={() => setActiveTab('performa')}
                className={`flex-1 min-w-[64px] py-3 px-2 rounded-[22px] text-[10px] font-medium uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'performa' ? 'bg-white/10 text-white shadow-xl border border-white/10' : 'text-white/30 hover:text-white/50'}`}
             >
                Report
             </button>
             <button 
                onClick={() => setActiveTab('gaji')}
                className={`flex-1 min-w-[62px] py-3 px-2 rounded-[22px] text-[10px] font-medium uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'gaji' ? 'bg-white/10 text-white shadow-xl border border-white/10' : 'text-white/30 hover:text-white/50'}`}
             >
                Salary
             </button>
             {isOwnerUser && (
               <button 
                  onClick={() => setActiveTab('omset')}
                  className={`flex-1 min-w-[82px] py-3 px-2 rounded-[22px] text-[10px] font-medium uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'omset' ? 'bg-emerald-500/20 text-emerald-400 shadow-xl border border-emerald-500/30' : 'text-white/30 hover:text-white/50'}`}
               >
                  Omset
               </button>
             )}
             <button 
                onClick={() => setActiveTab('karyawan')}
                className={`flex-1 min-w-[74px] py-3 px-2 rounded-[22px] text-[10px] font-medium uppercase tracking-widest transition-all whitespace-nowrap ${activeTab === 'karyawan' ? 'bg-emerald-500/20 text-emerald-300 shadow-xl border border-emerald-400/30' : 'text-white/30 hover:text-white/50'}`}
             >
                Tim
             </button>
          </div>
        </div>
      )}

      {/* FILTER AREA */}
      {!selectedStat && activeTab !== 'karyawan' && (
        <div className="px-1">
            <div className="relative bg-white/[0.03] backdrop-blur-3xl border border-white/5 rounded-[40px] p-6 shadow-2xl space-y-6 after:absolute after:inset-0 after:bg-white/[0.01] after:translate-x-1.5 after:translate-y-1.5 after:-z-10 after:rounded-[40px]">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                        <Filter size={14} className="text-emerald-400" />
                        <span className="text-[11px] font-medium text-white uppercase tracking-[0.2em]">Filter System</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => {
                              const firstMonth = Array.from(filterMonths)[0];
                              if (firstMonth && /^\d{4}-\d{2}$/.test(firstMonth)) {
                                const [y, m] = firstMonth.split('-').map(Number);
                                const lastDay = new Date(y, m, 0).getDate();
                                const todayStr = new Date().toISOString().slice(0, 10);
                                const maxEnd = `${firstMonth}-${String(lastDay).padStart(2, '0')}`;
                                setKlutoStartDate(`${firstMonth}-01`);
                                setKlutoEndDate(todayStr < maxEnd && todayStr.startsWith(firstMonth) ? todayStr : maxEnd);
                              }
                              setKlutoActionFeedback(null);
                              setShowKlutoSyncModal(true);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-emerald-300 text-[9px] font-medium uppercase tracking-widest flex items-center gap-1.5 transition-all shadow-lg"
                        >
                            <RefreshCw size={12} className={klutoStatus?.isRunning ? 'animate-spin text-emerald-400' : 'text-emerald-400'} />
                            <span>{klutoStatus?.isRunning ? 'Sync Kluto Jalan...' : 'Sync POS Kluto'}</span>
                        </button>
                        <button
                            onClick={forceRefreshAllSalaryAndHistory}
                            title="Refresh Paksa Data Gaji & Komisi"
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 hover:text-white transition-all"
                        >
                            <RefreshCw size={13} className={loading || isSyncing || loadingSalary ? 'animate-spin text-emerald-400' : ''} />
                        </button>
                    </div>
                </div>

                {/* Divisi Filter */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center px-1">
                        <span className="text-[10px] font-medium text-white/30 uppercase tracking-widest">Jabatan</span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {['Semua', ...availableDivisions].map(div => (
                            <button
                                key={div}
                                onClick={() => toggleFilter(selectedDivisions, div, setSelectedDivisions, availableDivisions)}
                                className={`px-5 py-2.5 rounded-xl text-[10px] font-medium uppercase tracking-widest whitespace-nowrap transition-all border ${selectedDivisions.has(div) ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-400 shadow-lg' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                            >
                                {div}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Cabang Filter */}
                <div className="space-y-3">
                    <div className="flex justify-between items-center px-1">
                        <span className="text-[10px] font-medium text-white/30 uppercase tracking-widest">Cabang</span>
                    </div>
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                        {['Semua', ...availableCabang].map(cab => (
                            <button
                                key={cab}
                                onClick={() => toggleFilter(selectedBranches, cab, setSelectedBranches, availableCabang)}
                                className={`px-5 py-2.5 rounded-xl text-[10px] font-medium uppercase tracking-widest whitespace-nowrap transition-all border ${selectedBranches.has(cab) ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-400 shadow-lg' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                            >
                                {cab}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Periode Filter */}
                {activeTab !== 'harian' && (
                  <div className="space-y-3">
                      <div className="flex justify-between items-center px-1">
                          <span className="text-[10px] font-medium text-white/30 uppercase tracking-widest">Periode</span>
                      </div>
                      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                          {availableMonths.map(m => (
                              <button
                                  key={m}
                                  onClick={() => {
                                      const next = new Set(filterMonths);
                                      if (next.has(m) && next.size > 1) next.delete(m);
                                      else next.add(m);
                                      setFilterMonths(next);
                                  }}
                                  className={`px-5 py-2.5 rounded-xl text-[10px] font-medium uppercase tracking-widest whitespace-nowrap transition-all border ${filterMonths.has(m) ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-400 shadow-lg' : 'bg-white/5 border-white/5 text-white/40 hover:bg-white/10'}`}
                              >
                                  {getMonthLabel(m)}
                              </button>
                          ))}
                      </div>
                  </div>
                )}

                {/* Search Bar - Back to Bottom with Backdrop Blur */}
                <div className="pt-4 border-t border-white/5">
                    <div className="relative group">
                        <input 
                            id="team-search-input"
                            type="text"
                            placeholder="Cari nama team..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-transparent hover:bg-white/5 border border-white/20 focus:border-emerald-500/40 rounded-[20px] py-4 pl-12 pr-12 text-[13px] font-medium text-white placeholder:text-white/50 outline-none focus:bg-black/20 transition-all appearance-none"
                            style={{ backgroundColor: 'transparent', color: '#ffffff', WebkitAppearance: 'none', appearance: 'none' }}
                        />
                        <div className="absolute inset-y-0 left-4 flex items-center text-emerald-400 transition-colors pointer-events-none z-20">
                            <Search size={18} strokeWidth={3} className="text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.5)]" />
                        </div>
                        {searchTerm && (
                          <button 
                            onClick={() => setSearchTerm("")}
                            className="absolute inset-y-0 right-4 flex items-center text-white/60 hover:text-white transition-colors z-20"
                          >
                             <X className="w-5 h-5 bg-white/20 rounded-full p-1" />
                          </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
      )}

      {/* MESSAGES */}
      {!selectedStat && (
        <AnimatePresence>
          {errorMessage && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-red-500/10 backdrop-blur-xl border border-red-500/30 p-4 rounded-2xl flex flex-col gap-3 mb-2"
          >
             <div className="flex items-start gap-3">
                 <AlertTriangle size={20} className="text-red-500 mt-0.5" />
                 <div>
                   <p className="text-sm font-medium text-red-100 uppercase tracking-tight">Koneksi Bermasalah</p>
                   <p className="text-xs text-white/60 font-medium leading-relaxed">{errorMessage}</p>
                 </div>
             </div>
             <button 
                onClick={() => setRefreshKey(prev => prev + 1)}
                className="w-full py-2.5 bg-red-600/20 text-red-400 text-[10px] font-medium uppercase tracking-widest rounded-xl hover:bg-red-600/40 transition-colors border border-red-500/20"
             >
                Coba Hubungkan Lagi
             </button>
          </motion.div>
        )}

        {isMockData && !errorMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-orange-500/10 backdrop-blur-xl border border-orange-500/30 p-4 rounded-2xl flex items-start gap-3"
          >
             <AlertTriangle size={20} className="text-orange-400 mt-0.5" />
             <div>
               <p className="text-sm font-medium text-orange-100 uppercase tracking-tight">Demo Mode</p>
               <p className="text-xs text-white/50 leading-relaxed font-medium">Deploy backend 'New Version' untuk melihat data real-time.</p>
             </div>
          </motion.div>
        )}
      </AnimatePresence>
    )}

      {/* KOTAK VERIFIKASI KLAIM LUPA ABSEN MASUK (DEFAULT 1/2 HARI -> ACC JADI TELAT +15M) */}
      {!selectedStat && pendingLupaAbsenList.length > 0 && (
        <div className="bg-amber-500/10 backdrop-blur-2xl border border-amber-500/35 rounded-[24px] p-4 space-y-3 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
                <AlertTriangle size={16} className="text-amber-300" />
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
                  Verifikasi Klaim Lupa Absen Masuk ({pendingLupaAbsenList.length})
                </h3>
                <p className="text-[10px] text-amber-100/70 leading-relaxed">
                  Default tercatat <b>1/2 Hari</b>. Klik <b>ACC (+15m Telat)</b> hanya jika karyawan sudah konfirmasi & terbukti hadir pagi/tepat shift.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {pendingLupaAbsenList.map((item, idx) => (
              <div
                key={`${item.nama}_${item.tanggal}_${idx}`}
                className="p-3 rounded-2xl bg-black/30 border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-white">{item.nama}</span>
                    <span className="px-2 py-0.5 rounded-md bg-white/10 text-[9px] font-semibold text-emerald-300 uppercase">
                      {item.cabang}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-[9px] font-semibold text-amber-200 uppercase">
                      Shift {item.shift}
                    </span>
                  </div>
                  <p className="text-[10px] text-white/60">
                    Tanggal: <b className="text-white/90">{item.tanggal}</b> • Status Sementara:{' '}
                    <b className="text-rose-300">1/2 Hari ({item.jamSementara})</b>
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => handleVerifyLupaAbsen(item, 'acc')}
                    className="px-3 py-2 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold uppercase tracking-wider active:scale-95 transition-all"
                  >
                    ACC Jadi Telat ({item.accTime})
                  </button>
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => handleVerifyLupaAbsen(item, 'reject')}
                    className="px-3 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/35 text-rose-200 text-[10px] font-bold uppercase tracking-wider active:scale-95 transition-all"
                  >
                    Tolak (Tetap 1/2 Hari)
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    {/* CONTENT AREA */}
      {!selectedStat && (
        <AnimatePresence mode="wait">
          {activeTab === 'harian' && (
            <motion.div 
              key="harian"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-5"
            >
               <div className="flex flex-col gap-2 pl-1 mb-2">
                   <h2 className="text-xl font-medium uppercase text-white tracking-widest">Kehadiran</h2>
                    <div className="flex items-center justify-between mt-1">
                       <span className="text-[11px] font-medium uppercase tracking-[0.3em] text-white/50">Status Tracking</span>
                       <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">
                           {new Date().toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}
                       </span>
                    </div>
               </div>

               {/* RE-LOCATED SQUARE SUMMARY CARDS */}
               <div className="grid grid-cols-4 gap-2 px-1">
                 { (loading || isSyncing) ? 
                   [...Array(4)].map((_, i) => (
                     <div key={i} className="aspect-square bg-white/[0.03] border border-white/10 rounded-[20px] p-4 flex flex-col items-center justify-center opacity-60">
                        <SkeletonItem className="w-8 h-6 mb-2" />
                        <SkeletonItem className="w-10 h-3" />
                     </div>
                   ))
                  : 
                   <>
                    <div 
                      onClick={() => setDailyFilter(null)}
                      className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${dailyFilter === null ? 'bg-white/10 border-white/30 ring-1 ring-white/20' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                    >
                      <span className="text-lg font-medium text-white leading-none">{dashboardData.summary.totalKaryawan}</span>
                      <span className="text-[10px] font-medium text-white/40 uppercase tracking-[0.2em] mt-2 text-center scale-90">Team</span>
                      {dailyFilter === null && <div className="absolute -bottom-1 w-1 h-1 bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]" />}
                    </div>
                    <div 
                      onClick={() => setDailyFilter('Hadir')}
                      className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${dailyFilter === 'Hadir' ? 'bg-emerald-500/20 border-emerald-500/40 ring-1 ring-emerald-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                    >
                      <span className="text-lg font-medium text-white leading-none">{dashboardData.summary.hadirHariIni}</span>
                      <span className="text-[10px] font-medium text-white/40 uppercase tracking-[0.2em] mt-2 text-center scale-90">Hadir</span>
                      {dailyFilter === 'Hadir' && <div className="absolute -bottom-1 w-1 h-1 bg-emerald-400 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]" />}
                    </div>
                     <div 
                      onClick={() => setDailyFilter('Telat')}
                      className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${dailyFilter === 'Telat' ? 'bg-orange-500/20 border-orange-500/40 ring-1 ring-orange-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                    >
                      <span className="text-lg font-medium text-white leading-none">{dashboardData.summary.telatHariIni}</span>
                      <span className="text-[10px] font-medium text-white/40 uppercase tracking-[0.2em] mt-2 text-center scale-90">Telat</span>
                      {dailyFilter === 'Telat' && <div className="absolute -bottom-1 w-1 h-1 bg-orange-400 rounded-full shadow-[0_0_8px_rgba(251,146,60,0.8)]" />}
                    </div>
                    <div 
                      onClick={() => setDailyFilter('Libur')}
                      className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${dailyFilter === 'Libur' ? 'bg-red-500/20 border-red-500/40 ring-1 ring-red-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                    >
                      <span className="text-lg font-medium text-white leading-none">{dashboardData.summary.liburHariIni}</span>
                      <span className="text-[10px] font-medium text-white/40 uppercase tracking-[0.4em] mt-2 text-center scale-90">Libur</span>
                      {dailyFilter === 'Libur' && <div className="absolute -bottom-1 w-1 h-1 bg-red-400 rounded-full shadow-[0_0_8px_rgba(248,113,113,0.8)]" />}
                    </div>
                  </>
                 }
               </div>
               
               <div className="space-y-4">
                   { (loading || isSyncing) ? 
                     [...Array(6)].map((_, i) => (
                       <div key={i} className="bg-white/[0.03] p-4 rounded-[24px] flex items-center gap-4 border border-white/[0.05]">
                          <SkeletonItem className="w-12 h-12 rounded-2xl shrink-0" />
                          <div className="flex-1 space-y-2">
                             <SkeletonItem className="w-32 h-4" />
                             <SkeletonItem className="w-20 h-2" />
                          </div>
                          <SkeletonItem className="w-12 h-6" />
                       </div>
                     ))
                   : 
                    dashboardData.dailyStatus
                      .filter(student => {
                        if (!dailyFilter) return true;
                        if (dailyFilter === 'Hadir') return student.status !== 'Belum Hadir' && student.status !== 'OFF';
                        if (dailyFilter === 'Libur') return student.status === 'Belum Hadir' || student.status === 'OFF';
                        if (dailyFilter === 'Telat') return student.isLate;
                        return true;
                      })
                      .map((student, idx) => {
                       let statusColor = 'text-gray-400';
                       let icon = <Clock size={16} />;
                       
                       if (student.status === 'Belum Hadir') {
                           statusColor = 'text-white/30';
                           icon = <AlertTriangle size={16} />;
                       } else if (student.isHalfDay) {
                           statusColor = 'text-white/60';
                           icon = <Clock size={16} />;
                       } else if (student.isLate) {
                           statusColor = 'text-white/50';
                           icon = <Clock size={16} />;
                       } else {
                           statusColor = 'text-white';
                           icon = <CheckCircle2 size={16} />;
                       }

                       return (
                           <motion.div 
                             key={idx} 
                             initial={{ opacity: 0, scale: 0.95 }}
                             animate={{ opacity: 1, scale: 1 }}
                             transition={{ delay: idx * 0.05 }}
                             className="relative bg-white/[0.03] backdrop-blur-2xl p-4 rounded-[24px] flex items-center gap-4 border border-white/[0.05] shadow-2xl group active:scale-[0.98] transition-all after:absolute after:inset-0 after:bg-white/[0.01] after:translate-x-1 after:translate-y-1 after:-z-10 after:rounded-[24px]"
                           >
                                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 bg-white/5 border border-white/10 ${statusColor}`}>
                                    {icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h4 className="text-[13px] font-medium text-white truncate uppercase tracking-tight">{student.nama}</h4>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <p className="text-[9px] text-white/40 uppercase font-medium tracking-widest truncate">{student.cabang}</p>
                                        <span className="w-1 h-1 rounded-full bg-white/10" />
                                        <span className={`text-[10px] font-medium uppercase tracking-widest ${student.isLate ? 'text-white/50' : 'text-white/20'}`}>
                                            {student.status !== 'Belum Hadir' ? student.time : '-:-'}
                                        </span>
                                    </div>
                                </div>
                               <div className="text-right shrink-0">
                                   <div className={`px-2 py-1 rounded-lg text-[8px] font-medium uppercase tracking-widest border border-white/5 bg-white/5 ${statusColor}`}>
                                       {student.status}
                                   </div>
                               </div>
                           </motion.div>
                       );
                   })
                  }
               </div>
            </motion.div>
          )}

           {activeTab === 'performa' && (
            <motion.div 
              key="performa"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-5"
            >
               <div className="flex flex-col gap-2 pl-1 mb-2">
                   <h2 className="text-xl font-medium uppercase text-white tracking-widest">Performa</h2>
                   <div className="flex items-center justify-between mt-1">
                       <span className="text-[11px] font-medium uppercase tracking-[0.3em] text-white/50">Performance Tracking</span>
                       <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">{filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}</span>
                   </div>
               </div>

                 {/* RE-LOCATED REPORT SUMMARY CARDS - Interactive */}
                <div className="grid grid-cols-4 gap-2 px-1">
                  { (loading || isSyncing) ? 
                     [...Array(4)].map((_, i) => (
                       <div key={i} className="aspect-square bg-white/[0.03] border border-white/10 rounded-[20px] p-4 flex flex-col items-center justify-center opacity-60">
                          <SkeletonItem className="w-8 h-6 mb-2" />
                          <SkeletonItem className="w-10 h-3" />
                       </div>
                     ))
                  : 
                    <>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setReportSort('skor')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${reportSort === 'skor' ? 'bg-emerald-500/20 border-emerald-500/40 ring-1 ring-emerald-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-lg font-medium leading-none ${reportSort === 'skor' ? 'text-emerald-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.stats.map(s => s.kepatuhan), 0)}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.2em] mt-1.5 text-center scale-90 ${reportSort === 'skor' ? 'text-emerald-400' : 'text-white/40'}`}>Score</span>
                        {reportSort === 'skor' && <div className="absolute -bottom-1 w-1 h-1 bg-emerald-400 rounded-full" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setReportSort('hadir')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${reportSort === 'hadir' ? 'bg-emerald-500/20 border-emerald-500/40 ring-1 ring-emerald-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-lg font-medium leading-none ${reportSort === 'hadir' ? 'text-emerald-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.stats.map(s => s.totalHadir), 0)}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.2em] mt-1.5 text-center scale-90 ${reportSort === 'hadir' ? 'text-emerald-400' : 'text-white/40'}`}>Hadir</span>
                        {reportSort === 'hadir' && <div className="absolute -bottom-1 w-1 h-1 bg-emerald-400 rounded-full" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setReportSort('telat')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${reportSort === 'telat' ? 'bg-orange-500/20 border-orange-500/40 ring-1 ring-orange-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-lg font-medium leading-none ${reportSort === 'telat' ? 'text-orange-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.stats.map(s => s.totalTelat), 0)}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.2em] mt-1.5 text-center scale-90 ${reportSort === 'telat' ? 'text-orange-400' : 'text-white/40'}`}>Telat</span>
                        {reportSort === 'telat' && <div className="absolute -bottom-1 w-1 h-1 bg-orange-400 rounded-full" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setReportSort('bolos')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${reportSort === 'bolos' ? 'bg-red-500/20 border-red-500/40 ring-1 ring-red-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-lg font-medium leading-none ${reportSort === 'bolos' ? 'text-red-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.stats.map(s => s.totalAbsen), 0)}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.2em] mt-1.5 text-center scale-90 ${reportSort === 'bolos' ? 'text-red-400' : 'text-white/40'}`}>Libur</span>
                        {reportSort === 'bolos' && <div className="absolute -bottom-1 w-1 h-1 bg-red-400 rounded-full" />}
                      </motion.div>
                    </>
                  }
               </div>

               <div className="space-y-4">
                   { (loading || isSyncing) ? 
                     [...Array(5)].map((_, i) => (
                       <div key={i} className="bg-white/[0.03] p-4 rounded-[24px] border border-white/[0.05] space-y-4">
                          <div className="flex justify-between items-center">
                             <div className="flex items-center gap-3">
                                <SkeletonItem className="w-8 h-8 rounded-lg" />
                                <SkeletonItem className="w-32 h-4" />
                             </div>
                             <SkeletonItem className="w-10 h-6" />
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                             <SkeletonItem className="h-10 rounded-xl" />
                             <SkeletonItem className="h-10 rounded-xl" />
                             <SkeletonItem className="h-10 rounded-xl" />
                          </div>
                          <SkeletonItem className="w-full h-1.5 rounded-full" />
                       </div>
                     ))
                   : 
                    dashboardData.stats.map((stat, idx) => (
                       <motion.div 
                        key={idx}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        onClick={() => setSelectedStat(stat)}
                        className="relative bg-white/[0.03] backdrop-blur-2xl p-4 rounded-[24px] border border-white/[0.05] shadow-2xl active:scale-[0.98] transition-all cursor-pointer after:absolute after:inset-0 after:bg-white/[0.01] after:translate-x-1 after:translate-y-1 after:-z-10 after:rounded-[24px]"
                       >
                           <div className="flex justify-between items-center mb-3">
                               <div className="flex items-center gap-3">
                                   <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center font-mono text-[10px] font-medium text-white/30 border border-white/10">
                                       {idx + 1}
                                   </div>
                                   <div>
                                       <h4 className="text-[13px] font-medium text-white uppercase tracking-tight">{stat.nama}</h4>
                                       <p className="text-[8px] text-white/30 uppercase font-medium tracking-widest mt-0.5">SCORE: {stat.kepatuhan}</p>
                                   </div>
                               </div>
                               <div className="text-right">
                                   <span className={`text-lg font-medium tracking-tighter ${stat.kepatuhan > 80 ? 'text-emerald-400' : stat.kepatuhan > 50 ? 'text-orange-400' : 'text-red-400'}`}>
                                       {stat.kepatuhan}
                                   </span>
                               </div>
                           </div>
                           <div className="grid grid-cols-3 gap-2">
                               <div className="bg-white/5 rounded-xl p-2 text-center border-none">
                                   <p className="text-[7px] text-white/30 uppercase font-medium tracking-widest mb-1">Hadir</p>
                                   <p className="text-xs font-medium text-white">{stat.totalHadir}</p>
                               </div>
                               <div className="bg-white/5 rounded-xl p-2 text-center border-none">
                                   <p className="text-[7px] text-white/30 uppercase font-medium tracking-widest mb-1">Telat</p>
                                   <p className="text-xs font-medium text-white">{stat.totalTelat}</p>
                               </div>
                               <div className="bg-white/5 rounded-xl p-2 text-center border-none">
                                   <p className="text-[7px] text-white/30 uppercase font-medium tracking-widest mb-1">Libur</p>
                                   <p className="text-xs font-medium text-white">{stat.totalAbsen}</p>
                               </div>
                           </div>
                           <div className="w-full h-1.5 bg-white/5 rounded-full mt-3 overflow-hidden">
                               <motion.div 
                                 initial={{ width: 0 }}
                                 animate={{ width: `${stat.kepatuhan}%` }}
                                 className={`h-full rounded-full ${stat.kepatuhan > 80 ? 'bg-emerald-500' : stat.kepatuhan > 50 ? 'bg-orange-500' : 'bg-red-500'}`}
                               />
                           </div>
                       </motion.div>
                   ))}
               </div>
            </motion.div>
          )}
          {activeTab === 'gaji' && (
            <motion.div 
              key="gaji"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-5"
            >
               <div className="flex flex-col gap-2 pl-1 mb-4">
                   <div className="flex items-center justify-between relative">
                       <h2 className="text-xl font-medium uppercase text-white tracking-widest">Gaji</h2>
                       <div className="relative">
                         <button
                           type="button"
                           onClick={() => setShowBulkMenu((prev) => !prev)}
                           className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-[10px] font-medium uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/10 active:scale-95"
                         >
                           <Plus size={13} />
                           <span>Massal</span>
                           <ChevronDown size={12} className={`transition-transform duration-200 ${showBulkMenu ? 'rotate-180' : ''}`} />
                         </button>

                         <AnimatePresence>
                           {showBulkMenu && (
                             <>
                               <div
                                 className="fixed inset-0 z-[105]"
                                 onClick={() => setShowBulkMenu(false)}
                               />
                               <motion.div
                                 initial={{ opacity: 0, y: 6, scale: 0.95 }}
                                 animate={{ opacity: 1, y: 0, scale: 1 }}
                                 exit={{ opacity: 0, y: 6, scale: 0.95 }}
                                 transition={{ duration: 0.15 }}
                                 className="absolute right-0 mt-2 w-52 rounded-2xl bg-zinc-900/95 backdrop-blur-2xl border border-emerald-500/30 shadow-2xl p-1.5 z-[110] flex flex-col gap-1"
                               >
                                 <button
                                   type="button"
                                   onClick={() => {
                                     setShowBulkMenu(false);
                                     const activePeriod = Array.from(filterMonths)[0] || new Date().toISOString().slice(0, 7);
                                     const todayISO = new Date().toISOString().slice(0, 10);
                                     const defaultDate = todayISO.startsWith(activePeriod) ? todayISO : `${activePeriod}-01`;
                                     setBulkKasbonDialog({
                                       show: true,
                                       tanggal: defaultDate,
                                       item: '',
                                       defaultNominal: '150000',
                                       branchFilter: selectedBranches.size === 1 && !selectedBranches.has('Semua') ? Array.from(selectedBranches)[0] : 'All',
                                       searchQuery: '',
                                       selectedMap: {}
                                     });
                                   }}
                                   className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-emerald-500/15 text-white/90 hover:text-emerald-300 transition-all flex items-center justify-between group"
                                 >
                                   <div>
                                     <p className="text-[11px] font-medium uppercase tracking-wider">Kasbon Massal</p>
                                     <p className="text-[9px] text-white/40 group-hover:text-emerald-300/70">Potongan kasbon banyak staf</p>
                                   </div>
                                   <Plus size={13} className="text-emerald-400 shrink-0" />
                                 </button>

                                 <div className="h-px bg-white/10 mx-2" />

                                 <button
                                   type="button"
                                   onClick={() => {
                                     setShowBulkMenu(false);
                                     const activePeriod = Array.from(filterMonths)[0] || new Date().toISOString().slice(0, 7);
                                     const todayISO = new Date().toISOString().slice(0, 10);
                                     const defaultDate = todayISO.startsWith(activePeriod) ? todayISO : `${activePeriod}-01`;
                                     setBulkKomisiTambahanDialog({
                                       show: true,
                                       tanggal: defaultDate,
                                       item: '',
                                       defaultNominal: '50000',
                                       branchFilter: selectedBranches.size === 1 && !selectedBranches.has('Semua') ? Array.from(selectedBranches)[0] : 'All',
                                       searchQuery: '',
                                       selectedMap: {}
                                     });
                                   }}
                                   className="w-full text-left px-3.5 py-2.5 rounded-xl hover:bg-emerald-500/15 text-white/90 hover:text-emerald-300 transition-all flex items-center justify-between group"
                                 >
                                   <div>
                                     <p className="text-[11px] font-medium uppercase tracking-wider">Komisi Tambahan Massal</p>
                                     <p className="text-[9px] text-white/40 group-hover:text-emerald-300/70">Bonus / lembur banyak staf</p>
                                   </div>
                                   <Plus size={13} className="text-emerald-400 shrink-0" />
                                 </button>
                               </motion.div>
                             </>
                           )}
                         </AnimatePresence>
                       </div>
                   </div>
                   
                   <div className="flex items-center justify-between mt-1">
                       <span className="text-[11px] font-medium uppercase tracking-[0.3em] text-white/50">Salary Distribution</span>
                       <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">{filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}</span>
                   </div>
               </div>

                {/* NEW SUMMARY TOTALS FOR GAJI PAGE */}
                <div className="grid grid-cols-2 gap-3 px-1 mb-6">
                    { (loading || isSyncing || loadingSalary) ? 
                      <>
                        <div className="bg-white/[0.03] border border-white/5 rounded-[24px] p-4 flex flex-col items-center">
                           <SkeletonItem className="w-12 h-2 mb-2" />
                           <SkeletonItem className="w-24 h-6" />
                        </div>
                        <div className="bg-white/[0.03] border border-white/5 rounded-[24px] p-4 flex flex-col items-center">
                           <SkeletonItem className="w-16 h-2 mb-2" />
                           <SkeletonItem className="w-24 h-6" />
                        </div>
                      </>
                    : 
                      <>
                        <div className="bg-white/[0.03] backdrop-blur-xl border border-white/5 rounded-[24px] p-4 flex flex-col items-center">
                            <span className="text-[7px] font-medium text-white/40 uppercase tracking-[0.2em] mb-1">Total Gaji</span>
                            <span className="text-lg font-medium text-white italic leading-tight">
                                Rp {dashboardData.gajiStats.reduce((sum, e) => sum + e.gaji_aktual, 0).toLocaleString('id-ID')}
                            </span>
                        </div>
                        <div className="bg-emerald-500/10 backdrop-blur-xl border border-emerald-500/20 rounded-[24px] p-4 flex flex-col items-center">
                            <span className="text-[7px] font-medium text-emerald-400 uppercase tracking-[0.2em] mb-1">Total Sisa Gaji</span>
                            <span className="text-lg font-medium text-emerald-400 italic leading-tight">
                                Rp {dashboardData.gajiStats.reduce((sum, e) => sum + e.sisa_gaji, 0).toLocaleString('id-ID')}
                            </span>
                        </div>
                      </>
                    }
                </div>

                {/* RELOCATED SQUARE SUMMARY CARDS FOR GAJI */}
                <div className="grid grid-cols-4 gap-2 px-1 mb-8">
                  { (loading || isSyncing || loadingSalary) ? 
                     [...Array(4)].map((_, i) => (
                       <div key={i} className="aspect-square bg-white/[0.03] border border-white/10 rounded-[20px] p-4 flex flex-col items-center justify-center opacity-60">
                          <SkeletonItem className="w-10 h-4 mb-2" />
                          <SkeletonItem className="w-12 h-2" />
                       </div>
                     ))
                  : 
                    <>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setGajiSort('total')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${gajiSort === 'total' ? 'bg-emerald-500/20 border-emerald-500/40 ring-1 ring-emerald-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-[12px] font-medium leading-none truncate w-full px-1 text-center ${gajiSort === 'total' ? 'text-emerald-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.gajiStats.map(s => s.gaji_aktual), 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.1em] mt-1.5 text-center scale-90 ${gajiSort === 'total' ? 'text-emerald-400' : 'text-white/40'}`}>Top Gaji</span>
                        {gajiSort === 'total' && <div className="absolute -bottom-1 w-1 h-1 bg-emerald-400 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setGajiSort('komisi')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${gajiSort === 'komisi' ? 'bg-orange-500/20 border-orange-500/40 ring-1 ring-orange-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-[12px] font-medium leading-none truncate w-full px-1 text-center ${gajiSort === 'komisi' ? 'text-orange-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.gajiStats.map(s => s.total_komisi), 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.1em] mt-1.5 text-center scale-90 ${gajiSort === 'komisi' ? 'text-orange-400' : 'text-white/40'}`}>Top Komisi</span>
                        {gajiSort === 'komisi' && <div className="absolute -bottom-1 w-1 h-1 bg-orange-400 rounded-full shadow-[0_0_8px_rgba(251,146,60,0.8)]" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setGajiSort('point')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${gajiSort === 'point' ? 'bg-blue-500/20 border-blue-500/40 ring-1 ring-blue-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-[12px] font-medium leading-none truncate w-full px-1 text-center ${gajiSort === 'point' ? 'text-blue-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.gajiStats.map(s => s.total_point), 0)}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.1em] mt-1.5 text-center scale-90 ${gajiSort === 'point' ? 'text-blue-400' : 'text-white/40'}`}>Top PO</span>
                        {gajiSort === 'point' && <div className="absolute -bottom-1 w-1 h-1 bg-blue-400 rounded-full shadow-[0_0_8px_rgba(96,165,250,0.8)]" />}
                      </motion.div>
                      <motion.div 
                        whileTap={{ scale: 0.95 }}
                        onClick={() => setGajiSort('absen')}
                        className={`aspect-square backdrop-blur-3xl border rounded-[20px] flex flex-col items-center justify-center shadow-2xl relative transition-all cursor-pointer ${gajiSort === 'absen' ? 'bg-emerald-500/20 border-emerald-500/40 ring-1 ring-emerald-500/30' : 'bg-white/[0.03] border-white/10 opacity-60'}`}
                      >
                        <span className={`text-[12px] font-medium leading-none truncate w-full px-1 text-center ${gajiSort === 'absen' ? 'text-emerald-400' : 'text-white'}`}>
                          {Math.max(...dashboardData.gajiStats.map(s => s.bonus_absen), 0).toLocaleString('id-ID', { maximumFractionDigits: 0 })}
                        </span>
                        <span className={`text-[10px] font-medium uppercase tracking-[0.1em] mt-1.5 text-center scale-90 ${gajiSort === 'absen' ? 'text-emerald-400' : 'text-white/40'}`}>Top +Absen</span>
                        {gajiSort === 'absen' && <div className="absolute -bottom-1 w-1 h-1 bg-emerald-400 rounded-full shadow-[0_0_8px_rgba(52,211,153,0.8)]" />}
                      </motion.div>
                    </>
                  }
                </div>
                
                {/* PANEL GRAFIK PERBANDINGAN CABANG (3 MODE SWITCH: TOTAL GABUNGAN | JASA TREATMENT | PENJUALAN PRODUK) */}
                {isOwnerUser && !(loading || isSyncing || loadingSalary) && dashboardData.gajiStats.length > 0 && (() => {
                  const statsList = dashboardData.gajiStats;
                  const bMap = new Map<string, {
                    cabang: string;
                    jumlahKaryawan: number;
                    omsetTotal: number;
                    omsetLayanan: number;
                    omsetProduk: number;
                    gajiTotal: number;
                    gajiTreatment: number;
                    gajiKehadiranNet: number;
                    pointRp: number;
                    komisiLayananPlusTambahan: number;
                    komisiProduk: number;
                    productsSold: number;
                  }>();

                  availableCabang
                    .filter((c) => selectedBranches.has('Semua') || selectedBranches.has(c))
                    .forEach((cab) => {
                      bMap.set(cab, {
                        cabang: cab,
                        jumlahKaryawan: 0,
                        omsetTotal: 0,
                        omsetLayanan: 0,
                        omsetProduk: 0,
                        gajiTotal: 0,
                        gajiTreatment: 0,
                        gajiKehadiranNet: 0,
                        pointRp: 0,
                        komisiLayananPlusTambahan: 0,
                        komisiProduk: 0,
                        productsSold: 0
                      });
                    });

                  statsList.forEach((emp: any) => {
                    const bdMap = emp.branchBreakdown || {};
                    const activeBrs = Object.keys(bdMap).filter((c) =>
                      selectedBranches.has('Semua') || selectedBranches.has(c)
                    );
                    let countedInAny = false;
                    activeBrs.forEach((cab) => {
                      const bd = bdMap[cab];
                      if (!bd || (bd.hadir === 0 && bd.totalOmset === 0 && bd.gajiAktual === 0)) return;
                      if (!bMap.has(cab)) return;
                      const b = bMap.get(cab)!;
                      b.jumlahKaryawan += 1;
                      b.omsetTotal += bd.totalOmset || 0;
                      b.omsetLayanan += bd.omsetLayanan || 0;
                      b.omsetProduk += bd.omsetProduk || 0;
                      b.gajiTotal += bd.gajiAktual || 0;
                      b.gajiTreatment += bd.gajiTreatment || 0;
                      b.gajiKehadiranNet += bd.gajiKehadiranNet || 0;
                      b.pointRp += bd.pointRp || 0;
                      b.komisiLayananPlusTambahan += (bd.komisiLayanan || 0) + (bd.komisiTambahan || 0);
                      b.komisiProduk += bd.komisiProduk || 0;
                      b.productsSold += bd.productsSold || 0;
                      countedInAny = true;
                    });
                    if (!countedInAny) {
                      const fallbackCab = emp.primaryCabang || klutoBranchDirectory.resolveEmpBranch(emp.nama, emp.email);
                      if (fallbackCab && bMap.has(fallbackCab)) {
                        bMap.get(fallbackCab)!.jumlahKaryawan += 1;
                      }
                    }
                  });

                  const branches = Array.from(bMap.values()).map(b => {
                    const activeOmset =
                      omsetChartMode === 'total'
                        ? b.omsetTotal
                        : omsetChartMode === 'treatment'
                        ? b.omsetLayanan
                        : b.omsetProduk;
                    const activeCost =
                      omsetChartMode === 'total'
                        ? b.gajiTotal
                        : omsetChartMode === 'treatment'
                        ? b.gajiTreatment
                        : b.komisiProduk;
                    const rasio = activeOmset > 0 ? (activeCost / activeOmset) * 100 : 0;
                    const margin = activeOmset - activeCost;
                    const mult = activeCost > 0 ? activeOmset / activeCost : 0;
                    return { ...b, activeOmset, activeCost, rasio, margin, mult };
                  }).sort((a, b) => b.activeOmset - a.activeOmset);

                  const maxVal = Math.max(
                    ...branches.map(b => Math.max(b.activeOmset, b.activeCost)),
                    1
                  );

                  const healthyThreshold = omsetChartMode === 'produk' ? 12 : 35;
                  const warnThreshold = omsetChartMode === 'produk' ? 20 : 50;

                  const modeTitle =
                    omsetChartMode === 'total'
                      ? 'Gaji Aktual Total vs Omset Total'
                      : omsetChartMode === 'treatment'
                      ? 'Gaji + Point + Komisi Treatment vs Omset Treatment'
                      : 'Komisi Produk vs Omset Penjualan Produk';

                  const costLabel =
                    omsetChartMode === 'total'
                      ? 'Total Gaji Aktual'
                      : omsetChartMode === 'treatment'
                      ? 'Gaji + Point + Komisi Treatment'
                      : 'Total Komisi Produk';

                  const omsetLabel =
                    omsetChartMode === 'total'
                      ? 'Total Omset (Jasa + Produk)'
                      : omsetChartMode === 'treatment'
                      ? 'Omset Jasa Treatment'
                      : 'Omset Produk Retail';

                  return (
                    <div className="bg-white/[0.03] backdrop-blur-3xl border border-white/10 rounded-[32px] p-5 mb-6 space-y-4 shadow-2xl mx-1">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                            <BarChart3 size={18} />
                          </div>
                          <div>
                            <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                              Grafik Analisa Per Cabang
                            </h3>
                            <p className="text-[10px] text-emerald-300/80 font-medium mt-0.5">
                              {modeTitle} • {filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setActiveTab('omset')}
                          className="self-start sm:self-auto px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-bold uppercase tracking-widest text-emerald-300 transition-all"
                        >
                          Detail Per Karyawan →
                        </button>
                      </div>

                      {/* 3-TAB MODE SWITCHER */}
                      <div className="grid grid-cols-3 gap-1.5 p-1 bg-black/30 rounded-2xl border border-white/5">
                        {[
                          { id: 'total', label: '1. Total Gabungan', sub: 'Gaji Total vs Omset Total' },
                          { id: 'treatment', label: '2. Jasa Treatment', sub: 'Gaji+Point+Komisi vs Jasa' },
                          { id: 'produk', label: '3. Produk Retail', sub: 'Komisi Produk vs Produk' }
                        ].map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setOmsetChartMode(tab.id as any)}
                            className={`py-2.5 px-2 rounded-xl text-center transition-all ${
                              omsetChartMode === tab.id
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-lg'
                                : 'text-white/40 hover:text-white/70'
                            }`}
                          >
                            <span className="text-[10px] font-bold uppercase tracking-wider block leading-tight">
                              {tab.label}
                            </span>
                            <span className="text-[8px] opacity-70 hidden sm:block mt-0.5">
                              {tab.sub}
                            </span>
                          </button>
                        ))}
                      </div>

                      {/* VISUAL COMPARATIVE BAR CHART PER CABANG */}
                      <div className="space-y-4 pt-1">
                        {branches.map((b) => {
                          const omsetPct = Math.min(100, Math.max(3, (b.activeOmset / maxVal) * 100));
                          const costPct = Math.min(100, Math.max(3, (b.activeCost / maxVal) * 100));
                          const gajiBaseShare = b.activeCost > 0 ? (b.gajiKehadiranNet / b.activeCost) * 100 : 100;
                          const pointShare = b.activeCost > 0 ? (b.pointRp / b.activeCost) * 100 : 0;
                          const komisiShare = Math.max(0, 100 - gajiBaseShare - pointShare);

                          return (
                            <div
                              key={b.cabang}
                              className="p-4 rounded-2xl bg-black/25 border border-white/5 space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold uppercase tracking-wider text-white">
                                    Cabang {b.cabang}
                                  </span>
                                  <span className="text-[9px] text-white/40">
                                    ({b.jumlahKaryawan} Staf{omsetChartMode === 'produk' ? ` • ${b.productsSold} Pcs` : ''})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[9px] font-bold border ${
                                      b.activeOmset === 0
                                        ? 'bg-white/5 text-white/40 border-white/10'
                                        : b.rasio <= healthyThreshold
                                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                        : b.rasio <= warnThreshold
                                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                        : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                                    }`}
                                  >
                                    Rasio Beban: {b.activeOmset > 0 ? `${b.rasio.toFixed(1)}%` : '0%'}
                                  </span>
                                  {b.activeCost > 0 && b.activeOmset > 0 && (
                                    <span className="text-[9px] font-mono text-blue-300">
                                      {b.mult.toFixed(2)}x Lipat
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* BAR 1: OMSET */}
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px]">
                                  <span className="text-white/50">{omsetLabel}</span>
                                  <span className="font-mono font-bold text-emerald-400">
                                    Rp {b.activeOmset.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                                    style={{ width: `${b.activeOmset > 0 ? omsetPct : 0}%` }}
                                  />
                                </div>
                              </div>

                              {/* BAR 2: BEBAN GAJI / KOMISI (STACKED BREAKDOWN) */}
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px]">
                                  <span className="text-white/50">{costLabel}</span>
                                  <span className="font-mono font-bold text-white">
                                    Rp {b.activeCost.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden">
                                  {omsetChartMode === 'produk' ? (
                                    <div
                                      className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-500"
                                      style={{ width: `${b.activeCost > 0 ? costPct : 0}%` }}
                                    />
                                  ) : (
                                    <div
                                      className="h-full flex rounded-full overflow-hidden transition-all duration-500"
                                      style={{ width: `${b.activeCost > 0 ? costPct : 0}%` }}
                                    >
                                      <div
                                        className="h-full bg-indigo-400"
                                        style={{ width: `${gajiBaseShare}%` }}
                                        title={`Gaji & Kehadiran: Rp ${b.gajiKehadiranNet.toLocaleString('id-ID')}`}
                                      />
                                      <div
                                        className="h-full bg-sky-400"
                                        style={{ width: `${pointShare}%` }}
                                        title={`Point: Rp ${b.pointRp.toLocaleString('id-ID')}`}
                                      />
                                      <div
                                        className="h-full bg-amber-400"
                                        style={{ width: `${komisiShare}%` }}
                                        title={`Komisi: Rp ${(b.activeCost - b.gajiKehadiranNet - b.pointRp).toLocaleString('id-ID')}`}
                                      />
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* RINCIAN KOMPONEN & SELISIH MARGIN */}
                              <div className="pt-2 border-t border-white/5 flex flex-wrap items-center justify-between gap-2 text-[9px]">
                                {omsetChartMode !== 'produk' ? (
                                  <div className="flex flex-wrap items-center gap-3 text-white/60">
                                    <span className="flex items-center gap-1">
                                      <span className="w-2 h-2 rounded-full bg-indigo-400 inline-block" />
                                      Gaji/Hadir: <b className="text-white">Rp {b.gajiKehadiranNet.toLocaleString('id-ID')}</b>
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <span className="w-2 h-2 rounded-full bg-sky-400 inline-block" />
                                      Point: <b className="text-white">Rp {b.pointRp.toLocaleString('id-ID')}</b>
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                                      Komisi: <b className="text-white">Rp {(omsetChartMode === 'treatment' ? b.komisiLayananPlusTambahan : b.komisiLayananPlusTambahan + b.komisiProduk).toLocaleString('id-ID')}</b>
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-white/60">
                                    Total Produk Terjual: <b className="text-white">{b.productsSold} Pcs</b>
                                  </div>
                                )}
                                <div className="font-mono">
                                  <span className="text-white/40 mr-1">Selisih:</span>
                                  <b className={b.margin >= 0 ? 'text-emerald-300' : 'text-rose-400'}>
                                    {b.margin >= 0 ? '+' : '-'}Rp {Math.abs(b.margin).toLocaleString('id-ID')}
                                  </b>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

               <div className="grid grid-cols-2 gap-3 pb-8 px-1">
                   { (loading || isSyncing || loadingSalary) ? 
                      [...Array(6)].map((_, i) => (
                        <div key={i} className="bg-white/[0.03] p-5 rounded-[28px] border border-white/[0.08] space-y-4">
                           <div className="flex justify-between items-start">
                              <SkeletonItem className="w-24 h-5" />
                              <SkeletonItem className="w-10 h-10 rounded-2xl" />
                           </div>
                           <div className="space-y-2">
                              <SkeletonItem className="w-20 h-2" />
                              <SkeletonItem className="w-32 h-4" />
                           </div>
                           <SkeletonItem className="w-full h-16 rounded-2xl" />
                        </div>
                      ))
                    : 
                     dashboardData.gajiStats
                       .map((emp, idx) => {
                         const isPaid = emp.sisa_gaji <= 0;
                         const empTipe = normalizeTipeGaji(emp.tipe_gaji);
                       return (
                         <motion.div 
                           key={idx}
                           onClick={() => setSelectedSalaryStat(emp)}
                           initial={{ opacity: 0, scale: 0.95 }}
                           animate={{ opacity: 1, scale: 1 }}
                           transition={{ delay: idx * 0.05 }}
                           className="relative bg-white/[0.03] backdrop-blur-3xl p-5 rounded-[28px] border border-white/[0.08] shadow-2xl transition-all cursor-pointer active:scale-[0.98] group overflow-hidden"
                         >
                           <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 blur-2xl -mr-12 -mt-12 group-hover:bg-emerald-500/10 transition-colors" />
                           
                            <div className="relative">
                              <div className="flex justify-between items-start mb-6">
                                <div className="text-left">
                                   <div className="flex flex-col gap-1.5 text-left">
                                      <h4 className="text-[14px] font-medium text-white uppercase tracking-tight leading-tight mb-0.5 break-words">{emp.nama}</h4>
                                      <div className="flex items-center flex-wrap gap-1.5">
                                        <span className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.3em]">{emp.cabang}</span>
                                        {empTipe === 'Flat' && (
                                          <span className="px-1.5 py-0.5 rounded-md bg-sky-500/20 border border-sky-400/30 text-[7.5px] font-semibold text-sky-300 uppercase tracking-wider">
                                            FLAT
                                          </span>
                                        )}
                                        {empTipe === 'Harian' && (
                                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/30 text-[7.5px] font-semibold text-amber-300 uppercase tracking-wider">
                                            HARIAN • {emp.hari_masuk_manual ?? emp.hadir ?? 0} HR
                                          </span>
                                        )}
                                      </div>
                                   </div>
                                </div>
                                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${isPaid ? 'bg-emerald-500 text-zinc-950 scale-110 shadow-lg shadow-emerald-400/20 ring-4 ring-emerald-500/10' : 'bg-white/5 text-white/10 border border-white/5'}`}>
                                  <CheckCircle2 size={18} />
                                </div>
                              </div>

                              <div className="flex flex-col gap-2.5 mb-6 py-4 border-y border-white/[0.05] -mx-5 px-5 bg-white/[0.01]">
                                {empTipe === 'Harian' && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Masuk</span>
                                    <span className="text-[10px] font-medium text-amber-300 leading-none">
                                      {emp.hari_masuk_manual ?? emp.hadir ?? 0} Hr × Rp {(emp.gaji_pokok || 0).toLocaleString('id-ID')}
                                    </span>
                                  </div>
                                )}
                                {isOwnerUser && emp.total_omset > 0 && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Omset</span>
                                    <span className="text-[10px] font-medium text-emerald-300 leading-none">
                                      Rp {emp.total_omset.toLocaleString('id-ID')} ({emp.rasio_gaji_omset.toFixed(1)}%)
                                    </span>
                                  </div>
                                )}
                                {emp.total_komisi > 0 && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Komisi</span>
                                    <span className="text-[10px] font-medium text-orange-400 leading-none">Rp {emp.total_komisi.toLocaleString('id-ID')}</span>
                                  </div>
                                )}
                                {emp.total_point > 0 && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Point</span>
                                    <span className="text-[10px] font-medium text-blue-400 leading-none">{emp.total_point}</span>
                                  </div>
                                )}
                                {emp.bonus_absen > 0 && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Absen</span>
                                    <span className="text-[10px] font-medium text-emerald-400 leading-none">Rp {emp.bonus_absen.toLocaleString('id-ID')}</span>
                                  </div>
                                )}
                                {(emp.total_potongan || 0) > 0 && (
                                  <div className="flex justify-between items-center w-full">
                                    <span className="text-[7.5px] font-medium text-white/30 uppercase tracking-[0.15em] leading-none">Potongan</span>
                                    <span className="text-[10px] font-medium text-rose-400 leading-none">-Rp {(emp.total_potongan || 0).toLocaleString('id-ID')}</span>
                                  </div>
                                )}
                              </div>

                               <div className="flex justify-between items-end mb-6">
                                <span className="text-[8px] font-medium text-white/30 uppercase tracking-[0.3em]">Gaji Total</span>
                                <div className="flex items-baseline gap-1 text-right">
                                   <span className="text-[10px] font-medium text-white/40 uppercase italic">Rp</span>
                                   <span className="text-[15px] font-medium text-white tracking-tighter leading-none italic">
                                     {emp.gaji_aktual.toLocaleString('id-ID')}
                                   </span>
                                </div>
                              </div>

                              <div 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTransferInput({ empEmail: emp.email, month: Array.from(filterMonths)[0] });
                                }}
                                className="bg-black/20 -mx-5 px-5 py-4 space-y-2.5 rounded-b-[24px]"
                              >
                                <div className="flex justify-between items-center cursor-pointer group" onClick={(e) => { e.stopPropagation(); setKasbonDialog({show: true, isEdit: false, data: {email: emp.email, nama: emp.nama, tanggal: new Date().toISOString().slice(0,10), nominal: '', item: ''}}); }}>
                                  <span className="text-[7.5px] font-medium text-white/20 uppercase tracking-[0.2em] flex items-center gap-1 group-hover:text-emerald-400 transition-colors">Kasbon <Plus size={10} /></span>
                                  <span className="text-[11px] font-medium text-red-500">Rp {emp.total_kasbon.toLocaleString('id-ID')}</span>
                                </div>
                                <div className="flex justify-between items-center cursor-pointer group" onClick={(e) => { e.stopPropagation(); setTransferInput({ empEmail: emp.email, month: Array.from(filterMonths)[0] }); }}>
                                  <span className="text-[7.5px] font-medium text-white/20 uppercase tracking-[0.2em] flex items-center gap-1 group-hover:text-emerald-400 transition-colors">Sudah TF <Plus size={10} /></span>
                                  <span className="text-[11px] font-medium text-white/90">Rp {emp.total_transferred.toLocaleString('id-ID')}</span>
                                </div>
                                <div className="h-[2px] bg-white/[0.05] w-full my-1" />
                                <div className="flex justify-between items-center">
                                  <span className="text-[9px] font-medium text-emerald-400 uppercase tracking-[0.4em]">Sisa Gaji</span>
                                  <span className="text-[13px] font-medium text-emerald-400 italic">Rp {emp.sisa_gaji.toLocaleString('id-ID')}</span>
                                </div>
                              </div>
                           </div>
                         </motion.div>
                       );
                     })
                   }
               </div>
            </motion.div>
          )}

          {isOwnerUser && activeTab === 'omset' && (
            <motion.div
              key="omset"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="flex flex-col gap-2 pl-1 mb-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-medium uppercase text-white tracking-widest">Omset vs Gaji</h2>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[11px] font-medium uppercase tracking-[0.3em] text-white/50">Evaluasi Produktivitas & Efisiensi Gaji</span>
                  <span className="text-[10px] font-medium uppercase tracking-widest text-emerald-400">
                    {filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}
                  </span>
                </div>
              </div>

              {/* 3-TAB MODE SWITCHER DI ATAS HALAMAN OMSET VS GAJI */}
              <div className="grid grid-cols-3 gap-2 p-1.5 bg-white/[0.03] backdrop-blur-3xl rounded-[24px] border border-white/10">
                {[
                  {
                    id: 'total',
                    title: '1. Total Gabungan',
                    desc: 'Gaji Total vs Omset Total'
                  },
                  {
                    id: 'treatment',
                    title: '2. Jasa Treatment',
                    desc: 'Gaji + Point + Komisi vs Jasa'
                  },
                  {
                    id: 'produk',
                    title: '3. Produk Retail',
                    desc: 'Komisi Produk vs Omset Produk'
                  }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOmsetChartMode(tab.id as any)}
                    className={`py-3 px-2 rounded-[18px] text-center transition-all ${
                      omsetChartMode === tab.id
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-xl'
                        : 'text-white/40 hover:text-white/70'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider block leading-tight">
                      {tab.title}
                    </span>
                    <span className="text-[8px] opacity-75 block mt-0.5">
                      {tab.desc}
                    </span>
                  </button>
                ))}
              </div>

              {(loading || isSyncing || loadingSalary) ? (
                <div className="space-y-4">
                  <SkeletonItem className="w-full h-44 rounded-[32px]" />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <SkeletonItem className="h-36 rounded-[28px]" />
                    <SkeletonItem className="h-36 rounded-[28px]" />
                    <SkeletonItem className="h-36 rounded-[28px]" />
                  </div>
                </div>
              ) : (() => {
                const statsList = dashboardData.gajiStats;

                const getEmpActiveMetrics = (emp: any) => {
                  const komProd = emp.komisi_produk || 0;
                  const komLayPlusTamb = (emp.komisi_layanan || 0) + (emp.komisi_tambahan || 0);
                  const pointRp = emp.point_rp || 0;
                  const gajiTotal = emp.gaji_aktual || 0;
                  const gajiTreatment =
                    emp.gaji_treatment_all !== undefined
                      ? emp.gaji_treatment_all
                      : Math.max(0, gajiTotal - komProd);
                  const gajiKehadiran =
                    emp.gaji_kehadiran_net !== undefined
                      ? emp.gaji_kehadiran_net
                      : Math.max(0, gajiTreatment - pointRp - komLayPlusTamb);

                  const activeOmset =
                    omsetChartMode === 'total'
                      ? emp.total_omset || 0
                      : omsetChartMode === 'treatment'
                      ? emp.total_omset_layanan || 0
                      : emp.total_omset_produk || 0;

                  const activeCost =
                    omsetChartMode === 'total'
                      ? gajiTotal
                      : omsetChartMode === 'treatment'
                      ? gajiTreatment
                      : komProd;

                  const activeMargin = activeOmset - activeCost;
                  const activeRasio = activeOmset > 0 ? (activeCost / activeOmset) * 100 : 0;
                  const activeMult = activeCost > 0 ? activeOmset / activeCost : 0;

                  return {
                    activeOmset,
                    activeCost,
                    activeMargin,
                    activeRasio,
                    activeMult,
                    gajiKehadiran,
                    pointRp,
                    komLayPlusTamb,
                    komProd
                  };
                };

                const totalOmsetLayanan = statsList.reduce((s, e) => s + (e.total_omset_layanan || 0), 0);
                const totalOmsetProduk = statsList.reduce((s, e) => s + (e.total_omset_produk || 0), 0);
                const totalActiveOmsetAll = statsList.reduce((s, e) => s + getEmpActiveMetrics(e).activeOmset, 0);
                const totalActiveCostAll = statsList.reduce((s, e) => s + getEmpActiveMetrics(e).activeCost, 0);
                const timPenghasilOmset = statsList.filter(e => getEmpActiveMetrics(e).activeOmset > 0);
                const totalCostPenghasilOmset = timPenghasilOmset.reduce((s, e) => s + getEmpActiveMetrics(e).activeCost, 0);

                const marginAll = totalActiveOmsetAll - totalActiveCostAll;
                const rasioAll = totalActiveOmsetAll > 0 ? (totalActiveCostAll / totalActiveOmsetAll) * 100 : 0;
                const rasioTimOmset = totalActiveOmsetAll > 0 ? (totalCostPenghasilOmset / totalActiveOmsetAll) * 100 : 0;
                const multiplierAll = totalActiveCostAll > 0 ? totalActiveOmsetAll / totalActiveCostAll : 0;

                const healthyThreshold = omsetChartMode === 'produk' ? 12 : 35;
                const warnThreshold = omsetChartMode === 'produk' ? 20 : 50;

                const omsetLabelTitle =
                  omsetChartMode === 'total'
                    ? 'Total Omset (Jasa + Produk)'
                    : omsetChartMode === 'treatment'
                    ? 'Omset Jasa Treatment'
                    : 'Omset Produk Retail';

                const costLabelTitle =
                  omsetChartMode === 'total'
                    ? 'Total Gaji Aktual'
                    : omsetChartMode === 'treatment'
                    ? 'Gaji + Point + Komisi Treatment'
                    : 'Total Komisi Produk';

                // Branch aggregation
                const branchMap = new Map<string, {
                  cabang: string;
                  jumlahKaryawan: number;
                  jumlahPenghasilOmset: number;
                  omsetLayanan: number;
                  omsetProduk: number;
                  totalOmset: number;
                  totalGaji: number;
                  activeOmset: number;
                  activeCost: number;
                  gajiKehadiranNet: number;
                  pointRp: number;
                  komisiLayananPlusTambahan: number;
                  komisiProduk: number;
                  productsSold: number;
                }>();

                availableCabang
                  .filter((c) => selectedBranches.has('Semua') || selectedBranches.has(c))
                  .forEach((cab) => {
                    branchMap.set(cab, {
                      cabang: cab,
                      jumlahKaryawan: 0,
                      jumlahPenghasilOmset: 0,
                      omsetLayanan: 0,
                      omsetProduk: 0,
                      totalOmset: 0,
                      totalGaji: 0,
                      activeOmset: 0,
                      activeCost: 0,
                      gajiKehadiranNet: 0,
                      pointRp: 0,
                      komisiLayananPlusTambahan: 0,
                      komisiProduk: 0,
                      productsSold: 0
                    });
                  });

                statsList.forEach((emp: any) => {
                  const bdMap = emp.branchBreakdown || {};
                  const activeBrs = Object.keys(bdMap).filter((c) =>
                    selectedBranches.has('Semua') || selectedBranches.has(c)
                  );
                  let countedInAny = false;
                  activeBrs.forEach((cab) => {
                    const bd = bdMap[cab];
                    if (!bd || (bd.hadir === 0 && bd.totalOmset === 0 && bd.gajiAktual === 0)) return;
                    if (!branchMap.has(cab)) return;
                    const b = branchMap.get(cab)!;
                    const bdActiveOmset =
                      omsetChartMode === 'total'
                        ? bd.totalOmset || 0
                        : omsetChartMode === 'treatment'
                        ? bd.omsetLayanan || 0
                        : bd.omsetProduk || 0;
                    const bdActiveCost =
                      omsetChartMode === 'total'
                        ? bd.gajiAktual || 0
                        : omsetChartMode === 'treatment'
                        ? bd.gajiTreatment || 0
                        : bd.komisiProduk || 0;

                    b.jumlahKaryawan += 1;
                    if (bdActiveOmset > 0) b.jumlahPenghasilOmset += 1;
                    b.omsetLayanan += bd.omsetLayanan || 0;
                    b.omsetProduk += bd.omsetProduk || 0;
                    b.totalOmset += bd.totalOmset || 0;
                    b.totalGaji += bd.gajiAktual || 0;
                    b.activeOmset += bdActiveOmset;
                    b.activeCost += bdActiveCost;
                    b.gajiKehadiranNet += bd.gajiKehadiranNet || 0;
                    b.pointRp += bd.pointRp || 0;
                    b.komisiLayananPlusTambahan += (bd.komisiLayanan || 0) + (bd.komisiTambahan || 0);
                    b.komisiProduk += bd.komisiProduk || 0;
                    b.productsSold += bd.productsSold || 0;
                    countedInAny = true;
                  });
                  if (!countedInAny) {
                    const fallbackCab = emp.primaryCabang || klutoBranchDirectory.resolveEmpBranch(emp.nama, emp.email);
                    if (fallbackCab && branchMap.has(fallbackCab)) {
                      branchMap.get(fallbackCab)!.jumlahKaryawan += 1;
                    }
                  }
                });

                const branchStats = Array.from(branchMap.values()).map(b => ({
                  ...b,
                  margin: b.activeOmset - b.activeCost,
                  rasio: b.activeOmset > 0 ? (b.activeCost / b.activeOmset) * 100 : 0,
                  multiplier: b.activeCost > 0 ? b.activeOmset / b.activeCost : 0
                })).sort((a, b) => b.activeOmset - a.activeOmset);

                const maxBranchVal = Math.max(
                  ...branchStats.map(b => Math.max(b.activeOmset, b.activeCost)),
                  1
                );

                const sortedEmployees = [...statsList].sort((a, b) => {
                  const mA = getEmpActiveMetrics(a);
                  const mB = getEmpActiveMetrics(b);
                  if (omsetSort === 'omset_tinggi') return mB.activeOmset - mA.activeOmset;
                  if (omsetSort === 'efisien') {
                    if (mA.activeOmset > 0 && mB.activeOmset === 0) return -1;
                    if (mA.activeOmset === 0 && mB.activeOmset > 0) return 1;
                    if (mA.activeOmset > 0 && mB.activeOmset > 0) {
                      return mA.activeRasio - mB.activeRasio;
                    }
                    return mA.activeCost - mB.activeCost;
                  }
                  if (omsetSort === 'beban_tinggi') {
                    return mA.activeMargin - mB.activeMargin;
                  }
                  if (omsetSort === 'gaji_tinggi') return mB.activeCost - mA.activeCost;
                  return mB.activeOmset - mA.activeOmset;
                });

                return (
                  <>
                    {/* 1. RINGKASAN KESELURUHAN */}
                    <div className="bg-white/[0.03] backdrop-blur-3xl border border-white/10 rounded-[36px] p-6 shadow-2xl space-y-5 relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/10 blur-3xl -mr-20 -mt-20 pointer-events-none" />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                            <BarChart3 size={18} />
                          </div>
                          <div>
                            <h3 className="text-xs font-medium uppercase tracking-[0.2em] text-white">
                              Ringkasan ({omsetChartMode === 'total' ? 'Total Gabungan' : omsetChartMode === 'treatment' ? 'Khusus Jasa Treatment' : 'Khusus Produk Retail'})
                            </h3>
                            <p className="text-[9px] text-white/40 uppercase tracking-widest mt-0.5">
                              {statsList.length} Karyawan ({timPenghasilOmset.length} Penghasil Omset)
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className={`px-3 py-1 rounded-full text-[10px] font-medium uppercase tracking-wider border ${
                            rasioAll <= healthyThreshold
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : rasioAll <= warnThreshold
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-red-500/15 text-red-400 border-red-500/30'
                          }`}>
                            Rasio Beban: {rasioAll.toFixed(1)}%
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                          <span className="text-[8px] font-medium text-white/40 uppercase tracking-widest block mb-1">{omsetLabelTitle}</span>
                          <span className="text-base sm:text-lg font-medium text-emerald-400 italic block">
                            Rp {totalActiveOmsetAll.toLocaleString('id-ID')}
                          </span>
                          <span className="text-[8px] text-white/30 block mt-1">
                            Treatment: Rp {totalOmsetLayanan.toLocaleString('id-ID')} | Produk: Rp {totalOmsetProduk.toLocaleString('id-ID')}
                          </span>
                        </div>

                        <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                          <span className="text-[8px] font-medium text-white/40 uppercase tracking-widest block mb-1">{costLabelTitle}</span>
                          <span className="text-base sm:text-lg font-medium text-white italic block">
                            Rp {totalActiveCostAll.toLocaleString('id-ID')}
                          </span>
                          <span className="text-[8px] text-white/30 block mt-1">
                            Tim Produksi: Rp {totalCostPenghasilOmset.toLocaleString('id-ID')} ({rasioTimOmset.toFixed(1)}%)
                          </span>
                        </div>

                        <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                          <span className="text-[8px] font-medium text-white/40 uppercase tracking-widest block mb-1">Selisih (Omset - Beban)</span>
                          <span className={`text-base sm:text-lg font-medium italic block ${marginAll >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                            {marginAll >= 0 ? '+' : '-'}Rp {Math.abs(marginAll).toLocaleString('id-ID')}
                          </span>
                          <span className="text-[8px] text-white/30 block mt-1">
                            Margin Kontribusi Bersih
                          </span>
                        </div>

                        <div className="bg-white/[0.03] border border-white/5 rounded-2xl p-4">
                          <span className="text-[8px] font-medium text-white/40 uppercase tracking-widest block mb-1">Produktifitas (ROI)</span>
                          <span className="text-base sm:text-lg font-medium text-blue-400 italic block">
                            {multiplierAll.toFixed(2)}x Lipat
                          </span>
                          <span className="text-[8px] text-white/30 block mt-1">
                            Rasio Beban: {rasioAll.toFixed(1)}% dari Omset
                          </span>
                        </div>
                      </div>

                      {/* Visual Bar Gaji vs Omset */}
                      <div className="space-y-1.5 pt-1">
                        <div className="flex justify-between text-[9px] uppercase tracking-widest text-white/50">
                          <span>Porsi Beban ({rasioAll.toFixed(1)}%)</span>
                          <span>Margin Omset ({Math.max(0, 100 - rasioAll).toFixed(1)}%)</span>
                        </div>
                        <div className="w-full h-2.5 bg-emerald-500/20 rounded-full overflow-hidden flex">
                          <div
                            className={`h-full transition-all duration-500 ${rasioAll <= healthyThreshold ? 'bg-emerald-400' : rasioAll <= warnThreshold ? 'bg-amber-400' : 'bg-red-400'}`}
                            style={{ width: `${Math.min(100, Math.max(2, rasioAll))}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* 2. GRAFIK & PERBANDINGAN PER CABANG */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between px-2">
                        <div className="flex items-center gap-2">
                          <Building2 size={14} className="text-emerald-400" />
                          <h3 className="text-xs font-medium uppercase tracking-[0.2em] text-white">Grafik Perbandingan Per Cabang</h3>
                        </div>
                        <span className="text-[9px] text-white/40 uppercase tracking-widest">Klik kartu cabang untuk filter</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {branchStats.map((b, idx) => {
                          const isOnlyThisBranch = selectedBranches.size === 1 && selectedBranches.has(b.cabang);
                          const omsetPct = Math.min(100, Math.max(3, (b.activeOmset / maxBranchVal) * 100));
                          const costPct = Math.min(100, Math.max(3, (b.activeCost / maxBranchVal) * 100));
                          const gajiBaseShare = b.activeCost > 0 ? (b.gajiKehadiranNet / b.activeCost) * 100 : 100;
                          const pointShare = b.activeCost > 0 ? (b.pointRp / b.activeCost) * 100 : 0;
                          const komisiShare = Math.max(0, 100 - gajiBaseShare - pointShare);

                          return (
                            <motion.div
                              key={b.cabang}
                              whileTap={{ scale: 0.98 }}
                              onClick={() => {
                                if (isOnlyThisBranch) {
                                  setSelectedBranches(new Set(['Semua', ...availableCabang]));
                                } else {
                                  setSelectedBranches(new Set([b.cabang]));
                                }
                              }}
                              className={`bg-white/[0.03] backdrop-blur-2xl border rounded-[28px] p-5 shadow-xl cursor-pointer transition-all space-y-4 ${
                                isOnlyThisBranch ? 'border-emerald-400/50 ring-1 ring-emerald-400/30 bg-emerald-500/[0.05]' : 'border-white/10 hover:border-white/20'
                              }`}
                            >
                              <div className="flex justify-between items-start">
                                <div>
                                  <span className="text-[9px] text-white/30 uppercase tracking-widest">Cabang #{idx + 1}</span>
                                  <h4 className="text-sm font-medium text-white uppercase tracking-wider mt-0.5">{b.cabang}</h4>
                                  <p className="text-[9px] text-white/40 mt-0.5">
                                    {b.jumlahKaryawan} Karyawan{omsetChartMode === 'produk' ? ` • ${b.productsSold} Pcs Produk` : ''}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <span className={`px-2.5 py-1 rounded-full text-[9px] font-medium border ${
                                    b.activeOmset === 0
                                      ? 'bg-white/5 text-white/40 border-white/10'
                                      : b.rasio <= healthyThreshold
                                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                      : b.rasio <= warnThreshold
                                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                      : 'bg-red-500/15 text-red-400 border-red-500/30'
                                  }`}>
                                    {b.activeOmset > 0 ? `${b.rasio.toFixed(1)}% Beban` : 'Non-Omset'}
                                  </span>
                                  {b.activeOmset > 0 && b.activeCost > 0 && (
                                    <p className="text-[9px] text-blue-400 font-mono mt-1">{b.multiplier.toFixed(2)}x Lipat</p>
                                  )}
                                </div>
                              </div>

                              {/* VISUAL BAR COMPARISON OMSET VS BEBAN */}
                              <div className="space-y-2.5 pt-2 border-t border-white/5">
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="text-[10px] text-white/50">{omsetLabelTitle}</span>
                                    <span className="font-mono font-medium text-emerald-400">Rp {b.activeOmset.toLocaleString('id-ID')}</span>
                                  </div>
                                  <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                                      style={{ width: `${b.activeOmset > 0 ? omsetPct : 0}%` }}
                                    />
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="text-[10px] text-white/50">{costLabelTitle}</span>
                                    <span className="font-mono font-medium text-white">Rp {b.activeCost.toLocaleString('id-ID')}</span>
                                  </div>
                                  <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden">
                                    {omsetChartMode === 'produk' ? (
                                      <div
                                        className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full transition-all duration-500"
                                        style={{ width: `${b.activeCost > 0 ? costPct : 0}%` }}
                                      />
                                    ) : (
                                      <div
                                        className="h-full flex rounded-full overflow-hidden transition-all duration-500"
                                        style={{ width: `${b.activeCost > 0 ? costPct : 0}%` }}
                                      >
                                        <div className="h-full bg-indigo-400" style={{ width: `${gajiBaseShare}%` }} />
                                        <div className="h-full bg-sky-400" style={{ width: `${pointShare}%` }} />
                                        <div className="h-full bg-amber-400" style={{ width: `${komisiShare}%` }} />
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {omsetChartMode !== 'produk' && (
                                  <div className="flex flex-wrap items-center gap-2.5 text-[8.5px] text-white/50 pt-0.5">
                                    <span className="flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 inline-block" />
                                      Gaji/Hadir: Rp {b.gajiKehadiranNet.toLocaleString('id-ID')}
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400 inline-block" />
                                      Point: Rp {b.pointRp.toLocaleString('id-ID')}
                                    </span>
                                    <span className="flex items-center gap-1">
                                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" />
                                      Komisi: Rp {(omsetChartMode === 'treatment' ? b.komisiLayananPlusTambahan : b.komisiLayananPlusTambahan + b.komisiProduk).toLocaleString('id-ID')}
                                    </span>
                                  </div>
                                )}

                                <div className="flex justify-between items-center pt-1.5 border-t border-white/5 text-xs">
                                  <span className="text-[10px] text-white/40 uppercase tracking-wider">Selisih Bersih</span>
                                  <span className={`font-mono font-medium ${b.margin >= 0 ? 'text-emerald-300' : 'text-red-400'}`}>
                                    {b.margin >= 0 ? '+' : '-'}Rp {Math.abs(b.margin).toLocaleString('id-ID')}
                                  </span>
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. PERBANDINGAN PER KARYAWAN */}
                    <div className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2">
                        <div className="flex items-center gap-2">
                          <Users size={14} className="text-emerald-400" />
                          <h3 className="text-xs font-medium uppercase tracking-[0.2em] text-white">Perbandingan Per Karyawan</h3>
                        </div>

                        {/* Sort Selector */}
                        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                          {[
                            { id: 'omset_tinggi', label: 'Top Omset' },
                            { id: 'efisien', label: 'Paling Efisien (%)' },
                            { id: 'beban_tinggi', label: 'Beban Tertinggi' },
                            { id: 'gaji_tinggi', label: 'Top Beban/Gaji' }
                          ].map(opt => (
                            <button
                              key={opt.id}
                              onClick={() => setOmsetSort(opt.id as any)}
                              className={`px-3.5 py-2 rounded-xl text-[9px] font-medium uppercase tracking-widest whitespace-nowrap border transition-all ${
                                omsetSort === opt.id
                                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                                  : 'bg-white/5 text-white/40 border-white/5 hover:text-white'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-8">
                        {sortedEmployees.map((emp, idx) => {
                          const m = getEmpActiveMetrics(emp);
                          const hasOmset = m.activeOmset > 0;
                          const rasio = m.activeRasio;
                          const mult = m.activeMult;
                          const margin = m.activeMargin;

                          return (
                            <motion.div
                              key={emp.email + '_' + idx}
                              onClick={() => setSelectedSalaryStat(emp)}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                              className="bg-white/[0.03] backdrop-blur-3xl p-5 rounded-[28px] border border-white/[0.08] shadow-2xl cursor-pointer active:scale-[0.98] transition-all hover:border-white/20 space-y-4"
                            >
                              <div className="flex justify-between items-start gap-2">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-mono text-[10px] text-white/40 shrink-0">
                                    {idx + 1}
                                  </div>
                                  <div className="min-w-0">
                                    <h4 className="text-[13px] font-medium text-white uppercase tracking-tight truncate">{emp.nama}</h4>
                                    <p className="text-[8px] text-emerald-400 uppercase tracking-[0.25em] mt-0.5 truncate">
                                      {emp.cabang} • {emp.jabatan || emp.divisi}
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  {hasOmset ? (
                                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-medium border ${
                                      rasio <= healthyThreshold
                                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                        : rasio <= warnThreshold
                                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                                        : 'bg-red-500/15 text-red-400 border-red-500/30'
                                    }`}>
                                      Beban {rasio.toFixed(1)}% Omset
                                    </span>
                                  ) : (
                                    <span className="px-2.5 py-1 rounded-full text-[8px] font-medium bg-white/5 text-white/30 border border-white/10 uppercase tracking-widest">
                                      Non-Omset / Rp 0
                                    </span>
                                  )}
                                  {hasOmset && m.activeCost > 0 && (
                                    <p className="text-[9px] text-blue-400 font-mono mt-1">{mult.toFixed(2)}x Lipat</p>
                                  )}
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-2 bg-black/20 p-3 rounded-2xl border border-white/[0.04]">
                                <div>
                                  <span className="text-[7.5px] text-white/30 uppercase tracking-wider block">
                                    {omsetChartMode === 'total' ? 'Total Omset' : omsetChartMode === 'treatment' ? 'Omset Jasa' : 'Omset Produk'}
                                  </span>
                                  <span className="text-xs font-mono font-medium text-emerald-400 block mt-0.5">
                                    Rp {m.activeOmset.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[7.5px] text-white/30 uppercase tracking-wider block">
                                    {omsetChartMode === 'total' ? 'Gaji Aktual' : omsetChartMode === 'treatment' ? 'Beban Jasa' : 'Komisi Produk'}
                                  </span>
                                  <span className="text-xs font-mono font-medium text-white block mt-0.5">
                                    Rp {m.activeCost.toLocaleString('id-ID')}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <span className="text-[7.5px] text-white/30 uppercase tracking-wider block">Kontribusi</span>
                                  <span className={`text-xs font-mono font-medium block mt-0.5 ${margin >= 0 ? 'text-emerald-300' : 'text-red-400'}`}>
                                    {margin >= 0 ? '+' : '-'}Rp {Math.abs(margin).toLocaleString('id-ID')}
                                  </span>
                                </div>
                              </div>

                              {omsetChartMode !== 'produk' ? (
                                <div className="flex flex-wrap justify-between items-center text-[8.5px] text-white/40 px-1 gap-2">
                                  <span>Gaji/Hadir: Rp {m.gajiKehadiran.toLocaleString('id-ID')}</span>
                                  <span>Point: Rp {m.pointRp.toLocaleString('id-ID')}</span>
                                  <span>Komisi: Rp {(omsetChartMode === 'treatment' ? m.komLayPlusTamb : m.komLayPlusTamb + m.komProd).toLocaleString('id-ID')}</span>
                                </div>
                              ) : (
                                <div className="flex justify-between items-center text-[8.5px] text-white/40 px-1">
                                  <span>Produk Terjual: {emp.total_products_sold || 0} Pcs</span>
                                  <span>Komisi Produk: Rp {m.komProd.toLocaleString('id-ID')}</span>
                                </div>
                              )}

                              {/* Progress Bar Comparison */}
                              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    !hasOmset
                                      ? 'bg-white/20'
                                      : rasio <= healthyThreshold
                                      ? 'bg-emerald-400'
                                      : rasio <= warnThreshold
                                      ? 'bg-amber-400'
                                      : 'bg-red-400'
                                  }`}
                                  style={{ width: `${hasOmset ? Math.min(100, Math.max(5, 100 - rasio)) : 10}%` }}
                                />
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          )}

          {activeTab === 'karyawan' && (
            <motion.div
              key="karyawan"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-5 px-1"
            >
              {/* HEADER & RINGKASAN */}
              <div className="bg-white/[0.03] backdrop-blur-3xl border border-white/10 rounded-[32px] p-5 shadow-2xl space-y-4">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h2 className="text-lg font-medium text-white uppercase tracking-tight">Daftar Karyawan</h2>
                    <p className="text-[10px] text-white/45 uppercase tracking-[0.2em]">
                      Kelola Tim Reguler, Non-App (Flat / Harian) & Struktur Gaji
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAddEmployeeForm((prev) => ({
                          ...prev,
                          cabang: prev.cabang || availableCabang[0] || 'Pagebangan',
                          bulan_berlaku: new Date().toLocaleDateString('en-CA').slice(0, 7)
                        }));
                        setShowAddEmployeeModal(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold uppercase tracking-widest flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <UserPlus size={12} className="text-emerald-300" />
                      <span>Tambah</span>
                    </button>
                    <button
                      onClick={forceRefreshAllSalaryAndHistory}
                      className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75 text-[10px] font-medium uppercase tracking-widest flex items-center gap-1.5 transition-all"
                    >
                      <RefreshCw size={12} className={loading || isSyncing ? 'animate-spin text-emerald-400' : ''} />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {/* SUMMARY METRICS */}
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEmpStatusFilter('Aktif')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      empStatusFilter === 'Aktif'
                        ? 'bg-emerald-500/15 border-emerald-400/40'
                        : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <p className="text-[9px] uppercase tracking-widest text-emerald-300/80">Aktif</p>
                    <p className="text-2xl font-medium text-white mt-0.5">{directorySummary.aktif}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmpStatusFilter('Tidak Aktif')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      empStatusFilter === 'Tidak Aktif'
                        ? 'bg-rose-500/15 border-rose-400/40'
                        : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <p className="text-[9px] uppercase tracking-widest text-rose-300/80">Non-Aktif</p>
                    <p className="text-2xl font-medium text-white mt-0.5">{directorySummary.tidakAktif}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmpStatusFilter('Semua')}
                    className={`p-3.5 rounded-2xl border text-left transition-all ${
                      empStatusFilter === 'Semua'
                        ? 'bg-white/15 border-white/30'
                        : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05]'
                    }`}
                  >
                    <p className="text-[9px] uppercase tracking-widest text-white/50">Total Tim</p>
                    <p className="text-2xl font-medium text-white mt-0.5">{directorySummary.total}</p>
                  </button>
                </div>

                {/* FILTER CABANG & PENCARIAN */}
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {['Semua', ...availableCabang].map((br) => (
                      <button
                        key={br}
                        type="button"
                        onClick={() => setEmpBranchFilter(br)}
                        className={`px-3.5 py-2 rounded-xl text-[10px] font-medium uppercase tracking-widest whitespace-nowrap border transition-all ${
                          empBranchFilter === br
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                            : 'bg-white/[0.03] text-white/50 border-white/10 hover:text-white/80'
                        }`}
                      >
                        {br}
                      </button>
                    ))}
                  </div>

                  <div className="relative">
                    <Search size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-400/70" />
                    <input
                      type="text"
                      value={empSearchTerm}
                      onChange={(e) => setEmpSearchTerm(e.target.value)}
                      placeholder="Cari nama, email, jabatan, atau ID Kluto..."
                      className="w-full pl-11 pr-10 py-3 rounded-2xl bg-black/30 border border-white/10 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-emerald-400/50"
                    />
                    {empSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setEmpSearchTerm('')}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* DAFTAR KARTU KARYAWAN */}
              {filteredDirectoryEmployees.length === 0 ? (
                <div className="bg-white/[0.03] border border-white/10 rounded-[28px] p-10 text-center space-y-2">
                  <Users size={28} className="text-white/25 mx-auto" />
                  <p className="text-xs text-white/60">Tidak ada karyawan yang sesuai filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredDirectoryEmployees.map((emp, idx) => {
                    const empName = emp.Nama || emp.nama || '';
                    const empEmail = emp.email || emp.Email || '';
                    const isInactive = isEmpStatusInactive(emp);
                    const empTipeGaji = getEmpTipeGaji(emp);
                    const isNonApp = empTipeGaji !== 'Reguler';
                    const outDateStr = getEmpOutDateStr(emp);
                    const resolvedBranch = emp.Cabang || emp.cabang || klutoBranchDirectory.resolveEmpBranch(emp) || '-';
                    const nowYM = new Date().toLocaleDateString('en-CA').slice(0, 7);
                    const empHist = getEmployeeMasterGajiHistory({ nama: empName, email: empEmail });
                    const effMaster = empHist.find((h) => h.bulan_berlaku <= nowYM) || empHist[0] || null;
                    const salFallback = !effMaster
                      ? salaryDetails.find((s: any) => {
                          const sE = String(s.email || s.Email || '').toLowerCase().trim();
                          const sN = String(s.nama || s.Nama || '').toLowerCase().trim();
                          return (empEmail && sE === empEmail.toLowerCase().trim()) || (empName && sN === empName.toLowerCase().trim());
                        })
                      : null;

                    const dispGP = effMaster ? effMaster.gaji_pokok : Number(salFallback?.gaji_pokok ?? emp.gaji_akhir ?? 0);
                    const dispUM = effMaster ? effMaster.uang_makan : Number(salFallback?.uang_makan ?? 0);
                    const dispBD = effMaster ? effMaster.bonus_disiplin : Number(salFallback?.bonus_disiplin ?? 0);
                    const dispTO = effMaster ? effMaster.target_omset : Number(salFallback?.target_omset ?? 0);
                    const effSince = effMaster?.bulan_berlaku || salFallback?.effective_salary_since || '';

                    return (
                      <div
                        key={`${empEmail || empName}_${idx}`}
                        className={`rounded-[28px] p-5 border backdrop-blur-2xl shadow-xl space-y-4 transition-all ${
                          isInactive
                            ? 'bg-rose-950/20 border-rose-500/25 opacity-90'
                            : 'bg-white/[0.04] border-white/10 hover:border-emerald-400/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-sm font-semibold text-white truncate">{empName}</h3>
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider border ${
                                  isInactive
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-400/35'
                                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                                }`}
                              >
                                {isInactive ? <UserX size={10} /> : <UserCheck size={10} />}
                                {isInactive ? 'Tidak Aktif' : 'Aktif'}
                              </span>
                              {empTipeGaji === 'Flat' && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-400/35">
                                  Bulanan Flat • Non-App
                                </span>
                              )}
                              {empTipeGaji === 'Harian' && (
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-400/35">
                                  Harian • Non-App
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-white/45 truncate mt-0.5">
                              {isNonApp ? 'Tanpa Akses Login Aplikasi' : (empEmail || 'Tanpa email')}
                            </p>
                            <div className="flex items-center gap-2 flex-wrap mt-2 text-[10px] text-white/70">
                              <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10">
                                {emp.Jabatan || emp.jabatan || emp.Divisi || '-'}
                              </span>
                              <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 flex items-center gap-1">
                                <Building2 size={10} className="text-emerald-400" />
                                {resolvedBranch}
                              </span>
                              {emp.JamKhusus && !isNonApp && (
                                <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-400/25 text-amber-200 flex items-center gap-1">
                                  <Clock size={10} />
                                  {emp.JamKhusus}
                                </span>
                              )}
                              {emp.id_pegawai && (
                                <span className="px-2 py-0.5 rounded-lg bg-white/5 border border-white/10 text-white/55">
                                  ID: {emp.id_pegawai}
                                </span>
                              )}
                            </div>
                            {isInactive && outDateStr && (
                              <p className="text-[10px] text-rose-300/80 mt-1.5">
                                Non-aktif sejak: <span className="font-semibold">{outDateStr}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        {/* STRUKTUR GAJI AKTIF */}
                        <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[9px] uppercase tracking-widest text-white/45">
                              Struktur Gaji Saat Ini
                            </span>
                            <span className="text-[9px] uppercase tracking-wider text-emerald-300/90 font-medium">
                              {effSince ? `Berlaku mulai ${getMonthLabel(effSince)}` : 'Belum diatur'}
                            </span>
                          </div>
                          {isNonApp ? (
                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">
                                  {empTipeGaji === 'Harian' ? 'Upah Harian / Hr' : 'Gaji Bulanan Flat'}
                                </p>
                                <p className="text-white font-medium mt-0.5">Rp {dispGP.toLocaleString('id-ID')}</p>
                              </div>
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">
                                  {empTipeGaji === 'Harian' ? 'Uang Makan / Hr' : 'Sistem Absensi'}
                                </p>
                                <p className="text-white font-medium mt-0.5">
                                  {empTipeGaji === 'Harian'
                                    ? (dispUM > 0 ? `Rp ${dispUM.toLocaleString('id-ID')}` : 'Tanpa Uang Makan')
                                    : 'Otomatis Full / Bln'}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="grid grid-cols-2 gap-2 text-[11px]">
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">Gaji Pokok</p>
                                <p className="text-white font-medium mt-0.5">Rp {dispGP.toLocaleString('id-ID')}</p>
                              </div>
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">Uang Makan / Hr</p>
                                <p className="text-white font-medium mt-0.5">Rp {dispUM.toLocaleString('id-ID')}</p>
                              </div>
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">Bonus Disiplin / Hr</p>
                                <p className="text-white font-medium mt-0.5">Rp {dispBD.toLocaleString('id-ID')}</p>
                              </div>
                              <div className="bg-white/[0.03] rounded-xl px-2.5 py-2 border border-white/5">
                                <p className="text-[9px] text-white/40 uppercase">Target Omset</p>
                                <p className="text-white font-medium mt-0.5">
                                  {dispTO > 0 ? `Rp ${dispTO.toLocaleString('id-ID')}` : 'Tanpa Target'}
                                </p>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* TOMBOL AKSI */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEditEmployeeModal(emp)}
                            className="py-2.5 px-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-white text-[10px] font-medium uppercase tracking-widest flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                          >
                            <SlidersHorizontal size={12} className="text-emerald-300" />
                            <span>Profil & Status</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openSalaryMasterModal(emp)}
                            className="py-2.5 px-3 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/35 text-emerald-200 text-[10px] font-medium uppercase tracking-widest flex items-center justify-center gap-1.5 active:scale-95 transition-all"
                          >
                            <Wallet size={12} className="text-emerald-300" />
                            <span>Atur Gaji</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}
      </div>

      <AnimatePresence>
        {selectedStat && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-end justify-center px-4 pb-0"
            onClick={() => setSelectedStat(null)}
          >
              <motion.div 
               initial={{ y: "100%" }}
               animate={{ y: 0 }}
               exit={{ y: "100%" }}
               transition={{ type: 'spring', damping: 30, stiffness: 350 }}
               className="w-full max-w-sm md:max-w-md bg-white/[0.03] backdrop-blur-3xl border border-white/5 rounded-t-[48px] max-h-[95vh] flex flex-col overflow-hidden shadow-2xl"
               onClick={e => e.stopPropagation()}
             >
                {/* Scrollable Area */}
                <div
                  className="flex-1 overflow-y-auto no-scrollbar overscroll-contain touch-pan-y relative pt-0"
                  style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                >
                    {/* Visual indicator for drag */}
                    <div className="shrink-0 pt-6 pb-2 sticky top-0 z-[70] flex justify-center items-center pointer-events-none">
                        <div className="w-12 h-1.5 bg-white/10 rounded-full opacity-40 backdrop-blur-md" />
                    </div>

                    {/* Header Section */}
                    <div className="px-6 pt-2 pb-6">
                        <div className="p-8 relative overflow-hidden bg-white/[0.03] rounded-[32px] border border-white/5">
                            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl -mr-16 -mt-16" />
                            <div className="flex flex-wrap justify-between items-start gap-y-4 relative z-10">
                                <div className="max-w-[70%]">
                                    <h2 className="text-2xl sm:text-3xl font-light text-white tracking-tighter uppercase leading-none break-words">
                                        {selectedStat.nama}
                                    </h2>
                                    <p className="text-[10px] text-emerald-400 font-medium uppercase tracking-[0.4em] mt-3">
                                        {klutoBranchDirectory.resolveEmpBranch(selectedStat.nama) || 'Flow Salon'}
                                    </p>
                                </div>
                                <div className="text-right shrink-0">
                                    <span className="text-5xl sm:text-6xl font-light text-emerald-400 tracking-tighter leading-none">
                                        {getDetailedStats(selectedStat.nama, Array.from(filterMonths)).kepatuhan}
                                    </span>
                                    <p className="text-[10px] text-white/30 font-medium uppercase tracking-widest mt-1">Score Progress</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* STICKY NAME SUB-HEADER */}
                    <div 
                        className="sticky top-0 z-[60] px-8 py-3 flex justify-between items-center bg-black/40 border-b border-white/5"
                        style={{ height: '70px' }}
                    >
                        <div className="flex flex-col">
                            <span className="text-[12px] font-medium text-white uppercase tracking-tighter">{selectedStat.nama}</span>
                            <span className="text-[8px] text-white/40 font-medium uppercase tracking-widest leading-none">Attendance Log</span>
                        </div>
                        <div className="flex items-center gap-3">
                           <div className="flex flex-col items-end">
                              <span className="text-[16px] font-medium text-emerald-400 leading-none">
                                 {getDetailedStats(selectedStat.nama, Array.from(filterMonths)).kepatuhan}
                              </span>
                              <span className="text-[7px] text-white/20 font-medium uppercase tracking-widest">Score</span>
                           </div>
                           <div className="w-px h-6 bg-white/10" />
                           <span className="text-[10px] font-medium text-white/40 uppercase tracking-widest font-mono">
                             {filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}
                           </span>
                        </div>
                    </div>

                    <div className="p-6 space-y-8">
                    {/* PRESENCE SUMMARY */}
                    {(() => {
                        const stats = getDetailedStats(selectedStat.nama, Array.from(filterMonths));
                        const matchedGaji = dashboardData.gajiStats.find(g => (g.nama || '').toLowerCase().trim() === selectedStat.nama.toLowerCase().trim());
                        const sheetHariLibur = matchedGaji !== undefined && matchedGaji.hariLibur !== undefined ? matchedGaji.hariLibur : stats.hariLiburCount;

                        return (
                            <div className="space-y-4">
                                <div className="px-2 flex justify-between items-center opacity-40">
                                    <span className="text-[9px] font-medium uppercase tracking-[0.2em]">Summary Statistics</span>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="col-span-2 bg-white/[0.01] rounded-2xl p-4 flex flex-col items-center justify-center text-center min-h-[90px] border border-white/5 shadow-lg">
                                        <p className="text-[9px] text-white/80 font-medium uppercase tracking-widest mb-1">TOTAL HADIR</p>
                                        <p className="text-3xl font-light text-white">{stats.hadir}</p>
                                    </div>
                                    
                                    <div className="bg-emerald-500/[0.01] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-emerald-500/10 shadow-lg">
                                        <p className="text-[7.5px] text-emerald-400 font-medium uppercase tracking-widest mb-1">DISIPLIN (+10)</p>
                                        <p className="text-2xl font-light text-emerald-400">{stats.elite}</p>
                                    </div>
                                    <div className="bg-white/[0.02] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-white/10 shadow-lg">
                                        <p className="text-[7.5px] text-white/40 font-medium uppercase tracking-widest mb-1">TEPAT (+8)</p>
                                        <p className="text-2xl font-light text-white/60">{stats.standard}</p>
                                    </div>
                                    <div className="bg-orange-500/[0.01] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-orange-500/10 shadow-lg">
                                        <p className="text-[7.5px] text-orange-400 font-medium uppercase tracking-widest mb-1">TELAT (+3)</p>
                                        <p className="text-2xl font-light text-orange-400">{stats.telatReguler}</p>
                                    </div>
                                    <div className="bg-orange-600/[0.02] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-orange-500/15 shadow-lg">
                                        <p className="text-[7.5px] text-orange-500 font-medium uppercase tracking-widest mb-1">TELAT KRUSIAL (+1)</p>
                                        <p className="text-2xl font-light text-orange-500">{stats.telatKrusial}</p>
                                    </div>
                                    <div className="bg-red-500/[0.01] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-red-500/10 shadow-lg">
                                        <p className="text-[7.5px] text-red-400 font-medium uppercase tracking-widest mb-1">1/2 HARI (+1)</p>
                                        <p className="text-2xl font-light text-red-400">{stats.partialReguler}</p>
                                    </div>
                                    <div className="bg-red-600/[0.02] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-red-500/20 shadow-lg">
                                        <p className="text-[7.5px] text-red-500 font-medium uppercase tracking-widest mb-1">1/2 HARI KRUSIAL (-5)</p>
                                        <p className="text-2xl font-light text-red-500">{stats.partialKrusial}</p>
                                    </div>
                                    <div className="bg-rose-500/[0.01] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-rose-500/10 shadow-lg">
                                        <p className="text-[7.5px] text-rose-400 font-medium uppercase tracking-widest mb-1">LIBUR (0)</p>
                                        <p className="text-2xl font-light text-rose-400/60">{stats.liburReguler}</p>
                                    </div>
                                    <div className="bg-rose-600/[0.02] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-rose-500/20 shadow-lg">
                                        <p className="text-[7.5px] text-rose-500 font-medium uppercase tracking-widest mb-1">LIBUR KRUSIAL (-10)</p>
                                        <p className="text-2xl font-light text-rose-500">{stats.liburKrusial}</p>
                                    </div>
                                    <div className="col-span-2 bg-rose-500/[0.03] rounded-2xl p-4 flex flex-col items-center justify-center text-center border border-rose-400/20 shadow-lg select-none">
                                        <p className="text-[7.5px] text-rose-400 font-medium uppercase tracking-widest mb-1">HARI LIBUR (BONUS)</p>
                                        <p className="text-2xl font-light text-rose-400">{sheetHariLibur}</p>
                                    </div>
                                

                                     <div className="col-span-2 bg-white/[0.01] rounded-[32px] p-6 flex flex-col items-center justify-center text-center border border-white/5 shadow-2xl relative overflow-hidden">
                                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-emerald-500/20 to-transparent" />
                                        
                                        <div className="flex w-full justify-between items-center mb-8 px-2">
                                            <div className="flex flex-col items-center flex-1">
                                                <p className="text-[7px] text-white/20 font-medium uppercase tracking-[0.2em] mb-1">REGULER</p>
                                                <p className="text-lg font-medium text-white italic tracking-tighter">{stats.totalPointsReg}</p>
                                            </div>
                                            <div className="w-px h-8 bg-white/5 mx-2" />
                                            <div className="flex flex-col items-center flex-1">
                                                <p className="text-[7px] text-white/20 font-medium uppercase tracking-[0.2em] mb-1">KRUSIAL</p>
                                                <p className="text-lg font-medium text-white italic tracking-tighter">{stats.totalPointsKrusial}</p>
                                            </div>
                                            <div className="w-px h-8 bg-white/5 mx-2" />
                                            <div className="flex flex-col items-center flex-1">
                                                <p className="text-[7px] text-emerald-400/40 font-medium uppercase tracking-[0.2em] mb-1">TOTAL POINT</p>
                                                <p className="text-xl font-medium text-emerald-400 italic tracking-tighter">{stats.totalPoints}</p>
                                            </div>
                                        </div>

                                        <div className="relative w-40 h-40 flex items-center justify-center mb-6">
                                            <svg className="w-full h-full transform -rotate-90">
                                                <circle
                                                    cx="80"
                                                    cy="80"
                                                    r="70"
                                                    stroke="currentColor"
                                                    strokeWidth="10"
                                                    fill="transparent"
                                                    className="text-white/[0.03]"
                                                />
                                                <circle
                                                    cx="80"
                                                    cy="80"
                                                    r="70"
                                                    stroke="currentColor"
                                                    strokeWidth="10"
                                                    fill="transparent"
                                                    strokeDasharray={2 * Math.PI * 70}
                                                    strokeDashoffset={2 * Math.PI * 70 * (1 - Math.min(100, Math.max(0, stats.kepatuhan)) / 100)}
                                                    strokeLinecap="round"
                                                    className="text-emerald-400 transition-all duration-1000 ease-out drop-shadow-[0_0_15px_rgba(52,211,153,0.3)]"
                                                />
                                            </svg>
                                            <div className="absolute flex flex-col items-center justify-center">
                                                <span className="text-4xl font-light text-white tracking-tighter italic leading-none">{stats.kepatuhan}%</span>
                                                <span className="text-[8px] text-white/30 font-medium uppercase tracking-[0.2em] mt-1">SKOR AKHIR</span>
                                            </div>
                                        </div>

                                        <p className="text-[10px] text-emerald-400/60 font-medium italic mb-2 tracking-tighter">
                                           ({stats.totalPoints} / {stats.targetDays * 10}) x 100
                                        </p>
                                        <p className="text-[6px] text-white/10 font-medium uppercase tracking-[0.3em]">Rumus: (Total Poin / Target Maksimal) x 100</p>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}

                        {/* ATTENDANCE SCORING LEGEND */}
                        <div className="space-y-4">
                            <div className="px-2 flex justify-between items-center opacity-40">
                                <span className="text-[9px] font-medium uppercase tracking-[0.2em]">Scoring Matrix</span>
                            </div>
                            <div className="bg-white/[0.01] border border-white/5 rounded-3xl p-5 space-y-4">
                                <div className="grid grid-cols-3 gap-2 text-[7px] font-medium uppercase tracking-widest text-white/20 pb-2 border-b border-white/5">
                                    <span className="col-span-1">Category</span>
                                    <span className="text-center">Reguler</span>
                                    <span className="text-center">Krusial</span>
                                </div>
                                <div className="space-y-3">
                                    <div className="grid grid-cols-3 gap-2 items-center">
                                        <span className="text-[8px] font-medium text-emerald-400">Disiplin</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#34d399' }}>+10</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#34d399' }}>+10</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 items-center">
                                        <span className="text-[8px] font-medium" style={{ color: '#cbcbcb' }}>Tepat</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#cbcbcb' }}>+8</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#cbcbcb' }}>+8</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 items-center">
                                        <span className="text-[8px] font-medium" style={{ color: '#fb923c' }}>Telat</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#fb923c' }}>+3</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#fb923c' }}>+1</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 items-center">
                                        <span className="text-[8px] font-medium" style={{ color: '#bf7b7b' }}>1/2 Hari</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#bf7b7b' }}>+1</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#bf7b7b' }}>-5</span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 items-center">
                                        <span className="text-[8px] font-medium" style={{ color: '#d25151' }}>Libur</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#d25151' }}>0</span>
                                        <span className="text-[10px] font-medium text-center" style={{ color: '#d25151' }}>-10</span>
                                    </div>
                                </div>
                                <div className="pt-4 border-t border-white/5">
                                    <p className="text-[7px] text-white/20 leading-relaxed uppercase tracking-widest">
                                        * Hari Krusial: Sabtu, Minggu, atau Tanggal 24 s/d Akhir Bulan.<br/>
                                        * 1/2 Hari: Terlambat &gt; 3 Jam atau Pulang Cepat &gt; 3 Jam.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* LIST ATTENDANCE */}
                        <div className="space-y-2">
                            <div className="px-3 flex justify-between items-center opacity-40 mb-3">
                                <span className="text-[9px] font-medium uppercase tracking-[0.3em]">Log Aktivitas</span>
                                <span className="text-[9px] font-medium uppercase tracking-[0.3em] font-mono">
                                  {filterMonths.size > 1 ? `${filterMonths.size} Bulan` : getMonthLabel(Array.from(filterMonths)[0])}
                                </span>
                            </div>
                            
                            <div className="space-y-3 px-1 pb-10">
                                {(() => {
                                    const selectedMonthStr = Array.from(filterMonths)[0];
                                    const year = parseInt(selectedMonthStr.split('-')[0]);
                                    const month = parseInt(selectedMonthStr.split('-')[1]) - 1;
                                    const daysInMonth = new Date(year, month + 1, 0).getDate();
                                    const days = [];
                                    
                                    const normalizedSelectedName = selectedStat.nama.toLowerCase().trim();
                                    const empInfo = employeeData.find(e => (e.Nama || '').toLowerCase().trim() === normalizedSelectedName);
                                    const salMatch = salaryDetails.find(s => (s.nama || s.Nama || '').toLowerCase().trim() === normalizedSelectedName);
                                    const joinDateParsed = getEmpJoinDateStr(empInfo, selectedMonthStr) || getEmpJoinDateStr(salMatch, selectedMonthStr);
                                    let joinDate: Date | null = null;
                                    if (joinDateParsed && /^\d{4}-\d{2}-\d{2}$/.test(joinDateParsed)) {
                                        const [jy, jm, jd] = joinDateParsed.split('-').map(Number);
                                        joinDate = new Date(jy, jm - 1, jd);
                                        joinDate.setHours(0, 0, 0, 0);
                                    }
                                    const outDateParsed = getEmpOutDateStr(empInfo, selectedMonthStr) || getEmpOutDateStr(salMatch, selectedMonthStr);
                                    let outDate: Date | null = null;
                                    if (outDateParsed && /^\d{4}-\d{2}-\d{2}$/.test(outDateParsed)) {
                                        const [oy, om, od] = outDateParsed.split('-').map(Number);
                                        outDate = new Date(oy, om - 1, od);
                                        outDate.setHours(0, 0, 0, 0);
                                    }

                                    let targetMinutes = 10 * 60; 
                                    if (empInfo?.JamKhusus) {
                                        const matchArr = String(empInfo.JamKhusus).match(/(\d{1,2})[:.](\d{2})/);
                                        if (matchArr) {
                                            targetMinutes = parseInt(matchArr[1], 10) * 60 + parseInt(matchArr[2], 10);
                                        }
                                    }

                                    for (let i = 1; i <= daysInMonth; i++) {
                                        const dateObj = new Date(year, month, i);
                                        dateObj.setHours(0, 0, 0, 0);
                                        if (joinDate && dateObj < joinDate) continue;
                                        if (outDate && dateObj >= outDate) continue;
                                        const dateStr = dateObj.toLocaleDateString('en-CA');
                                        const dayName = dateObj.toLocaleDateString('id-ID', { weekday: 'short' });
                                        const dateLabel = `${dayName} ${String(i).padStart(2, '0')} ${dateObj.toLocaleDateString('id-ID', { month: 'short' })}`;
                                        
                                        const dayAtt = attendanceData.filter(a => (a.Nama || '').toLowerCase().trim() === normalizedSelectedName && a.Tanggal === dateStr);
                                        const checkIn = [...dayAtt]
                                          .filter(a => (a.Jenis || a.jenis || '').toLowerCase() === 'masuk')
                                          .sort((a, b) => {
                                            const stA = String(a.status_lokasi || a.Status_Lokasi || a.Status || '').toLowerCase();
                                            const stB = String(b.status_lokasi || b.Status_Lokasi || b.Status || '').toLowerCase();
                                            const lupaA = stA.includes('lupa absen') ? 1 : 0;
                                            const lupaB = stB.includes('lupa absen') ? 1 : 0;
                                            if (lupaA !== lupaB) return lupaA - lupaB;
                                            return getTimeMinutes(a.Jam) - getTimeMinutes(b.Jam);
                                          })[0];
                                        const checkOut = dayAtt.find(a => (a.Jenis || '').toLowerCase() === 'pulang');

                                        const hk = hariKhusus.find(h => parseSheetDate(h.tanggal || h.Tanggal) === dateStr);
                                        const isHK = !!hk;

                                        const hl = hariLibur.find(h => parseSheetDate(h.tanggal || h.Tanggal) === dateStr);
                                        const isHL = !!hl;
                                        const izRow = hariIzin.find(hi => {
                                            const hiName = (hi.Nama || hi.nama || '').toLowerCase().trim();
                                            const hiDate = parseSheetDate(hi.tanggal || hi.Tanggal);
                                            return hiName === normalizedSelectedName && hiDate === dateStr;
                                        });
                                        const isIzin = !!izRow;

                                        const today = new Date();
                                        today.setHours(0,0,0,0);
                                        
                                        let status = 'Libur';
                                        let statusColor = 'text-red-400';
                                        
                                        if (dateObj > today) {
                                            status = isHK ? 'KHUSUS' : '';
                                            statusColor = isHK ? 'text-yellow-400' : '';
                                        }
                                        
                                        const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
                                        const isLateMonth = i >= 24;
                                        const isKrusial = isWeekend || isLateMonth || isHK || isHL;
                                        let entryMinutes = targetMinutes;

                                        if (checkIn) {
                                            const actualMinutes = getTimeMinutes(checkIn.Jam);
                                             const { jM, jP } = getShiftTargets(checkIn.Shift || checkIn.shift || '', empInfo?.JamKhusus || '');
                                             entryMinutes = jM;
                                             const targetExitMinutes = jP;
                                            let isEarlyOutDetail = false;
                                            if (checkOut) {
                                                const outMinutes = getTimeMinutes(checkOut.Jam);
                                                if (targetExitMinutes - outMinutes >= 180) isEarlyOutDetail = true; 
                                            }
                                            const isLateLong = actualMinutes >= (entryMinutes + 180);

                                            if (isEarlyOutDetail || isLateLong) { 
                                                status = '1/2 Hari'; 
                                                statusColor = 'text-purple-400'; 
                                            }
                                            else if (actualMinutes > entryMinutes) { status = 'Telat'; statusColor = 'text-orange-400'; }
                                            else if (actualMinutes <= entryMinutes - 15) { status = 'Disiplin'; statusColor = 'text-emerald-400'; }
                                            else { status = 'Tepat'; statusColor = 'text-white'; }
                                        }

                                        if (isIzin) {
                                            status = 'IZIN';
                                            statusColor = 'text-amber-400';
                                        }

                                        const rawDayCabang = normalizeKlutoBranchName(checkIn?.Cabang || checkIn?.cabang || checkOut?.Cabang || checkOut?.cabang);
                                        const effDayCabang = checkIn
                                          ? klutoBranchDirectory.getEffectiveAttBranch(checkIn, empInfo || selectedStat.nama, selectedMonthStr)
                                          : klutoBranchDirectory.resolveEmpBranchInMonth(empInfo || selectedStat.nama, selectedMonthStr);
                                        const recCabang =
                                          rawDayCabang && !klutoBranchDirectory.isOfficialBranch(rawDayCabang)
                                            ? `${effDayCabang} (${rawDayCabang})`
                                            : effDayCabang || 'Flow Salon';

                                        const isNaturalKrusial = isWeekend || isLateMonth || isHK;

                                        let cardBorderClass = "border border-white/5 shadow-sm";
                                        let cardBgClass = "bg-white/[0.01] hover:bg-white/5";

                                        if (isHL) {
                                            cardBorderClass = "border-[3px] border-rose-500";
                                        } else if (isIzin || status === 'IZIN') {
                                            cardBorderClass = "border border-amber-500/10 shadow-sm";
                                        } else if (isKrusial) {
                                            cardBorderClass = "border border-white/10 shadow-md";
                                        }

                                        if (isIzin || status === 'IZIN') {
                                            cardBgClass = "bg-amber-500/[0.02] hover:bg-amber-500/5";
                                        } else if (isNaturalKrusial) {
                                            cardBgClass = "bg-black/35 hover:bg-black/55 shadow-md";
                                        } else if (isHL) {
                                            cardBgClass = "bg-rose-500/[0.01] hover:bg-rose-500/5";
                                        }

                                          days.push(
                                            <div 
                                                key={i} 
                                                className={`transition-all duration-300 rounded-[28px] p-6 flex flex-col group overflow-hidden relative ${cardBgClass} ${cardBorderClass}`}
                                            >
                                                <div className="flex items-center justify-between w-full">
                                                    {/* Left side: Date */}
                                                    <div className="flex flex-col gap-1 w-1/4">
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[13px] font-medium text-white group-hover:text-emerald-400 transition-colors uppercase tracking-tight">{dateLabel}</span>
                                                        </div>
                                                        <span className="text-[8px] font-medium text-white/10 uppercase tracking-widest truncate">{recCabang}</span>
                                                    </div>

                                                    {/* Center side: Shift & Status */}
                                                    <div className="flex-1 flex flex-col items-center justify-center border-x border-white/5 px-2">
                                                        {!isHL ? (
                                                            <>
                                                                <span className="text-[7px] font-medium text-white/20 uppercase tracking-widest mb-1">{checkIn?.Shift || (status === 'Libur' || status === 'IZIN' ? 'OFF' : (status === '' ? '' : 'Full'))}</span>
                                                                {status && (
                                                                    <div className={`px-2.5 py-0.5 rounded-full bg-white/5 border border-white/5 text-[9px] font-medium uppercase tracking-widest ${statusColor} drop-shadow-sm`}>
                                                                        {status}
                                                                    </div>
                                                                )}
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span className="text-[7px] font-medium text-white/20 uppercase tracking-widest mb-1">OFF</span>
                                                                <div className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-medium uppercase tracking-widest text-emerald-400 drop-shadow-sm font-medium">
                                                                    Digaji
                                                                </div>
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* Right side: Time */}
                                                        <div className="w-1/4 flex flex-col items-end gap-1.5 pl-4">
                                                            <button 
                                                                onClick={() => {
                                                                    const empInfo = employeeData.find(e => (e.Nama || '').toLowerCase().trim() === normalizedSelectedName);
                                                                    const existingWaktu = checkIn?.Waktu || checkIn?.waktu || checkIn?.timestamp;
                                                                    const dayCabang = checkIn?.Cabang || checkOut?.Cabang;
                                                                    
                                                                    setEditingEntry({ 
                                                                        nama: selectedStat.nama, 
                                                                        email: empInfo?.email || '',
                                                                        waktu: existingWaktu || `${dateStr}T10:00:00`, 
                                                                        jenis: 'Masuk', 
                                                                        current: checkIn?.Jam || '-:-',
                                                                        existingCabang: dayCabang
                                                                    });
                                                                    setNewTimeVal(checkIn?.Jam || "10:00");
                                                                    setSelectedEditCabang(dayCabang || "");
                                                                }}
                                                                className="text-[12px] font-mono font-medium text-white/60 italic tracking-tighter hover:text-white transition-colors bg-white/5 px-2 py-0.5 rounded-lg border border-white/5"
                                                            >
                                                                {checkIn?.Jam || '-:-'}
                                                            </button>
                                                            <button 
                                                                onClick={() => {
                                                                    const empInfo = employeeData.find(e => e.Nama === selectedStat.nama);
                                                                    const existingWaktu = checkOut?.Waktu || checkOut?.waktu || checkOut?.timestamp;
                                                                    const dayCabang = checkIn?.Cabang || checkOut?.Cabang;

                                                                    setEditingEntry({ 
                                                                        nama: selectedStat.nama, 
                                                                        email: empInfo?.email || '',
                                                                        waktu: existingWaktu || `${dateStr}T17:00:00`, 
                                                                        jenis: 'Pulang', 
                                                                        current: checkOut?.Jam || '-:-',
                                                                        existingCabang: dayCabang
                                                                    });
                                                                    setNewTimeVal(checkOut?.Jam || "17:00");
                                                                    setSelectedEditCabang(dayCabang || "");
                                                                }}
                                                                className="text-[12px] font-mono font-medium text-white/60 italic tracking-tighter hover:text-white transition-colors bg-white/5 px-2 py-0.5 rounded-lg border border-white/5"
                                                            >
                                                                {checkOut?.Jam || '-:-'}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const empInfo = employeeData.find(e => (e.Nama || '').toLowerCase().trim() === normalizedSelectedName);
                                                                    setIzinDialog({
                                                                        show: true,
                                                                        isEdit: isIzin,
                                                                        data: {
                                                                            tanggal: dateStr,
                                                                            oldTanggal: dateStr,
                                                                            keterangan: isIzin ? (izRow?.keterangan || izRow?.Keterangan || izRow?.item || 'Sakit') : 'Sakit',
                                                                            nama: selectedStat.nama,
                                                                            email: empInfo?.email || ''
                                                                        }
                                                                    });
                                                                }}
                                                                className={`text-[9px] font-medium uppercase tracking-wider px-2 py-0.5 rounded-lg border transition-all ${
                                                                    isIzin
                                                                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/30 hover:bg-amber-500/30'
                                                                        : 'bg-white/[0.03] text-amber-400/70 border-white/10 hover:text-amber-300 hover:border-amber-500/30'
                                                                }`}
                                                            >
                                                                {isIzin ? 'Edit Izin' : '+ Sakit/Izin'}
                                                            </button>
                                                        </div>
                                                </div>
                                                {(isHK || isHL || isIzin) && (
                                                    <div className="w-full mt-4 pt-4 border-t border-white/5 text-center">
                                                        <span className="text-[10px] font-medium uppercase tracking-[0.2em] block">
                                                            {isHL ? (
                                                                <span className="text-rose-400">Libur {hl?.keterangan || hl?.Keterangan || ''}</span>
                                                            ) : isIzin ? (
                                                                <span className="text-amber-400">Izin: {izRow?.keterangan || izRow?.Keterangan || izRow?.item || ''}</span>
                                                            ) : (
                                                                <span className="text-rose-400">{hk?.keterangan || hk?.Keterangan || ''}</span>
                                                            )}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                         );
                                    }
                                    return days;
                                })()}
                            </div>
                        </div>
                    </div>
                </div>
                {/* Bottom Close Button to avoid swipe reliance */}
                <div className="p-4 bg-transparent border-t border-white/5 shrink-0">
                    <button 
                        onClick={() => setSelectedStat(null)}
                        className="w-full py-4 text-xs font-medium uppercase tracking-[0.2em] text-white bg-white/10 hover:bg-white/20 active:scale-95 transition-all rounded-[20px] border border-white/10 duration-150 shadow-lg cursor-pointer text-center"
                    >
                        Tutup Rincian Absen
                    </button>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* SALARY DETAIL MODAL */}
      <AnimatePresence>
        {selectedSalaryStat && !showPointDetails && !showCommissionDetails && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[125] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setSelectedSalaryStat(null)}
          >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 30 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 30 }}
               className="w-full max-w-lg bg-white/[0.03] backdrop-blur-3xl p-6 sm:p-8 rounded-[36px] sm:rounded-[48px] shadow-2xl relative border border-white/5 max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar scroll-smooth"
               style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
               onClick={e => e.stopPropagation()}
             >
                {(() => {
                  const empTipeGaji: TipeGaji = normalizeTipeGaji(selectedSalaryStat.tipe_gaji);
                  const isFlat = empTipeGaji === 'Flat';
                  const isHarian = empTipeGaji === 'Harian';
                  const isNonApp = isFlat || isHarian;
                  const harianPrecise = isHarian
                    ? Number(selectedSalaryStat.gaji_pokok || 0)
                    : (selectedSalaryStat.gaji_pokok || 2500000) / (selectedSalaryStat.hari_kerja || 28);
                  const displayGajiHarian = Math.round(harianPrecise);
                  const isPaid = selectedSalaryStat.sisa_gaji <= 0;
                  const activeModalPeriod =
                    selectedSalaryStat?.month ||
                    selectedSalaryStat?.periode ||
                    selectedSalaryStat?.sourceMonth ||
                    Array.from(filterMonths)[0] ||
                    new Date().toISOString().slice(0, 7);
                  const isMultiMonthSelected = filterMonths.size > 1;
                  const hariMasukHarian = Number(selectedSalaryStat.hari_masuk_manual ?? selectedSalaryStat.hadir ?? 0);
                  return (
                    <>
                      {/* Absolute Top-Right Close Button */}
                <button
                  onClick={() => setSelectedSalaryStat(null)}
                  className="absolute top-6 right-6 p-2 text-white/40 hover:text-white hover:bg-white/5 rounded-full transition-all z-[80] cursor-pointer"
                  id="close-salary-modal-btn"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Visual indicator for drag */}
                <div className="shrink-0 pt-2 pb-6 flex justify-center items-center pointer-events-none sticky top-0 z-[70]">
                    <div className="w-12 h-1.5 bg-white/10 rounded-full opacity-40 backdrop-blur-md" />
                </div>
                {/* BACKGROUND DECOR */}
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[120px] -mr-32 -mt-32 pointer-events-none" />
                <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/10 blur-[120px] -ml-32 -mb-32 pointer-events-none" />
                
                {/* HEADER SECTION - GAJI AKTUAL */}
                <div className="mb-6 sm:mb-10 text-white">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <h4 className="text-[9px] font-medium uppercase tracking-[0.3em] text-white/40 italic">Gaji Aktual Bulan Ini</h4>
                        {isFlat && (
                          <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/35 text-[8px] font-semibold uppercase tracking-wider text-sky-300">
                            Bulanan Flat • Non-App
                          </span>
                        )}
                        {isHarian && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/35 text-[8px] font-semibold uppercase tracking-wider text-amber-300">
                            Harian • Non-App
                          </span>
                        )}
                      </div>
                      <h5 className="text-[10px] font-medium uppercase tracking-widest text-emerald-400 mb-2 sm:mb-4">
                        {selectedSalaryStat.nama} • {selectedSalaryStat.periode_label || "MARET 2026"}
                      </h5>
                      <h2 className="text-3xl sm:text-4xl font-light tracking-tighter leading-none">
                        Rp {Math.round(selectedSalaryStat.gaji_aktual || 0).toLocaleString('id-ID')}
                      </h2>
                    </div>
                    <div 
                      className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full border-4 sm:border-8 flex items-center justify-center transition-all ${ isPaid ? 'border-emerald-500/20 bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-400/10' : 'border-white/5 bg-white/5 text-white/20' }`}
                      title={isPaid ? "Lunas" : "Belum Lunas"}
                    >
                      <CheckCircle2 size={24} />
                    </div>
                  </div>
                  
                  <div className="w-full h-px bg-white/10 mb-6" />

                  {(selectedSalaryStat.total_potongan || 0) > 0 && (
                    <div className="flex justify-between items-center mb-3">
                      <div>
                        <h4 className="text-[11px] font-medium uppercase tracking-[0.25em] text-white/40 italic">
                          Potongan Manual <span className="text-[9px] text-white/25">(sudah mengurangi gaji aktual)</span>
                        </h4>
                      </div>
                      <span className="text-xs sm:text-sm font-medium text-rose-400 italic">
                        -Rp {(selectedSalaryStat.total_potongan || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between items-center mb-4 sm:mb-6">
                    <div>
                      <h4 className="text-[12px] font-medium uppercase tracking-[0.3em] text-white/40 mb-1 italic">Kasbon</h4>
                    </div>
                    <span className="text-xs sm:text-sm font-medium text-[#d25151] italic">
                      -Rp {(selectedSalaryStat.total_kasbon || 0).toLocaleString('id-ID')}
                    </span>
                  </div>

                  <div className="flex justify-between items-end">
                    <div>
                      <h3 className="text-lg font-medium italic tracking-tighter text-white/80">Sisa Gaji</h3>
                      {isPaid && (
                        <div className="mt-1">
                          <span className="text-[9px] font-medium uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full tracking-wider italic">
                            LUNAS
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-2xl sm:text-3xl font-light text-emerald-400 tracking-tighter italic leading-none">
                        Rp {Math.round(selectedSalaryStat.sisa_gaji || 0).toLocaleString('id-ID')}
                      </span>
                      {isPaid && (
                        <div className="text-[10px] text-white/40 mt-1 italic">
                          Nominal Dibayar: Rp {Math.round(selectedSalaryStat.sisa_gaji_calculated || 0).toLocaleString('id-ID')}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* PERBANDINGAN GAJI VS OMSET KARYAWAN INI (Khusus Owner) */}
                  {isOwnerUser && (
                    <div className="mt-6 pt-5 border-t border-white/10">
                      <div className="bg-white/[0.03] border border-white/10 rounded-3xl p-4 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] font-medium uppercase tracking-[0.2em] text-emerald-400">
                            Perbandingan Omset vs Gaji ({selectedSalaryStat.nama})
                          </span>
                          {(selectedSalaryStat.total_omset || 0) > 0 ? (
                            <span className="text-[9px] font-mono font-medium text-blue-400">
                              {(selectedSalaryStat.multiplier_omset || 0).toFixed(2)}x Lipat Gaji ({(selectedSalaryStat.rasio_gaji_omset || 0).toFixed(1)}%)
                            </span>
                          ) : (
                            <span className="text-[8px] font-medium text-white/30 uppercase tracking-widest">Non-Omset</span>
                          )}
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[8px] text-white/40 uppercase block">Total Omset</span>
                            <span className="font-mono font-medium text-emerald-400">
                              Rp {(selectedSalaryStat.total_omset || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[8px] text-white/40 uppercase block">Gaji Aktual</span>
                            <span className="font-mono font-medium text-white">
                              Rp {Math.round(selectedSalaryStat.gaji_aktual || 0).toLocaleString('id-ID')}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[8px] text-white/40 uppercase block">Kontribusi Bersih</span>
                            <span className={`font-mono font-medium ${(selectedSalaryStat.margin_kontribusi || 0) >= 0 ? 'text-emerald-300' : 'text-red-400'}`}>
                              {(selectedSalaryStat.margin_kontribusi || 0) >= 0 ? '+' : '-'}Rp {Math.abs(Math.round(selectedSalaryStat.margin_kontribusi || 0)).toLocaleString('id-ID')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* INPUT HARI MASUK KHUSUS KARYAWAN HARIAN (NON-APLIKASI) */}
                {isHarian && (
                  <div className="mb-10 p-4 rounded-3xl bg-amber-500/10 border border-amber-400/30 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                          Input Hari Masuk (Harian)
                        </p>
                        <p className="text-[10px] text-white/55 mt-0.5">
                          Periode {getMonthLabel(activeModalPeriod)} • Upah Rp {displayGajiHarian.toLocaleString('id-ID')} / hari
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-amber-200">
                        {hariMasukHarian} Hari
                      </span>
                    </div>

                    {isMultiMonthSelected ? (
                      <p className="text-[11px] text-amber-200/80">
                        Pilih 1 bulan saja pada filter periode untuk mengubah jumlah hari masuk manual.
                      </p>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isSavingHarianManual}
                          onClick={() => {
                            const cur = Number(String(harianManualDraft || '0').replace(',', '.')) || 0;
                            const nextVal = Math.max(0, Math.round((cur - 1) * 10) / 10);
                            setHarianManualDraft(String(nextVal));
                          }}
                          className="w-10 h-10 rounded-xl bg-black/40 hover:bg-black/60 border border-white/15 text-white font-bold text-base flex items-center justify-center active:scale-95 transition-all"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={31}
                          step="0.5"
                          value={harianManualDraft}
                          onChange={(e) => setHarianManualDraft(e.target.value)}
                          className="flex-1 h-10 px-3 rounded-xl bg-black/40 border border-amber-400/40 text-center text-sm font-semibold text-white focus:outline-none focus:border-amber-300"
                          placeholder="0"
                        />
                        <button
                          type="button"
                          disabled={isSavingHarianManual}
                          onClick={() => {
                            const cur = Number(String(harianManualDraft || '0').replace(',', '.')) || 0;
                            const nextVal = Math.min(31, Math.round((cur + 1) * 10) / 10);
                            setHarianManualDraft(String(nextVal));
                          }}
                          className="w-10 h-10 rounded-xl bg-black/40 hover:bg-black/60 border border-white/15 text-white font-bold text-base flex items-center justify-center active:scale-95 transition-all"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          disabled={isSavingHarianManual}
                          onClick={() => handleSaveHarianManual(selectedSalaryStat)}
                          className="px-4 h-10 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 text-[11px] font-bold uppercase tracking-wider shadow-lg disabled:opacity-50 active:scale-95 transition-all"
                        >
                          {isSavingHarianManual ? '...' : 'Simpan'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* RINCIAN PENDAPATAN AKTUAL */}
                <div className="mb-12 space-y-8">
                  <h4 className="text-[10px] font-medium uppercase tracking-[0.3em] text-white/40 italic border-b border-white/5 pb-4">Rincian Pendapatan Aktual</h4>
                  
                  {isFlat ? (
                    <div className="flex justify-between items-center group">
                      <div>
                        <h5 className="text-sm font-medium text-white mb-1">Gaji Bulanan Tetap (Flat)</h5>
                        <p className="text-[10px] text-sky-300/70 font-medium tracking-widest uppercase">OTOMATIS FULL BULANAN • TANPA ABSENSI APLIKASI</p>
                      </div>
                      <span className="text-sm font-medium text-emerald-400 italic">Rp {Math.round(selectedSalaryStat.gaji_pokok || 0).toLocaleString('id-ID')}</span>
                    </div>
                  ) : isHarian ? (
                    <>
                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Upah Harian</h5>
                          <p className="text-[10px] text-amber-300/75 font-medium tracking-widest uppercase">
                            {hariMasukHarian} HARI × RP {displayGajiHarian.toLocaleString('id-ID')}
                          </p>
                        </div>
                        <span className="text-sm font-medium text-emerald-400 italic">
                          Rp {Math.round(hariMasukHarian * displayGajiHarian).toLocaleString('id-ID')}
                        </span>
                      </div>
                      {(selectedSalaryStat.uang_makan || 0) > 0 && (
                        <div className="flex justify-between items-center group">
                          <div>
                            <h5 className="text-sm font-medium text-white mb-1">Uang Makan Harian</h5>
                            <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">
                              {hariMasukHarian} HARI × RP {(selectedSalaryStat.uang_makan || 0).toLocaleString('id-ID')}
                            </p>
                          </div>
                          <span className="text-sm font-medium text-emerald-400 italic">
                            Rp {Math.round(hariMasukHarian * (selectedSalaryStat.uang_makan || 0)).toLocaleString('id-ID')}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Hadir (Semua Kehadiran)</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.hadir || 0} HARI × RP {displayGajiHarian.toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-emerald-400 italic">Rp {((selectedSalaryStat.hadir || 0) === (selectedSalaryStat.hari_kerja || 28) ? (selectedSalaryStat.gaji_pokok || 2500000) : Math.round((selectedSalaryStat.hadir || 0) * harianPrecise)).toLocaleString('id-ID')}</span>
                      </div>

                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Bonus Disiplin (15 mnt sebelum jam masuk)</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.disiplin || 0} HARI × RP {(selectedSalaryStat.bonus_disiplin ?? 5000).toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-emerald-400 italic">Rp {((selectedSalaryStat.disiplin || 0) * (selectedSalaryStat.bonus_disiplin ?? 5000)).toLocaleString('id-ID')}</span>
                      </div>

                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Uang Makan (Tidak telat / setengah hari)</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{Math.max(0, (selectedSalaryStat.hadir || 0) - (selectedSalaryStat.telat || 0) - (selectedSalaryStat.hariLibur || 0) - ((selectedSalaryStat.setengah_hari_weekday || 0) + (selectedSalaryStat.setengah_hari_weekend || 0)))} HARI × RP {(selectedSalaryStat.uang_makan ?? 20000).toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-emerald-400 italic">Rp {(Math.max(0, (selectedSalaryStat.hadir || 0) - (selectedSalaryStat.telat || 0) - (selectedSalaryStat.hariLibur || 0) - ((selectedSalaryStat.setengah_hari_weekday || 0) + (selectedSalaryStat.setengah_hari_weekend || 0))) * (selectedSalaryStat.uang_makan ?? 20000)).toLocaleString('id-ID')}</span>
                      </div>

                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Bonus Absen</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.bonus_absen > 0 ? 'ABSEN FULL' : 'BELUM FULL'}</p>
                        </div>
                        <span className="text-sm font-medium text-emerald-400 italic">Rp {(selectedSalaryStat.bonus_absen || 0).toLocaleString('id-ID')}</span>
                      </div>
                    </>
                  )}

                  {(!isNonApp || (selectedSalaryStat.total_point || 0) > 0) && (
                    <div className="flex justify-between items-start group">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h5 className="text-sm font-medium text-white">Point Omset</h5>
                        </div>
                        <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">
                          {selectedSalaryStat.total_point > 0 
                            ? `${selectedSalaryStat.total_point} P × RP ${((selectedSalaryStat.point_rp || 0) / (selectedSalaryStat.total_point || 1)).toLocaleString('id-ID')}` 
                            : 'BELUM ADA POINT'}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 text-right">
                        {selectedSalaryStat.total_point > 0 && (
                          <button
                            onClick={() => setShowPointDetails(true)}
                            className="inline-flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/10 px-3 py-1 rounded-full text-[10px] font-medium transition-all shadow-sm active:scale-95 duration-100 cursor-pointer"
                          >
                            <Info className="w-3.5 h-3.5" />
                            <span>Rincian</span>
                          </button>
                        )}
                        <span className="text-sm font-medium text-emerald-400 italic">
                          Rp {(selectedSalaryStat.point_rp || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-between items-start group">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h5 className="text-sm font-medium text-white">Komisi / Bonus Tambahan</h5>
                      </div>
                      <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">
                        Total Komisi Bulan Ini
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 text-right">
                      <button
                        onClick={() => setShowCommissionDetails(true)}
                        className="inline-flex items-center gap-1.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/10 px-3 py-1 rounded-full text-[10px] font-medium transition-all shadow-sm active:scale-95 duration-100 cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>Rincian</span>
                      </button>
                      <span className="text-sm font-medium text-emerald-400 italic">
                        Rp {(selectedSalaryStat.total_komisi || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* POTONGAN */}
                <div className="mb-12 space-y-8">
                  <h4 className="text-[10px] font-medium uppercase tracking-[0.3em] text-white/40 italic border-b border-white/5 pb-4">Rincian Potongan Aktual</h4>
                  {!isNonApp && (
                    <>
                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">Libur Hari Krusial</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.libur_krusial || 0} HARI × RP {displayGajiHarian.toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-[#d25151] italic">-Rp {Math.round((selectedSalaryStat.libur_krusial || 0) * harianPrecise).toLocaleString('id-ID')}</span>
                      </div>

                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">1/2 Hari Weekday</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.setengah_hari_weekday || 0} HARI × RP {Math.round(displayGajiHarian / 2).toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-[#d25151] italic">-Rp {Math.round((selectedSalaryStat.setengah_hari_weekday || 0) * (harianPrecise / 2)).toLocaleString('id-ID')}</span>
                      </div>

                      <div className="flex justify-between items-center group">
                        <div>
                          <h5 className="text-sm font-medium text-white mb-1">1/2 Hari Krusial</h5>
                          <p className="text-[10px] text-white/30 font-medium tracking-widest uppercase">{selectedSalaryStat.setengah_hari_weekend || 0} HARI × RP {displayGajiHarian.toLocaleString('id-ID')}</p>
                        </div>
                        <span className="text-sm font-medium text-[#d25151] italic">-Rp {Math.round((selectedSalaryStat.setengah_hari_weekend || 0) * harianPrecise).toLocaleString('id-ID')}</span>
                      </div>
                    </>
                  )}

                  {/* POTONGAN MANUAL (UNTUK SEMUA KARYAWAN: FLAT, HARIAN & REGULER) */}
                  <div className="pt-1">
                    <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-4">
                      <div className="flex items-center gap-3">
                        <h5 className="text-sm font-medium uppercase text-white/60 tracking-widest">Potongan</h5>
                        <button
                          type="button"
                          onClick={() => {
                            const todayISO = new Date().toISOString().slice(0, 10);
                            const defaultDate = todayISO.startsWith(activeModalPeriod) ? todayISO : `${activeModalPeriod}-01`;
                            setPotonganDialog({
                              show: true,
                              isEdit: false,
                              data: {
                                tanggal: defaultDate,
                                item: '',
                                nominal: '',
                                email: selectedSalaryStat?.email || '',
                                nama: selectedSalaryStat?.nama || ''
                              }
                            });
                          }}
                          className="flex items-center gap-1.5 px-2.5 py-1 bg-rose-500/20 text-rose-300 rounded-full hover:bg-rose-500/30 transition-all border border-rose-500/30 text-[10px] font-medium uppercase tracking-wider"
                        >
                          <Plus size={12} />
                          <span>Tambah</span>
                        </button>
                      </div>
                      <span className="text-sm font-medium text-rose-400 italic">-Rp {(selectedSalaryStat.total_potongan || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div className="space-y-2">
                      {(selectedSalaryStat.potongan_list || []).length > 0 ? (
                        selectedSalaryStat.potongan_list.map((item: any, i: number) => {
                          const safeDateISO =
                            parseSheetDate(item.tanggal, activeModalPeriod) ||
                            (new Date().toISOString().slice(0, 10).startsWith(activeModalPeriod)
                              ? new Date().toISOString().slice(0, 10)
                              : `${activeModalPeriod}-01`);
                          const openEditPotongan = () => {
                            setPotonganDialog({
                              show: true,
                              isEdit: true,
                              data: {
                                tanggal: safeDateISO,
                                item: item.item || item.keterangan || 'Potongan',
                                nominal: formatRupiahInput(item.nominal || 0),
                                email: selectedSalaryStat?.email || '',
                                nama: selectedSalaryStat?.nama || '',
                                oldData: {
                                  tanggal: safeDateISO,
                                  item: item.item || item.keterangan || 'Potongan',
                                  nominal: Number(item.nominal || 0)
                                }
                              }
                            });
                          };
                          return (
                            <div
                              key={i}
                              onClick={openEditPotongan}
                              className="w-full flex justify-between items-center bg-rose-500/[0.06] p-3 rounded-xl group hover:bg-rose-500/[0.12] transition-all border border-rose-500/15 cursor-pointer"
                            >
                              <div className="flex flex-col min-w-0 pr-2">
                                <p className="text-[11px] font-medium text-white/90 group-hover:text-white transition-colors truncate">
                                  {item.item || item.keterangan || 'Potongan'}
                                </p>
                                <p className="text-[9px] text-white/40 font-medium tracking-widest uppercase mt-0.5">
                                  {formatIndoDateShort(safeDateISO) || safeDateISO}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-medium text-rose-300 italic tracking-tighter leading-none mr-1">
                                  -Rp {(Number(item.nominal) || 0).toLocaleString('id-ID')}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditPotongan();
                                  }}
                                  title="Edit Potongan"
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all"
                                >
                                  <Pencil size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handlePotonganDelete({
                                      tanggal: safeDateISO,
                                      item: item.item || item.keterangan || 'Potongan',
                                      nominal: Number(item.nominal || 0),
                                      email: selectedSalaryStat?.email || '',
                                      nama: selectedSalaryStat?.nama || ''
                                    });
                                  }}
                                  title="Hapus Potongan"
                                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 transition-all"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-[10px] text-white/30 italic">Tidak ada potongan manual pada periode ini.</p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2">
                    <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-4">
                      <div className="flex items-center gap-3">
                        <h5 className="text-sm font-medium uppercase text-white/60 tracking-widest">Kasbon</h5>
                        <button
                          type="button"
                          onClick={() => {
                            const todayISO = new Date().toISOString().slice(0, 10);
                            const defaultDate = todayISO.startsWith(activeModalPeriod) ? todayISO : `${activeModalPeriod}-01`;
                            setKasbonAdjustMode('direct');
                            setKasbonAdjustAmount('');
                            setKasbonDialog({
                              show: true,
                              isEdit: false,
                              data: {
                                tanggal: defaultDate,
                                item: "",
                                nominal: "",
                                email: selectedSalaryStat?.email || "",
                                nama: selectedSalaryStat?.nama || ""
                              }
                            });
                          }}
                          className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-500/20 text-emerald-400 rounded-full hover:bg-emerald-500/30 transition-all border border-emerald-500/30 text-[10px] font-medium uppercase tracking-wider"
                        >
                          <Plus size={12} />
                          <span>Tambah</span>
                        </button>
                      </div>
                      <span className="text-sm font-medium text-[#d25151] italic">-Rp {(selectedSalaryStat.total_kasbon || 0).toLocaleString('id-ID')}</span>
                    </div>
                    <div className="space-y-2">
                      {(selectedSalaryStat.kasbon_list || []).length > 0 ? (
                        selectedSalaryStat.kasbon_list.map((item: any, i: number) => {
                          const safeDateISO =
                            parseSheetDate(item.tanggal, activeModalPeriod) ||
                            ( new Date().toISOString().slice(0, 10).startsWith(activeModalPeriod)
                              ? new Date().toISOString().slice(0, 10)
                              : `${activeModalPeriod}-01` );
                          const openEditKasbon = (initialMode: 'direct' | 'add' | 'subtract' = 'direct') => {
                            setKasbonAdjustMode(initialMode);
                            setKasbonAdjustAmount('');
                            setKasbonDialog({
                              show: true,
                              isEdit: true,
                              data: {
                                tanggal: safeDateISO,
                                item: item.item || item.keterangan || 'Kasbon',
                                nominal: String(item.nominal || 0),
                                email: selectedSalaryStat?.email || "",
                                nama: selectedSalaryStat?.nama || "",
                                oldData: {
                                  ...item,
                                  tanggal: safeDateISO,
                                  item: item.item || item.keterangan || 'Kasbon',
                                  nominal: Number(item.nominal || 0)
                                }
                              }
                            });
                          };
                          return (
                            <div
                              key={i}
                              onClick={() => openEditKasbon('direct')}
                              className="w-full flex justify-between items-center bg-white/5 p-3 rounded-xl group hover:bg-white/10 transition-all border border-white/5 cursor-pointer"
                            >
                              <div className="flex flex-col min-w-0 pr-2">
                                <p className="text-[11px] font-medium text-white/90 group-hover:text-white transition-colors truncate">
                                  {item.item || item.keterangan || 'Kasbon'}
                                </p>
                                <p className="text-[9px] text-white/40 font-medium tracking-widest uppercase mt-0.5">
                                  {formatIndoDateShort(safeDateISO) || safeDateISO}
                                </p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-xs font-medium text-[#fca5a5] italic tracking-tighter leading-none mr-1">
                                  -Rp {(Number(item.nominal) || 0).toLocaleString('id-ID')}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditKasbon('add');
                                  }}
                                  title="Tambah Nominal Kasbon (+)"
                                  className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-[9px] font-medium transition-all"
                                >
                                  +Tambah
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditKasbon('subtract');
                                  }}
                                  title="Kurangi / Cicil Nominal Kasbon (-)"
                                  className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/30 text-amber-300 text-[9px] font-medium transition-all"
                                >
                                  -Kurangi
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditKasbon('direct');
                                  }}
                                  title="Edit Kasbon"
                                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all"
                                >
                                  <Pencil size={11} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleKasbonDelete({
                                      ...item,
                                      tanggal: safeDateISO,
                                      item: item.item || item.keterangan || 'Kasbon',
                                      nominal: Number(item.nominal || 0)
                                    });
                                  }}
                                  title="Hapus Kasbon"
                                  className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-red-400 transition-all"
                                >
                                  <Trash2 size={11} />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-[10px] text-white/30 italic">Belum ada catatan kasbon pada periode ini.</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* PARAMETER PERHITUNGAN */}
                {!isNonApp ? (
                  <>
                    <div className="mb-12 space-y-8">
                      <h4 className="text-[10px] font-medium uppercase tracking-[0.3em] text-white/40 italic border-b border-white/5 pb-4">Parameter Perhitungan</h4>
                      
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <h5 className="text-[10px] font-medium uppercase text-white/20 tracking-widest mb-2">Gaji Pokok / Bulan</h5>
                          <p className="text-md sm:text-lg font-medium text-white italic tracking-tighter">Rp {(selectedSalaryStat.gaji_pokok || 2500000).toLocaleString('id-ID')}</p>
                        </div>
                        <div>
                          <h5 className="text-[10px] font-medium uppercase text-white/20 tracking-widest mb-2">Uang Makan / Hari</h5>
                          <p className="text-md sm:text-lg font-medium text-white italic tracking-tighter">Rp {(selectedSalaryStat.uang_makan ?? 20000).toLocaleString('id-ID')}</p>
                        </div>
                        <div>
                          <h5 className="text-[10px] font-medium uppercase text-white/20 tracking-widest mb-2">Bonus Disiplin / Hari</h5>
                          <p className="text-md sm:text-lg font-medium text-white italic tracking-tighter">Rp {(selectedSalaryStat.bonus_disiplin ?? 5000).toLocaleString('id-ID')}</p>
                        </div>
                        <div>
                          <h5 className="text-[10px] font-medium uppercase text-white/20 tracking-widest mb-2">Hari Kerja</h5>
                          <p className="text-md sm:text-lg font-medium text-white italic tracking-tighter">{selectedSalaryStat.hari_kerja || 28} Hari</p>
                          <p className="text-[8px] font-medium text-emerald-400/80 uppercase tracking-wider mt-1.5 leading-normal max-w-[120px]">
                            Rumus: {(() => {
                              const isPKL = (selectedSalaryStat.divisi || selectedSalaryStat.Divisi || '').toUpperCase().includes('PKL');
                              const jatah = isPKL ? 4 : 3;
                              let daysInMonth = 30;
                              const periodStr = selectedSalaryStat.month || selectedSalaryStat.periode || selectedSalaryStat.periode_label || '';
                              const parts = periodStr.split('-');
                              if (parts.length >= 2) {
                                const y = parseInt(parts[0], 10);
                                const m = parseInt(parts[1], 10);
                                if (!isNaN(y) && !isNaN(m)) {
                                  daysInMonth = new Date(y, m, 0).getDate();
                                }
                              }
                              return `${daysInMonth} Hari - ${jatah} Hari Jatah Libur`;
                            })()}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <h5 className="text-[10px] font-medium uppercase text-amber-400/60 tracking-widest">Hari Izin / Sakit</h5>
                            <button
                              type="button"
                              onClick={() => {
                                const defaultDate = activeModalPeriod === new Date().toISOString().slice(0, 7)
                                  ? new Date().toISOString().slice(0, 10)
                                  : `${activeModalPeriod}-01`;
                                setIzinDialog({
                                  show: true,
                                  isEdit: false,
                                  data: {
                                    tanggal: defaultDate,
                                    keterangan: "Sakit",
                                    nama: selectedSalaryStat.nama || "",
                                    email: selectedSalaryStat.email || ""
                                  }
                                });
                              }}
                              className="p-1 bg-amber-500/20 text-amber-400 rounded-full hover:bg-amber-500/30 transition-all border border-amber-500/30"
                              title="Input Izin / Sakit"
                            >
                              <Plus size={11} />
                            </button>
                          </div>
                          <p className="text-md sm:text-lg font-medium text-amber-400 italic tracking-tighter">{selectedSalaryStat.hariIzinCount || 0} Hari</p>
                          {(() => {
                            const empNameLow = (selectedSalaryStat.nama || '').toLowerCase().trim();
                            const empIzins = hariIzin.filter(hi => {
                              const hiName = (hi.Nama || hi.nama || '').toLowerCase().trim();
                              const hiDate = parseSheetDate(hi.tanggal || hi.Tanggal);
                              return hiName === empNameLow && (!activeModalPeriod || hiDate.startsWith(activeModalPeriod));
                            });
                            if (empIzins.length === 0) return null;
                            return (
                              <div className="mt-2 space-y-1">
                                {empIzins.map((iz: any, idx: number) => {
                                  const dStr = parseSheetDate(iz.tanggal || iz.Tanggal);
                                  const ket = iz.keterangan || iz.Keterangan || iz.item || 'Sakit';
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      onClick={() =>
                                        setIzinDialog({
                                          show: true,
                                          isEdit: true,
                                          data: {
                                            tanggal: dStr,
                                            oldTanggal: dStr,
                                            keterangan: ket,
                                            nama: selectedSalaryStat.nama || '',
                                            email: selectedSalaryStat.email || ''
                                          }
                                        })
                                      }
                                      className="w-full flex items-center justify-between text-left px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-[10px] text-amber-300 transition-all"
                                    >
                                      <span className="truncate">{formatIndoDateShort(dStr)} • {ket}</span>
                                      <Pencil size={10} className="shrink-0 ml-1 opacity-70" />
                                    </button>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </div>
                      </div>

                      <div className="bg-white/5 p-6 rounded-[32px] border border-white/5">
                        <h5 className="text-[10px] font-medium uppercase text-white/20 tracking-widest mb-3 text-center">Cara Hitung Gaji Harian</h5>
                        <p className="text-md sm:text-lg font-medium text-white text-center italic tracking-tighter">
                           Rp {(selectedSalaryStat.gaji_pokok || 2500000).toLocaleString('id-ID')} / {selectedSalaryStat.hari_kerja || 28} = <span className="text-emerald-400">Rp {displayGajiHarian.toLocaleString('id-ID')}</span>
                        </p>
                      </div>
                    </div>

                    {/* NILAI POINT OMSET */}
                    <div className="mb-12 space-y-4">
                       <div className="flex items-center gap-2 mb-4">
                          <TrendingUp size={14} className="text-emerald-400" />
                          <h4 className="text-[10px] font-medium uppercase tracking-[0.2em] text-emerald-400 italic">Nilai Point Omset</h4>
                       </div>
                       
                       <div className="grid grid-cols-3 gap-3">
                          <div className="bg-white/5 p-4 rounded-2xl flex flex-col items-center border border-white/5">
                             <span className="text-[8px] font-medium text-white/20 mb-2 uppercase">1 - 10</span>
                             <span className="text-xs font-medium text-white italic tracking-tighter">Rp 5rb/Pt</span>
                          </div>
                          <div className="bg-white/5 p-4 rounded-2xl flex flex-col items-center border border-white/5">
                             <span className="text-[8px] font-medium text-white/20 mb-2 uppercase">11 - 20</span>
                             <span className="text-xs font-medium text-white italic tracking-tighter">Rp 10rb/Pt</span>
                          </div>
                          <div className="bg-white/5 p-4 rounded-2xl flex flex-col items-center border border-white/5">
                             <span className="text-[8px] font-medium text-white/20 mb-2 uppercase tracking-widest">&gt; 20 PT</span>
                             <span className="text-xs font-medium text-white italic tracking-tighter">Rp 15rb/Pt 🚀</span>
                          </div>
                       </div>
                       <p className="text-[8px] text-white/20 text-center font-medium tracking-widest uppercase mt-4 italic">1 point didapatkan dari omset kelipatan Rp 500.000/hari</p>
                    </div>
                  </>
                ) : (
                  <div className="mb-10 p-5 rounded-3xl bg-white/[0.03] border border-white/10 space-y-2">
                    <h4 className="text-[10px] font-medium uppercase tracking-[0.25em] text-white/45">
                      Sistem Penggajian Non-Aplikasi
                    </h4>
                    <p className="text-xs text-white/70 leading-relaxed">
                      {isFlat
                        ? `Karyawan ini menggunakan sistem Bulanan Flat (Rp ${(selectedSalaryStat.gaji_pokok || 0).toLocaleString('id-ID')} / bulan) tanpa absensi aplikasi. Gunakan bagian Potongan atau Kasbon di atas jika ada pengurangan.`
                        : `Karyawan ini menggunakan sistem Harian (Rp ${displayGajiHarian.toLocaleString('id-ID')} / hari) tanpa absensi aplikasi. Ubah jumlah hari masuk pada kotak Input Hari Masuk di atas, atau tambahkan Potongan / Kasbon bila diperlukan.`}
                    </p>
                  </div>
                )}

                {/* ACTION BUTTONS */}
                <div className="pt-6 space-y-4">
                   <div 
                      onClick={(e) => {
                          e.stopPropagation();
                          setTransferInput({ empEmail: selectedSalaryStat.email, month: selectedSalaryStat.month || Array.from(filterMonths)[0] });
                      }}
                      className="p-6 bg-emerald-500/10 border border-emerald-500/20 rounded-[32px] space-y-2 hover:bg-emerald-500/20 transition-all cursor-pointer group"
                   >
                        <div className="flex justify-between items-center">
                           <span className="text-[10px] font-medium text-emerald-400 group-hover:text-emerald-300 uppercase tracking-widest transition-colors italic">Tambah Bukti Transfer</span>
                           <ChevronRight size={16} className="text-emerald-500 group-hover:translate-x-1 transition-transform" />
                        </div>
                        <p className="text-[8px] text-white/20 uppercase font-medium tracking-widest mb-1 italic">Total Transferred: Rp {selectedSalaryStat.total_transferred?.toLocaleString('id-ID') || 0}</p>
                   </div>

                   <button 
                     onClick={() => setSelectedSalaryStat(null)}
                     className="w-full py-4 text-xs font-medium uppercase tracking-[0.2em] text-white bg-white/10 hover:bg-white/20 active:scale-95 transition-all rounded-[20px] border border-white/10 duration-150 shadow-lg cursor-pointer animate-in fade-in"
                   >
                     Tutup Rincian Gaji
                   </button>
                </div>
                    </>
                  );
                })()}
             </motion.div>

          </motion.div>
        )}
      </AnimatePresence>

      {/* POINT DETAILS OVERLAY MODAL */}
      <AnimatePresence>
        {showPointDetails && selectedSalaryStat && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-transparent"
            onClick={() => setShowPointDetails(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="w-full max-w-lg bg-white/[0.03] backdrop-blur-3xl rounded-[32px] p-6 shadow-[0_30px_70px_rgba(0,0,0,0.9)] border border-white/10 relative text-left max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y no-scrollbar scroll-smooth"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-white/5 mb-6">
                <div className="flex items-center gap-2">
                  <Star className="w-5 h-5 text-emerald-400 fill-emerald-400" />
                  <h3 className="text-md font-medium text-white uppercase tracking-tight">Rincian Point Omset Harian</h3>
                </div>
                <button
                  onClick={() => setShowPointDetails(false)}
                  className="p-1 text-white/40 hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Employee Meta Info */}
              <div className="bg-white/[0.03] p-4 rounded-2xl mb-6 border border-white/5">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-[12px] font-medium text-white uppercase tracking-tight">{selectedSalaryStat.nama}</p>
                    <p className="text-[8px] text-white/30 font-medium uppercase tracking-widest mt-0.5">{selectedSalaryStat.jabatan || selectedSalaryStat.divisi || 'KARYAWAN'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[12px] font-mono font-medium text-emerald-400 uppercase tracking-tight">
                      {selectedSalaryStat.periode_label ? getMonthLabel(selectedSalaryStat.periode_label) : ''}
                    </p>
                    <p className="text-[8px] text-white/30 font-medium uppercase tracking-widest mt-0.5">PERIODE</p>
                  </div>
                </div>
              </div>

              {/* Table / Breakdown list */}
              <div className="max-h-[250px] overflow-y-auto space-y-2 mb-6 scrollbar-thin scrollbar-thumb-white/10 pr-1">
                {(() => {
                  const hasImportKomisi = Array.isArray(selectedSalaryStat.import_komisi) && selectedSalaryStat.import_komisi.length > 0;
                  const hasPointList = Array.isArray(selectedSalaryStat.point_list) && selectedSalaryStat.point_list.length > 0;

                  if (hasImportKomisi) {
                    const sortedList = [...selectedSalaryStat.import_komisi].sort((a: any, b: any) => {
                      const da = a.dateKey || '';
                      const db = b.dateKey || '';
                      return da.localeCompare(db);
                    });

                    return (
                      <>
                        {/* Headers */}
                        <div className={`grid ${isOwnerUser ? 'grid-cols-3' : 'grid-cols-2'} text-center text-[8px] font-medium uppercase tracking-widest text-white/20 pb-2 border-b border-white/5 px-2`}>
                          <span className="text-left py-0.5">Tanggal</span>
                          {isOwnerUser && <span className="py-0.5">Omset Harian</span>}
                          <span className="text-right py-0.5">Nilai Point</span>
                        </div>

                        {sortedList.map((item: any, idx: number) => (
                          <div
                            key={`komisi-${idx}`}
                            className={`grid ${isOwnerUser ? 'grid-cols-3' : 'grid-cols-2'} items-center text-center bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:bg-white/[0.05] transition-all`}
                          >
                            <span className="text-[11px] font-medium text-white/80 text-left">
                              {formatIndoDate(item.dateKey || item.tanggal)}
                            </span>
                            {isOwnerUser && (
                              <span className="text-[11px] font-mono text-white/60">
                                Rp {(item.omset || 0).toLocaleString('id-ID')}
                              </span>
                            )}
                            <span className="text-[11px] font-medium text-emerald-400 text-right italic font-medium">
                              {item.point || 0} Pt
                            </span>
                          </div>
                        ))}
                      </>
                    );
                  } else if (hasPointList) {
                    const sortedList = [...selectedSalaryStat.point_list].sort((a: any, b: any) => {
                      const da = a.tanggal ? new Date(a.tanggal).getTime() : 0;
                      const db = b.tanggal ? new Date(b.tanggal).getTime() : 0;
                      return da - db;
                    });

                    return (
                      <>
                        {/* Headers */}
                        <div className="grid grid-cols-3 text-center text-[8px] font-medium uppercase tracking-widest text-white/20 pb-2 border-b border-white/5 px-2">
                          <span className="text-left py-0.5">Tanggal</span>
                          <span className="py-0.5">Keterangan / Sumber</span>
                          <span className="text-right py-0.5">Nilai Point</span>
                        </div>

                        {sortedList.map((item: any, idx: number) => (
                          <div
                            key={`point-${idx}`}
                            className="grid grid-cols-3 items-center text-center bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:bg-white/[0.05] transition-all"
                          >
                            <span className="text-[11px] font-medium text-white/80 text-left">
                              {formatIndoDate(item.tanggal)}
                            </span>
                            <span className="text-[11px] font-medium text-white/60">
                              {item.item || "Input Poin"}
                            </span>
                            <span className="text-[11px] font-medium text-emerald-400 text-right italic font-medium">
                              {item.point || 0} Pt
                            </span>
                          </div>
                        ))}
                      </>
                    );
                  } else {
                    return (
                      <>
                        {/* Headers */}
                        <div className="grid grid-cols-3 text-center text-[8px] font-medium uppercase tracking-widest text-white/20 pb-2 border-b border-white/5 px-2">
                          <span className="text-left py-0.5">Tanggal</span>
                          <span className="py-0.5">Keterangan</span>
                          <span className="text-right py-0.5">Nilai Point</span>
                        </div>

                        <div className="grid grid-cols-3 items-center text-center bg-white/[0.02] border border-white/5 rounded-xl p-3 hover:bg-white/[0.05] transition-all">
                          <span className="text-[11px] font-medium text-white/80 text-left">
                            Bulan ini
                          </span>
                          <span className="text-[11px] font-medium text-white/60 text-center">
                            Akumulasi Poin / Input Manual
                          </span>
                          <span className="text-[11px] font-medium text-emerald-400 text-right italic font-medium">
                            {selectedSalaryStat.total_point || 0} Pt
                          </span>
                        </div>
                      </>
                    );
                  }
                })()}
              </div>

              {/* Aturan Point */}
              <div className="p-4 bg-emerald-500/5 rounded-2xl border border-emerald-500/10 mb-6">
                <span className="text-[8px] font-medium text-emerald-400 uppercase tracking-widest block mb-2">ATURAN NILAI POINT OMSET:</span>
                <div className="grid grid-cols-3 gap-2 text-center text-[10px] text-white/60 font-medium">
                  <div className="border-r border-white/5 pr-1">
                    <span className="block text-white/40 text-[8px] font-medium uppercase">1 - 10 PT</span>
                    <span className="font-medium text-emerald-400">Rp 5.000 / Pt</span>
                  </div>
                  <div className="border-r border-white/5 px-1">
                    <span className="block text-white/40 text-[8px] font-medium uppercase">11 - 20 PT</span>
                    <span className="font-medium text-emerald-400">Rp 10.000 / Pt</span>
                  </div>
                  <div className="pl-1">
                    <span className="block text-white/40 text-[8px] font-medium uppercase">&gt; 20 PT</span>
                    <span className="font-medium text-emerald-400">Rp 15.000 / Pt</span>
                  </div>
                </div>
              </div>

              {/* Summary Calculations */}
              <div className="bg-white/[0.03] p-4 rounded-2xl border border-white/5 space-y-2 mb-6">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-white/40 font-medium uppercase text-[9px]">Total Point Terkumpul:</span>
                  <span className="text-white font-mono font-medium">{selectedSalaryStat.total_point || 0} Point</span>
                </div>
                {selectedSalaryStat.total_point > 0 && (
                  <>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-white/40 font-medium uppercase text-[9px]">Nilai Bracket Rate:</span>
                      <span className="text-white font-mono font-medium">
                        Rp {((selectedSalaryStat.point_rp || 0) / (selectedSalaryStat.total_point || 1)).toLocaleString('id-ID')} / Pt
                      </span>
                    </div>
                    <div className="border-t border-white/5 my-2 pt-2 flex justify-between items-center">
                      <span className="text-emerald-400 font-medium uppercase text-[10px] tracking-tight">Kalkulasi:</span>
                      <span className="text-md font-medium text-emerald-400 font-medium">
                        {selectedSalaryStat.total_point} Pt × Rp {((selectedSalaryStat.point_rp || 0) / (selectedSalaryStat.total_point || 1)).toLocaleString('id-ID')} = Rp {(selectedSalaryStat.point_rp || 0).toLocaleString('id-ID')}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {/* Close Button */}
              <button
                onClick={() => setShowPointDetails(false)}
                className="w-full py-4 text-xs font-medium uppercase tracking-[0.2em] text-white bg-emerald-600 hover:bg-emerald-500 hover:shadow-lg transition-all rounded-2xl border border-emerald-500/10 active:scale-95 duration-150"
              >
                Tutup & Kembali ke Gaji
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* COMMISSION DETAILS OVERLAY MODAL */}
      <AnimatePresence>
        {showCommissionDetails && selectedSalaryStat && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-transparent"
            onClick={() => setShowCommissionDetails(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="w-full max-w-lg bg-[#0e2723]/95 backdrop-blur-3xl rounded-[32px] border border-emerald-500/20 relative text-left h-[90vh] max-h-[800px] flex flex-col text-white shadow-[0_30px_70px_rgba(0,0,0,0.9)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Background gradient decor */}
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[100px] -mr-32 -mt-32 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-64 h-64 bg-teal-500/10 blur-[100px] -ml-32 -mb-32 pointer-events-none" />

              {/* Header - Non Scrollable with Integrated Tab Switcher */}
              <div className="p-6 pb-4 border-b border-white/5 relative z-10 shrink-0 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-md font-medium text-white uppercase tracking-tight">Rincian Komisi</h3>
                  </div>
                  <button
                    onClick={() => setShowCommissionDetails(false)}
                    className="p-1 text-white/40 hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Tab Switcher - Pill design */}
                <div className="flex bg-white/[0.02] border border-white/5 p-1 rounded-2xl">
                  <button
                    onClick={() => setCommissionTab('treatment')}
                    className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer text-center ${
                      commissionTab === 'treatment'
                        ? 'bg-[#0e4b3e] text-emerald-400 border border-emerald-500/20 shadow-md'
                        : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    Treatment
                  </button>
                  <button
                    onClick={() => setCommissionTab('produk')}
                    className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer text-center ${
                      commissionTab === 'produk'
                        ? 'bg-[#0e4b3e] text-emerald-400 border border-emerald-500/20 shadow-md'
                        : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    Produk
                  </button>
                  <button
                    onClick={() => setCommissionTab('tambahan')}
                    className={`flex-1 py-2.5 text-xs font-semibold rounded-xl transition-all cursor-pointer text-center ${
                      commissionTab === 'tambahan'
                        ? 'bg-[#0e4b3e] text-emerald-400 border border-emerald-500/20 shadow-md'
                        : 'text-white/40 hover:text-white/80'
                    }`}
                  >
                    Tambahan
                  </button>
                </div>
              </div>

              {/* Scrollable Body Container */}
              <div
                className="flex-1 overflow-y-auto overscroll-contain touch-pan-y no-scrollbar p-6 space-y-6 relative z-10"
                style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
              >
                {commissionTab === 'treatment' && (
                  <>
                    {/* Tab Treatment Content */}
                    {(() => {
                      const targetVal = selectedSalaryStat.target_layanan_val || 0;
                      const omsetLayanan = selectedSalaryStat.total_omset_layanan || 0;
                      const pct = targetVal > 0 ? Math.round((omsetLayanan / targetVal) * 100) : 100;
                      const hasReached = selectedSalaryStat.has_reached_target || false;
                      const isStylist = selectedSalaryStat.is_stylist || false;
                      const isTherapist = selectedSalaryStat.is_therapist || false;

                      return (
                        <div className="bg-white/[0.03] p-5 rounded-[24px] border border-white/5 space-y-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="text-xs font-medium uppercase tracking-wider text-white/90">Target Omset Treatment</h4>
                              <p className="text-[10px] text-white/40 font-medium mt-1">Status Pencapaian</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {hasReached ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/10">
                                  Mencapai Target 🚀
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-medium bg-amber-500/20 text-amber-400 border border-amber-500/10">
                                  Berjalan ⏳
                                </span>
                              )}
                              <span className="text-sm font-medium text-white font-mono">{pct}%</span>
                            </div>
                          </div>

                          {/* Progress Bar */}
                          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, pct)}%` }}
                              transition={{ duration: 0.5, ease: "easeOut" }}
                              className="h-full rounded-full bg-emerald-400"
                            />
                          </div>

                          {/* Details Row */}
                          <div className="space-y-2 pt-1 text-xs">
                            {isOwnerUser && (
                              <>
                                <div className="flex justify-between items-center">
                                  <span className="text-white/50 font-medium">Omset Treatment Saat Ini:</span>
                                  <span className="font-mono font-medium text-white">Rp {omsetLayanan.toLocaleString('id-ID')}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                  <span className="text-white/50 font-medium">Target Minimal:</span>
                                  <span className="font-mono font-medium text-white">Rp {targetVal.toLocaleString('id-ID')}</span>
                                </div>
                              </>
                            )}
                            <div className="flex justify-between items-center">
                              <span className="text-white/50 font-medium">Poin Produk Terjual:</span>
                              <span className="font-mono font-medium text-white">
                                {selectedSalaryStat.total_products_sold || 0} poin
                              </span>
                            </div>
                          </div>

                          {/* Syarat Aturan Text */}
                          <div className="text-[10px] text-white/40 italic font-medium pt-2 border-t border-white/5">
                            {selectedSalaryStat.is_pkl ? (
                              "* Status PKL: Target omset treatment adalah Rp 0 (tidak mendapatkan komisi)."
                            ) : (
                              `* Aturan Target: Jika total poin produk ≥ 10 poin, target omset otomatis turun menjadi maksimal Rp 6.000.000. Jika di bawah 10 poin, target normal: Rp ${(selectedSalaryStat.target_omset_master || 0).toLocaleString('id-ID')}.`
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Komisi Lainnya (Manual / Sheet) */}
                    {(selectedSalaryStat.komisi_list || []).length > 0 && (
                      <div className="space-y-3">
                        <h4 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40 italic">Komisi Lainnya</h4>
                        <div className="bg-white/[0.03] p-4 rounded-[24px] border border-white/5 space-y-2.5">
                          {(selectedSalaryStat.komisi_list || []).map((item: any, i: number) => (
                            <div key={i} className="flex justify-between items-center py-1.5 border-b border-white/5 last:border-0">
                              <div className="flex flex-col">
                                <span className="text-xs font-medium text-white">{item.item}</span>
                                {item.tanggal && (
                                  <span className="text-[8px] text-white/30 font-medium uppercase tracking-wider mt-0.5">
                                    {formatIndoDate(item.tanggal)}
                                  </span>
                                )}
                              </div>
                              <span className="text-xs font-medium text-white font-mono">
                                +Rp {(item.nominal || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}



                    {/* Rincian Komisi Harian - Table Format */}
                    <div className="space-y-3">
                      {(() => {
                        const list = selectedSalaryStat.import_komisi || [];
                        const daysInMonth = (() => {
                          let dim = 30;
                          const periodStr = selectedSalaryStat.month || selectedSalaryStat.periode || selectedSalaryStat.periode_label || '';
                          const parts = periodStr.split('-');
                          if (parts.length >= 2) {
                            const y = parseInt(parts[0], 10);
                            const m = parseInt(parts[1], 10);
                            if (!isNaN(y) && !isNaN(m)) {
                              dim = new Date(y, m, 0).getDate();
                            }
                          }
                          return dim;
                        })();

                        if (loadingDetailPayload && list.length === 0) {
                          return (
                            <div className="text-center py-8 text-white/50 text-xs font-medium flex flex-col items-center gap-2">
                              <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                              <span>Memuat rincian komisi harian...</span>
                            </div>
                          );
                        }
                        if (list.length === 0) {
                          return (
                            <div className="text-center py-8 text-white/30 text-xs font-medium bg-white/[0.01] border border-white/5 rounded-3xl">
                              Tidak ada data rincian komisi harian.
                            </div>
                          );
                        }

                        const sortedList = [...list].sort((a: any, b: any) => {
                          const da = a.dateKey || '';
                          const db = b.dateKey || '';
                          return da.localeCompare(db);
                        });

                        return (
                          <div className="space-y-3">
                            <h4 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40 italic">
                              DAFTAR TREATMENT TANGGAL 1-{daysInMonth}
                            </h4>
                            
                            <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden p-4">
                              <div className={`grid ${isOwnerUser ? 'grid-cols-3' : 'grid-cols-2'} text-[10px] font-medium uppercase tracking-wider text-white/30 pb-2.5 border-b border-white/5 px-2 font-mono`}>
                                <span>TANGGAL</span>
                                {isOwnerUser && <span className="text-center">OMSET</span>}
                                <span className="text-right">KOMISI</span>
                              </div>
                              
                              <div className="divide-y divide-white/[0.03] max-h-[480px] overflow-y-auto no-scrollbar pr-1 mt-1">
                                {sortedList.map((item: any, idx: number) => {
                                  const formattedDate = formatIndoDateShort(item.dateKey || item.tanggal);
                                  return (
                                    <div
                                      key={`treatment-day-${idx}`}
                                      className={`grid ${isOwnerUser ? 'grid-cols-3' : 'grid-cols-2'} items-center py-3 px-2 hover:bg-white/[0.02] transition-all`}
                                    >
                                      <span className="text-xs font-semibold text-white/95">{formattedDate}</span>
                                      {isOwnerUser && (
                                        <span className="text-xs font-mono text-center text-white/60">
                                          Rp {(item.net_layanan || 0).toLocaleString('id-ID')}
                                        </span>
                                      )}
                                      <span className="text-xs font-mono text-right text-emerald-400 font-semibold">
                                        Rp {(item.komisi_layanan || 0).toLocaleString('id-ID')}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </>
                )}

                {commissionTab === 'produk' && (
                  <>
                    {/* Tab Penjualan Produk Content */}
                    <div className="bg-white/[0.03] p-5 rounded-[24px] border border-white/5 space-y-3">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="text-xs font-medium uppercase tracking-wider text-white/90">Poin Produk Terjual</h4>
                          <p className="text-[10px] text-white/40 font-medium mt-1">Total Poin yang Dikumpulkan</p>
                        </div>
                        <span className="text-xl font-bold text-emerald-400 font-mono">
                          {selectedSalaryStat.total_products_sold || 0} Poin
                        </span>
                      </div>
                      <div className="text-[10px] text-white/40 italic font-medium pt-2 border-t border-white/5">
                        * Tiap produk memiliki nilai poin tertentu. Jika total poin ≥ 10, target omset treatment turun menjadi maksimal Rp 6.000.000.
                      </div>
                    </div>

                    {/* Product Sales Lists */}
                    {(() => {
                      const localParseToDateKey = (dateStr: any): string => {
                        if (!dateStr) return '';
                        const trimDate = String(dateStr).trim();
                        if (/^\d{4}-\d{2}-\d{2}/.test(trimDate)) return trimDate.substring(0, 10);
                        return trimDate;
                      };

                      const productGrouped = (() => {
                        const groups: { [date: string]: { date: string; dateKey: string; totalPoints: number; items: any[] } } = {};
                        const list = selectedSalaryStat.transaksi_prod || [];
                        const ptsList = selectedSalaryStat.point_produk || [];
                        
                        list.forEach((item: any) => {
                          const rawDate = item.tanggal || item.dateKey || '';
                          const dateKey = localParseToDateKey(rawDate);
                          if (!dateKey) return;
                          
                          const info = getProductPointAndKomisi(item, ptsList);
                          const qty = Number(item.jumlah || item.qty || 1);
                          const pts = info.point * qty;
                          const price = Number(item.harga_item || item.harga || 0);
                          const komisiVal = info.komisi * qty;
                          
                          if (!groups[dateKey]) {
                            groups[dateKey] = {
                              date: item.tanggal || dateKey,
                              dateKey: dateKey,
                              totalPoints: 0,
                              items: []
                            };
                          }
                          
                          groups[dateKey].totalPoints += pts;
                          groups[dateKey].items.push({
                            name: item.item || item.produk || "Produk",
                            qty: qty,
                            price: price,
                            points: pts,
                            komisi: komisiVal
                          });
                        });
                        
                        return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
                      })();

                      return (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40 italic">
                            PENJUALAN PRODUK
                          </h4>
                          
                          <div className="space-y-3 max-h-[480px] overflow-y-auto no-scrollbar pr-1">
                            {productGrouped.length === 0 ? (
                              <div className="text-center py-12 text-white/30 text-xs font-medium bg-white/[0.01] border border-white/5 rounded-3xl">
                                Tidak ada transaksi penjualan produk bulan ini.
                              </div>
                            ) : (
                              productGrouped.map((group, gIdx) => (
                                <div key={`group-${gIdx}`} className="bg-white/[0.02] border border-white/5 rounded-3xl p-5 space-y-3.5">
                                  {/* Header */}
                                  <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                                    <span className="text-xs font-semibold text-white/95">{formatIndoDate(group.dateKey || group.date)}</span>
                                    <span className="px-2.5 py-0.5 rounded-full text-[9px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/10">
                                      +{group.totalPoints} Poin
                                    </span>
                                  </div>
                                  
                                  {/* Items */}
                                  <div className="space-y-3.5">
                                    {group.items.map((it: any, iIdx: number) => (
                                      <div key={`it-${iIdx}`} className="flex justify-between items-start">
                                        <div className="space-y-1">
                                          <span className="text-xs font-semibold text-white/90 block">{it.name}</span>
                                          <span className="text-[10px] text-white/40 font-medium font-mono">
                                            {it.qty} pcs @ Rp {it.price.toLocaleString('id-ID')}
                                          </span>
                                        </div>
                                        <div className="text-right space-y-1">
                                          <span className="text-xs font-mono font-semibold text-white block">
                                            Rp {it.komisi.toLocaleString('id-ID')}
                                          </span>
                                          <span className="text-[10px] text-emerald-400 font-medium font-mono block">
                                            +{it.points} Pt
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {/* Referensi Poin Produk Card */}
                    {(() => {
                      const ptsList = selectedSalaryStat.point_produk || [];
                      const listToUse = ptsList.length > 0 ? ptsList : DEFAULT_POINT_PRODUK;
                      return (
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40 italic">
                            REFERENSI POIN & KOMISI PRODUK
                          </h4>
                          <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-4 space-y-2">
                            <div className="grid grid-cols-3 text-[9px] font-medium uppercase tracking-wider text-white/30 pb-2 border-b border-white/5 px-1 font-mono">
                              <span>NAMA PRODUK</span>
                              <span className="text-center">POIN</span>
                              <span className="text-right">KOMISI</span>
                            </div>
                            <div className="divide-y divide-white/[0.03] max-h-[220px] overflow-y-auto no-scrollbar pr-1">
                              {listToUse.map((p: any, idx: number) => (
                                <div key={`ref-prod-${idx}`} className="grid grid-cols-3 items-center py-2.5 px-1 hover:bg-white/[0.01] transition-all">
                                  <span className="text-xs font-semibold text-white/80">{p.produk}</span>
                                  <span className="text-xs font-mono text-center text-emerald-400 font-semibold">{p.point} Pt</span>
                                  <span className="text-xs font-mono text-right text-white/60">Rp {(p.komisi || 0).toLocaleString('id-ID')}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </>
                )}

                {commissionTab === 'tambahan' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40 italic">
                        KOMISI TAMBAHAN
                      </h4>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const activePeriod =
                              selectedSalaryStat?.month ||
                              selectedSalaryStat?.periode ||
                              Array.from(filterMonths)[0] ||
                              new Date().toISOString().slice(0, 7);
                            const todayISO = new Date().toISOString().slice(0, 10);
                            const defaultDate = todayISO.startsWith(activePeriod) ? todayISO : `${activePeriod}-01`;
                            setBulkKomisiTambahanDialog({
                              show: true,
                              tanggal: defaultDate,
                              item: '',
                              defaultNominal: '50000',
                              branchFilter: 'All',
                              searchQuery: '',
                              selectedMap: {}
                            });
                          }}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-emerald-300 border border-white/10 text-[10px] font-semibold uppercase tracking-wider transition-all active:scale-95"
                        >
                          <Plus size={11} />
                          <span>Massal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setKomisiTambahanDialog({
                              show: true,
                              isEdit: false,
                              data: {
                                tanggal: new Date().toISOString().slice(0, 10),
                                item: "",
                                nominal: "",
                                email: selectedSalaryStat?.email || "",
                                nama: selectedSalaryStat?.nama || ""
                              }
                            })
                          }
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 text-[10px] font-semibold uppercase tracking-wider transition-all active:scale-95"
                        >
                          <Plus size={12} />
                          <span>Tambah Komisi</span>
                        </button>
                      </div>
                    </div>
                    
                    <div className="space-y-3 max-h-[480px] overflow-y-auto no-scrollbar pr-1">
                      {(selectedSalaryStat.komisi_tambahan_list || []).length === 0 ? (
                        <div className="text-center py-12 text-white/30 text-xs font-medium bg-white/[0.01] border border-white/5 rounded-3xl">
                          Tidak ada data komisi tambahan bulan ini.
                        </div>
                      ) : (
                        (selectedSalaryStat.komisi_tambahan_list || []).map((item: any, idx: number) => (
                          <button
                            type="button"
                            key={`tambahan-${idx}`}
                            onClick={() => {
                              const parsedDate = parseSheetDate(item.tanggal);
                              setKomisiTambahanDialog({
                                show: true,
                                isEdit: true,
                                data: {
                                  tanggal: /^\d{4}-\d{2}-\d{2}$/.test(parsedDate) ? parsedDate : new Date().toISOString().slice(0, 10),
                                  item: item.item || item.keterangan || "Komisi Tambahan",
                                  nominal: String(item.nominal || 0),
                                  email: selectedSalaryStat?.email || "",
                                  nama: selectedSalaryStat?.nama || "",
                                  oldData: item
                                }
                              });
                            }}
                            className="w-full text-left bg-white/[0.02] border border-white/5 rounded-[24px] p-5 flex justify-between items-center hover:bg-white/[0.06] transition-all group active:scale-[0.99]"
                          >
                            <div className="space-y-1">
                              <p className="text-xs font-semibold text-white/95 group-hover:text-emerald-300 transition-colors flex items-center gap-1.5">
                                <span>{item.item || item.keterangan || "Komisi Tambahan"}</span>
                                <Pencil size={11} className="opacity-40 group-hover:opacity-100" />
                              </p>
                              <p className="text-[10px] text-white/40 font-medium">
                                {formatIndoDate(item.tanggal)}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-emerald-400 font-mono">
                              +Rp {(item.nominal || 0).toLocaleString('id-ID')}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky/Freeze Footer Summary Box */}
              <div className="p-6 border-t border-white/10 bg-black/45 rounded-b-[32px] space-y-4 relative z-20">
                <div className="space-y-3">
                  {/* Baris 1: Total Komisi Treatment */}
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-white/50 font-medium">Total Komisi Treatment</span>
                      {selectedSalaryStat.has_reached_target ? (
                        <span className="px-2 py-0.5 rounded-full text-[8px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/10">
                          Cair
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[8px] font-medium bg-red-500/20 text-red-400 border border-red-500/10">
                          Tidak Cair
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-medium text-white">
                      Rp {Math.max(selectedSalaryStat.total_komisi_layanan_raw || 0, selectedSalaryStat.komisi_layanan || 0).toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Baris 2: Total Komisi Produk */}
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-white/50 font-medium">Total Komisi Produk</span>
                      <span className="px-2 py-0.5 rounded-full text-[8px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/10">
                        Selalu Cair
                      </span>
                    </div>
                    <span className="font-mono font-medium text-white">
                      Rp {(selectedSalaryStat.komisi_produk || 0).toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Baris 2b: Total Point Produk */}
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-white/40 font-medium">Total Point Produk</span>
                    </div>
                    <span className="font-mono font-medium text-emerald-400">
                      {(selectedSalaryStat.total_products_sold || 0)} Pt
                    </span>
                  </div>

                  {/* Baris 3: Total Komisi Tambahan */}
                  <div className="flex justify-between items-center text-xs">
                    <div className="flex items-center gap-2">
                      <span className="text-white/50 font-medium">Total Komisi Tambahan</span>
                      <span className="px-2 py-0.5 rounded-full text-[8px] font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/10">
                        Selalu Cair
                      </span>
                    </div>
                    <span className="font-mono font-medium text-white">
                      Rp {(selectedSalaryStat.komisi_tambahan || 0).toLocaleString('id-ID')}
                    </span>
                  </div>

                  {/* Baris 3: Gaji Komisi Cair */}
                  <div className="border-t border-white/10 pt-3 flex justify-between items-center">
                    <span className="text-emerald-400 font-medium uppercase text-[10px] tracking-wider">Gaji Komisi Cair:</span>
                    <span className="text-lg font-medium text-emerald-400 font-mono">
                      Rp {(selectedSalaryStat.total_komisi || 0).toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EDIT TIME MODAL */}
      <AnimatePresence>
        {editingEntry && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[135] flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
            onClick={() => setEditingEntry(null)}
          >
             <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="w-full max-w-sm bg-white/[0.03] backdrop-blur-3xl rounded-[32px] p-8 shadow-2xl border border-white/5"
               onClick={e => e.stopPropagation()}
             >
                <div className="w-12 h-1 bg-white/10 rounded-full mx-auto mb-8 opacity-50" />
                <h3 className="text-white font-medium uppercase text-[10px] mb-6 tracking-[0.3em] text-center border-b border-white/5 pb-4">Update Jam {editingEntry.jenis}</h3>
                
                <div className="flex flex-col gap-6">
                   {editingEntry.current === '-:-' && !editingEntry.existingCabang && (
                       <div className="flex flex-col gap-3">
                          <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.3em] ml-1">Pilih Cabang</label>
                          <select 
                            value={selectedEditCabang}
                            onChange={(e) => setSelectedEditCabang(e.target.value)}
                            className="bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-medium text-white outline-none focus:border-emerald-500/50 transition-all"
                          >
                             <option value="" disabled>-- Pilih Cabang --</option>
                             {availableCabang.map(c => (
                               <option key={c} value={c} className="bg-zinc-900">{c}</option>
                             ))}
                          </select>
                       </div>
                    )}
                   <div className="flex flex-col gap-3">
                      <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.3em] ml-1">Jam Baru (24h format)</label>
                      <input 
                        type="time" 
                        value={newTimeVal}
                        onChange={(e) => setNewTimeVal(e.target.value)}
                        className="bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-xl font-mono text-white outline-none focus:border-emerald-500/50 transition-all text-center"
                      />
                   </div>
                   
                   <div className="grid grid-cols-2 gap-3 mt-2">
                      <button 
                        onClick={() => setEditingEntry(null)}
                        className="py-4 text-[9px] font-medium uppercase tracking-widest text-white/30 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors"
                      >
                        Batal
                      </button>
                      <button 
                        onClick={handleTimeUpdate}
                        disabled={isUpdatingTime}
                        className="py-4 text-[9px] font-medium uppercase tracking-widest bg-emerald-500 text-zinc-950 rounded-2xl shadow-xl shadow-emerald-500/20 disabled:opacity-50 active:scale-95 transition-all"
                      >
                        {isUpdatingTime ? "Menyimpan..." : "Simpan"}
                      </button>
                   </div>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* TRANSFER INPUT MODAL */}
      <AnimatePresence>
        {transferInput && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm"
            onClick={() => setTransferInput(null)}
          >
             <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="w-full max-w-xs bg-white/[0.03] backdrop-blur-3xl border border-white/5 rounded-[32px] p-8 shadow-2xl"
               onClick={e => e.stopPropagation()}
             >
                <div className="flex items-center gap-3 mb-8">
                   <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
                      <Wallet size={18} className="text-emerald-400" />
                   </div>
                   <div>
                      <h3 className="text-white font-medium uppercase text-[10px] tracking-widest">Input Transfer</h3>
                      <p className="text-[8px] text-white/30 uppercase font-medium">{transferInput?.month}</p>
                   </div>
                </div>
                
                <div className="space-y-6">
                   {(() => {
                      const sisaGaji = dashboardData.gajiStats.find(e => e.email === transferInput?.empEmail)?.sisa_gaji || 0;
                      return (
                        <div 
                           className="flex justify-between items-center bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-2xl cursor-pointer hover:bg-emerald-500/20 active:scale-95 transition-all"
                           onClick={() => {
                              setTransferAmount(sisaGaji.toString());
                           }}
                        >
                           <span className="text-[10px] font-medium text-emerald-400 uppercase tracking-widest">Sisa Gaji (Klik Kopas)</span>
                           <span className="text-sm font-bold text-emerald-400">Rp {sisaGaji.toLocaleString('id-ID')}</span>
                        </div>
                      );
                   })()}
                   <div className="space-y-2">
                       <label className="text-[8px] font-medium text-white/30 uppercase tracking-[0.2em] ml-1">Nominal (Rp)</label>
                       <input 
                         type="number"
                         placeholder="0"
                         value={transferAmount}
                         onChange={(e) => setTransferAmount(e.target.value)}
                         className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-xl font-medium text-white outline-none focus:border-emerald-500/50 transition-all text-center"
                       />
                   </div>
                   
                   <div className="space-y-2">
                       <label className="text-[8px] font-medium text-white/30 uppercase tracking-[0.2em] ml-1">Tanggal Transfer</label>
                       <input 
                         type="date"
                         value={transferDate}
                         onChange={(e) => setTransferDate(e.target.value)}
                         className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 px-6 text-sm font-medium text-white outline-none focus:border-emerald-500/50 transition-all text-center"
                       />
                   </div>
                   
                   <div className="grid grid-cols-2 gap-3 mt-4">
                      <button 
                        onClick={() => setTransferInput(null)}
                        className="py-4 text-[9px] font-medium uppercase tracking-widest text-white/30 bg-white/5 rounded-2xl hover:bg-white/10 transition-colors"
                      >
                        Batal
                      </button>
                      <button 
                         onClick={addTransfer} disabled={isSubmittingTransfer}
                         className="py-4 text-[9px] font-medium uppercase tracking-widest bg-emerald-500 text-zinc-950 rounded-2xl shadow-xl shadow-emerald-500/20 active:scale-95 transition-all disabled:opacity-50"
                      >
                        {isSubmittingTransfer ? 'Menyimpan...' : 'Simpan'}
                      </button>
                   </div>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KASBON MODAL */}
      <AnimatePresence>
        {kasbonDialog.show && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
            onClick={() => setKasbonDialog(prev => ({ ...prev, show: false }))}
          >
             <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="w-full max-w-md max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y !bg-zinc-900/95 !backdrop-blur-3xl !rounded-[28px] p-6 shadow-2xl border border-white/10"
               style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
               onClick={e => e.stopPropagation()}
             >
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5 opacity-50" />
                <h3 className="text-emerald-400 font-medium uppercase text-[10px] mb-1 tracking-[0.25em] text-center italic">
                   {kasbonDialog.isEdit ? "Edit / Sesuaikan Kasbon" : "Tambah Kasbon Baru"}
                </h3>
                <p className="text-[11px] text-white/60 text-center mb-4 font-medium border-b border-white/10 pb-3">
                   {kasbonDialog.data.nama || selectedSalaryStat?.nama || ""} • Periode {(kasbonDialog.data.tanggal || "").slice(0, 7)}
                </p>
                
                <div className="flex flex-col gap-4">
                   {kasbonDialog.isEdit && (
                     <div className="bg-white/5 border border-white/10 rounded-2xl p-3.5 space-y-3">
                       <div className="flex items-center justify-between text-[10px]">
                         <span className="text-white/50 uppercase tracking-wider">Nominal Awal</span>
                         <span className="text-white font-mono font-medium">
                           Rp {(Number(kasbonDialog.data.oldData?.nominal) || 0).toLocaleString('id-ID')}
                         </span>
                       </div>

                       <div className="grid grid-cols-3 gap-1.5 bg-black/40 p-1 rounded-xl border border-white/5">
                         <button
                           type="button"
                           onClick={() => {
                             setKasbonAdjustMode('direct');
                             setKasbonAdjustAmount('');
                           }}
                           className={`py-2 px-2 rounded-lg text-[9px] font-medium uppercase tracking-wider transition-all ${
                             kasbonAdjustMode === 'direct'
                               ? 'bg-white/15 text-white shadow'
                               : 'text-white/50 hover:text-white'
                           }`}
                         >
                           Edit Langsung
                         </button>
                         <button
                           type="button"
                           onClick={() => {
                             setKasbonAdjustMode('add');
                             setKasbonAdjustAmount('');
                             const base = Number(kasbonDialog.data.oldData?.nominal) || 0;
                             setKasbonDialog(prev => ({ ...prev, data: { ...prev.data, nominal: String(base) } }));
                           }}
                           className={`py-2 px-2 rounded-lg text-[9px] font-medium uppercase tracking-wider transition-all ${
                             kasbonAdjustMode === 'add'
                               ? 'bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 shadow'
                               : 'text-white/50 hover:text-emerald-300'
                           }`}
                         >
                           + Tambah
                         </button>
                         <button
                           type="button"
                           onClick={() => {
                             setKasbonAdjustMode('subtract');
                             setKasbonAdjustAmount('');
                             const base = Number(kasbonDialog.data.oldData?.nominal) || 0;
                             setKasbonDialog(prev => ({ ...prev, data: { ...prev.data, nominal: String(base) } }));
                           }}
                           className={`py-2 px-2 rounded-lg text-[9px] font-medium uppercase tracking-wider transition-all ${
                             kasbonAdjustMode === 'subtract'
                               ? 'bg-amber-500/30 text-amber-300 border border-amber-500/40 shadow'
                               : 'text-white/50 hover:text-amber-300'
                           }`}
                         >
                           - Kurangi
                         </button>
                       </div>

                       {kasbonAdjustMode !== 'direct' && (
                         <div className="space-y-2.5 pt-1">
                           <label className="text-[8px] font-medium uppercase tracking-[0.2em] text-white/70 block">
                             {kasbonAdjustMode === 'add'
                               ? 'Masukkan Nominal Tambahan Kasbon (+)'
                               : 'Masukkan Nominal Pengurangan / Cicilan (-)'}
                           </label>
                           <input
                             type="number"
                             value={kasbonAdjustAmount}
                             onChange={(e) => {
                               const valStr = e.target.value;
                               setKasbonAdjustAmount(valStr);
                               const delta = Number(String(valStr).replace(/[^\d]/g, '')) || 0;
                               const base = Number(kasbonDialog.data.oldData?.nominal) || 0;
                               const nextNom =
                                 kasbonAdjustMode === 'add' ? base + delta : Math.max(0, base - delta);
                               setKasbonDialog(prev => ({
                                 ...prev,
                                 data: { ...prev.data, nominal: String(nextNom) }
                               }));
                             }}
                             placeholder={kasbonAdjustMode === 'add' ? 'Contoh: 50000' : 'Contoh: 50000'}
                             className="w-full bg-black/40 border border-white/20 rounded-xl py-2.5 px-3.5 text-sm font-mono text-white outline-none focus:border-emerald-500/50 transition-all"
                           />
                           <div className="flex flex-wrap gap-1.5">
                             {[25000, 50000, 100000, 150000, 200000].map((chip) => (
                               <button
                                 key={chip}
                                 type="button"
                                 onClick={() => {
                                   const currentDelta = Number(String(kasbonAdjustAmount).replace(/[^\d]/g, '')) || 0;
                                   const nextDelta = currentDelta + chip;
                                   setKasbonAdjustAmount(String(nextDelta));
                                   const base = Number(kasbonDialog.data.oldData?.nominal) || 0;
                                   const nextNom =
                                     kasbonAdjustMode === 'add'
                                       ? base + nextDelta
                                       : Math.max(0, base - nextDelta);
                                   setKasbonDialog(prev => ({
                                     ...prev,
                                     data: { ...prev.data, nominal: String(nextNom) }
                                   }));
                                 }}
                                 className={`px-2.5 py-1 rounded-lg text-[9px] font-mono font-medium border transition-all ${
                                   kasbonAdjustMode === 'add'
                                     ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                                     : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                                 }`}
                               >
                                 {kasbonAdjustMode === 'add' ? '+' : '-'}
                                 {(chip / 1000).toLocaleString('id-ID')}rb
                               </button>
                             ))}
                           </div>
                           <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                             <span className="text-white/60">Total Kasbon Baru:</span>
                             <span className="font-mono font-semibold text-emerald-400">
                               Rp {(Number(kasbonDialog.data.nominal) || 0).toLocaleString('id-ID')}
                             </span>
                           </div>
                         </div>
                       )}
                     </div>
                   )}

                   <div className="flex flex-col gap-1.5">
                      <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">Keterangan / Uraian</label>
                      <input 
                        type="text" 
                        value={kasbonDialog.data.item}
                        onChange={(e) => setKasbonDialog(prev => ({ ...prev, data: { ...prev.data, item: e.target.value } }))}
                        placeholder="Contoh: Kasbon perbaikan motor / warna"
                        className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-emerald-500/50 transition-all"
                      />
                   </div>

                   <div className="flex flex-col gap-1.5">
                      <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">
                        {kasbonDialog.isEdit ? "Nominal Akhir Kasbon (Rp)" : "Nominal Kasbon (Rp)"}
                      </label>
                      <input 
                        type="number" 
                        value={kasbonDialog.data.nominal}
                        onChange={(e) => {
                          setKasbonAdjustMode('direct');
                          setKasbonDialog(prev => ({ ...prev, data: { ...prev.data, nominal: e.target.value } }));
                        }}
                        placeholder="Masukkan nominal (contoh: 150000)"
                        className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-sm font-mono text-white outline-none focus:border-emerald-500/50 transition-all"
                      />
                      {!kasbonDialog.isEdit && (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {[50000, 100000, 150000, 200000, 300000, 500000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setKasbonDialog(prev => ({
                                  ...prev,
                                  data: { ...prev.data, nominal: String(preset) }
                                }))
                              }
                              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-500/30 text-[9px] font-mono text-white/70 hover:text-emerald-300 transition-all"
                            >
                              Rp {(preset / 1000).toLocaleString('id-ID')}rb
                            </button>
                          ))}
                        </div>
                      )}
                   </div>

                   <div className="flex flex-col gap-1.5">
                      <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">Tanggal Kasbon</label>
                      <input 
                        type="date" 
                        value={kasbonDialog.data.tanggal}
                        onChange={(e) => setKasbonDialog(prev => ({ ...prev, data: { ...prev.data, tanggal: e.target.value } }))}
                        className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-emerald-500/50 transition-all"
                      />
                   </div>

                   <div className="flex flex-col gap-2 mt-2">
                      <div className="flex items-center gap-3">
                        <button 
                          type="button"
                          onClick={() => setKasbonDialog(prev => ({ ...prev, show: false }))}
                          className="flex-1 py-3 text-[10px] font-medium uppercase tracking-widest text-white/60 hover:text-white transition-all bg-white/5 rounded-xl border border-white/10"
                        >
                          Batal
                        </button>
                        <button 
                          type="button"
                          onClick={handleKasbonSubmit}
                          disabled={isSubmittingKasbon}
                          className="flex-[2] py-3 text-[10px] font-medium uppercase tracking-widest text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-all rounded-xl shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                        >
                          {isSubmittingKasbon ? "Menyimpan..." : (kasbonDialog.isEdit ? "Simpan Perubahan" : "Simpan Kasbon")}
                        </button>
                      </div>
                      
                      {kasbonDialog.isEdit && (
                        <button 
                          type="button"
                          onClick={() => {
                             handleKasbonDelete(kasbonDialog.data.oldData);
                             setKasbonDialog(prev => ({ ...prev, show: false }));
                          }}
                          className="w-full py-2.5 text-[9px] font-medium uppercase tracking-[0.2em] text-red-400 hover:text-red-300 transition-all border border-red-500/25 rounded-xl mt-1 bg-red-500/10 hover:bg-red-500/20"
                        >
                          Hapus Kasbon Ini
                        </button>
                      )}
                   </div>
                </div>
             </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KASBON MASSAL (BANYAK KARYAWAN SEKALIGUS) MODAL */}
      <AnimatePresence>
        {bulkKasbonDialog.show && (() => {
          const allCandidates = dashboardData.gajiStats.map((g: any) => ({
            key: (g.email || g.nama || '').toLowerCase().trim(),
            email: g.email || '',
            nama: g.nama || '',
            cabang: g.cabang || '-',
            total_kasbon: Number(g.total_kasbon) || 0
          })).filter((c: any) => c.key && c.nama);

          const filteredCandidates = allCandidates.filter((c: any) => {
            const matchBranch =
              bulkKasbonDialog.branchFilter === 'All' ||
              (c.cabang || '').toLowerCase() === bulkKasbonDialog.branchFilter.toLowerCase();
            const q = bulkKasbonDialog.searchQuery.toLowerCase().trim();
            const matchSearch = !q || c.nama.toLowerCase().includes(q) || c.cabang.toLowerCase().includes(q);
            return matchBranch && matchSearch;
          });

          const selectedKeys = Object.keys(bulkKasbonDialog.selectedMap);
          const totalSelectedRp = selectedKeys.reduce(
            (sum, k) => sum + (Number(String(bulkKasbonDialog.selectedMap[k] || 0).replace(/[^\d]/g, '')) || 0),
            0
          );

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[215] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 sm:p-6"
              onClick={() => setBulkKasbonDialog((prev) => ({ ...prev, show: false }))}
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.92, opacity: 0, y: 20 }}
                className="w-full max-w-lg max-h-[90vh] flex flex-col !bg-zinc-900/95 !backdrop-blur-3xl !rounded-[28px] p-5 sm:p-6 shadow-2xl border border-emerald-500/20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 opacity-50 shrink-0" />
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4 shrink-0">
                  <div>
                    <h3 className="text-emerald-400 font-medium uppercase text-[11px] tracking-[0.22em] italic">
                      Input Kasbon Massal
                    </h3>
                    <p className="text-[10px] text-white/50 mt-0.5">
                      Tambahkan kasbon untuk banyak karyawan sekaligus • Periode {(bulkKasbonDialog.tanggal || '').slice(0, 7)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBulkKasbonDialog((prev) => ({ ...prev, show: false }))}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* FORM PENGATURAN UMUM (TANGGAL, KETERANGAN, NOMINAL DEFAULT) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 shrink-0">
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                      Tanggal Kasbon
                    </label>
                    <input
                      type="date"
                      value={bulkKasbonDialog.tanggal}
                      onChange={(e) =>
                        setBulkKasbonDialog((prev) => ({ ...prev, tanggal: e.target.value }))
                      }
                      className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3 text-xs font-medium text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                      Nominal Default / Orang (Rp)
                    </label>
                    <input
                      type="number"
                      value={bulkKasbonDialog.defaultNominal}
                      onChange={(e) => {
                        const nextDef = e.target.value;
                        setBulkKasbonDialog((prev) => {
                          const updatedMap: Record<string, string> = {};
                          Object.keys(prev.selectedMap).forEach((k) => {
                            updatedMap[k] =
                              prev.selectedMap[k] === prev.defaultNominal ? nextDef : prev.selectedMap[k];
                          });
                          return {
                            ...prev,
                            defaultNominal: nextDef,
                            selectedMap: updatedMap
                          };
                        });
                      }}
                      placeholder="150000"
                      className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3 text-xs font-mono text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 mb-3 shrink-0">
                  <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                    Keterangan / Uraian Kasbon
                  </label>
                  <input
                    type="text"
                    value={bulkKasbonDialog.item}
                    onChange={(e) =>
                      setBulkKasbonDialog((prev) => ({ ...prev, item: e.target.value }))
                    }
                    placeholder="Contoh: warna / smoothing / kasbon"
                    className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3.5 text-xs font-medium text-white outline-none focus:border-emerald-500/50"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    {['warna', 'smoothing', 'produk', 'pinjaman'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setBulkKasbonDialog((prev) => ({ ...prev, item: preset }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[9px] font-medium border transition-all ${
                          bulkKasbonDialog.item.toLowerCase() === preset
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <span className="text-white/20 text-[9px] mx-0.5">|</span>
                    {[100000, 150000, 200000].map((nomPreset) => (
                      <button
                        key={nomPreset}
                        type="button"
                        onClick={() =>
                          setBulkKasbonDialog((prev) => {
                            const nextDef = String(nomPreset);
                            const updatedMap: Record<string, string> = {};
                            Object.keys(prev.selectedMap).forEach((k) => {
                              updatedMap[k] = nextDef;
                            });
                            return {
                              ...prev,
                              defaultNominal: nextDef,
                              selectedMap: updatedMap
                            };
                          })
                        }
                        className={`px-2 py-1 rounded-lg text-[9px] font-mono border transition-all ${
                          Number(bulkKasbonDialog.defaultNominal) === nomPreset
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        Rp {(nomPreset / 1000).toLocaleString('id-ID')}rb
                      </button>
                    ))}
                  </div>
                </div>

                {/* FILTER CABANG, PENCARIAN & PILIH SEMUA */}
                <div className="space-y-2 mb-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {['All', ...Array.from(new Set(allCandidates.map((c: any) => c.cabang).filter(Boolean)))].map((br: any) => (
                      <button
                        key={br}
                        type="button"
                        onClick={() =>
                          setBulkKasbonDialog((prev) => ({ ...prev, branchFilter: br }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[9px] font-medium uppercase tracking-wider shrink-0 border transition-all ${
                          bulkKasbonDialog.branchFilter === br
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        {br === 'All' ? 'Semua Cabang' : br}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                      <input
                        type="text"
                        value={bulkKasbonDialog.searchQuery}
                        onChange={(e) =>
                          setBulkKasbonDialog((prev) => ({ ...prev, searchQuery: e.target.value }))
                        }
                        placeholder="Cari nama karyawan..."
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-8 pr-3 text-[11px] text-white outline-none focus:border-emerald-500/40"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkKasbonDialog((prev) => {
                          const nextMap = { ...prev.selectedMap };
                          filteredCandidates.forEach((c: any) => {
                            if (!nextMap[c.key]) {
                              nextMap[c.key] = prev.defaultNominal || '150000';
                            }
                          });
                          return { ...prev, selectedMap: nextMap };
                        });
                      }}
                      className="px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[9px] font-medium uppercase tracking-wider shrink-0"
                    >
                      Pilih Semua ({filteredCandidates.length})
                    </button>
                    {selectedKeys.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBulkKasbonDialog((prev) => ({ ...prev, selectedMap: {} }))
                        }
                        className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 text-[9px] font-medium uppercase tracking-wider shrink-0"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* DAFTAR CHECKLIST KARYAWAN */}
                <div
                  className="flex-1 min-h-[160px] max-h-[300px] overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-1 border-y border-white/10 py-2.5"
                  style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                >
                  {filteredCandidates.length > 0 ? (
                    filteredCandidates.map((emp: any) => {
                      const isChecked = Object.prototype.hasOwnProperty.call(
                        bulkKasbonDialog.selectedMap,
                        emp.key
                      );
                      const empNominal =
                        bulkKasbonDialog.selectedMap[emp.key] ?? bulkKasbonDialog.defaultNominal;
                      return (
                        <div
                          key={emp.key}
                          onClick={() => {
                            setBulkKasbonDialog((prev) => {
                              const nextMap = { ...prev.selectedMap };
                              if (Object.prototype.hasOwnProperty.call(nextMap, emp.key)) {
                                delete nextMap[emp.key];
                              } else {
                                nextMap[emp.key] = prev.defaultNominal || '150000';
                              }
                              return { ...prev, selectedMap: nextMap };
                            });
                          }}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isChecked
                              ? 'bg-emerald-500/15 border-emerald-500/40'
                              : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            <div
                              className={`w-4 h-4 rounded-md flex items-center justify-center border transition-all shrink-0 ${
                                isChecked
                                  ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                                  : 'border-white/30 bg-white/5'
                              }`}
                            >
                              {isChecked && <CheckCircle2 size={11} />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-white truncate">{emp.nama}</p>
                              <p className="text-[9px] text-white/40 uppercase tracking-wider">
                                {emp.cabang}
                                {emp.total_kasbon > 0
                                  ? ` • Kasbon bln ini: Rp ${emp.total_kasbon.toLocaleString('id-ID')}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          {isChecked && (
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-[10px] text-emerald-300 font-mono">Rp</span>
                              <input
                                type="number"
                                value={empNominal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBulkKasbonDialog((prev) => ({
                                    ...prev,
                                    selectedMap: {
                                      ...prev.selectedMap,
                                      [emp.key]: val
                                    }
                                  }));
                                }}
                                className="w-24 bg-black/50 border border-emerald-500/40 rounded-lg py-1 px-2 text-xs font-mono text-white text-right outline-none focus:border-emerald-400"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-center text-xs text-white/40 py-8 italic">
                      Tidak ada karyawan ditemukan.
                    </p>
                  )}
                </div>

                {/* FOOTER RINGKASAN & TOMBOL SIMPAN */}
                <div className="pt-3 mt-1 shrink-0 space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-white/60">
                      Terpilih: <strong className="text-white">{selectedKeys.length} Karyawan</strong>
                    </span>
                    <span className="font-mono text-emerald-400 font-medium">
                      Total: Rp {totalSelectedRp.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBulkKasbonDialog((prev) => ({ ...prev, show: false }))}
                      className="flex-1 py-3 text-[10px] font-medium uppercase tracking-widest text-white/60 hover:text-white transition-all bg-white/5 rounded-xl border border-white/10"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkKasbonSubmit}
                      disabled={isSubmittingKasbon || selectedKeys.length === 0}
                      className="flex-[2] py-3 text-[10px] font-medium uppercase tracking-widest text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-all rounded-xl shadow-lg shadow-emerald-500/20 disabled:opacity-40"
                    >
                      {isSubmittingKasbon
                        ? 'Menyimpan...'
                        : `Simpan Semua (${selectedKeys.length} Orang)`}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* IZIN / SAKIT MODAL */}
      <AnimatePresence>
        {izinDialog.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
            onClick={() => setIzinDialog(prev => ({ ...prev, show: false }))}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="w-full max-w-sm max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y !bg-zinc-900/95 !backdrop-blur-3xl !rounded-[28px] p-6 shadow-2xl border border-amber-500/20"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5 opacity-50" />
              <h3 className="text-amber-400 font-medium uppercase text-[10px] mb-1 tracking-[0.25em] text-center italic">
                {izinDialog.isEdit ? "Edit Izin / Sakit" : "Input Izin / Sakit"}
              </h3>
              <p className="text-[11px] text-white/60 text-center mb-5 font-medium border-b border-white/10 pb-3">
                {izinDialog.data.nama}
              </p>

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-amber-400 uppercase tracking-[0.25em] ml-1">Kategori Cepat</label>
                  <div className="grid grid-cols-3 gap-2">
                    {["Sakit", "Sakit (Surat Dokter)", "Izin Keluarga"].map(preset => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setIzinDialog(prev => ({ ...prev, data: { ...prev.data, keterangan: preset } }))}
                        className={`py-2 px-2 rounded-xl text-[9px] font-medium border transition-all ${
                          izinDialog.data.keterangan === preset
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-amber-400 uppercase tracking-[0.25em] ml-1">Keterangan Sakit / Izin</label>
                  <input
                    type="text"
                    value={izinDialog.data.keterangan}
                    onChange={(e) => setIzinDialog(prev => ({ ...prev, data: { ...prev.data, keterangan: e.target.value } }))}
                    placeholder="Contoh: Sakit Demam / Izin Acara Keluarga"
                    className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-amber-500/50 transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-amber-400 uppercase tracking-[0.25em] ml-1">Tanggal Izin / Sakit</label>
                  <input
                    type="date"
                    value={izinDialog.data.tanggal}
                    onChange={(e) => setIzinDialog(prev => ({ ...prev, data: { ...prev.data, tanggal: e.target.value } }))}
                    className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-amber-500/50 transition-all"
                  />
                </div>

                <p className="text-[9px] text-white/40 italic leading-relaxed bg-white/[0.02] p-3 rounded-xl border border-white/5">
                  * Hari yang tercatat Izin/Sakit dihitung memakai 1 poin libur reguler dan otomatis bebas dari potongan denda Hari Krusial.
                </p>

                <div className="flex flex-col gap-2 mt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIzinDialog(prev => ({ ...prev, show: false }))}
                      className="flex-1 py-3 text-[9px] font-medium uppercase tracking-widest text-white/40 hover:text-white transition-all bg-white/5 rounded-xl border border-white/10"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleIzinSubmit}
                      disabled={isSubmittingIzin}
                      className="flex-[2] py-3 text-[9px] font-bold uppercase tracking-widest text-zinc-950 bg-amber-400 hover:bg-amber-300 transition-all rounded-xl shadow-lg shadow-amber-500/20 disabled:opacity-50"
                    >
                      {isSubmittingIzin ? "Menyimpan..." : (izinDialog.isEdit ? "Update Izin" : "Simpan Izin")}
                    </button>
                  </div>

                  {izinDialog.isEdit && (
                    <button
                      type="button"
                      onClick={() => handleIzinDelete(izinDialog.data.nama, izinDialog.data.oldTanggal || izinDialog.data.tanggal)}
                      disabled={isSubmittingIzin}
                      className="w-full py-2.5 text-[8px] font-medium uppercase tracking-[0.2em] text-red-400 hover:text-red-300 transition-all border border-red-500/20 rounded-xl mt-1 bg-red-500/10"
                    >
                      Hapus Status Izin / Sakit Ini
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KOMISI TAMBAHAN MODAL */}
      <AnimatePresence>
        {komisiTambahanDialog.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[210] flex items-center justify-center bg-black/70 backdrop-blur-sm p-6"
            onClick={() => setKomisiTambahanDialog(prev => ({ ...prev, show: false }))}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="w-full max-w-sm max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y !bg-zinc-900/95 !backdrop-blur-3xl !rounded-[28px] p-6 shadow-2xl border border-emerald-500/20"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-5 opacity-50" />
              <h3 className="text-emerald-400 font-medium uppercase text-[10px] mb-1 tracking-[0.25em] text-center italic">
                {komisiTambahanDialog.isEdit ? "Edit Komisi Tambahan" : "Tambah Komisi Tambahan"}
              </h3>
              <p className="text-[11px] text-white/60 text-center mb-5 font-medium border-b border-white/10 pb-3">
                {komisiTambahanDialog.data.nama}
              </p>

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">Keterangan Komisi / Bonus</label>
                  <input
                    type="text"
                    value={komisiTambahanDialog.data.item}
                    onChange={(e) => setKomisiTambahanDialog(prev => ({ ...prev, data: { ...prev.data, item: e.target.value } }))}
                    placeholder="Contoh: Lembur / Bonus Layanan / Insentif"
                    className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-emerald-500/50 transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">Nominal (Rp)</label>
                  <input
                    type="number"
                    value={komisiTambahanDialog.data.nominal}
                    onChange={(e) => setKomisiTambahanDialog(prev => ({ ...prev, data: { ...prev.data, nominal: e.target.value } }))}
                    placeholder="Masukkan nominal (contoh: 50000)"
                    className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-sm font-mono text-white outline-none focus:border-emerald-500/50 transition-all"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.25em] ml-1">Tanggal</label>
                  <input
                    type="date"
                    value={komisiTambahanDialog.data.tanggal}
                    onChange={(e) => setKomisiTambahanDialog(prev => ({ ...prev, data: { ...prev.data, tanggal: e.target.value } }))}
                    className="bg-white/10 border border-white/20 rounded-xl py-3 px-4 text-xs font-medium text-white outline-none focus:border-emerald-500/50 transition-all"
                  />
                </div>

                <div className="flex flex-col gap-2 mt-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setKomisiTambahanDialog(prev => ({ ...prev, show: false }))}
                      className="flex-1 py-3 text-[9px] font-medium uppercase tracking-widest text-white/40 hover:text-white transition-all bg-white/5 rounded-xl border border-white/10"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleKomisiTambahanSubmit}
                      disabled={isSubmittingKomisiTambahan}
                      className="flex-[2] py-3 text-[9px] font-bold uppercase tracking-widest text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-all rounded-xl shadow-lg shadow-emerald-500/20 disabled:opacity-50"
                    >
                      {isSubmittingKomisiTambahan ? "Menyimpan..." : (komisiTambahanDialog.isEdit ? "Update" : "Simpan")}
                    </button>
                  </div>

                  {komisiTambahanDialog.isEdit && komisiTambahanDialog.data.oldData && (
                    <button
                      type="button"
                      onClick={() => handleKomisiTambahanDelete(komisiTambahanDialog.data.oldData)}
                      disabled={isSubmittingKomisiTambahan}
                      className="w-full py-2.5 text-[8px] font-medium uppercase tracking-[0.2em] text-red-400 hover:text-red-300 transition-all border border-red-500/20 rounded-xl mt-1 bg-red-500/10"
                    >
                      Hapus Komisi Tambahan Ini
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* KOMISI TAMBAHAN MASSAL (BANYAK KARYAWAN SEKALIGUS) MODAL */}
      <AnimatePresence>
        {bulkKomisiTambahanDialog.show && (() => {
          const allCandidates = dashboardData.gajiStats
            .map((g: any) => ({
              key: (g.email || g.nama || '').toLowerCase().trim(),
              email: g.email || '',
              nama: g.nama || '',
              cabang: g.cabang || '-',
              komisi_tambahan: Number(g.komisi_tambahan) || 0
            }))
            .filter((c: any) => c.key && c.nama);

          const filteredCandidates = allCandidates.filter((c: any) => {
            const matchBranch =
              bulkKomisiTambahanDialog.branchFilter === 'All' ||
              (c.cabang || '').toLowerCase() === bulkKomisiTambahanDialog.branchFilter.toLowerCase();
            const q = bulkKomisiTambahanDialog.searchQuery.toLowerCase().trim();
            const matchSearch = !q || c.nama.toLowerCase().includes(q) || c.cabang.toLowerCase().includes(q);
            return matchBranch && matchSearch;
          });

          const selectedKeys = Object.keys(bulkKomisiTambahanDialog.selectedMap);
          const totalSelectedRp = selectedKeys.reduce(
            (sum, k) => sum + (Number(String(bulkKomisiTambahanDialog.selectedMap[k] || 0).replace(/[^\d]/g, '')) || 0),
            0
          );

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[215] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 sm:p-6"
              onClick={() => setBulkKomisiTambahanDialog((prev) => ({ ...prev, show: false }))}
            >
              <motion.div
                initial={{ scale: 0.92, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.92, opacity: 0, y: 20 }}
                className="w-full max-w-lg max-h-[90vh] flex flex-col !bg-zinc-900/95 !backdrop-blur-3xl !rounded-[28px] p-5 sm:p-6 shadow-2xl border border-emerald-500/20"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-10 h-1 bg-white/20 rounded-full mx-auto mb-4 opacity-50 shrink-0" />
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4 shrink-0">
                  <div>
                    <h3 className="text-emerald-400 font-medium uppercase text-[11px] tracking-[0.22em] italic">
                      Input Komisi Tambahan Massal
                    </h3>
                    <p className="text-[10px] text-white/50 mt-0.5">
                      Tambahkan komisi tambahan / bonus untuk banyak karyawan sekaligus • Periode {(bulkKomisiTambahanDialog.tanggal || '').slice(0, 7)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBulkKomisiTambahanDialog((prev) => ({ ...prev, show: false }))}
                    className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-white/60 hover:text-white"
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* FORM PENGATURAN UMUM (TANGGAL, NOMINAL DEFAULT) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 shrink-0">
                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                      Tanggal Komisi Tambahan
                    </label>
                    <input
                      type="date"
                      value={bulkKomisiTambahanDialog.tanggal}
                      onChange={(e) =>
                        setBulkKomisiTambahanDialog((prev) => ({ ...prev, tanggal: e.target.value }))
                      }
                      className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3 text-xs font-medium text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                      Nominal Default / Orang (Rp)
                    </label>
                    <input
                      type="number"
                      value={bulkKomisiTambahanDialog.defaultNominal}
                      onChange={(e) => {
                        const nextDef = e.target.value;
                        setBulkKomisiTambahanDialog((prev) => {
                          const updatedMap: Record<string, string> = {};
                          Object.keys(prev.selectedMap).forEach((k) => {
                            updatedMap[k] =
                              prev.selectedMap[k] === prev.defaultNominal ? nextDef : prev.selectedMap[k];
                          });
                          return {
                            ...prev,
                            defaultNominal: nextDef,
                            selectedMap: updatedMap
                          };
                        });
                      }}
                      placeholder="50000"
                      className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3 text-xs font-mono text-white outline-none focus:border-emerald-500/50"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5 mb-3 shrink-0">
                  <label className="text-[8px] font-medium text-emerald-400 uppercase tracking-[0.2em] ml-1">
                    Keterangan Komisi / Bonus
                  </label>
                  <input
                    type="text"
                    value={bulkKomisiTambahanDialog.item}
                    onChange={(e) =>
                      setBulkKomisiTambahanDialog((prev) => ({ ...prev, item: e.target.value }))
                    }
                    placeholder="Contoh: Lembur / Bonus Target / Event Luar / Insentif"
                    className="bg-white/10 border border-white/20 rounded-xl py-2.5 px-3.5 text-xs font-medium text-white outline-none focus:border-emerald-500/50"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    {['Lembur', 'Bonus Target', 'Insentif', 'Event Luar'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setBulkKomisiTambahanDialog((prev) => ({ ...prev, item: preset }))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[9px] font-medium border transition-all ${
                          bulkKomisiTambahanDialog.item.toLowerCase() === preset.toLowerCase()
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <span className="text-white/20 text-[9px] mx-0.5">|</span>
                    {[25000, 50000, 100000, 150000].map((nomPreset) => (
                      <button
                        key={nomPreset}
                        type="button"
                        onClick={() =>
                          setBulkKomisiTambahanDialog((prev) => {
                            const nextDef = String(nomPreset);
                            const updatedMap: Record<string, string> = {};
                            Object.keys(prev.selectedMap).forEach((k) => {
                              updatedMap[k] = nextDef;
                            });
                            return {
                              ...prev,
                              defaultNominal: nextDef,
                              selectedMap: updatedMap
                            };
                          })
                        }
                        className={`px-2 py-1 rounded-lg text-[9px] font-mono border transition-all ${
                          Number(bulkKomisiTambahanDialog.defaultNominal) === nomPreset
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        Rp {(nomPreset / 1000).toLocaleString('id-ID')}rb
                      </button>
                    ))}
                  </div>
                </div>

                {/* FILTER CABANG, PENCARIAN & PILIH SEMUA */}
                <div className="space-y-2 mb-2.5 shrink-0">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                    {['All', ...Array.from(new Set(allCandidates.map((c: any) => c.cabang).filter(Boolean)))].map((br: any) => (
                      <button
                        key={br}
                        type="button"
                        onClick={() =>
                          setBulkKomisiTambahanDialog((prev) => ({ ...prev, branchFilter: br }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[9px] font-medium uppercase tracking-wider shrink-0 border transition-all ${
                          bulkKomisiTambahanDialog.branchFilter === br
                            ? 'bg-emerald-500/25 border-emerald-500/40 text-emerald-300'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        {br === 'All' ? 'Semua Cabang' : br}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                      <input
                        type="text"
                        value={bulkKomisiTambahanDialog.searchQuery}
                        onChange={(e) =>
                          setBulkKomisiTambahanDialog((prev) => ({ ...prev, searchQuery: e.target.value }))
                        }
                        placeholder="Cari nama karyawan..."
                        className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-8 pr-3 text-[11px] text-white outline-none focus:border-emerald-500/40"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkKomisiTambahanDialog((prev) => {
                          const nextMap = { ...prev.selectedMap };
                          filteredCandidates.forEach((c: any) => {
                            if (!nextMap[c.key]) {
                              nextMap[c.key] = prev.defaultNominal || '50000';
                            }
                          });
                          return { ...prev, selectedMap: nextMap };
                        });
                      }}
                      className="px-2.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[9px] font-medium uppercase tracking-wider shrink-0"
                    >
                      Pilih Semua ({filteredCandidates.length})
                    </button>
                    {selectedKeys.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setBulkKomisiTambahanDialog((prev) => ({ ...prev, selectedMap: {} }))
                        }
                        className="px-2.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/60 text-[9px] font-medium uppercase tracking-wider shrink-0"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* DAFTAR CHECKLIST KARYAWAN */}
                <div
                  className="flex-1 min-h-[160px] max-h-[300px] overflow-y-auto overscroll-contain touch-pan-y space-y-1.5 pr-1 border-y border-white/10 py-2.5"
                  style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
                >
                  {filteredCandidates.length > 0 ? (
                    filteredCandidates.map((emp: any) => {
                      const isChecked = Object.prototype.hasOwnProperty.call(
                        bulkKomisiTambahanDialog.selectedMap,
                        emp.key
                      );
                      const empNominal =
                        bulkKomisiTambahanDialog.selectedMap[emp.key] ?? bulkKomisiTambahanDialog.defaultNominal;
                      return (
                        <div
                          key={emp.key}
                          onClick={() => {
                            setBulkKomisiTambahanDialog((prev) => {
                              const nextMap = { ...prev.selectedMap };
                              if (Object.prototype.hasOwnProperty.call(nextMap, emp.key)) {
                                delete nextMap[emp.key];
                              } else {
                                nextMap[emp.key] = prev.defaultNominal || '50000';
                              }
                              return { ...prev, selectedMap: nextMap };
                            });
                          }}
                          className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                            isChecked
                              ? 'bg-emerald-500/15 border-emerald-500/40'
                              : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.07]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 pr-2">
                            <div
                              className={`w-4 h-4 rounded-md flex items-center justify-center border transition-all shrink-0 ${
                                isChecked
                                  ? 'bg-emerald-400 border-emerald-400 text-zinc-950'
                                  : 'border-white/30 bg-white/5'
                              }`}
                            >
                              {isChecked && <CheckCircle2 size={11} />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-white truncate">{emp.nama}</p>
                              <p className="text-[9px] text-white/40 uppercase tracking-wider">
                                {emp.cabang}
                                {emp.komisi_tambahan > 0
                                  ? ` • Tambahan bln ini: +Rp ${emp.komisi_tambahan.toLocaleString('id-ID')}`
                                  : ''}
                              </p>
                            </div>
                          </div>

                          {isChecked && (
                            <div
                              className="flex items-center gap-1 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <span className="text-[10px] text-emerald-300 font-mono">+Rp</span>
                              <input
                                type="number"
                                value={empNominal}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setBulkKomisiTambahanDialog((prev) => ({
                                    ...prev,
                                    selectedMap: {
                                      ...prev.selectedMap,
                                      [emp.key]: val
                                    }
                                  }));
                                }}
                                className="w-24 bg-black/50 border border-emerald-500/40 rounded-lg py-1 px-2 text-xs font-mono text-white text-right outline-none focus:border-emerald-400"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-center text-xs text-white/40 py-8 italic">
                      Tidak ada karyawan ditemukan.
                    </p>
                  )}
                </div>

                {/* FOOTER RINGKASAN & TOMBOL SIMPAN */}
                <div className="pt-3 mt-1 shrink-0 space-y-2.5">
                  <div className="flex items-center justify-between text-xs px-1">
                    <span className="text-white/60">
                      Terpilih: <strong className="text-white">{selectedKeys.length} Karyawan</strong>
                    </span>
                    <span className="font-mono text-emerald-400 font-medium">
                      Total: +Rp {totalSelectedRp.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setBulkKomisiTambahanDialog((prev) => ({ ...prev, show: false }))}
                      className="flex-1 py-3 text-[10px] font-medium uppercase tracking-widest text-white/60 hover:text-white transition-all bg-white/5 rounded-xl border border-white/10"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={handleBulkKomisiTambahanSubmit}
                      disabled={isSubmittingKomisiTambahan || selectedKeys.length === 0}
                      className="flex-[2] py-3 text-[10px] font-medium uppercase tracking-widest text-zinc-950 bg-emerald-400 hover:bg-emerald-300 transition-all rounded-xl shadow-lg shadow-emerald-500/20 disabled:opacity-40"
                    >
                      {isSubmittingKomisiTambahan
                        ? 'Menyimpan...'
                        : `Simpan Semua (${selectedKeys.length} Orang)`}
                    </button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* MODAL SYNC POS KLUTO (TARIK RENTANG TANGGAL & ANTI-DOUBLE) */}
      <AnimatePresence>
        {showKlutoSyncModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowKlutoSyncModal(false)}
            className="fixed inset-0 z-[10002] flex items-center justify-center p-4 bg-black/80 backdrop-blur-2xl overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.92, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto overscroll-contain touch-pan-y bg-zinc-900/95 border border-white/15 rounded-[36px] p-6 shadow-2xl space-y-5 relative my-auto"
              style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[9px] font-medium uppercase tracking-[0.25em] text-emerald-400 block">
                    Robot Otomatis POS Kluto
                  </span>
                  <h4 className="text-base font-medium text-white uppercase tracking-wider mt-0.5">
                    Tarik Rentang & Anti-Double
                  </h4>
                  <p className="text-[10px] text-white/40 mt-1 leading-relaxed">
                    Tarik komisi (9 kolom lengkap) & transaksi produk dari <span className="text-white/70">my.kluto.id</span> untuk periode tanggal yang belum ter-import tanpa takut data dobel.
                  </p>
                </div>
                <button
                  onClick={() => setShowKlutoSyncModal(false)}
                  className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-center text-white/50 hover:text-white shrink-0"
                >
                  <X size={15} />
                </button>
              </div>

              {/* PINTASAN PERIODE CEPAT */}
              <div className="space-y-2">
                <label className="text-[9px] font-medium text-white/40 uppercase tracking-widest block px-1">
                  Pintasan Rentang Cepat
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const t = new Date().toISOString().slice(0, 10);
                      setKlutoStartDate(t);
                      setKlutoEndDate(t);
                    }}
                    className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-medium text-white/70 uppercase tracking-wider transition-all"
                  >
                    Hari Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() - 1);
                      const y = d.toISOString().slice(0, 10);
                      setKlutoStartDate(y);
                      setKlutoEndDate(y);
                    }}
                    className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-medium text-white/70 uppercase tracking-wider transition-all"
                  >
                    Kemarin
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const end = new Date();
                      const start = new Date();
                      start.setDate(end.getDate() - 6);
                      setKlutoStartDate(start.toISOString().slice(0, 10));
                      setKlutoEndDate(end.toISOString().slice(0, 10));
                    }}
                    className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-medium text-white/70 uppercase tracking-wider transition-all"
                  >
                    7 Hari
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const activeM = Array.from(filterMonths)[0] || new Date().toISOString().slice(0, 7);
                      const [y, m] = activeM.split('-').map(Number);
                      const lastDay = new Date(y, m, 0).getDate();
                      const todayStr = new Date().toISOString().slice(0, 10);
                      const maxEnd = `${activeM}-${String(lastDay).padStart(2, '0')}`;
                      setKlutoStartDate(`${activeM}-01`);
                      setKlutoEndDate(todayStr < maxEnd && todayStr.startsWith(activeM) ? todayStr : maxEnd);
                    }}
                    className="py-2 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[9px] font-medium text-emerald-300 uppercase tracking-wider transition-all"
                  >
                    1 Bulan Ini
                  </button>
                </div>
              </div>

              {/* INPUT DARI TANGGAL - SAMPAI TANGGAL */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[9px] font-medium text-white/40 uppercase tracking-widest ml-1">
                    Dari Tanggal
                  </label>
                  <input
                    type="date"
                    value={klutoStartDate}
                    onChange={(e) => setKlutoStartDate(e.target.value)}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[9px] font-medium text-white/40 uppercase tracking-widest ml-1">
                    Sampai Tanggal
                  </label>
                  <input
                    type="date"
                    value={klutoEndDate}
                    onChange={(e) => setKlutoEndDate(e.target.value)}
                    className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* TOMBOL AKSI UTAMA */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleStartKlutoRangeSync}
                  disabled={isTriggeringKluto || klutoStatus?.isRunning}
                  className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-semibold text-[11px] uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
                >
                  <RefreshCw size={14} className={isTriggeringKluto || klutoStatus?.isRunning ? 'animate-spin' : ''} />
                  <span>
                    {klutoStatus?.isRunning
                      ? `Sedang Menarik Hari ${klutoStatus.currentDayIndex || 1}/${klutoStatus.totalDays || '?'} (${klutoStatus.currentDateDisplay || ''})...`
                      : 'Tarik Rentang Tanggal dari Kluto'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDeduplicateKluto}
                    disabled={isDeduplicatingSheet}
                    className="py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-300 text-[9px] font-medium uppercase tracking-wider transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 size={12} />
                    <span>{isDeduplicatingSheet ? 'Membersihkan...' : 'Bersihkan Dobel Sheet'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      forceRefreshAllSalaryAndHistory();
                      setKlutoActionFeedback({
                        type: 'success',
                        text: 'Cache gaji dihapus & data terbaru sedang dimuat ulang dari Google Sheet.'
                      });
                    }}
                    className="py-2.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 text-[9px] font-medium uppercase tracking-wider transition-all flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw size={12} />
                    <span>Refresh Data Gaji</span>
                  </button>
                </div>
              </div>

              {/* FEEDBACK BANNER */}
              {klutoActionFeedback && (
                <div
                  className={`p-3 rounded-2xl border text-[10px] leading-relaxed ${
                    klutoActionFeedback.type === 'success'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                      : klutoActionFeedback.type === 'error'
                      ? 'bg-red-500/10 border-red-500/30 text-red-200'
                      : 'bg-blue-500/10 border-blue-500/30 text-blue-200'
                  }`}
                >
                  {klutoActionFeedback.text}
                </div>
              )}

              {/* STATUS & LOG TERMINAL ROBOT VPS */}
              <div className="bg-black/50 border border-white/10 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[9px] uppercase tracking-widest">
                  <span className="text-white/40">Status Robot VPS</span>
                  <span className={klutoStatus?.isRunning ? 'text-emerald-400 font-semibold' : 'text-white/60'}>
                    {klutoStatus?.isRunning
                      ? `AKTIF (${klutoStatus.currentDayIndex || 0}/${klutoStatus.totalDays || 0} Hari)`
                      : klutoStatus?.lastSuccessDate
                      ? `Terakhir Sync: ${klutoStatus.lastSuccessDate}`
                      : 'Siap Dijalankan'}
                  </span>
                </div>

                {(klutoStatus?.totalKomisiSaved > 0 || klutoStatus?.totalProdukSaved > 0) && (
                  <div className="flex items-center justify-between text-[10px] text-emerald-300/90 bg-emerald-500/10 px-2.5 py-1.5 rounded-xl border border-emerald-500/20">
                    <span>Komisi: {klutoStatus.totalKomisiSaved} baris</span>
                    <span>Produk: {klutoStatus.totalProdukSaved} baris</span>
                  </div>
                )}

                <div className="max-h-36 overflow-y-auto font-mono text-[9px] text-white/60 space-y-1 pr-1">
                  {Array.isArray(klutoStatus?.logs) && klutoStatus.logs.length > 0 ? (
                    klutoStatus.logs.slice(-15).map((line: string, idx: number) => (
                      <div key={idx} className="leading-snug break-words">
                        {line}
                      </div>
                    ))
                  ) : (
                    <div className="text-white/30 italic">
                      Belum ada log aktivitas robot. Pilih rentang tanggal di atas lalu klik Tarik Rentang Tanggal, atau gunakan tombol Bersihkan Dobel Sheet untuk merapikan data di Google Sheets.
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL EDIT PROFIL & STATUS KARYAWAN */}
      <AnimatePresence>
        {editingEmployee && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[170] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !isSavingEmployee && setEditingEmployee(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#06211c] border border-white/15 rounded-t-[32px] sm:rounded-[32px] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">Kelola Karyawan</p>
                  <h3 className="text-lg font-medium text-white mt-0.5">{editingEmployee.nama}</h3>
                  <p className="text-xs text-white/45">{editingEmployee.email}</p>
                </div>
                <button
                  type="button"
                  disabled={isSavingEmployee}
                  onClick={() => setEditingEmployee(null)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                >
                  <X size={16} />
                </button>
              </div>

              {/* STATUS AKTIF / TIDAK AKTIF */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Status Karyawan
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEmployee((prev) => (prev ? { ...prev, status: 'Aktif', keluar_tgl: '' } : prev))
                    }
                    className={`py-3 px-4 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      editingEmployee.status === 'Aktif'
                        ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-lg'
                        : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                    }`}
                  >
                    <UserCheck size={15} />
                    <span>Aktif</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingEmployee((prev) =>
                        prev
                          ? {
                              ...prev,
                              status: 'Tidak Aktif',
                              keluar_tgl: prev.keluar_tgl || new Date().toLocaleDateString('en-CA')
                            }
                          : prev
                      )
                    }
                    className={`py-3 px-4 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      editingEmployee.status === 'Tidak Aktif'
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200 shadow-lg'
                        : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                    }`}
                  >
                    <UserX size={15} />
                    <span>Tidak Aktif</span>
                  </button>
                </div>
              </div>

              {editingEmployee.status === 'Tidak Aktif' && (
                <div className="space-y-3 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-rose-200 font-medium">
                      Tanggal Non-Aktif / Keluar
                    </label>
                    <input
                      type="date"
                      value={editingEmployee.keluar_tgl}
                      onChange={(e) =>
                        setEditingEmployee((prev) => (prev ? { ...prev, keluar_tgl: e.target.value } : prev))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-rose-400/30 text-xs text-white focus:outline-none focus:border-rose-400"
                    />
                  </div>
                  <p className="text-[11px] text-rose-200/85 leading-relaxed">
                    Karyawan <b>Tidak Aktif</b> otomatis diblokir dari aplikasi (langsung logout) dan tidak tampil di daftar gaji mulai bulan non-aktif ke depan. Riwayat gaji bulan sebelumnya tetap tersimpan.
                  </p>
                </div>
              )}

              {/* SISTEM PENGGAJIAN / TIPE GAJI */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Sistem Penggajian
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'Reguler' as TipeGaji, label: 'Reguler', sub: 'Absen App' },
                      { id: 'Flat' as TipeGaji, label: 'Bulanan Flat', sub: 'Non-App' },
                      { id: 'Harian' as TipeGaji, label: 'Harian', sub: 'Non-App' }
                    ]
                  ).map((opt) => {
                    const active = editingEmployee.tipe_gaji === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setEditingEmployee((prev) => (prev ? { ...prev, tipe_gaji: opt.id } : prev))
                        }
                        className={`py-2.5 px-2 rounded-2xl border text-center transition-all ${
                          active
                            ? opt.id === 'Flat'
                              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-lg'
                              : opt.id === 'Harian'
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-lg'
                              : 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-lg'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-semibold leading-tight">{opt.label}</div>
                        <div className="text-[9px] opacity-70 mt-0.5">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
                {editingEmployee.tipe_gaji !== 'Reguler' && (
                  <p className="text-[10px] text-white/55 leading-relaxed">
                    {editingEmployee.tipe_gaji === 'Flat'
                      ? 'Bulanan Flat: tidak perlu absen aplikasi, gaji pokok otomatis cair penuh setiap bulan (bisa dikurangi Potongan/Kasbon).'
                      : 'Harian: tidak perlu absen aplikasi, HR cukup input jumlah hari masuk di Rincian Gaji setiap bulan.'}
                  </p>
                )}
              </div>

              {/* CABANG */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Cabang Utama
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(availableCabang.length > 0 ? availableCabang : ['Pagebangan', 'PCI']).map((br) => (
                    <button
                      key={br}
                      type="button"
                      onClick={() =>
                        setEditingEmployee((prev) => (prev ? { ...prev, cabang: br } : prev))
                      }
                      className={`px-3 py-2 rounded-xl text-[11px] font-medium border transition-all ${
                        editingEmployee.cabang.toLowerCase() === br.toLowerCase()
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-white/5 border-white/10 text-white/55 hover:text-white'
                      }`}
                    >
                      {br}
                    </button>
                  ))}
                </div>
              </div>

              {/* JABATAN / DIVISI */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Jabatan / Divisi
                </label>
                <input
                  type="text"
                  value={editingEmployee.jabatan}
                  onChange={(e) =>
                    setEditingEmployee((prev) => (prev ? { ...prev, jabatan: e.target.value } : prev))
                  }
                  placeholder="Contoh: Stylist, Cuci / OB, atau Parkir"
                  className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400/60"
                />
                <div className="flex flex-wrap gap-1.5">
                  {['Stylist', 'Therapist', 'Kasir', 'Training', 'PKL', 'Cuci / OB', 'Parkir', 'Manager', 'HR-Hub'].map((role) => {
                    const currentRoles = editingEmployee.jabatan
                      .split(',')
                      .map((r) => r.trim())
                      .filter(Boolean);
                    const hasRole = currentRoles.some((r) => r.toLowerCase() === role.toLowerCase());
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => {
                          const nextRoles = hasRole
                            ? currentRoles.filter((r) => r.toLowerCase() !== role.toLowerCase())
                            : [...currentRoles, role];
                          setEditingEmployee((prev) =>
                            prev ? { ...prev, jabatan: nextRoles.join(', ') } : prev
                          );
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] border transition-all ${
                          hasRole
                            ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        {hasRole ? '✓ ' : '+ '}
                        {role}
                      </button>
                    );
                  })}
                </div>
              </div>

              {editingEmployee.tipe_gaji === 'Reguler' && (
                <>
                  {/* JAM KHUSUS */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                      Jam Khusus (Opsional)
                    </label>
                    <input
                      type="text"
                      value={editingEmployee.jam_khusus}
                      onChange={(e) =>
                        setEditingEmployee((prev) => (prev ? { ...prev, jam_khusus: e.target.value } : prev))
                      }
                      placeholder="Contoh: Full:10:00-20:00 (kosongkan jika jam normal)"
                      className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400/60"
                    />
                  </div>

                  {/* ID PEGAWAI KLUTO */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                      ID Pegawai Kluto (Opsional)
                    </label>
                    <input
                      type="text"
                      value={editingEmployee.id_pegawai}
                      onChange={(e) =>
                        setEditingEmployee((prev) => (prev ? { ...prev, id_pegawai: e.target.value } : prev))
                      }
                      placeholder="ID Pegawai POS Kluto untuk pencocokan komisi"
                      className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/10 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400/60"
                    />
                  </div>
                </>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSavingEmployee}
                  onClick={() => setEditingEmployee(null)}
                  className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75 text-xs font-medium uppercase tracking-widest"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isSavingEmployee}
                  onClick={handleSaveEmployee}
                  className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] text-xs font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                >
                  {isSavingEmployee ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL ATUR GAJI BERTANGGAL BERLAKU + RIWAYAT PERUBAHAN GAJI */}
      <AnimatePresence>
        {editingSalaryTarget && (() => {
          const empSalaryHistory = getEmployeeMasterGajiHistory(editingSalaryTarget);
          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[170] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => !isSavingMasterGaji && setEditingSalaryTarget(null)}
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-lg max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#06211c] border border-white/15 rounded-t-[32px] sm:rounded-[32px] p-6 shadow-2xl space-y-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">Pengaturan Gaji</p>
                    <h3 className="text-lg font-medium text-white mt-0.5">{editingSalaryTarget.nama}</h3>
                    <p className="text-xs text-white/45">
                      {editingSalaryTarget.jabatan} {editingSalaryTarget.email ? `• ${editingSalaryTarget.email}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSavingMasterGaji}
                    onClick={() => setEditingSalaryTarget(null)}
                    className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* INFO VERSIONING */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/25 flex items-start gap-2.5 text-[11px] text-emerald-100/90 leading-relaxed">
                  <Info size={15} className="text-emerald-300 shrink-0 mt-0.5" />
                  <span>
                    Gaji bulan-bulan <b>sebelum</b> bulan berlaku tetap memakai nominal lama. Bulan berlaku dan bulan-bulan selanjutnya otomatis mengikuti nominal baru ini.
                  </span>
                </div>

                {/* FORM GAJI */}
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[10px] uppercase tracking-widest text-white/60 font-medium">
                      {salaryForm.isEditingExisting
                        ? `Mengedit Aturan Mulai ${getMonthLabel(salaryForm.old_bulan_berlaku || salaryForm.bulan_berlaku)}`
                        : 'Tambah / Update Aturan Gaji'}
                    </label>
                    {salaryForm.isEditingExisting && (
                      <button
                        type="button"
                        onClick={() =>
                          setSalaryForm((prev) => ({
                            ...prev,
                            bulan_berlaku: new Date().toLocaleDateString('en-CA').slice(0, 7),
                            old_bulan_berlaku: '',
                            isEditingExisting: false
                          }))
                        }
                        className="text-[10px] text-emerald-300 hover:text-emerald-200 underline"
                      >
                        + Buat Bulan Baru
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium flex items-center gap-1.5">
                      <Calendar size={12} className="text-emerald-400" />
                      <span>Gaji Berlaku Mulai (Bulan & Tahun)</span>
                    </label>
                    <input
                      type="month"
                      value={salaryForm.bulan_berlaku}
                      onChange={(e) => {
                        const chosenMonth = e.target.value;
                        const matched = empSalaryHistory.find((h) => h.bulan_berlaku === chosenMonth);
                        if (matched) {
                          setSalaryForm({
                            bulan_berlaku: chosenMonth,
                            old_bulan_berlaku: chosenMonth,
                            gaji_pokok: formatRupiahInput(matched.gaji_pokok),
                            uang_makan: formatRupiahInput(matched.uang_makan),
                            bonus_disiplin: formatRupiahInput(matched.bonus_disiplin),
                            target_omset: formatRupiahInput(matched.target_omset),
                            isEditingExisting: true
                          });
                        } else {
                          setSalaryForm((prev) => ({
                            ...prev,
                            bulan_berlaku: chosenMonth,
                            old_bulan_berlaku: prev.isEditingExisting ? prev.old_bulan_berlaku : '',
                            isEditingExisting: false
                          }));
                        }
                      }}
                      className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                        {editingSalaryTarget.tipe_gaji === 'Harian'
                          ? 'Upah Harian (Rp / Hari)'
                          : editingSalaryTarget.tipe_gaji === 'Flat'
                          ? 'Gaji Bulanan Flat (Rp / Bulan)'
                          : 'Gaji Pokok (Rp / Bulan)'}
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={salaryForm.gaji_pokok}
                        onChange={(e) =>
                          setSalaryForm((prev) => ({ ...prev, gaji_pokok: formatRupiahInput(e.target.value) }))
                        }
                        placeholder="0"
                        className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    {editingSalaryTarget.tipe_gaji !== 'Flat' && (
                      <div className="space-y-1.5">
                        <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                          Uang Makan (Rp / Hari){editingSalaryTarget.tipe_gaji === 'Harian' ? ' — Opsional' : ''}
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={salaryForm.uang_makan}
                          onChange={(e) =>
                            setSalaryForm((prev) => ({ ...prev, uang_makan: formatRupiahInput(e.target.value) }))
                          }
                          placeholder="0"
                          className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    )}

                    {editingSalaryTarget.tipe_gaji === 'Reguler' && (
                      <>
                        <div className="space-y-1.5">
                          <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                            Bonus Disiplin (Rp / Hari)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={salaryForm.bonus_disiplin}
                            onChange={(e) =>
                              setSalaryForm((prev) => ({ ...prev, bonus_disiplin: formatRupiahInput(e.target.value) }))
                            }
                            placeholder="0"
                            className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                            Target Omset (Rp, 0 = Bebas)
                          </label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={salaryForm.target_omset}
                            onChange={(e) =>
                              setSalaryForm((prev) => ({ ...prev, target_omset: formatRupiahInput(e.target.value) }))
                            }
                            placeholder="0"
                            className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isSavingMasterGaji}
                    onClick={handleSaveMasterGaji}
                    className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] text-xs font-bold uppercase tracking-widest shadow-lg disabled:opacity-50 transition-all"
                  >
                    {isSavingMasterGaji
                      ? 'Menyimpan Gaji...'
                      : `Simpan Gaji Berlaku Mulai ${getMonthLabel(salaryForm.bulan_berlaku)}`}
                  </button>
                </div>

                {/* RIWAYAT PERUBAHAN GAJI */}
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-[10px] uppercase tracking-[0.2em] text-white/60 font-semibold">
                      Riwayat Perubahan Gaji ({empSalaryHistory.length})
                    </h4>
                    <span className="text-[10px] text-white/35">Klik baris untuk edit</span>
                  </div>

                  {empSalaryHistory.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-black/25 border border-white/5 text-center text-[11px] text-white/45">
                      Belum ada riwayat di Master Gaji. Simpan form di atas untuk menambahkan aturan pertama.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {empSalaryHistory.map((h) => {
                        const isSelected = salaryForm.bulan_berlaku === h.bulan_berlaku;
                        const isConfirmDel = confirmDeleteMasterBulan === h.bulan_berlaku;
                        return (
                          <div
                            key={h.bulan_berlaku}
                            onClick={() => {
                              setConfirmDeleteMasterBulan(null);
                              setSalaryForm({
                                bulan_berlaku: h.bulan_berlaku,
                                old_bulan_berlaku: h.bulan_berlaku,
                                gaji_pokok: formatRupiahInput(h.gaji_pokok),
                                uang_makan: formatRupiahInput(h.uang_makan),
                                bonus_disiplin: formatRupiahInput(h.bonus_disiplin),
                                target_omset: formatRupiahInput(h.target_omset),
                                isEditingExisting: true
                              });
                            }}
                            className={`p-3.5 rounded-2xl border cursor-pointer transition-all space-y-2 ${
                              isSelected
                                ? 'bg-emerald-500/15 border-emerald-400/45'
                                : 'bg-black/30 border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-emerald-300">
                                Berlaku Mulai {getMonthLabel(h.bulan_berlaku)} ({h.bulan_berlaku})
                              </span>
                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                {isConfirmDel ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isSavingMasterGaji}
                                      onClick={() => handleDeleteMasterGaji(h.bulan_berlaku)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-[10px] font-bold"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteMasterBulan(null)}
                                      className="px-2 py-1 rounded-lg bg-white/10 text-white/70 text-[10px]"
                                    >
                                      Batal
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteMasterBulan(h.bulan_berlaku)}
                                    title="Hapus aturan gaji bulan ini"
                                    className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-white/45 hover:text-rose-300 transition-colors"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[10px] text-white/75">
                              <div>
                                <span className="text-white/40 block">Pokok</span>
                                <b>Rp {h.gaji_pokok.toLocaleString('id-ID')}</b>
                              </div>
                              <div>
                                <span className="text-white/40 block">Makan/Hr</span>
                                <b>Rp {h.uang_makan.toLocaleString('id-ID')}</b>
                              </div>
                              <div>
                                <span className="text-white/40 block">Disiplin/Hr</span>
                                <b>Rp {h.bonus_disiplin.toLocaleString('id-ID')}</b>
                              </div>
                              <div>
                                <span className="text-white/40 block">Target</span>
                                <b>{h.target_omset > 0 ? `Rp ${h.target_omset.toLocaleString('id-ID')}` : '-'}</b>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* MODAL TAMBAH KARYAWAN BARU (FLAT / HARIAN / REGULER) */}
      <AnimatePresence>
        {showAddEmployeeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[175] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !isAddingEmployee && setShowAddEmployeeModal(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#06211c] border border-white/15 rounded-t-[32px] sm:rounded-[32px] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-400">Tambah Anggota Tim</p>
                  <h3 className="text-lg font-medium text-white mt-0.5">Karyawan Baru</h3>
                  <p className="text-[11px] text-white/45 mt-0.5">
                    Cocok untuk staf Non-App (tukang cuci, parkir) maupun Reguler.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isAddingEmployee}
                  onClick={() => setShowAddEmployeeModal(false)}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                >
                  <X size={16} />
                </button>
              </div>

              {/* PILIH TIPE GAJI */}
              <div className="space-y-2">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Sistem Penggajian
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'Flat' as TipeGaji, label: 'Bulanan Flat', sub: 'Tanpa Absen App' },
                      { id: 'Harian' as TipeGaji, label: 'Harian', sub: 'Input Hari/Bln' },
                      { id: 'Reguler' as TipeGaji, label: 'Reguler', sub: 'Absen Aplikasi' }
                    ]
                  ).map((opt) => {
                    const active = addEmployeeForm.tipe_gaji === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAddEmployeeForm((prev) => ({
                            ...prev,
                            tipe_gaji: opt.id,
                            jabatan:
                              opt.id === 'Harian' && (prev.jabatan === 'Cuci / OB' || !prev.jabatan)
                                ? 'Parkir'
                                : opt.id === 'Flat' && (prev.jabatan === 'Parkir' || !prev.jabatan)
                                ? 'Cuci / OB'
                                : prev.jabatan
                          }))
                        }
                        className={`py-2.5 px-2 rounded-2xl border text-center transition-all ${
                          active
                            ? opt.id === 'Flat'
                              ? 'bg-sky-500/25 border-sky-400 text-sky-200 shadow-lg'
                              : opt.id === 'Harian'
                              ? 'bg-amber-500/25 border-amber-400 text-amber-200 shadow-lg'
                              : 'bg-emerald-500/25 border-emerald-400 text-emerald-200 shadow-lg'
                            : 'bg-white/5 border-white/10 text-white/50 hover:text-white'
                        }`}
                      >
                        <div className="text-[11px] font-semibold leading-tight">{opt.label}</div>
                        <div className="text-[9px] opacity-70 mt-0.5">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* NAMA */}
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  value={addEmployeeForm.nama}
                  onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, nama: e.target.value }))}
                  placeholder="Contoh: Ibu Siti / Pak Budi"
                  className="w-full px-4 py-3 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                />
              </div>

              {/* JABATAN & CABANG */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Posisi / Jabatan
                  </label>
                  <input
                    type="text"
                    value={addEmployeeForm.jabatan}
                    onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, jabatan: e.target.value }))}
                    placeholder="Cuci / OB, Parkir, Stylist..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Cabang
                  </label>
                  <select
                    value={addEmployeeForm.cabang}
                    onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, cabang: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                  >
                    {(availableCabang.length > 0 ? availableCabang : ['Pagebangan', 'PCI']).map((br) => (
                      <option key={br} value={br} className="bg-[#06211c] text-white">
                        {br}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* NOMINAL GAJI AWAL & BERLAKU MULAI */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    {addEmployeeForm.tipe_gaji === 'Harian'
                      ? 'Upah Harian (Rp / Hr)'
                      : addEmployeeForm.tipe_gaji === 'Flat'
                      ? 'Gaji Flat (Rp / Bln)'
                      : 'Gaji Pokok (Rp / Bln)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={addEmployeeForm.gaji_pokok}
                    onChange={(e) =>
                      setAddEmployeeForm((prev) => ({ ...prev, gaji_pokok: formatRupiahInput(e.target.value) }))
                    }
                    placeholder={addEmployeeForm.tipe_gaji === 'Harian' ? '50.000' : '1.500.000'}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Berlaku Mulai
                  </label>
                  <input
                    type="month"
                    value={addEmployeeForm.bulan_berlaku}
                    onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, bulan_berlaku: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {addEmployeeForm.tipe_gaji === 'Harian' && (
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Uang Makan / Hari (Opsional, 0 jika tidak ada)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={addEmployeeForm.uang_makan}
                    onChange={(e) =>
                      setAddEmployeeForm((prev) => ({ ...prev, uang_makan: formatRupiahInput(e.target.value) }))
                    }
                    placeholder="0"
                    className="w-full px-4 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              )}

              {addEmployeeForm.tipe_gaji === 'Reguler' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                      Email Login *
                    </label>
                    <input
                      type="email"
                      value={addEmployeeForm.email}
                      onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, email: e.target.value }))}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                      Password Awal
                    </label>
                    <input
                      type="text"
                      value={addEmployeeForm.password}
                      onChange={(e) => setAddEmployeeForm((prev) => ({ ...prev, password: e.target.value }))}
                      placeholder="Default: 123456"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                </div>
              )}

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isAddingEmployee}
                  onClick={() => setShowAddEmployeeModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75 text-xs font-medium uppercase tracking-widest"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isAddingEmployee}
                  onClick={handleAddEmployee}
                  className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-[#031a15] text-xs font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                >
                  {isAddingEmployee ? 'Menyimpan...' : 'Simpan Karyawan'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL INPUT / EDIT POTONGAN MANUAL */}
      <AnimatePresence>
        {potonganDialog.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[180] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => !isSubmittingPotongan && setPotonganDialog((prev) => ({ ...prev, show: false }))}
          >
            <motion.form
              onSubmit={handlePotonganSubmit}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[88dvh] overflow-y-auto overscroll-contain bg-[#06211c] border border-rose-500/25 rounded-t-[32px] sm:rounded-[32px] p-6 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-rose-400">
                    {potonganDialog.isEdit ? 'Edit Potongan' : 'Tambah Potongan'}
                  </p>
                  <h3 className="text-lg font-medium text-white mt-0.5">{potonganDialog.data.nama}</h3>
                </div>
                <button
                  type="button"
                  disabled={isSubmittingPotongan}
                  onClick={() => setPotonganDialog((prev) => ({ ...prev, show: false }))}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-white/70"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={potonganDialog.data.tanggal}
                    onChange={(e) =>
                      setPotonganDialog((prev) => ({
                        ...prev,
                        data: { ...prev.data, tanggal: e.target.value }
                      }))
                    }
                    className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-rose-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Alasan / Keterangan Potongan
                  </label>
                  <input
                    type="text"
                    required
                    value={potonganDialog.data.item}
                    onChange={(e) =>
                      setPotonganDialog((prev) => ({
                        ...prev,
                        data: { ...prev.data, item: e.target.value }
                      }))
                    }
                    placeholder="Contoh: Libur 2 hari, Izin, Denda, dll"
                    className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-rose-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase tracking-widest text-white/55 font-medium">
                    Nominal Potongan (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={potonganDialog.data.nominal}
                    onChange={(e) =>
                      setPotonganDialog((prev) => ({
                        ...prev,
                        data: { ...prev.data, nominal: formatRupiahInput(e.target.value) }
                      }))
                    }
                    placeholder="50.000"
                    className="w-full px-4 py-3 rounded-xl bg-black/40 border border-white/15 text-sm font-semibold text-rose-200 placeholder:text-white/30 focus:outline-none focus:border-rose-400"
                  />
                </div>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSubmittingPotongan}
                  onClick={() => setPotonganDialog((prev) => ({ ...prev, show: false }))}
                  className="flex-1 py-3 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/75 text-xs font-medium uppercase tracking-widest"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPotongan}
                  className="flex-1 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold uppercase tracking-widest shadow-lg disabled:opacity-50"
                >
                  {isSubmittingPotongan ? 'Menyimpan...' : 'Simpan Potongan'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* FLOATING TOAST NOTIFIKASI GLOBAL (TAMPIL DI SEMUA TAB & DI ATAS MODAL) */}
      <AnimatePresence>
        {karyawanToast && (
          <motion.div
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[220] w-[calc(100%-2rem)] max-w-md pointer-events-auto"
          >
            <div
              className={`p-3.5 rounded-2xl border backdrop-blur-xl shadow-2xl text-xs font-medium flex items-center gap-2.5 ${
                karyawanToast.type === 'success'
                  ? 'bg-[#062b22]/95 border-emerald-400/40 text-emerald-100'
                  : 'bg-[#2c0b12]/95 border-rose-400/40 text-rose-100'
              }`}
            >
              {karyawanToast.type === 'success' ? (
                <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle size={15} className="text-rose-400 shrink-0" />
              )}
              <span className="flex-1">{karyawanToast.text}</span>
              <button onClick={() => setKaryawanToast(null)} className="text-white/50 hover:text-white">
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
