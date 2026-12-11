/**
 * ============================================================================
 * FLOW SALON - MASTER VPS SERVER (aaPanel Node.js Production Server)
 * ============================================================================
 * Fitur Utama:
 * 1. Melayani aplikasi web (Flow Port, HR Hub, Guru Hub, Challenge) dari folder `dist/`
 * 2. Menyimpan Foto Selfie Absensi langsung di harddisk VPS (`/uploads/absen/`)
 *    dan membalas klik Absen Karyawan dalam < 0.05 detik (Anti-Timeout jam 21:00)
 * 3. Database Hybrid Cepat (`/vps-data/db.json`) yang otomatis sinkron 2 arah
 *    dengan Google Sheets (Backup & Admin View tetap jalan)
 * 4. Penjadwal Otomatis Tengah Malam (Jam 00:05 WIB) yang menjalankan Robot
 *    Penarik Komisi & Transaksi Produk dari https://my.kluto.id (`kluto-bot.mjs`)
 * ============================================================================
 */

import http from 'http';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { exec } from 'child_process';
import { fileURLToPath } from 'url';
import { runKlutoSync } from './kluto-bot.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Baca .env jika ada
function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}
loadEnv();

const PORT = Number(process.env.PORT || 3001);
const DEFAULT_GAS_URL =
  'https://script.google.com/macros/s/AKfycby7_TYAxQcEhY9qDb2MhtIWaigpzyG08FnYTuRvlzTLrn_H-2zNdDVqJljL403PxoBJOw/exec';
const BACKUP_GAS_URL =
  'https://script.google.com/macros/s/AKfycbzAv_xYB_2g1QTx7gPnQXwcd7QB1VclpWSIjtcXk9QTX_M65mnoxWZ2H_6AeGUBzN7l/exec';
const GAS_URL = process.env.GAS_URL || DEFAULT_GAS_URL;

const DIST_DIR = path.join(__dirname, 'dist');
const DATA_DIR = path.join(__dirname, 'vps-data');
const UPLOADS_DIR = path.join(__dirname, 'uploads', 'absen');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const KLUTO_LOG_FILE = path.join(DATA_DIR, 'kluto-sync-log.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

let dbCache = {
  lastSyncedAt: null,
  initialDataByEmail: {},
  historyByEmail: {},
  salaryCache: {},
  localAbsensiQueue: [],
  absenOverrides: {},
  kasbonOverrides: []
};

if (fs.existsSync(DB_FILE)) {
  try {
    dbCache = { ...dbCache, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) };
  } catch (e) {
    console.warn('Gagal membaca db.json awal:', e.message);
  }
}

let saveDbTimer = null;
function saveDb() {
  if (saveDbTimer) clearTimeout(saveDbTimer);
  saveDbTimer = setTimeout(() => {
    saveDbTimer = null;
    fs.promises.writeFile(DB_FILE, JSON.stringify(dbCache), 'utf8').catch((e) => {
      console.error('Gagal menyimpan db.json:', e.message);
    });
  }, 500);
}

let klutoSyncStatus = {
  isRunning: false,
  lastRunAt: null,
  lastSuccessDate: null,
  startDate: null,
  endDate: null,
  currentDayIndex: 0,
  totalDays: 0,
  currentDateISO: null,
  currentDateDisplay: null,
  totalKomisiSaved: 0,
  totalProdukSaved: 0,
  lastResultSummary: null,
  lastError: null,
  logs: []
};

if (fs.existsSync(KLUTO_LOG_FILE)) {
  try {
    klutoSyncStatus = { ...klutoSyncStatus, ...JSON.parse(fs.readFileSync(KLUTO_LOG_FILE, 'utf8')) };
    klutoSyncStatus.isRunning = false;
  } catch (_) {}
}

function saveKlutoStatus() {
  try {
    fs.writeFileSync(KLUTO_LOG_FILE, JSON.stringify(klutoSyncStatus, null, 2), 'utf8');
  } catch (_) {}
}

function saveBase64PhotoToVps(base64Data, nama, timestampMs, hostHeader) {
  if (!base64Data || !base64Data.startsWith('data:image')) return base64Data || '';
  try {
    const parts = base64Data.split(',');
    if (parts.length < 2) return '';
    const safeName = String(nama || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');
    const fileName = `Absen_${safeName}_${timestampMs}.jpg`;
    const filePath = path.join(UPLOADS_DIR, fileName);
    fs.writeFileSync(filePath, Buffer.from(parts[1], 'base64'));
    let rawBase = (process.env.PUBLIC_BASE_URL || '').replace(/\/$/, '');
    if (!rawBase || rawBase.includes('portal.flowsalon.id') || rawBase === 'https://app.flowsalon.id') {
      rawBase = hostHeader
        ? `https://${hostHeader}/absen`
        : 'https://app.flowsalon.id/absen';
    }
    return `${rawBase}/uploads/absen/${fileName}`;
  } catch (err) {
    console.error('Gagal simpan foto ke VPS:', err.message);
    return '';
  }
}

// Background worker untuk meneruskan antrean tulis dari VPS ke Google Sheets satu per satu
let isFlushingToGas = false;
async function flushBackgroundGasQueue() {
  if (isFlushingToGas || !Array.isArray(dbCache.localAbsensiQueue) || dbCache.localAbsensiQueue.length === 0) {
    return;
  }
  isFlushingToGas = true;
  try {
    while (dbCache.localAbsensiQueue.length > 0) {
      const item = dbCache.localAbsensiQueue[0];
      try {
        const res = await fetch(GAS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(item.payload)
        });
        const json = await res.json();
        if (json && json.status === 'sukses') {
          dbCache.localAbsensiQueue.shift();
          saveDb();
        } else {
          break;
        }
      } catch (err) {
        console.warn('Tunda sinkronisasi latar belakang ke Google Sheets:', err.message);
        break;
      }
    }
  } finally {
    isFlushingToGas = false;
  }
}

setInterval(flushBackgroundGasQueue, 15000);

// Fungsi menjalankan Robot Kluto POS (1 tanggal atau Rentang Tanggal) & mengirim ke Google Sheets dalam 1x Batch Write
async function executeKlutoSyncJob(jobOpts = {}) {
  if (klutoSyncStatus.isRunning) {
    return { status: 'error', message: 'Robot Kluto sedang berjalan.' };
  }
  const opts = typeof jobOpts === 'string' ? { targetDateStr: jobOpts } : jobOpts || {};
  const startStr = opts.startDate || opts.startDateStr || opts.tanggal || opts.targetDateStr || '';
  const endStr = opts.endDate || opts.endDateStr || startStr || '';

  klutoSyncStatus.isRunning = true;
  klutoSyncStatus.lastRunAt = new Date().toISOString();
  klutoSyncStatus.startDate = startStr || 'Hari Ini';
  klutoSyncStatus.endDate = endStr || startStr || 'Hari Ini';
  klutoSyncStatus.currentDayIndex = 0;
  klutoSyncStatus.totalDays = 0;
  klutoSyncStatus.currentDateISO = null;
  klutoSyncStatus.currentDateDisplay = null;
  klutoSyncStatus.totalKomisiSaved = 0;
  klutoSyncStatus.totalProdukSaved = 0;
  klutoSyncStatus.lastError = null;
  klutoSyncStatus.logs = [];
  saveKlutoStatus();

  try {
    let lastGasResponse = null;

    const result = await runKlutoSync({
      startDateStr: startStr,
      endDateStr: endStr,
      onLog: (line) => {
        klutoSyncStatus.logs.push(line);
        if (klutoSyncStatus.logs.length > 150) klutoSyncStatus.logs.shift();
        saveKlutoStatus();
      },
      onProgress: (prog) => {
        klutoSyncStatus.currentDayIndex = prog.currentDayIndex;
        klutoSyncStatus.totalDays = prog.totalDays;
        klutoSyncStatus.currentDateISO = prog.currentDateISO;
        klutoSyncStatus.currentDateDisplay = prog.currentDateDisplay;
        saveKlutoStatus();
      }
    });

    // Kirim seluruh hasil tarikan rentang tanggal ke Google Sheets dalam 1x Batch Write (bebas timeout / anti terlewat)
    if (result.importKomisi.length > 0 || result.transaksiProd.length > 0) {
      const batchLog = `[Sheets Batch Sync] Mengirim total ${result.importKomisi.length} baris Komisi & ${result.transaksiProd.length} baris Produk (${result.totalDays} hari: ${result.startDate} s/d ${result.endDate}) dalam 1x simpan...`;
      klutoSyncStatus.logs.push(batchLog);
      if (klutoSyncStatus.logs.length > 150) klutoSyncStatus.logs.shift();
      saveKlutoStatus();

      const gasResp = await fetch(GAS_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          api: 'sync_pos_kluto',
          tanggal: result.tanggal,
          tanggalISO: result.endDate || result.tanggalISO,
          startDate: result.startDate,
          endDate: result.endDate,
          importKomisi: result.importKomisi,
          transaksiProd: result.transaksiProd
        })
      });
      const gasJson = await gasResp.json().catch(() => ({}));
      lastGasResponse = gasJson;

      if (gasJson && gasJson.status === 'error') {
        throw new Error(`Google Sheets Error: ${gasJson.message || 'Gagal menyimpan ke Sheets'}`);
      }

      klutoSyncStatus.totalKomisiSaved = result.importKomisi.length;
      klutoSyncStatus.totalProdukSaved = result.transaksiProd.length;
      klutoSyncStatus.lastSuccessDate = result.endDate || result.tanggalISO;

      const doneLog = `[Sheets Batch Sync Selesai] Tersimpan ${gasJson.addedKomisi ?? result.importKomisi.length} baris Komisi & ${gasJson.addedProduk ?? result.transaksiProd.length} baris Produk (Anti-Double: ${gasJson.removedDuplicateKomisi || 0} dikoreksi/ditimpa).`;
      klutoSyncStatus.logs.push(doneLog);
      if (klutoSyncStatus.logs.length > 150) klutoSyncStatus.logs.shift();
    } else {
      klutoSyncStatus.logs.push(`[Sheets Batch Sync] Tidak ada transaksi komisi/produk ditemukan pada rentang ${result.startDate} s/d ${result.endDate}.`);
    }

    // Perbarui cache gaji & riwayat di latar belakang (tanpa mengosongkan cache yang sedang dipakai user)
    prewarmVpsCaches().catch(() => {});

    klutoSyncStatus.lastSuccessDate = result.endDate || result.tanggalISO;
    klutoSyncStatus.lastResultSummary = {
      tanggal: result.tanggal,
      startDate: result.startDate,
      endDate: result.endDate,
      totalDays: result.totalDays,
      totalKaryawanKomisi: result.importKomisi.length,
      totalTransaksiProduk: result.transaksiProd.length,
      gasSync: lastGasResponse
    };
    saveKlutoStatus();
    return { status: 'sukses', ...klutoSyncStatus.lastResultSummary };
  } catch (err) {
    klutoSyncStatus.lastError = err.message || String(err);
    klutoSyncStatus.logs.push(`ERROR: ${klutoSyncStatus.lastError}`);
    saveKlutoStatus();
    return { status: 'error', message: klutoSyncStatus.lastError };
  } finally {
    klutoSyncStatus.isRunning = false;
    saveKlutoStatus();
  }
}

function normalizeKlutoBranchVps(raw) {
  if (!raw) return '';
  const cleaned = String(raw)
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
}

function getKlutoBranchDirectoryVps() {
  const branchSet = new Set(['Pagebangan', 'Cibeber', 'Serang']);
  const weightMap = new Map();

  const addWeight = (key, branch, w) => {
    if (!key || !branch) return;
    let m = weightMap.get(key);
    if (!m) {
      m = new Map();
      weightMap.set(key, m);
    }
    m.set(branch, (m.get(branch) || 0) + w);
  };

  if (dbCache && dbCache.salaryCache && typeof dbCache.salaryCache === 'object') {
    const salaryKeys = Object.keys(dbCache.salaryCache)
      .filter((k) => k.startsWith('all_salary__'))
      .sort();
    salaryKeys.forEach((k, idx) => {
      const recencyMult = idx + 1;
      const payload = dbCache.salaryCache[k];
      if (!payload || !Array.isArray(payload.data)) return;
      for (const emp of payload.data) {
        const nKey = String(emp.nama || emp.Nama || '').toLowerCase().trim();
        const eKey = String(emp.email || emp.Email || '').toLowerCase().trim();
        const ikList = Array.isArray(emp.import_komisi) ? emp.import_komisi : [];
        for (const ik of ikList) {
          const br = normalizeKlutoBranchVps(ik.cabang || ik.Cabang);
          if (br) {
            branchSet.add(br);
            const w = (Number(ik.omset || ik.omzet_netto || 1) + 1000) * recencyMult;
            if (nKey) addWeight(`n:${nKey}`, br, w);
            if (eKey) addWeight(`e:${eKey}`, br, w);
            const idKey = String(ik.id_pegawai || '').trim();
            if (idKey) addWeight(`id:${idKey}`, br, w);
          }
        }
        const tpList = Array.isArray(emp.transaksi_prod) ? emp.transaksi_prod : [];
        for (const tp of tpList) {
          const br = normalizeKlutoBranchVps(tp.cabang || tp.Cabang);
          if (br) {
            branchSet.add(br);
            const w = 500 * recencyMult;
            if (nKey) addWeight(`n:${nKey}`, br, w);
            if (eKey) addWeight(`e:${eKey}`, br, w);
          }
        }
      }
    });
  }

  const pickTopBranch = (key) => {
    const m = weightMap.get(key);
    if (!m) return '';
    let bestBr = '';
    let bestW = -1;
    for (const [br, w] of m.entries()) {
      if (branchSet.has(br) && w > bestW) {
        bestW = w;
        bestBr = br;
      }
    }
    return bestBr;
  };

  const resolveEmployeeBranch = (emp) => {
    const eKey = String(emp.email || emp.Email || '').toLowerCase().trim();
    const nKey = String(emp.nama || emp.Nama || '').toLowerCase().trim();
    const idKey = String(emp.id_pegawai || emp['ID Pegawai'] || emp.id_pos || emp.id || '').trim();
    const fromKluto =
      (idKey && pickTopBranch(`id:${idKey}`)) ||
      (nKey && pickTopBranch(`n:${nKey}`)) ||
      (eKey && pickTopBranch(`e:${eKey}`)) ||
      '';
    if (fromKluto) return fromKluto;
    const fromSheet = normalizeKlutoBranchVps(emp.cabang || emp.Cabang);
    if (fromSheet && branchSet.has(fromSheet)) {
      return fromSheet;
    }
    return '';
  };

  return {
    branches: Array.from(branchSet),
    resolveEmployeeBranch
  };
}

// Pangkas payload get_all_history dari 67 MB menjadi ~1.5 MB (atau ~150 KB dengan Gzip)
// dengan membuang key duplikat, kolom foto Drive panjang yang tidak dipakai di kalkulasi HR Hub,
// serta memfilter riwayat absensi ke tahun 2025+ (sehingga browser HP langsung render instan < 0.05 detik).
function slimAllHistoryPayload(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.history)) return raw;

  const klutoDir = getKlutoBranchDirectoryVps();

  const slimEmployees = Array.isArray(raw.employees)
    ? raw.employees.map((e) => {
        const resolvedCabang = klutoDir.resolveEmployeeBranch(e);
        return {
          _colA: e._colA || e.Timestamp || e.timestamp || '',
          timestamp: e.timestamp || e.Timestamp || e._colA || '',
          nama: e.nama || e.Nama || '',
          email: e.email || e.Email || '',
          jabatan: e.jabatan || e.Jabatan || '',
          jam_khusus: e.jam_khusus || e.Jam_Khusus || e.jamkhusus || '',
          masuk_tgl: e.masuk_tgl || e.Masuk_Tgl || e.join_date || e.Join_Date || '',
          keluar_tgl: e.keluar_tgl || e.Keluar_Tgl || e.resign_date || e.Resign_Date || '',
          id_pegawai: e.id_pegawai || e['ID Pegawai'] || e.id_pos || e.id || '',
          cabang: resolvedCabang
        };
      })
    : [];

  const extractDateKeyJkt = (val) => {
    if (!val) return '';
    const s = String(val).trim();
    const isoM = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoM) return `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(d);
    }
    return s.split(/[ ,T]+/)[0];
  };

  const overrides = dbCache && dbCache.absenOverrides ? dbCache.absenOverrides : {};
  const matchedOverrideSignatures = new Set();

  const slimHistory = [];
  for (let i = 0; i < raw.history.length; i++) {
    const h = raw.history[i];
    let w = String(h.waktu || h.Waktu || h.timestamp || h._colA || '');
    // Simpan riwayat 2025 & 2026+ agar kalkulasi HR Hub tetap 100% akurat tanpa membawa puluhan ribu baris 2022-2024
    if (w && (w.includes('2022') || w.includes('2023') || w.includes('2024'))) continue;
    const rowNama = String(h.nama || h.Nama || '').trim();
    const rowEmail = String(h.email || h.Email || '').trim();
    const rowJenis = String(h.jenis || h.Jenis || '').trim();
    let stLok = String(h.status_lokasi || h.Status_Lokasi || h.Status || h.status || '');
    let rowCabang = h.cabang || h.Cabang || '';

    const dKey = extractDateKeyJkt(w);
    const jLow = rowJenis.toLowerCase();
    const eLow = rowEmail.toLowerCase();
    const nLow = rowNama.toLowerCase();

    const ov =
      (eLow && overrides[`${eLow}__${dKey}__${jLow}`]) ||
      (nLow && overrides[`${nLow}__${dKey}__${jLow}`]);

    if (ov) {
      if (eLow) matchedOverrideSignatures.add(`${eLow}__${dKey}__${jLow}`);
      if (nLow) matchedOverrideSignatures.add(`${nLow}__${dKey}__${jLow}`);
      if (ov.email) matchedOverrideSignatures.add(`${String(ov.email).toLowerCase().trim()}__${dKey}__${jLow}`);
      if (ov.nama) matchedOverrideSignatures.add(`${String(ov.nama).toLowerCase().trim()}__${dKey}__${jLow}`);
      if (ov.newTime && dKey) {
        w = `${dKey}T${ov.newTime}:00`;
      }
      if (ov.statusLokasi) {
        stLok = ov.statusLokasi;
      }
      if (ov.cabang) {
        rowCabang = ov.cabang;
      }
    }

    const hasLupaTag = stLok.toLowerCase().includes('lupa absen');
    slimHistory.push({
      waktu: w,
      nama: rowNama,
      email: rowEmail,
      jenis: rowJenis,
      shift: h.shift || h.Shift || '',
      cabang: rowCabang,
      ...(hasLupaTag ? { status_lokasi: stLok } : {})
    });
  }

  // Tambahkan juga override jam absen baru (yang diinput dari slot kosong -:-) jika belum ada barisnya di raw.history
  const addedSyntheticOverrides = new Set();
  for (const ov of Object.values(overrides)) {
    if (!ov || typeof ov !== 'object' || !ov.tanggal || !ov.newTime) continue;
    const dKey = String(ov.tanggal).trim();
    const jLow = String(ov.jenis || 'Masuk').toLowerCase().trim();
    const eLow = String(ov.email || '').toLowerCase().trim();
    const nLow = String(ov.nama || '').toLowerCase().trim();
    const sigE = eLow ? `${eLow}__${dKey}__${jLow}` : '';
    const sigN = nLow ? `${nLow}__${dKey}__${jLow}` : '';
    if ((sigE && matchedOverrideSignatures.has(sigE)) || (sigN && matchedOverrideSignatures.has(sigN))) {
      continue;
    }
    const dedupSig = `${eLow || nLow}__${dKey}__${jLow}`;
    if (addedSyntheticOverrides.has(dedupSig)) continue;
    addedSyntheticOverrides.add(dedupSig);

    const stLok = String(ov.statusLokasi || '');
    const hasLupaTag = stLok.toLowerCase().includes('lupa absen');
    slimHistory.push({
      waktu: `${dKey}T${ov.newTime}:00`,
      nama: ov.nama || '',
      email: ov.email || '',
      jenis: ov.jenis || 'Masuk',
      shift: '',
      cabang: ov.cabang || '',
      ...(hasLupaTag ? { status_lokasi: stLok } : {})
    });
  }

  return {
    ...raw,
    klutoBranches: klutoDir.branches,
    employees: slimEmployees,
    history: slimHistory
  };
}

// Segera kompres cache get_all_history yang sudah terlanjur berukuran 67MB di db.json saat startup
if (dbCache && dbCache.salaryCache) {
  let didSlimStartup = false;
  for (const k of Object.keys(dbCache.salaryCache)) {
    if (k.startsWith('get_all_history') && Array.isArray(dbCache.salaryCache[k]?.history)) {
      dbCache.salaryCache[k] = slimAllHistoryPayload(dbCache.salaryCache[k]);
      didSlimStartup = true;
    }
  }
  if (didSlimStartup) {
    saveDb();
  }
}

function normalizeKasbonDateVps(rawVal, fallbackPeriode = '') {
  if (!rawVal) return fallbackPeriode ? `${fallbackPeriode}-01` : '';
  const s = String(rawVal).trim();
  const isoM = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoM && !s.includes('T')) return `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
  const slashM = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (slashM) {
    const p1 = parseInt(slashM[1], 10);
    const p2 = parseInt(slashM[2], 10);
    const y = slashM[3];
    const prefMonth = fallbackPeriode && fallbackPeriode.length >= 7 ? parseInt(fallbackPeriode.slice(5, 7), 10) : 0;
    let m = p1;
    let d = p2;
    if (p1 > 12) {
      d = p1;
      m = p2;
    } else if (p2 > 12) {
      m = p1;
      d = p2;
    } else if (prefMonth && p2 === prefMonth && p1 !== prefMonth) {
      d = p1;
      m = p2;
    }
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(dt);
  }
  if (isoM) return `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
  return fallbackPeriode ? `${fallbackPeriode}-01` : s;
}

function isSameKasbonItemVps(a, b, fallbackPeriode = '') {
  if (!a || !b) return false;
  const dA = normalizeKasbonDateVps(a.tanggal, fallbackPeriode);
  const dB = normalizeKasbonDateVps(b.tanggal, fallbackPeriode);
  const nA = Number(String(a.nominal || 0).replace(/[^\d.-]/g, '')) || 0;
  const nB = Number(String(b.nominal || 0).replace(/[^\d.-]/g, '')) || 0;
  const iA = String(a.item || a.keterangan || '').toLowerCase().trim();
  const iB = String(b.item || b.keterangan || '').toLowerCase().trim();
  const dateMatch = !dA || !dB || dA === dB;
  const nomMatch = Math.abs(nA - nB) < 1;
  const itemMatch = !iA || !iB || iA === iB;
  return dateMatch && nomMatch && itemMatch;
}

function applyKasbonOverridesToEmployee(emp, periode) {
  if (!emp || typeof emp !== 'object') return emp;
  const empEmail = String(emp.email || emp.Email || '').toLowerCase().trim();
  const empNama = String(emp.nama || emp.Nama || '').toLowerCase().trim();
  const rawList = Array.isArray(emp.kasbon_list)
    ? emp.kasbon_list
    : Array.isArray(emp.kasbon)
    ? emp.kasbon
    : [];

  let list = rawList.map((it) => {
    const cleanItem = String(it.item || it.keterangan || 'Kasbon').trim();
    return {
      ...it,
      item: cleanItem,
      keterangan: cleanItem,
      tanggal: normalizeKasbonDateVps(it.tanggal, periode),
      nominal: Number(String(it.nominal || 0).replace(/[^\d.-]/g, '')) || 0
    };
  });

  const overrides = Array.isArray(dbCache.kasbonOverrides) ? dbCache.kasbonOverrides : [];
  const empOps = overrides.filter((op) => {
    const opEmail = String(op.email || '').toLowerCase().trim();
    const opNama = String(op.nama || '').toLowerCase().trim();
    return (empEmail && opEmail && empEmail === opEmail) || (empNama && opNama && empNama === opNama);
  });

  if (empOps.length > 0) {
    for (const op of empOps) {
      const snaps = Array.isArray(op.previousSnapshots) ? [...op.previousSnapshots] : [];
      if (op.oldData) snaps.push(op.oldData);
      if (op.type === 'delete') {
        snaps.push({ tanggal: op.tanggal, periode: op.periode, item: op.item, nominal: op.nominal });
      }
      for (const snap of snaps) {
        const idx = list.findIndex((it) => !it._overrideId && isSameKasbonItemVps(it, snap, periode));
        if (idx !== -1) {
          list.splice(idx, 1);
        }
      }

      if ((op.type === 'add' || op.type === 'edit') && op.periode === periode) {
        const existIdx = list.findIndex(
          (it) => !it._overrideId && isSameKasbonItemVps(it, { tanggal: op.tanggal, nominal: op.nominal, item: op.item }, periode)
        );
        if (existIdx !== -1) {
          list[existIdx] = {
            ...list[existIdx],
            item: op.item,
            keterangan: op.item,
            tanggal: op.tanggal,
            nominal: op.nominal,
            _overrideId: op.id
          };
        } else {
          list.push({
            item: op.item,
            keterangan: op.item,
            tanggal: op.tanggal,
            nominal: op.nominal,
            _overrideId: op.id
          });
        }
      }
    }
  }

  const cleanList = list.map(({ _overrideId, ...rest }) => rest);
  const oldTotal = Number(emp.total_kasbon) || 0;
  const newTotal = cleanList.reduce((acc, cur) => acc + (Number(cur.nominal) || 0), 0);

  if (Array.isArray(emp.kasbon_list) || emp.total_kasbon !== undefined) {
    emp.kasbon_list = cleanList;
    emp.total_kasbon = newTotal;
    if (typeof emp.gaji_aktual === 'number') {
      emp.sisa_gaji = Math.round(emp.gaji_aktual - newTotal);
    } else if (emp.sisa_gaji !== undefined) {
      emp.sisa_gaji = Math.round((Number(emp.sisa_gaji) || 0) - (newTotal - oldTotal));
    }
  }
  if (Array.isArray(emp.kasbon)) {
    emp.kasbon = cleanList;
  }
  return emp;
}

function applyKomisiTambahanOverridesToEmployee(emp, periode) {
  if (!emp || typeof emp !== 'object') return emp;
  const empEmail = String(emp.email || emp.Email || '').toLowerCase().trim();
  const empNama = String(emp.nama || emp.Nama || '').toLowerCase().trim();
  const rawList = Array.isArray(emp.komisi_tambahan_list)
    ? emp.komisi_tambahan_list
    : Array.isArray(emp.komisi_tambahan)
    ? emp.komisi_tambahan
    : [];

  let list = rawList.map((it) => {
    const cleanItem = String(it.item || it.keterangan || 'Komisi Tambahan').trim();
    return {
      ...it,
      item: cleanItem,
      keterangan: cleanItem,
      tanggal: normalizeKasbonDateVps(it.tanggal, periode),
      nominal: Number(String(it.nominal || 0).replace(/[^\d.-]/g, '')) || 0
    };
  });

  const overrides = Array.isArray(dbCache.komisiTambahanOverrides) ? dbCache.komisiTambahanOverrides : [];
  const empOps = overrides.filter((op) => {
    const opEmail = String(op.email || '').toLowerCase().trim();
    const opNama = String(op.nama || '').toLowerCase().trim();
    return (empEmail && opEmail && empEmail === opEmail) || (empNama && opNama && empNama === opNama);
  });

  if (empOps.length > 0) {
    for (const op of empOps) {
      const snaps = Array.isArray(op.previousSnapshots) ? [...op.previousSnapshots] : [];
      if (op.oldData) snaps.push(op.oldData);
      if (op.type === 'delete') {
        snaps.push({ tanggal: op.tanggal, periode: op.periode, item: op.item, nominal: op.nominal });
      }
      for (const snap of snaps) {
        const idx = list.findIndex((it) => !it._overrideId && isSameKasbonItemVps(it, snap, periode));
        if (idx !== -1) {
          list.splice(idx, 1);
        }
      }

      if ((op.type === 'add' || op.type === 'edit') && op.periode === periode) {
        const existIdx = list.findIndex(
          (it) => !it._overrideId && isSameKasbonItemVps(it, { tanggal: op.tanggal, nominal: op.nominal, item: op.item }, periode)
        );
        if (existIdx !== -1) {
          list[existIdx] = {
            ...list[existIdx],
            item: op.item,
            keterangan: op.item,
            tanggal: op.tanggal,
            nominal: op.nominal,
            _overrideId: op.id
          };
        } else {
          list.push({
            item: op.item,
            keterangan: op.item,
            tanggal: op.tanggal,
            nominal: op.nominal,
            _overrideId: op.id
          });
        }
      }
    }
  }

  const cleanList = list.map(({ _overrideId, ...rest }) => rest);
  const oldTotal =
    typeof emp.komisi_tambahan === 'number'
      ? Number(emp.komisi_tambahan) || 0
      : rawList.reduce((acc, cur) => acc + (Number(cur.nominal) || 0), 0);
  const newTotal = cleanList.reduce((acc, cur) => acc + (Number(cur.nominal) || 0), 0);
  const diff = newTotal - oldTotal;

  emp.komisi_tambahan_list = cleanList;
  if (Array.isArray(emp.komisi_tambahan)) {
    emp.komisi_tambahan = cleanList;
  } else {
    emp.komisi_tambahan = newTotal;
  }
  if (emp.total_komisi !== undefined) {
    emp.total_komisi = Math.round((Number(emp.total_komisi) || 0) + diff);
  }
  if (typeof emp.gaji_aktual === 'number') {
    emp.gaji_aktual = Math.round(emp.gaji_aktual + diff);
    emp.sisa_gaji = Math.round(emp.gaji_aktual - (Number(emp.total_kasbon) || 0));
  } else if (emp.sisa_gaji !== undefined) {
    emp.sisa_gaji = Math.round((Number(emp.sisa_gaji) || 0) + diff);
  }
  return emp;
}

function applyKasbonOverridesToSalaryPayload(periode, salaryPayload) {
  if (!salaryPayload || typeof salaryPayload !== 'object') return salaryPayload;
  if (Array.isArray(salaryPayload.data)) {
    salaryPayload.data = salaryPayload.data.map((emp) => {
      const p = periode || emp.periode || '';
      const withKasbon = applyKasbonOverridesToEmployee({ ...emp }, p);
      return applyKomisiTambahanOverridesToEmployee(withKasbon, p);
    });
  } else if (
    Array.isArray(salaryPayload.kasbon) ||
    Array.isArray(salaryPayload.kasbon_list) ||
    Array.isArray(salaryPayload.komisi_tambahan) ||
    Array.isArray(salaryPayload.komisi_tambahan_list)
  ) {
    const p = periode || salaryPayload.periode || '';
    applyKasbonOverridesToEmployee(salaryPayload, p);
    applyKomisiTambahanOverridesToEmployee(salaryPayload, p);
  }
  return salaryPayload;
}

function recordKasbonOverrideOnVps(postType, payload) {
  if (!Array.isArray(dbCache.kasbonOverrides)) {
    dbCache.kasbonOverrides = [];
  }
  const email = String(payload.email || '').toLowerCase().trim();
  const nama = String(payload.nama || '').trim();
  const namaLow = nama.toLowerCase();
  const tanggal = normalizeKasbonDateVps(payload.tanggal || new Date().toISOString().slice(0, 10));
  const periode = tanggal.slice(0, 7);
  const item = String(payload.item || payload.keterangan || 'Kasbon').trim();
  const nominal = Number(String(payload.nominal || 0).replace(/[^\d.-]/g, '')) || 0;

  const isSameEmp = (op) => {
    const opE = String(op.email || '').toLowerCase().trim();
    const opN = String(op.nama || '').toLowerCase().trim();
    return (email && opE && email === opE) || (namaLow && opN && namaLow === opN);
  };

  const affectedPeriods = new Set([periode]);

  if (postType === 'submit_kasbon') {
    if (payload.isEdit && payload.oldData) {
      const oldTanggal = normalizeKasbonDateVps(payload.oldData.tanggal, periode);
      const oldPeriode = oldTanggal ? oldTanggal.slice(0, 7) : periode;
      const oldNominal = Number(String(payload.oldData.nominal || 0).replace(/[^\d.-]/g, '')) || 0;
      const oldItem = String(payload.oldData.item || payload.oldData.keterangan || '').trim();
      affectedPeriods.add(oldPeriode);

      const existIdx = dbCache.kasbonOverrides.findIndex(
        (op) =>
          op.type !== 'delete' &&
          isSameEmp(op) &&
          isSameKasbonItemVps(op, { tanggal: oldTanggal, nominal: oldNominal, item: oldItem }, oldPeriode)
      );

      if (existIdx !== -1) {
        const prev = dbCache.kasbonOverrides[existIdx];
        const historySnaps = Array.isArray(prev.previousSnapshots) ? [...prev.previousSnapshots] : [];
        historySnaps.push({
          tanggal: prev.tanggal,
          periode: prev.periode,
          nominal: prev.nominal,
          item: prev.item
        });
        dbCache.kasbonOverrides[existIdx] = {
          ...prev,
          tanggal,
          periode,
          item,
          nominal,
          previousSnapshots: historySnaps,
          updatedAt: Date.now()
        };
      } else {
        dbCache.kasbonOverrides.push({
          id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'edit',
          email,
          nama,
          tanggal,
          periode,
          item,
          nominal,
          oldData: {
            tanggal: oldTanggal,
            periode: oldPeriode,
            item: oldItem,
            nominal: oldNominal
          },
          previousSnapshots: [
            {
              tanggal: oldTanggal,
              periode: oldPeriode,
              item: oldItem,
              nominal: oldNominal
            }
          ],
          updatedAt: Date.now()
        });
      }
    } else {
      dbCache.kasbonOverrides.push({
        id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'add',
        email,
        nama,
        tanggal,
        periode,
        item,
        nominal,
        previousSnapshots: [],
        updatedAt: Date.now()
      });
    }
  } else if (postType === 'delete_kasbon') {
    const existIdx = dbCache.kasbonOverrides.findIndex(
      (op) => op.type !== 'delete' && isSameEmp(op) && isSameKasbonItemVps(op, { tanggal, nominal, item }, periode)
    );
    if (existIdx !== -1) {
      const prev = dbCache.kasbonOverrides[existIdx];
      const historySnaps = Array.isArray(prev.previousSnapshots) ? [...prev.previousSnapshots] : [];
      historySnaps.push({
        tanggal: prev.tanggal,
        periode: prev.periode,
        nominal: prev.nominal,
        item: prev.item
      });
      dbCache.kasbonOverrides[existIdx] = {
        ...prev,
        type: 'delete',
        previousSnapshots: historySnaps,
        updatedAt: Date.now()
      };
    } else {
      dbCache.kasbonOverrides.push({
        id: `kb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'delete',
        email,
        nama,
        tanggal,
        periode,
        item,
        nominal,
        previousSnapshots: [{ tanggal, periode, item, nominal }],
        updatedAt: Date.now()
      });
    }
  }

  // Terapkan langsung ke seluruh cache gaji di RAM VPS agar perubahan terlihat dalam 0 detik
  if (dbCache.salaryCache && typeof dbCache.salaryCache === 'object') {
    for (const k of Object.keys(dbCache.salaryCache)) {
      if (k.startsWith('all_salary__')) {
        const per = k.replace('all_salary__', '');
        if (!per || affectedPeriods.has(per)) {
          dbCache.salaryCache[k] = applyKasbonOverridesToSalaryPayload(per, dbCache.salaryCache[k]);
        }
      } else if (k.startsWith('salary__')) {
        const parts = k.split('__');
        const per = parts[2] || '';
        if (!per || affectedPeriods.has(per)) {
          dbCache.salaryCache[k] = applyKasbonOverridesToSalaryPayload(per, dbCache.salaryCache[k]);
        }
      }
    }
  }
  saveDb();
}

function recordKomisiTambahanOverrideOnVps(postType, payload) {
  if (!Array.isArray(dbCache.komisiTambahanOverrides)) {
    dbCache.komisiTambahanOverrides = [];
  }
  const email = String(payload.email || '').toLowerCase().trim();
  const nama = String(payload.nama || '').trim();
  const namaLow = nama.toLowerCase();
  const tanggal = normalizeKasbonDateVps(payload.tanggal || new Date().toISOString().slice(0, 10));
  const periode = tanggal.slice(0, 7);
  const item = String(payload.item || payload.keterangan || 'Komisi Tambahan').trim();
  const nominal = Number(String(payload.nominal || 0).replace(/[^\d.-]/g, '')) || 0;

  const isSameEmp = (op) => {
    const opE = String(op.email || '').toLowerCase().trim();
    const opN = String(op.nama || '').toLowerCase().trim();
    return (email && opE && email === opE) || (namaLow && opN && namaLow === opN);
  };

  const affectedPeriods = new Set([periode]);

  if (postType === 'submit_komisi_tambahan') {
    if (payload.isEdit && payload.oldData) {
      const oldTanggal = normalizeKasbonDateVps(payload.oldData.tanggal, periode);
      const oldPeriode = oldTanggal ? oldTanggal.slice(0, 7) : periode;
      const oldNominal = Number(String(payload.oldData.nominal || 0).replace(/[^\d.-]/g, '')) || 0;
      const oldItem = String(payload.oldData.item || payload.oldData.keterangan || '').trim();
      affectedPeriods.add(oldPeriode);

      const existIdx = dbCache.komisiTambahanOverrides.findIndex(
        (op) =>
          op.type !== 'delete' &&
          isSameEmp(op) &&
          isSameKasbonItemVps(op, { tanggal: oldTanggal, nominal: oldNominal, item: oldItem }, oldPeriode)
      );

      if (existIdx !== -1) {
        const prev = dbCache.komisiTambahanOverrides[existIdx];
        const historySnaps = Array.isArray(prev.previousSnapshots) ? [...prev.previousSnapshots] : [];
        historySnaps.push({
          tanggal: prev.tanggal,
          periode: prev.periode,
          nominal: prev.nominal,
          item: prev.item
        });
        dbCache.komisiTambahanOverrides[existIdx] = {
          ...prev,
          tanggal,
          periode,
          item,
          nominal,
          previousSnapshots: historySnaps,
          updatedAt: Date.now()
        };
      } else {
        dbCache.komisiTambahanOverrides.push({
          id: `kt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          type: 'edit',
          email,
          nama,
          tanggal,
          periode,
          item,
          nominal,
          oldData: {
            tanggal: oldTanggal,
            periode: oldPeriode,
            item: oldItem,
            nominal: oldNominal
          },
          previousSnapshots: [
            {
              tanggal: oldTanggal,
              periode: oldPeriode,
              item: oldItem,
              nominal: oldNominal
            }
          ],
          updatedAt: Date.now()
        });
      }
    } else {
      dbCache.komisiTambahanOverrides.push({
        id: `kt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'add',
        email,
        nama,
        tanggal,
        periode,
        item,
        nominal,
        previousSnapshots: [],
        updatedAt: Date.now()
      });
    }
  } else if (postType === 'delete_komisi_tambahan') {
    const existIdx = dbCache.komisiTambahanOverrides.findIndex(
      (op) => op.type !== 'delete' && isSameEmp(op) && isSameKasbonItemVps(op, { tanggal, nominal, item }, periode)
    );
    if (existIdx !== -1) {
      const prev = dbCache.komisiTambahanOverrides[existIdx];
      const historySnaps = Array.isArray(prev.previousSnapshots) ? [...prev.previousSnapshots] : [];
      historySnaps.push({
        tanggal: prev.tanggal,
        periode: prev.periode,
        nominal: prev.nominal,
        item: prev.item
      });
      dbCache.komisiTambahanOverrides[existIdx] = {
        ...prev,
        type: 'delete',
        previousSnapshots: historySnaps,
        updatedAt: Date.now()
      };
    } else {
      dbCache.komisiTambahanOverrides.push({
        id: `kt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type: 'delete',
        email,
        nama,
        tanggal,
        periode,
        item,
        nominal,
        previousSnapshots: [{ tanggal, periode, item, nominal }],
        updatedAt: Date.now()
      });
    }
  }

  if (dbCache.salaryCache && typeof dbCache.salaryCache === 'object') {
    for (const k of Object.keys(dbCache.salaryCache)) {
      if (k.startsWith('all_salary__')) {
        const per = k.replace('all_salary__', '');
        if (!per || affectedPeriods.has(per)) {
          dbCache.salaryCache[k] = applyKasbonOverridesToSalaryPayload(per, dbCache.salaryCache[k]);
        }
      } else if (k.startsWith('salary__')) {
        const parts = k.split('__');
        const per = parts[2] || '';
        if (!per || affectedPeriods.has(per)) {
          dbCache.salaryCache[k] = applyKasbonOverridesToSalaryPayload(per, dbCache.salaryCache[k]);
        }
      }
    }
  }
  saveDb();
}

// Pre-warm Cache HR Hub & Absensi di latar belakang agar saat halaman dibuka selalu instan (< 0.05 detik)
let isPrewarming = false;
async function prewarmVpsCaches() {
  if (isPrewarming) return;
  isPrewarming = true;
  try {
    const nowJkt = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
    const curPeriod = `${nowJkt.getFullYear()}-${String(nowJkt.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(nowJkt.getFullYear(), nowJkt.getMonth() - 1, 1);
    const prevPeriod = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

    // 1. Pre-warm get_all_salary_data terlebih dahulu agar daftar cabang Kluto (Pagebangan, Cibeber, Serang, dll.) siap
    for (const per of [curPeriod, prevPeriod]) {
      try {
        const salRes = await fetch(`${GAS_URL}?action=get_all_salary_data&periode=${encodeURIComponent(per)}`);
        let salData = await salRes.json();
        if (salData && salData.status === 'sukses' && Array.isArray(salData.data)) {
          salData = applyKasbonOverridesToSalaryPayload(per, salData);
          dbCache.salaryCache[`all_salary__${per}`] = salData;
          saveDb();
        }
      } catch (_) {}
    }

    // 2. Pre-warm get_all_history (untuk HR Hub) - disimpan sudah ramping (< 1.5 MB) & diperkaya cabang dari Kluto
    try {
      const histRes = await fetch(`${GAS_URL}?action=get_all_history`);
      const histData = await histRes.json();
      if (histData && histData.status !== 'error') {
        const slimmed = slimAllHistoryPayload(histData);
        dbCache.salaryCache['get_all_history__action=get_all_history'] = slimmed;
        saveDb();
      }
    } catch (_) {}

    dbCache.lastSyncedAt = new Date().toISOString();
    saveDb();
  } finally {
    isPrewarming = false;
  }
}

setTimeout(() => prewarmVpsCaches().catch(() => {}), 2000);
setInterval(() => prewarmVpsCaches().catch(() => {}), 3 * 60 * 1000);

// Penjadwal Otomatis Berkala (Setiap 30 menit jam 09:00 - 22:30 WIB, dan Sync Final Harian jam 23:00 WIB)
let lastAutoTriggeredSlot = '';
setInterval(() => {
  const nowJakarta = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const hh = nowJakarta.getHours();
  const mm = nowJakarta.getMinutes();
  const todayKey = `${nowJakarta.getFullYear()}-${String(nowJakarta.getMonth() + 1).padStart(2, '0')}-${String(nowJakarta.getDate()).padStart(2, '0')}`;

  // Jalankan pada menit 00-04 dan 30-34 dari jam 09:00 pagi s/d 22:30 malam, serta Sync Final Malam pada jam 23:00 WIB
  const isHalfHourSlot = hh >= 9 && hh <= 22 && ((mm >= 0 && mm <= 4) || (mm >= 30 && mm <= 34));
  const isFinalNightSlot = hh === 23 && mm >= 0 && mm <= 5;

  if (isHalfHourSlot || isFinalNightSlot) {
    const slotLabel = mm < 30 ? '00' : '30';
    const slotKey = `${todayKey}_${String(hh).padStart(2, '0')}:${slotLabel}`;
    if (lastAutoTriggeredSlot !== slotKey && !klutoSyncStatus.isRunning) {
      lastAutoTriggeredSlot = slotKey;
      const modeLabel = isFinalNightSlot ? 'SYNC FINAL MALAM 23:00 WIB' : `AUTO-SYNC ${String(hh).padStart(2, '0')}:${slotLabel} WIB`;
      console.log(`[${modeLabel}] Menjalankan Robot POS Kluto otomatis untuk tanggal ${todayKey}...`);
      executeKlutoSyncJob({ startDate: todayKey, endDate: todayKey }).catch((e) =>
        console.error('Auto-cron Kluto error:', e)
      );
    }
  }
}, 30000);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp'
};

function sendJson(res, statusCode, obj, req = null) {
  const jsonStr = JSON.stringify(obj);
  const acceptEncoding = req && req.headers ? String(req.headers['accept-encoding'] || '') : '';
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  };

  if (acceptEncoding.includes('gzip') && jsonStr.length > 1024) {
    zlib.gzip(Buffer.from(jsonStr, 'utf8'), (err, compressed) => {
      if (!err && compressed) {
        res.writeHead(statusCode, {
          ...headers,
          'Content-Encoding': 'gzip',
          'Content-Length': compressed.length
        });
        res.end(compressed);
      } else {
        res.writeHead(statusCode, headers);
        res.end(jsonStr);
      }
    });
    return;
  }

  res.writeHead(statusCode, headers);
  res.end(jsonStr);
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const rawPathname = parsedUrl.pathname;

  // Jika shortcut lama di iPhone/Android membuka /absenku, arahkan ke /absen/
  if (/^\/absenku(\/|$)/i.test(rawPathname)) {
    const rest = rawPathname.replace(/^\/absenku\/?/i, '');
    res.writeHead(302, { Location: `/absen/${rest}${parsedUrl.search || ''}` });
    return res.end();
  }

  // Jika shortcut lama terlanjur membuka /absen/assets/ sebagai halaman utama, kembalikan ke /absen/
  if (/^\/(absen|hr|guru|challenge)\/assets\/?$/i.test(rawPathname)) {
    const prefix = rawPathname.replace(/\/assets\/?$/i, '/');
    res.writeHead(302, { Location: `${prefix}${parsedUrl.search || ''}` });
    return res.end();
  }

  // Pastikan akses `/absen` tanpa garis miring otomatis diarahkan ke `/absen/`
  // supaya file `./assets/...` tetap berada di dalam `/absen/assets/...` dan tidak bentrok dengan `/radio`
  if (/^\/(absen|hr|guru|challenge)$/i.test(rawPathname)) {
    res.writeHead(302, { Location: `${rawPathname}/${parsedUrl.search || ''}` });
    return res.end();
  }

  // Normalisasi subpath agar `app.flowsalon.id/absen/`, `app.flowsalon.id/hr/`, dll. berjalan mulus
  const pathname = (rawPathname.replace(/^\/(absen|hr|guru|challenge)(?=\/|$)/i, '') || '/').replace(
    /^\/assets\/assets\//i,
    '/assets/'
  );

  // 1. Layani file foto selfie dari /uploads/absen/
  if (pathname.startsWith('/uploads/absen/')) {
    const safeFile = path.basename(pathname);
    const fullPath = path.join(UPLOADS_DIR, safeFile);
    if (fs.existsSync(fullPath)) {
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000' });
      return fs.createReadStream(fullPath).pipe(res);
    }
    res.writeHead(404);
    return res.end('Not found');
  }

  // 2. Endpoint khusus Robot POS Kluto (/api/kluto-sync)
  if (pathname === '/api/kluto-sync') {
    if (req.method === 'GET') {
      const shouldRun = parsedUrl.searchParams.get('run') === '1' || parsedUrl.searchParams.get('run') === 'true';
      const targetTgl = parsedUrl.searchParams.get('tanggal') || undefined;
      const startDate = parsedUrl.searchParams.get('startDate') || targetTgl || undefined;
      const endDate = parsedUrl.searchParams.get('endDate') || startDate || undefined;
      if (shouldRun && !klutoSyncStatus.isRunning) {
        executeKlutoSyncJob({ startDate, endDate, tanggal: targetTgl }).catch((e) =>
          console.error('Manual Kluto trigger error:', e)
        );
        return sendJson(res, 200, {
          status: 'sukses',
          message: `Robot POS Kluto sedang berjalan menarik data periode ${startDate || 'hari ini/kemarin'}${endDate && endDate !== startDate ? ' s/d ' + endDate : ''}.`,
          ...klutoSyncStatus
        });
      }
      return sendJson(res, 200, { status: 'sukses', ...klutoSyncStatus });
    }
    if (req.method === 'POST') {
      const rawBody = await readRequestBody(req);
      let body = {};
      try {
        body = JSON.parse(rawBody || '{}');
      } catch (_) {}
      const startDate = body.startDate || body.tanggal || undefined;
      const endDate = body.endDate || startDate || undefined;
      if (body.async !== false) {
        if (!klutoSyncStatus.isRunning) {
          executeKlutoSyncJob({ startDate, endDate }).catch((e) =>
            console.error('Manual Kluto POST trigger error:', e)
          );
        }
        return sendJson(res, 200, {
          status: 'sukses',
          message: `Robot POS Kluto mulai menarik data ${startDate || 'hari ini'}${endDate && endDate !== startDate ? ' s/d ' + endDate : ''} di latar belakang.`,
          ...klutoSyncStatus
        });
      }
      const result = await executeKlutoSyncJob({ startDate, endDate });
      return sendJson(res, 200, result);
    }
  }

  // 2b. Endpoint Auto-Update 1-Klik / GitHub Webhook (/api/auto-update)
  // Saat Anda klik "Save to GitHub" di AI Studio, VPS otomatis menarik perubahan, build, & restart PM2 tanpa perlu terminal!
  if (pathname === '/api/auto-update') {
    exec('git pull && npm install && npm run build && (pm2 restart flow-portal || true)', { cwd: __dirname }, (err, stdout, stderr) => {
      if (err) {
        console.error('Auto-update error:', err.message, stderr);
      } else {
        console.log('Auto-update selesai:', stdout);
      }
    });
    return sendJson(res, 200, {
      status: 'sukses',
      message: 'VPS sedang menarik update terbaru dari GitHub, melakukan build otomatis, dan merestart server di latar belakang.'
    });
  }

  // 2c. Endpoint Proxy Gambar Bebas CORS (/api/proxy-image?url=...) untuk Download Quote di Safari Mac/iPhone/Android
  if (pathname === '/api/proxy-image') {
    const targetUrl = parsedUrl.searchParams.get('url') || '';
    if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Invalid image URL');
    }
    try {
      const imgRes = await fetch(targetUrl);
      if (!imgRes.ok) {
        res.writeHead(imgRes.status);
        return res.end('Upstream image error');
      }
      const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
      const arrayBuf = await imgRes.arrayBuffer();
      res.writeHead(200, {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': 'public, max-age=86400'
      });
      return res.end(Buffer.from(arrayBuf));
    } catch (e) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Proxy image failed');
    }
  }

  // 3. Endpoint Utama Backend VPS (/api/backend)
  if (pathname === '/api/backend') {
    try {
      if (req.method === 'GET') {
        const action = parsedUrl.searchParams.get('api') || parsedUrl.searchParams.get('action') || '';
        const email = (parsedUrl.searchParams.get('email') || '').toLowerCase().trim();
        const periode = (parsedUrl.searchParams.get('periode') || '').trim();
        const idPegawai = (parsedUrl.searchParams.get('id_pegawai') || '').trim();
        const forceRefresh = parsedUrl.searchParams.get('force') === '1';
        const qs = parsedUrl.searchParams.toString();

        if (action === 'kluto_sync_status') {
          return sendJson(res, 200, { status: 'sukses', ...klutoSyncStatus, isVpsActive: true }, req);
        }

        const fetchInitialFromGas = async () => {
          const upstream = await fetch(`${GAS_URL}?${qs}`);
          const data = await upstream.json();
          if (data && data.status !== 'error') {
            dbCache.initialDataByEmail[email] = data;
            saveDb();
          }
          return data;
        };

        if (action === 'get_initial_data' && email) {
          if (!forceRefresh && dbCache.initialDataByEmail[email]) {
            fetchInitialFromGas().catch(() => {});
            return sendJson(res, 200, dbCache.initialDataByEmail[email], req);
          }
          try {
            const data = await fetchInitialFromGas();
            return sendJson(res, 200, data, req);
          } catch (e) {
            if (dbCache.initialDataByEmail[email]) {
              return sendJson(res, 200, dbCache.initialDataByEmail[email], req);
            }
            throw e;
          }
        }

        const getRecordDateKey = (val) => {
          if (!val) return '';
          const d = new Date(val);
          if (!isNaN(d.getTime())) {
            return new Intl.DateTimeFormat('en-CA', {
              timeZone: 'Asia/Jakarta',
              year: 'numeric',
              month: '2-digit',
              day: '2-digit'
            }).format(d);
          }
          const s = String(val).trim();
          const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
          return s.split(/[ ,T]+/)[0];
        };

        const fetchHistoryFromGas = async () => {
          const upstream = await fetch(`${GAS_URL}?${qs}`);
          const data = await upstream.json();
          if (Array.isArray(data)) {
            // Pertahankan record absensi lokal di VPS yang baru masuk & masih dalam proses antrean ke Google Sheets
            const existingLocal = Array.isArray(dbCache.historyByEmail[email]) ? dbCache.historyByEmail[email] : [];
            const nowMs = Date.now();
            const unsyncedRecent = existingLocal.filter((loc) => {
              const locTime = new Date(loc.timestamp || loc.waktu || loc.Waktu || 0).getTime();
              if (!locTime || nowMs - locTime > 15 * 60 * 1000) return false;
              const locDateKey = getRecordDateKey(loc.timestamp || loc.waktu || loc.Waktu);
              const locJenis = String(loc.jenis || loc.Jenis || '').toLowerCase().trim();
              const existsInGas = data.some((rem) => {
                const remDateKey = getRecordDateKey(rem.waktu || rem.Waktu || rem.timestamp);
                const remJenis = String(rem.jenis || rem.Jenis || '').toLowerCase().trim();
                return remDateKey === locDateKey && remJenis === locJenis;
              });
              return !existsInGas;
            });
            const merged = [...unsyncedRecent, ...data];
            dbCache.historyByEmail[email] = merged;
            saveDb();
            return merged;
          }
          return data;
        };

        if (action === 'get_history' && email) {
          if (!forceRefresh && Array.isArray(dbCache.historyByEmail[email]) && dbCache.historyByEmail[email].length > 0) {
            fetchHistoryFromGas().catch(() => {});
            return sendJson(res, 200, dbCache.historyByEmail[email], req);
          }
          try {
            const data = await fetchHistoryFromGas();
            return sendJson(res, 200, data, req);
          } catch (e) {
            if (dbCache.historyByEmail[email]) {
              return sendJson(res, 200, dbCache.historyByEmail[email], req);
            }
            throw e;
          }
        }

        const fetchSalaryFromGas = async (cacheKey) => {
          const upstream = await fetch(`${GAS_URL}?${qs}`);
          let data = await upstream.json();
          if (data && data.status !== 'error') {
            // Jika sheet uji coba (TES VPS) tab Import Komisi-nya masih 0 baris karena #REF! IMPORTRANGE,
            // otomatis ambil import_komisi & total_point dari sheet produksi utama (BACKUP_GAS_URL)
            if (
              (!data.import_komisi || data.import_komisi.length === 0) &&
              (!data.debug_import_komisi || data.debug_import_komisi.length === 0) &&
              BACKUP_GAS_URL &&
              GAS_URL !== BACKUP_GAS_URL
            ) {
              try {
                const bRes = await fetch(`${BACKUP_GAS_URL}?${qs}`);
                const bData = await bRes.json();
                if (bData && bData.status !== 'error') {
                  if (Array.isArray(bData.import_komisi) && bData.import_komisi.length > 0) {
                    data.import_komisi = bData.import_komisi;
                  }
                  if (!data.total_point && bData.total_point) {
                    data.total_point = bData.total_point;
                  }
                  if ((!data.transaksi_prod || data.transaksi_prod.length === 0) && Array.isArray(bData.transaksi_prod)) {
                    data.transaksi_prod = bData.transaksi_prod;
                  }
                }
              } catch (_) {}
            }
            data = applyKasbonOverridesToSalaryPayload(periode, data);
            dbCache.salaryCache[cacheKey] = data;
            saveDb();
          }
          return data;
        };

        if (action === 'get_salary_data' && email) {
          const salaryKey = `salary__${email}__${periode}__${idPegawai}`;
          const cachedSalary = dbCache.salaryCache[salaryKey];
          if (
            !forceRefresh &&
            cachedSalary &&
            Array.isArray(cachedSalary.import_komisi) &&
            cachedSalary.import_komisi.length > 0
          ) {
            fetchSalaryFromGas(salaryKey).catch(() => {});
            return sendJson(res, 200, applyKasbonOverridesToSalaryPayload(periode, cachedSalary), req);
          }
          try {
            const data = await fetchSalaryFromGas(salaryKey);
            return sendJson(res, 200, data, req);
          } catch (e) {
            if (cachedSalary) {
              return sendJson(res, 200, applyKasbonOverridesToSalaryPayload(periode, cachedSalary), req);
            }
            throw e;
          }
        }

        if (action === 'get_all_salary_data') {
          const allSalaryKey = `all_salary__${periode}`;
          const fetchAllSalaryFromGas = async () => {
            const upstream = await fetch(`${GAS_URL}?${qs}`);
            let data = await upstream.json();
            if (data && data.status === 'sukses' && Array.isArray(data.data)) {
              const hasAnyImportKomisi = data.data.some(
                (d) => Array.isArray(d.import_komisi) && d.import_komisi.length > 0
              );
              if (!hasAnyImportKomisi && BACKUP_GAS_URL && GAS_URL !== BACKUP_GAS_URL) {
                try {
                  const bRes = await fetch(`${BACKUP_GAS_URL}?${qs}`);
                  const bData = await bRes.json();
                  if (bData && bData.status === 'sukses' && Array.isArray(bData.data) && bData.data.length > 0) {
                    // Gabungkan import_komisi dari BACKUP_GAS_URL namun tetap pertahankan kasbon_list dari GAS_URL utama
                    const primaryByKey = new Map();
                    for (const pEmp of data.data) {
                      const eKey = String(pEmp.email || pEmp.Email || '').toLowerCase().trim();
                      const nKey = String(pEmp.nama || pEmp.Nama || '').toLowerCase().trim();
                      if (eKey) primaryByKey.set(`e:${eKey}`, pEmp);
                      if (nKey) primaryByKey.set(`n:${nKey}`, pEmp);
                    }
                    bData.data = bData.data.map((bEmp) => {
                      const eKey = String(bEmp.email || bEmp.Email || '').toLowerCase().trim();
                      const nKey = String(bEmp.nama || bEmp.Nama || '').toLowerCase().trim();
                      const pEmp = (eKey && primaryByKey.get(`e:${eKey}`)) || (nKey && primaryByKey.get(`n:${nKey}`));
                      if (pEmp && Array.isArray(pEmp.kasbon_list) && pEmp.kasbon_list.length >= (bEmp.kasbon_list?.length || 0)) {
                        const newTot = pEmp.kasbon_list.reduce((acc, c) => acc + (Number(c.nominal) || 0), 0);
                        return {
                          ...bEmp,
                          kasbon_list: pEmp.kasbon_list,
                          total_kasbon: newTot,
                          sisa_gaji:
                            typeof bEmp.gaji_aktual === 'number'
                              ? Math.round(bEmp.gaji_aktual - newTot)
                              : (Number(bEmp.sisa_gaji) || 0) - (newTot - (Number(bEmp.total_kasbon) || 0))
                        };
                      }
                      return bEmp;
                    });
                    data = bData;
                  }
                } catch (_) {}
              }
              data = applyKasbonOverridesToSalaryPayload(periode, data);
              dbCache.salaryCache[allSalaryKey] = data;
              saveDb();
            }
            return data;
          };

          const cachedAll = dbCache.salaryCache[allSalaryKey];
          if (!forceRefresh && cachedAll && cachedAll.status === 'sukses' && Array.isArray(cachedAll.data) && cachedAll.data.length > 0) {
            fetchAllSalaryFromGas().catch(() => {});
            return sendJson(res, 200, applyKasbonOverridesToSalaryPayload(periode, cachedAll), req);
          }
          try {
            const data = await fetchAllSalaryFromGas();
            return sendJson(res, 200, data, req);
          } catch (e) {
            if (cachedAll) return sendJson(res, 200, applyKasbonOverridesToSalaryPayload(periode, cachedAll), req);
            throw e;
          }
        }

        // Teruskan GET lainnya (termasuk get_all_history) ke GAS dengan SWR & fallback cache
        const cleanParams = new URLSearchParams(parsedUrl.searchParams);
        cleanParams.delete('cb');
        const cacheKey = `${action}__${cleanParams.toString()}`;
        const fetchGenericFromGas = async () => {
          const upstream = await fetch(`${GAS_URL}?${qs}`);
          let data = await upstream.json();
          if (data && data.status !== 'error') {
            if (action === 'get_all_history') {
              data = slimAllHistoryPayload(data);
            }
            dbCache.salaryCache[cacheKey] = data;
            saveDb();
          }
          return data;
        };

        if (!forceRefresh && dbCache.salaryCache[cacheKey]) {
          // Jika di db.json masih tersimpan get_all_history versi 67 MB yang belum di-slim, kompres sekarang juga
          if (
            action === 'get_all_history' &&
            Array.isArray(dbCache.salaryCache[cacheKey]?.history) &&
            dbCache.salaryCache[cacheKey].history.length > 0 &&
            ('_colA' in dbCache.salaryCache[cacheKey].history[0] ||
              'Link_Foto_Drive' in dbCache.salaryCache[cacheKey].history[0])
          ) {
            dbCache.salaryCache[cacheKey] = slimAllHistoryPayload(dbCache.salaryCache[cacheKey]);
            saveDb();
          }
          fetchGenericFromGas().catch(() => {});
          return sendJson(res, 200, dbCache.salaryCache[cacheKey], req);
        }
        try {
          const data = await fetchGenericFromGas();
          return sendJson(res, 200, data, req);
        } catch (e) {
          if (dbCache.salaryCache[cacheKey]) {
            return sendJson(res, 200, dbCache.salaryCache[cacheKey], req);
          }
          throw e;
        }
      }

      if (req.method === 'POST') {
        const rawBody = await readRequestBody(req);
        const payload = JSON.parse(rawBody || '{}');
        const postType = payload.api || payload.type || '';

        // INSTANT ABSEN DI VPS (< 0.05 detik): Simpan foto di VPS + antrekan ke Google Sheets di latar belakang
        if (postType === 'absen') {
          const clickTime = payload.timestamp ? new Date(payload.timestamp) : new Date();
          const timestampMs = isNaN(clickTime.getTime()) ? Date.now() : clickTime.getTime();
          const isoTime = new Date(timestampMs).toISOString();
          const emailKey = (payload.email || '').toLowerCase().trim();
          const targetJenis = String(payload.jenis || 'Masuk').toLowerCase().trim();

          const toJktDateKey = (val) => {
            if (!val) return '';
            const d = new Date(val);
            if (!isNaN(d.getTime())) {
              return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
              }).format(d);
            }
            return String(val).split(/[ ,T]+/)[0];
          };
          const todayKey = toJktDateKey(isoTime);

          // Masukkan langsung ke riwayat di VPS
          if (!Array.isArray(dbCache.historyByEmail[emailKey])) {
            dbCache.historyByEmail[emailKey] = [];
          }

          // Cek apakah di hari yang sama karyawan sudah punya absen Masuk / Pulang
          const alreadyHasMasukToday = dbCache.historyByEmail[emailKey].some((item) => {
            const j = String(item.jenis || item.Jenis || '').toLowerCase().trim();
            const dKey = toJktDateKey(item.waktu || item.Waktu || item.timestamp || item.Timestamp);
            return j === 'masuk' && dKey === todayKey;
          });
          const alreadyHasPulangToday = dbCache.historyByEmail[emailKey].some((item) => {
            const j = String(item.jenis || item.Jenis || '').toLowerCase().trim();
            const dKey = toJktDateKey(item.waktu || item.Waktu || item.timestamp || item.Timestamp);
            return j === 'pulang' && dKey === todayKey;
          });

          // Jika sudah absen Masuk hari ini dan mengirim Masuk lagi, langsung kembalikan sukses tanpa duplikasi
          if (targetJenis === 'masuk' && alreadyHasMasukToday) {
            return sendJson(res, 200, {
              status: 'sukses',
              deduplicated: true,
              message: 'Anda sudah tercatat Absen Masuk hari ini.'
            }, req);
          }

          // Jika sudah absen Masuk hari ini tapi payload membawa flag lupaAbsenMasuk, matikan flag tersebut agar tidak pernah membuat baris Masuk ke-2 (12:01)
          const effectiveLupaAbsenMasuk = Boolean(
            payload.lupaAbsenMasuk &&
            payload.autoMasukTimestamp &&
            targetJenis === 'pulang' &&
            !alreadyHasMasukToday
          );

          // Simpan foto selfie langsung di disk VPS agar ringan & super cepat
          const vpsPhotoUrl = saveBase64PhotoToVps(payload.foto, payload.nama, timestampMs, req.headers.host);

          // Jika benar-benar Lupa Absen Masuk (belum ada Masuk hari ini), catat juga auto-Masuk di cache VPS
          const autoStatusLok =
            payload.autoMasukStatusLokasi ||
            `${payload.statusLokasi || '0 Meter'} (Pending Lupa Absen Masuk | ACC=${payload.approvedLateTime || '09:15'})`;

          if (effectiveLupaAbsenMasuk) {
            dbCache.historyByEmail[emailKey].unshift({
              waktu: payload.autoMasukTimestamp,
              timestamp: payload.autoMasukTimestamp,
              nama: payload.nama,
              email: payload.email,
              jenis: 'Masuk',
              shift: payload.shift,
              cabang: payload.cabang,
              status_lokasi: autoStatusLok,
              link_foto_drive: vpsPhotoUrl,
              progress_materi: payload.materi || '-'
            });
          }

          if (!(targetJenis === 'pulang' && alreadyHasPulangToday)) {
            dbCache.historyByEmail[emailKey].unshift({
              waktu: isoTime,
              timestamp: isoTime,
              nama: payload.nama,
              email: payload.email,
              jenis: payload.jenis,
              shift: payload.shift,
              cabang: payload.cabang,
              status_lokasi: payload.statusLokasi,
              link_foto_drive: vpsPhotoUrl,
              progress_materi: payload.materi || '-'
            });
          }

          // Juga tambahkan ke cache get_all_history di VPS agar HR Hub langsung melihat absen baru detik itu juga
          const allHistKey = 'get_all_history__action=get_all_history';
          if (dbCache.salaryCache[allHistKey] && Array.isArray(dbCache.salaryCache[allHistKey].history)) {
            if (effectiveLupaAbsenMasuk) {
              dbCache.salaryCache[allHistKey].history.unshift({
                Waktu: payload.autoMasukTimestamp,
                waktu: payload.autoMasukTimestamp,
                Nama: payload.nama,
                nama: payload.nama,
                email: payload.email,
                Jenis: 'Masuk',
                jenis: 'Masuk',
                Shift: payload.shift,
                shift: payload.shift,
                Cabang: payload.cabang,
                cabang: payload.cabang,
                status_lokasi: autoStatusLok
              });
            }
            if (!(targetJenis === 'pulang' && alreadyHasPulangToday)) {
              dbCache.salaryCache[allHistKey].history.unshift({
                Waktu: isoTime,
                waktu: isoTime,
                Nama: payload.nama,
                nama: payload.nama,
                email: payload.email,
                Jenis: payload.jenis,
                jenis: payload.jenis,
                Shift: payload.shift,
                shift: payload.shift,
                Cabang: payload.cabang,
                cabang: payload.cabang
              });
            }
          }

          // Antrekan ke Google Sheets di latar belakang (pastikan lupaAbsenMasuk sudah difilter dengan effectiveLupaAbsenMasuk)
          dbCache.localAbsensiQueue.push({
            queuedAt: new Date().toISOString(),
            payload: {
              ...payload,
              timestamp: isoTime,
              lupaAbsenMasuk: effectiveLupaAbsenMasuk
            }
          });
          saveDb();

          // Jalankan pengiriman latar belakang tanpa membuat HP karyawan menunggu
          flushBackgroundGasQueue().catch(() => {});

          return sendJson(res, 200, {
            status: 'sukses',
            savedOnVps: true,
            photoUrl: vpsPhotoUrl
          }, req);
        }

        // Trigger Robot Kluto Rentang Tanggal dari HR Hub via /api/backend
        if (postType === 'kluto_sync_trigger') {
          const startDate = payload.startDate || payload.tanggal || '';
          const endDate = payload.endDate || startDate || '';
          if (klutoSyncStatus.isRunning) {
            return sendJson(res, 200, {
              status: 'running',
              message: 'Robot Kluto sedang berjalan menarik data. Mohon tunggu hingga selesai.',
              ...klutoSyncStatus
            }, req);
          }
          executeKlutoSyncJob({ startDate, endDate }).catch((e) =>
            console.error('Kluto sync trigger from HR Hub error:', e)
          );
          return sendJson(res, 200, {
            status: 'sukses',
            message: `Robot POS Kluto mulai menarik data ${startDate}${endDate && endDate !== startDate ? ' s/d ' + endDate : ''}.`,
            ...klutoSyncStatus
          }, req);
        }

        // Simpan Kasbon (Tambah / Edit / Hapus / Massal) secara instan (< 0.05 detik) di VPS + sinkron latar belakang ke Google Sheets
        if (postType === 'submit_kasbon' || postType === 'delete_kasbon' || postType === 'submit_kasbon_batch') {
          if (postType === 'submit_kasbon_batch') {
            const batchEntries = Array.isArray(payload.entries) ? payload.entries : [];
            for (const entry of batchEntries) {
              recordKasbonOverrideOnVps('submit_kasbon', {
                email: entry.email || '',
                nama: entry.nama || '',
                tanggal: entry.tanggal || payload.tanggal || new Date().toISOString().slice(0, 10),
                item: entry.item || payload.item || 'Kasbon',
                nominal: entry.nominal,
                isEdit: false
              });
            }

            // Sinkronkan ke Google Sheets di latar belakang (coba batch terlebih dahulu, fallback satu per satu jika GAS belum diupdate)
            (async () => {
              try {
                const bRes = await fetch(GAS_URL, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify(payload)
                });
                const bJson = await bRes.json().catch(() => ({}));
                if (!bJson || bJson.status !== 'sukses') {
                  for (const entry of batchEntries) {
                    await fetch(GAS_URL, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                      body: JSON.stringify({
                        type: 'submit_kasbon',
                        email: entry.email || '',
                        nama: entry.nama || '',
                        tanggal: entry.tanggal || payload.tanggal,
                        item: entry.item || payload.item || 'Kasbon',
                        nominal: entry.nominal,
                        isEdit: false
                      })
                    }).catch(() => {});
                  }
                }
                await prewarmVpsCaches().catch(() => {});
              } catch (e) {
                console.warn('Background GAS batch kasbon sync warning:', e.message);
              }
            })();

            return sendJson(
              res,
              200,
              {
                status: 'sukses',
                savedOnVps: true,
                count: batchEntries.length,
                message: `${batchEntries.length} kasbon berhasil disimpan`
              },
              req
            );
          }

          recordKasbonOverrideOnVps(postType, payload);

          // Kirim ke Google Sheets di latar belakang tanpa membuat HR menunggu 3-6 detik
          fetch(GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          })
            .then(() => prewarmVpsCaches().catch(() => {}))
            .catch((e) => console.warn('Background GAS kasbon sync warning:', e.message));

          return sendJson(
            res,
            200,
            {
              status: 'sukses',
              savedOnVps: true,
              message:
                postType === 'delete_kasbon'
                  ? 'Kasbon berhasil dihapus'
                  : payload.isEdit
                  ? 'Kasbon berhasil diperbaharui'
                  : 'Kasbon berhasil ditambahkan'
            },
            req
          );
        }

        // Simpan Komisi Tambahan (Tambah / Edit / Hapus / Massal) secara instan (< 0.05 detik) di VPS + sinkron latar belakang ke Google Sheets
        if (
          postType === 'submit_komisi_tambahan' ||
          postType === 'delete_komisi_tambahan' ||
          postType === 'submit_komisi_tambahan_batch'
        ) {
          if (postType === 'submit_komisi_tambahan_batch') {
            const batchEntries = Array.isArray(payload.entries) ? payload.entries : [];
            for (const entry of batchEntries) {
              recordKomisiTambahanOverrideOnVps('submit_komisi_tambahan', {
                email: entry.email || '',
                nama: entry.nama || '',
                tanggal: entry.tanggal || payload.tanggal || new Date().toISOString().slice(0, 10),
                item: entry.item || payload.item || 'Komisi Tambahan',
                nominal: entry.nominal,
                isEdit: false
              });
            }

            (async () => {
              try {
                const bRes = await fetch(GAS_URL, {
                  method: 'POST',
                  headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                  body: JSON.stringify(payload)
                });
                const bJson = await bRes.json().catch(() => ({}));
                if (!bJson || bJson.status !== 'sukses') {
                  for (const entry of batchEntries) {
                    await fetch(GAS_URL, {
                      method: 'POST',
                      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                      body: JSON.stringify({
                        type: 'submit_komisi_tambahan',
                        email: entry.email || '',
                        nama: entry.nama || '',
                        tanggal: entry.tanggal || payload.tanggal,
                        item: entry.item || payload.item || 'Komisi Tambahan',
                        nominal: entry.nominal,
                        isEdit: false
                      })
                    }).catch(() => {});
                  }
                }
                await prewarmVpsCaches().catch(() => {});
              } catch (e) {
                console.warn('Background GAS batch komisi tambahan sync warning:', e.message);
              }
            })();

            return sendJson(
              res,
              200,
              {
                status: 'sukses',
                savedOnVps: true,
                count: batchEntries.length,
                message: `${batchEntries.length} komisi tambahan berhasil disimpan`
              },
              req
            );
          }

          recordKomisiTambahanOverrideOnVps(postType, payload);

          fetch(GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          })
            .then(() => prewarmVpsCaches().catch(() => {}))
            .catch((e) => console.warn('Background GAS komisi tambahan sync warning:', e.message));

          return sendJson(
            res,
            200,
            {
              status: 'sukses',
              savedOnVps: true,
              message:
                postType === 'delete_komisi_tambahan'
                  ? 'Komisi Tambahan berhasil dihapus'
                  : payload.isEdit
                  ? 'Komisi Tambahan berhasil diperbarui'
                  : 'Komisi Tambahan berhasil ditambahkan'
            },
            req
          );
        }

        // Simpan Edit Absen secara instan (< 0.05 detik) di VPS + sinkron ke Google Sheets di latar belakang
        if (postType === 'update_absen') {
          if (!dbCache.absenOverrides || typeof dbCache.absenOverrides !== 'object') {
            dbCache.absenOverrides = {};
          }
          const rawDate = String(payload.tanggal || payload.waktu || '').trim();
          let dateKey = '';
          const isoM = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (isoM) {
            dateKey = `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
          } else {
            const d = new Date(rawDate);
            if (!isNaN(d.getTime())) {
              dateKey = new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Jakarta',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
              }).format(d);
            }
          }

          const nLow = String(payload.nama || '').toLowerCase().trim();
          const eLow = String(payload.email || '').toLowerCase().trim();
          const jLow = String(payload.jenis || 'Masuk').toLowerCase().trim();

          if (dateKey && (nLow || eLow)) {
            const overrideEntry = {
              tanggal: dateKey,
              nama: payload.nama || '',
              email: payload.email || '',
              jenis: payload.jenis || 'Masuk',
              newTime: payload.newTime || '',
              cabang: payload.cabang || '',
              statusLokasi: payload.statusLokasi || '',
              updatedAt: new Date().toISOString()
            };
            if (nLow) dbCache.absenOverrides[`${nLow}__${dateKey}__${jLow}`] = overrideEntry;
            if (eLow) dbCache.absenOverrides[`${eLow}__${dateKey}__${jLow}`] = overrideEntry;
            payload.tanggal = dateKey;
          }

          // Terapkan override langsung ke cache get_all_history di RAM VPS tanpa menghapus cache
          for (const k of Object.keys(dbCache.salaryCache || {})) {
            if (k.startsWith('get_all_history') && dbCache.salaryCache[k]) {
              dbCache.salaryCache[k] = slimAllHistoryPayload(dbCache.salaryCache[k]);
            }
          }
          dbCache.historyByEmail = {};
          saveDb();

          // Kirim ke Google Sheets di latar belakang tanpa membuat HR menunggu 5-12 detik
          fetch(GAS_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
          })
            .then(() => prewarmVpsCaches().catch(() => {}))
            .catch((e) => console.warn('Background GAS update_absen sync warning:', e.message));

          return sendJson(
            res,
            200,
            {
              status: 'sukses',
              savedOnVps: true,
              message: 'Jam absen berhasil diperbarui'
            },
            req
          );
        }

        // Untuk POST lainnya, teruskan ke Google Sheets
        const upstream = await fetch(GAS_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        const data = await upstream.json();

        // Segarkan cache VPS di latar belakang setelah perubahan tersimpan ke Google Sheets
        if (
          [
            'deduplicate_pos_kluto',
            'submit_transfer',
            'delete_transfer',
            'submit_izin',
            'delete_izin'
          ].includes(postType)
        ) {
          prewarmVpsCaches().catch(() => {});
        }

        return sendJson(res, 200, data, req);
      }
    } catch (err) {
      return sendJson(res, 500, { status: 'error', message: err.message || 'Kesalahan server VPS' });
    }
  }

  // 4. Layani manifest.json (termasuk request ke /assets/manifest-*.json dari cache lama) secara dinamis
  if (pathname === '/manifest.json' || /^\/assets\/manifest.*\.json$/i.test(pathname)) {
    const isUnderSubpath = /^\/(absen|hr|guru|challenge)(\/|$)/i.test(rawPathname);
    const subMatch = rawPathname.match(/^\/(absen|hr|guru|challenge)/i);
    const basePrefix = isUnderSubpath && subMatch ? `/${subMatch[1].toLowerCase()}/` : './';
    const iconPrefix = isUnderSubpath && subMatch ? `/${subMatch[1].toLowerCase()}/` : '';
    const dynamicManifest = {
      id: basePrefix,
      name: 'Flow Port — Portal Karyawan & HR Hub',
      short_name: 'Flow Port',
      description: 'Portal Absensi Digital, SOP, Checklist & HR Hub Flow Salon',
      start_url: basePrefix,
      scope: basePrefix,
      display: 'standalone',
      background_color: '#041f1a',
      theme_color: '#041f1a',
      orientation: 'portrait-primary',
      icons: [
        {
          src: `${iconPrefix}pwa-192x192.png`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: `${iconPrefix}pwa-512x512.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any'
        },
        {
          src: `${iconPrefix}pwa-maskable-512x512.png`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable'
        }
      ]
    };
    res.writeHead(200, {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    return res.end(JSON.stringify(dynamicManifest, null, 2));
  }

  // 5. Layani file statis aplikasi frontend dari folder `dist/`
  let cleanStaticPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/assets\/(?=(pwa-|apple-touch-icon|icon-|icon\.svg))/i, '/');
  let filePath = path.join(DIST_DIR, cleanStaticPath);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  // Jika HP iPhone/Android memuat index.html lama dari cache dan meminta /assets/index-<hash_lama>.js setelah rebuild,
  // otomatis arahkan ke file bundle utama terbaru di dist/assets/ agar TIDAK PERNAH black screen!
  if (!fs.existsSync(filePath) && /^\/assets\/index[-.a-zA-Z0-9_]*\.js$/i.test(cleanStaticPath)) {
    const assetsDir = path.join(DIST_DIR, 'assets');
    if (fs.existsSync(assetsDir)) {
      const exactIndex = path.join(assetsDir, 'index.js');
      if (fs.existsSync(exactIndex)) {
        filePath = exactIndex;
      } else {
        const files = fs.readdirSync(assetsDir);
        const latestMainJs = files.find((f) => /^index(-[a-zA-Z0-9_-]+)?\.js$/.test(f) && !f.includes('.es'));
        if (latestMainJs) {
          filePath = path.join(assetsDir, latestMainJs);
        }
      }
    }
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const isHtmlOrManifest = ext === '.html' || ext === '.json';
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': isHtmlOrManifest ? 'no-cache, no-store, must-revalidate' : 'public, max-age=3600'
    });
    return fs.createReadStream(filePath).pipe(res);
  }

  // Jangan pernah mengembalikan HTML untuk request file .js / .css yang tidak ditemukan
  if (/\.(js|mjs|css|png|jpg|jpeg|svg|ico)$/i.test(cleanStaticPath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Asset not found');
  }

  // SPA Fallback ke dist/index.html
  const indexHtml = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate'
    });
    return fs.createReadStream(indexHtml).pipe(res);
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Flow Salon VPS Server aktif. Jalankan `npm run build` untuk membuat tampilan frontend.');
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`=============================================================`);
  console.log(`🚀 FLOW SALON VPS SERVER BERJALAN DI PORT ${PORT}`);
  console.log(`🤖 Jadwal Auto-Sync POS Kluto (my.kluto.id): Setiap 00:05 WIB`);
  console.log(`=============================================================`);
});
