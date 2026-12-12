/**
 * ============================================================================
 * FLOW SALON - RADAR ANALYTICS ENGINE & DISCORD WEBHOOK REPORTER
 * ============================================================================
 * Penyimpanan lokal cepat di VPS (`vps-data/radar-analytics.json`) agar
 * Google Sheets tetap ringan sementara Owner mendapatkan analisa penuh:
 * - Ringkasan Omset, AOV, Baru vs Repeat, & Monitor Transaksi Void
 * - Menu Terlaris & Kurang Laku (Layanan, Produk, Paket)
 * - Efektivitas Promo & Paket Aktif Kluto
 * - Segmentasi Pelanggan VIP Loyal & Win-Back (Mulai Dingin / Risiko Hilang)
 * - Pengiriman Laporan Otomatis & Manual ke Discord Webhook
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';

const ALLOWED_DISCORD_HOSTS = new Set([
  'discord.com',
  'discordapp.com',
  'canary.discord.com',
  'ptb.discord.com'
]);

export function getJakartaNow() {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
}

export function getJakartaDateISO(offsetDays = 0) {
  const d = getJakartaNow();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function daysBetweenISO(fromISO, toISO) {
  if (!fromISO || !toISO) return 0;
  const a = new Date(`${fromISO}T00:00:00Z`).getTime();
  const b = new Date(`${toISO}T00:00:00Z`).getTime();
  if (isNaN(a) || isNaN(b)) return 0;
  return Math.max(0, Math.round((b - a) / (24 * 60 * 60 * 1000)));
}

export function normalizeIndoWaPhone(rawPhone) {
  const digits = String(rawPhone || '').replace(/[^\d]/g, '');
  if (!digits || digits.length < 8) return '';
  if (digits.startsWith('62')) return digits;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function validateDiscordWebhookUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { valid: true, normalized: '' };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch (_) {
    return { valid: false, message: 'Format URL Discord Webhook tidak valid.' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, message: 'Discord Webhook wajib menggunakan HTTPS.' };
  }
  if (!ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase())) {
    return { valid: false, message: 'URL harus berasal dari domain resmi discord.com.' };
  }
  if (!/^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+$/i.test(parsed.pathname)) {
    return { valid: false, message: 'Format path Discord Webhook tidak valid (/api/webhooks/{id}/{token}).' };
  }
  return { valid: true, normalized: `${parsed.origin}${parsed.pathname}` };
}

export function maskWebhookUrl(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  const m = s.match(/^(https:\/\/[^/]+\/api\/webhooks\/\d+\/)([A-Za-z0-9._-]+)$/i);
  if (!m) return '********';
  const token = m[2];
  const tail = token.length > 6 ? token.slice(-6) : '****';
  return `${m[1]}••••••••${tail}`;
}

export function createRadarManager(dataDir) {
  const analyticsFile = path.join(dataDir, 'radar-analytics.json');
  const discordConfigFile = path.join(dataDir, 'radar-discord-config.json');

  let store = {
    lastUpdatedAt: null,
    lastSyncRange: null,
    transactions: [],
    promos: [],
    packages: [],
    birthdays: [],
    customBirthdays: {},
    aiInsightsCache: {}
  };

  let discordConfig = {
    webhookUrl: '',
    dailyEnabled: false,
    dailyTime: '21:30',
    weeklyEnabled: false,
    weeklyDay: 1, // 1 = Senin
    weeklyTime: '08:00',
    voidAlertEnabled: true,
    lastDailySentDate: '',
    lastWeeklySentKey: '',
    lastSentAt: null,
    lastError: null
  };

  if (fs.existsSync(analyticsFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(analyticsFile, 'utf8'));
      store = {
        ...store,
        ...parsed,
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        promos: Array.isArray(parsed.promos) ? parsed.promos : [],
        packages: Array.isArray(parsed.packages) ? parsed.packages : [],
        birthdays: Array.isArray(parsed.birthdays) ? parsed.birthdays : [],
        customBirthdays:
          parsed.customBirthdays && typeof parsed.customBirthdays === 'object' ? parsed.customBirthdays : {},
        aiInsightsCache:
          parsed.aiInsightsCache && typeof parsed.aiInsightsCache === 'object' ? parsed.aiInsightsCache : {}
      };
    } catch (e) {
      console.warn('Gagal membaca radar-analytics.json:', e.message);
    }
  }

  if (fs.existsSync(discordConfigFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(discordConfigFile, 'utf8'));
      discordConfig = { ...discordConfig, ...parsed };
    } catch (e) {
      console.warn('Gagal membaca radar-discord-config.json:', e.message);
    }
  }

  function saveStore() {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(analyticsFile, JSON.stringify(store));
    } catch (e) {
      console.error('Gagal menyimpan radar-analytics.json:', e.message);
    }
  }

  function saveDiscordConfig() {
    try {
      fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(discordConfigFile, JSON.stringify(discordConfig, null, 2));
    } catch (e) {
      console.error('Gagal menyimpan radar-discord-config.json:', e.message);
    }
  }

  function saveCustomBirthday(input = {}) {
    const nama = String(input.nama || '').trim();
    const hp = String(input.hp || '').replace(/[^\d+]/g, '').trim();
    const waPhone = normalizeIndoWaPhone(hp);
    const day = parseInt(String(input.day || ''), 10);
    const month = parseInt(String(input.month || ''), 10);
    const cabang = String(input.cabang || 'Semua').trim() || 'Semua';

    if (!nama) {
      return { status: 'error', message: 'Nama pelanggan wajib diisi.' };
    }
    if (!Number.isInteger(day) || day < 1 || day > 31 || !Number.isInteger(month) || month < 1 || month > 12) {
      return { status: 'error', message: 'Tanggal (1–31) dan Bulan (1–12) lahir tidak valid.' };
    }

    const key =
      String(input.customerKey || '').trim() ||
      (waPhone && waPhone.length >= 9 ? `hp:${waPhone}` : `nm:${nama.toLowerCase().replace(/\s+/g, ' ')}`);

    if (!store.customBirthdays || typeof store.customBirthdays !== 'object') {
      store.customBirthdays = {};
    }
    store.customBirthdays[key] = {
      key,
      nama,
      hp,
      waPhone,
      day,
      month,
      cabang,
      updatedAt: new Date().toISOString()
    };
    saveStore();
    return { status: 'sukses', entry: store.customBirthdays[key] };
  }

  function getCachedAiInsight(cacheKey) {
    if (!cacheKey || !store.aiInsightsCache) return null;
    const item = store.aiInsightsCache[cacheKey];
    if (!item || !item.generatedAt) return null;
    return item;
  }

  function setCachedAiInsight(cacheKey, insight) {
    if (!cacheKey || !insight) return;
    if (!store.aiInsightsCache || typeof store.aiInsightsCache !== 'object') {
      store.aiInsightsCache = {};
    }
    store.aiInsightsCache[cacheKey] = insight;
    // Batasi maksimal 30 cache periode terakhir agar file JSON tetap ramping
    const keys = Object.keys(store.aiInsightsCache);
    if (keys.length > 30) {
      keys
        .sort((a, b) =>
          String(store.aiInsightsCache[a]?.generatedAt || '').localeCompare(
            String(store.aiInsightsCache[b]?.generatedAt || '')
          )
        )
        .slice(0, keys.length - 30)
        .forEach((oldKey) => {
          delete store.aiInsightsCache[oldKey];
        });
    }
    saveStore();
  }

  function mergeKlutoResult(result) {
    if (!result || typeof result !== 'object') return;
    const incomingTrx = Array.isArray(result.fullTransactions) ? result.fullTransactions : [];
    const incomingPromos = Array.isArray(result.promos) ? result.promos : [];
    const incomingPackages = Array.isArray(result.packages) ? result.packages : [];
    const incomingBirthdays = Array.isArray(result.birthdays) ? result.birthdays : [];

    if (incomingTrx.length > 0) {
      const map = new Map();
      for (const t of store.transactions) {
        if (t && t.id) map.set(t.id, t);
      }
      for (const t of incomingTrx) {
        if (t && t.id) map.set(t.id, t);
      }
      // Simpan maksimal 60.000 transaksi terbaru (sekitar > 2 tahun data)
      const merged = Array.from(map.values()).sort((a, b) =>
        String(b.tanggalISO || '').localeCompare(String(a.tanggalISO || ''))
      );
      store.transactions = merged.slice(0, 60000);
    }

    if (incomingPromos.length > 0) {
      const pMap = new Map();
      for (const p of store.promos) if (p && p.id) pMap.set(p.id, p);
      for (const p of incomingPromos) if (p && p.id) pMap.set(p.id, p);
      store.promos = Array.from(pMap.values());
    }

    if (incomingPackages.length > 0) {
      const pkMap = new Map();
      for (const pk of store.packages) if (pk && pk.id) pkMap.set(pk.id, pk);
      for (const pk of incomingPackages) if (pk && pk.id) pkMap.set(pk.id, pk);
      store.packages = Array.from(pkMap.values());
    }

    if (incomingBirthdays.length > 0) {
      const bMap = new Map();
      for (const bd of store.birthdays || []) if (bd && bd.id) bMap.set(bd.id, bd);
      for (const bd of incomingBirthdays) if (bd && bd.id) bMap.set(bd.id, bd);
      store.birthdays = Array.from(bMap.values());
    }

    store.lastUpdatedAt = new Date().toISOString();
    if (result.startDate || result.endDate) {
      store.lastSyncRange = {
        startDate: result.startDate || '',
        endDate: result.endDate || ''
      };
    }
    saveStore();
  }

  function getPublicDiscordConfig() {
    return {
      hasWebhook: Boolean(discordConfig.webhookUrl),
      webhookMasked: maskWebhookUrl(discordConfig.webhookUrl),
      dailyEnabled: Boolean(discordConfig.dailyEnabled),
      dailyTime: discordConfig.dailyTime || '21:30',
      weeklyEnabled: Boolean(discordConfig.weeklyEnabled),
      weeklyDay: Number.isFinite(Number(discordConfig.weeklyDay)) ? Number(discordConfig.weeklyDay) : 1,
      weeklyTime: discordConfig.weeklyTime || '08:00',
      voidAlertEnabled: discordConfig.voidAlertEnabled !== false,
      lastDailySentDate: discordConfig.lastDailySentDate || '',
      lastWeeklySentKey: discordConfig.lastWeeklySentKey || '',
      lastSentAt: discordConfig.lastSentAt || null,
      lastError: discordConfig.lastError || null
    };
  }

  function updateDiscordConfig(input = {}) {
    if (input.clearWebhook === true) {
      discordConfig.webhookUrl = '';
    } else if (typeof input.webhookUrl === 'string' && input.webhookUrl.trim() !== '') {
      const check = validateDiscordWebhookUrl(input.webhookUrl);
      if (!check.valid) {
        return { status: 'error', message: check.message };
      }
      discordConfig.webhookUrl = check.normalized;
    }

    if (typeof input.dailyEnabled === 'boolean') discordConfig.dailyEnabled = input.dailyEnabled;
    if (typeof input.weeklyEnabled === 'boolean') discordConfig.weeklyEnabled = input.weeklyEnabled;
    if (typeof input.voidAlertEnabled === 'boolean') discordConfig.voidAlertEnabled = input.voidAlertEnabled;

    if (typeof input.dailyTime === 'string' && /^\d{2}:\d{2}$/.test(input.dailyTime)) {
      discordConfig.dailyTime = input.dailyTime;
    }
    if (typeof input.weeklyTime === 'string' && /^\d{2}:\d{2}$/.test(input.weeklyTime)) {
      discordConfig.weeklyTime = input.weeklyTime;
    }
    if (input.weeklyDay !== undefined) {
      const wd = Number(input.weeklyDay);
      if (wd >= 0 && wd <= 6) discordConfig.weeklyDay = wd;
    }

    discordConfig.lastError = null;
    saveDiscordConfig();
    return { status: 'sukses', config: getPublicDiscordConfig() };
  }

  function computeSummary(params = {}) {
    const todayISO = getJakartaDateISO(0);
    const defaultStart = getJakartaDateISO(-29);
    const startISO = /^\d{4}-\d{2}-\d{2}$/.test(params.start || '') ? params.start : defaultStart;
    const endISO = /^\d{4}-\d{2}-\d{2}$/.test(params.end || '') ? params.end : todayISO;
    const branchFilter = String(params.branch || 'Semua').trim();
    const coldDays = Math.max(7, Math.min(365, Number(params.coldDays) || 45));
    const churnDays = Math.max(coldDays + 1, Math.min(730, Number(params.churnDays) || 90));
    const minVisits = Math.max(1, Math.min(20, Number(params.minVisits) || 2));

    const allTrx = Array.isArray(store.transactions) ? store.transactions : [];
    const branchSet = new Set(['Pagebangan', 'Cibeber', 'Serang']);
    let minStoredDate = '';
    let maxStoredDate = '';

    // Bangun indeks kunjungan pertama per customer di seluruh histori untuk melengkapi Baru vs Repeat
    const customerFirstDateMap = new Map();
    for (const t of allTrx) {
      if (t.cabang) branchSet.add(t.cabang);
      if (t.tanggalISO) {
        if (!minStoredDate || t.tanggalISO < minStoredDate) minStoredDate = t.tanggalISO;
        if (!maxStoredDate || t.tanggalISO > maxStoredDate) maxStoredDate = t.tanggalISO;
      }
      if (t.status === 'void') continue;
      const cKey = getCustomerKey(t);
      if (cKey && t.tanggalISO) {
        const prev = customerFirstDateMap.get(cKey);
        if (!prev || t.tanggalISO < prev) customerFirstDateMap.set(cKey, t.tanggalISO);
      }
    }

    const matchBranch = (cab) => {
      if (!branchFilter || branchFilter.toLowerCase() === 'semua') return true;
      return String(cab || '').toLowerCase() === branchFilter.toLowerCase();
    };

    const periodTrx = allTrx.filter(
      (t) => t.tanggalISO && t.tanggalISO >= startISO && t.tanggalISO <= endISO && matchBranch(t.cabang)
    );

    let totalOmset = 0;
    let totalSubtotal = 0;
    let totalChargeFee = 0;
    let omsetLayanan = 0;
    let omsetProduk = 0;
    let omsetPaket = 0;
    let omsetNonTerapis = 0;
    let nonTerapisQty = 0;
    let totalTransaksi = 0;
    let totalPotongan = 0;
    let totalTips = 0;
    let totalDp = 0;
    let totalPointUsed = 0;
    let totalBelumBayar = 0;
    let voidCount = 0;
    let voidTotal = 0;
    let customerBaruCount = 0;
    let customerRepeatCount = 0;

    const voidList = [];
    const dailyMap = new Map();
    const hourlyMap = new Map();
    for (let hr = 9; hr <= 21; hr++) {
      hourlyMap.set(hr, {
        hour: hr,
        label: `${String(hr).padStart(2, '0')}:00`,
        omset: 0,
        layanan: 0,
        produk: 0,
        paket: 0,
        transaksi: 0,
        voidCount: 0
      });
    }
    const branchMap = new Map();
    const paymentMap = new Map();
    const menuMap = new Map();
    const staffRetentionMap = new Map();

    // Tracking transaksi promo vs non-promo untuk mengukur efek upsell (AOV)
    let nonPromoCount = 0;
    let nonPromoOmset = 0;
    const promoPerfMap = new Map();

    // Kumpulkan katalog promo & paket aktif (sesuai cabang)
    const activePromos = (store.promos || [])
      .filter((p) => matchBranch(p.cabang))
      .map((p) => {
        const isExpired = p.endDate && p.endDate < todayISO;
        const isActive = Boolean(p.isActive) && !isExpired;
        const daysRemaining = p.endDate ? (p.endDate >= todayISO ? daysBetweenISO(todayISO, p.endDate) : -daysBetweenISO(p.endDate, todayISO)) : null;
        return { ...p, isActive, daysRemaining };
      });

    const activePackages = (store.packages || [])
      .filter((pk) => matchBranch(pk.cabang))
      .map((pk) => {
        const isExpired = pk.endDate && pk.endDate < todayISO;
        const isActive = Boolean(pk.isActive) && !isExpired;
        const daysRemaining = pk.endDate ? (pk.endDate >= todayISO ? daysBetweenISO(todayISO, pk.endDate) : -daysBetweenISO(pk.endDate, todayISO)) : null;
        return { ...pk, isActive, daysRemaining };
      });

    const knownCampaignIndex = [];
    for (const p of activePromos) {
      if (p.nama) knownCampaignIndex.push({ nama: p.nama, norm: p.nama.toLowerCase(), jenis: 'Promo', meta: p });
    }
    for (const pk of activePackages) {
      if (pk.nama) knownCampaignIndex.push({ nama: pk.nama, norm: pk.nama.toLowerCase(), jenis: 'Paket', meta: pk });
    }

    for (const t of periodTrx) {
      const cab = t.cabang || 'Lainnya';
      if (!branchMap.has(cab)) {
        branchMap.set(cab, {
          cabang: cab,
          subtotal: 0,
          chargeFee: 0,
          omset: 0,
          layanan: 0,
          produk: 0,
          paket: 0,
          nonTerapis: 0,
          transaksi: 0,
          potongan: 0,
          voidCount: 0,
          voidTotal: 0,
          customerBaru: 0,
          customerRepeat: 0
        });
      }
      const bStat = branchMap.get(cab);

      if (!dailyMap.has(t.tanggalISO)) {
        dailyMap.set(t.tanggalISO, {
          date: t.tanggalISO,
          omset: 0,
          layanan: 0,
          produk: 0,
          paket: 0,
          transaksi: 0,
          voidCount: 0,
          potongan: 0
        });
      }
      const dStat = dailyMap.get(t.tanggalISO);

      const items = Array.isArray(t.items) ? t.items : [];
      const rowSubtotal = Math.abs(Number(t.total_harga || t.total_bayar || 0));

      if (t.status === 'void') {
        voidCount++;
        const vVal = Math.abs(Number(t.void_nominal || t.total_harga || t.total_bayar || 0));
        totalSubtotal += rowSubtotal;
        bStat.subtotal += rowSubtotal;
        voidTotal += vVal;
        bStat.voidCount++;
        bStat.voidTotal += vVal;
        dStat.voidCount++;
        voidList.push({
          no_invoice: t.no_invoice,
          tanggalISO: t.tanggalISO,
          waktu: t.waktu || t.tanggalISO,
          cabang: cab,
          customer_nama: t.customer_nama || '-',
          kasir: t.kasir || '-',
          void_desc: t.void_desc || '',
          total_harga: vVal,
          itemsSummary: items.map((it) => `${it.nama}${it.qty > 1 ? ` x${it.qty}` : ''}`).join(', ') || '-'
        });
        continue;
      }

      const bayar = Math.abs(Number(t.total_bayar || 0));
      const charge = Math.abs(Number(t.charge_fee || 0));
      const pot = Math.abs(Number(t.total_potongan || 0));
      const dpVal = Math.abs(Number(t.dp || 0));
      const tipsVal = Math.abs(Number(t.tips || 0));
      const pointVal = Math.abs(Number(t.point_used || 0));
      const belumBayarVal = Math.abs(Number(t.belum_bayar || 0));

      totalTransaksi++;
      totalSubtotal += rowSubtotal;
      totalChargeFee += charge;
      totalOmset += bayar;
      totalPotongan += pot;
      totalTips += tipsVal;
      totalDp += dpVal;
      totalPointUsed += pointVal;
      totalBelumBayar += belumBayarVal;

      bStat.transaksi++;
      bStat.subtotal += rowSubtotal;
      bStat.chargeFee += charge;
      bStat.omset += bayar;
      bStat.potongan += pot;
      dStat.transaksi++;
      dStat.omset += bayar;
      dStat.potongan += pot;

      // Akumulasi tren per jam (untuk filter Hari Ini / 1 hari)
      const timeMatch = String(t.waktu || '').match(/(?:T|\s|^)(\d{1,2}):(\d{2})/);
      let parsedHour = timeMatch ? parseInt(timeMatch[1], 10) : 12;
      if (isNaN(parsedHour)) parsedHour = 12;
      const clampedHour = Math.max(9, Math.min(21, parsedHour));
      const hStat = hourlyMap.get(clampedHour);
      if (hStat) {
        hStat.transaksi++;
        hStat.omset += bayar;
      }

      // Kunjungan Baru vs Repeat
      let visitStatus = t.kunjungan || '';
      if (!visitStatus) {
        const cKey = getCustomerKey(t);
        if (cKey) {
          const firstDate = customerFirstDateMap.get(cKey);
          visitStatus = firstDate && firstDate < t.tanggalISO ? 'Kembali' : 'Baru';
        }
      }
      const isNewCustomer = visitStatus === 'Baru';
      const isRepeatCustomer = visitStatus === 'Kembali';
      if (isNewCustomer) {
        customerBaruCount++;
        bStat.customerBaru++;
      } else if (isRepeatCustomer) {
        customerRepeatCount++;
        bStat.customerRepeat++;
      }

      // Retensi / Pelanggan Repeat per Karyawan (dari nama terapis di item transaksi)
      const trxCustKey = getCustomerKey(t) || `inv:${t.no_invoice || ''}`;
      const staffInTrx = new Set();
      for (const it of items) {
        const rawT = String(it.terapis || '').trim();
        if (!rawT || /^[-—–]+$/.test(rawT)) continue;
        for (const part of rawT.split(/[,;&]+/)) {
          const cleanNm = part.replace(/\s*\([^)]*\)\s*/g, '').replace(/\s+/g, ' ').trim();
          if (cleanNm && cleanNm.length >= 2) staffInTrx.add(cleanNm);
        }
      }
      for (const staffNm of staffInTrx) {
        const sKey = staffNm.toLowerCase();
        if (!staffRetentionMap.has(sKey)) {
          staffRetentionMap.set(sKey, {
            nama: staffNm,
            normNama: sKey,
            totalTrx: 0,
            repeatTrx: 0,
            newTrx: 0,
            uniqueCustomers: new Set(),
            repeatCustomers: new Set()
          });
        }
        const sr = staffRetentionMap.get(sKey);
        sr.totalTrx += 1;
        sr.uniqueCustomers.add(trxCustKey);
        if (isRepeatCustomer) {
          sr.repeatTrx += 1;
          sr.repeatCustomers.add(trxCustKey);
        } else if (isNewCustomer) {
          sr.newTrx += 1;
        }
      }

      // Metode Pembayaran
      const payKey = (t.pembayaran || 'Lainnya').trim() || 'Lainnya';
      const pEntry = paymentMap.get(payKey) || { metode: payKey, transaksi: 0, total: 0 };
      pEntry.transaksi++;
      pEntry.total += bayar;
      paymentMap.set(payKey, pEntry);

      // Breakdown per item (Layanan / Produk / Paket)
      let trxSumRaw = 0;
      for (const it of items) trxSumRaw += Number(it.subtotal || 0);
      const scaleRatio = trxSumRaw > 0 && bayar > 0 ? bayar / trxSumRaw : 1;

      const matchedPromoNamesInTrx = new Set();

      for (const it of items) {
        const tipe = it.tipe === 'produk' ? 'produk' : it.tipe === 'paket' ? 'paket' : 'layanan';
        const netSub = Math.round((Number(it.subtotal || 0)) * scaleRatio);
        const terapisClean = String(it.terapis || '').trim();
        const isNonTerapis = it.has_terapis === false || !terapisClean || /^[-—–]+$/.test(terapisClean);
        if (isNonTerapis) {
          omsetNonTerapis += netSub;
          nonTerapisQty += Number(it.qty || 1);
          bStat.nonTerapis += netSub;
        }
        if (tipe === 'produk') {
          omsetProduk += netSub;
          bStat.produk += netSub;
          dStat.produk += netSub;
          if (hStat) hStat.produk += netSub;
        } else if (tipe === 'paket') {
          omsetPaket += netSub;
          bStat.paket += netSub;
          dStat.paket += netSub;
          if (hStat) hStat.paket += netSub;
        } else {
          omsetLayanan += netSub;
          bStat.layanan += netSub;
          dStat.layanan += netSub;
          if (hStat) hStat.layanan += netSub;
        }

        const mKey = `${tipe}__${String(it.nama || '').toLowerCase().trim()}`;
        if (!menuMap.has(mKey)) {
          menuMap.set(mKey, {
            nama: it.nama,
            sku: it.sku || '',
            tipe,
            qty: 0,
            transaksiCount: 0,
            omset: 0,
            branchCounts: {}
          });
        }
        const mEntry = menuMap.get(mKey);
        mEntry.qty += Number(it.qty || 1);
        mEntry.transaksiCount += 1;
        mEntry.omset += netSub;
        mEntry.branchCounts[cab] = (mEntry.branchCounts[cab] || 0) + Number(it.qty || 1);

        // Deteksi paket / promo dari nama item
        const itemNorm = String(it.nama || '').toLowerCase();
        if (tipe === 'paket' || /\bbaper\b|\bpromo\b|\bflash\s*sale\b|\bpaket\b/i.test(itemNorm)) {
          matchedPromoNamesInTrx.add(it.nama);
        }
      }

      if (items.length === 0 && bayar > 0) {
        omsetLayanan += bayar;
        bStat.layanan += bayar;
        dStat.layanan += bayar;
      }

      // Promo & Paket Effectiveness tracking
      if (t.promo_nama) {
        matchedPromoNamesInTrx.add(t.promo_nama);
      } else if (pot > 0 && matchedPromoNamesInTrx.size === 0) {
        const firstItemName = items[0]?.nama ? `Diskon: ${items[0].nama}` : 'Potongan / Promo Umum';
        matchedPromoNamesInTrx.add(firstItemName);
      }

      if (matchedPromoNamesInTrx.size > 0) {
        for (const pName of matchedPromoNamesInTrx) {
          const pNorm = pName.toLowerCase();
          const matchedMaster = knownCampaignIndex.find(
            (c) => c.norm === pNorm || c.norm.includes(pNorm) || pNorm.includes(c.norm)
          );
          const key = matchedMaster ? `${matchedMaster.jenis}__${matchedMaster.norm}` : `Promo__${pNorm}`;
          if (!promoPerfMap.has(key)) {
            promoPerfMap.set(key, {
              nama: matchedMaster ? matchedMaster.nama : pName,
              jenis: matchedMaster ? matchedMaster.jenis : pName.startsWith('Diskon:') ? 'Diskon' : 'Promo',
              status: matchedMaster ? (matchedMaster.meta.isActive ? 'Aktif' : matchedMaster.meta.status) : 'Terdeteksi',
              periode: matchedMaster ? matchedMaster.meta.periode : '',
              daysRemaining: matchedMaster ? matchedMaster.meta.daysRemaining : null,
              usageCount: 0,
              omsetGenerated: 0,
              totalDiscount: 0,
              newCustomerCount: 0,
              repeatCustomerCount: 0,
              cabangSet: new Set()
            });
          }
          const pf = promoPerfMap.get(key);
          pf.usageCount++;
          pf.omsetGenerated += bayar;
          pf.totalDiscount += pot;
          if (isNewCustomer) pf.newCustomerCount++;
          else if (visitStatus === 'Kembali') pf.repeatCustomerCount++;
          pf.cabangSet.add(cab);
        }
      } else {
        nonPromoCount++;
        nonPromoOmset += bayar;
      }
    }

    const avgBasket = totalTransaksi > 0 ? Math.round(totalOmset / totalTransaksi) : 0;
    const nonPromoAvgBasket = nonPromoCount > 0 ? Math.round(nonPromoOmset / nonPromoCount) : avgBasket;
    const discountRate = totalOmset + totalPotongan > 0 ? (totalPotongan / (totalOmset + totalPotongan)) * 100 : 0;
    const voidRate = totalTransaksi + voidCount > 0 ? (voidCount / (totalTransaksi + voidCount)) * 100 : 0;
    const knownVisitTotal = customerBaruCount + customerRepeatCount;
    const repeatRate = knownVisitTotal > 0 ? (customerRepeatCount / knownVisitTotal) * 100 : 0;

    // Daily, Hourly, Weekly & Monthly trends sorted ascending
    const dailyTrend = Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const hourlyTrend = Array.from(hourlyMap.values()).sort((a, b) => a.hour - b.hour);

    const monthShortNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const fmtShortDate = (iso) => {
      const p = String(iso || '').split('-');
      if (p.length !== 3) return iso;
      return `${parseInt(p[2], 10)} ${monthShortNames[parseInt(p[1], 10) - 1] || p[1]}`;
    };

    const weeklyMap = new Map();
    const monthlyMap = new Map();
    for (const d of dailyTrend) {
      // Bucket mingguan (mulai Senin)
      const dt = new Date(`${d.date}T00:00:00Z`);
      if (!isNaN(dt.getTime())) {
        const dow = dt.getUTCDay(); // 0=Min, 1=Sen...
        const diffToMon = dow === 0 ? -6 : 1 - dow;
        const mon = new Date(dt);
        mon.setUTCDate(dt.getUTCDate() + diffToMon);
        const sun = new Date(mon);
        sun.setUTCDate(mon.getUTCDate() + 6);
        const monISO = mon.toISOString().slice(0, 10);
        const sunISO = sun.toISOString().slice(0, 10);
        const wk = weeklyMap.get(monISO) || {
          key: monISO,
          label: `${fmtShortDate(monISO)} – ${fmtShortDate(sunISO)}`,
          startDate: monISO,
          endDate: sunISO,
          omset: 0,
          layanan: 0,
          produk: 0,
          paket: 0,
          transaksi: 0,
          voidCount: 0
        };
        wk.omset += d.omset;
        wk.layanan += d.layanan;
        wk.produk += d.produk;
        wk.paket += d.paket;
        wk.transaksi += d.transaksi;
        wk.voidCount += d.voidCount;
        weeklyMap.set(monISO, wk);
      }

      // Bucket bulanan (YYYY-MM)
      const ym = String(d.date || '').slice(0, 7);
      if (/^\d{4}-\d{2}$/.test(ym)) {
        const [yy, mm] = ym.split('-');
        const mo = monthlyMap.get(ym) || {
          key: ym,
          label: `${monthShortNames[parseInt(mm, 10) - 1] || mm} ${yy}`,
          omset: 0,
          layanan: 0,
          produk: 0,
          paket: 0,
          transaksi: 0,
          voidCount: 0
        };
        mo.omset += d.omset;
        mo.layanan += d.layanan;
        mo.produk += d.produk;
        mo.paket += d.paket;
        mo.transaksi += d.transaksi;
        mo.voidCount += d.voidCount;
        monthlyMap.set(ym, mo);
      }
    }
    const weeklyTrend = Array.from(weeklyMap.values()).sort((a, b) => a.key.localeCompare(b.key));
    const monthlyTrend = Array.from(monthlyMap.values()).sort((a, b) => a.key.localeCompare(b.key));

    // Branch breakdown sorted by omset desc
    const branchBreakdown = Array.from(branchMap.values())
      .map((b) => ({
        ...b,
        avgBasket: b.transaksi > 0 ? Math.round(b.omset / b.transaksi) : 0
      }))
      .sort((a, b) => b.omset - a.omset);

    const paymentBreakdown = Array.from(paymentMap.values()).sort((a, b) => b.total - a.total);

    // Menu ranking
    const allMenus = Array.from(menuMap.values()).map((m) => {
      const topBranch = Object.entries(m.branchCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      return {
        nama: m.nama,
        sku: m.sku,
        tipe: m.tipe,
        qty: m.qty,
        transaksiCount: m.transaksiCount,
        omset: m.omset,
        avgPrice: m.qty > 0 ? Math.round(m.omset / m.qty) : 0,
        cabangTop: topBranch
      };
    });

    const buildMenuGroup = (list) => {
      const topByOmset = [...list].sort((a, b) => b.omset - a.omset).slice(0, 15);
      const topByQty = [...list].sort((a, b) => b.qty - a.qty).slice(0, 15);
      const bottomItems = [...list]
        .filter((x) => x.qty > 0)
        .sort((a, b) => a.qty - b.qty || a.omset - b.omset)
        .slice(0, 15);
      return { totalItems: list.length, topByOmset, topByQty, bottomItems };
    };

    const menuPerformance = {
      all: buildMenuGroup(allMenus),
      layanan: buildMenuGroup(allMenus.filter((m) => m.tipe === 'layanan')),
      produk: buildMenuGroup(allMenus.filter((m) => m.tipe === 'produk')),
      paket: buildMenuGroup(allMenus.filter((m) => m.tipe === 'paket'))
    };

    // Promo Effectiveness ranking
    const promoPerformance = Array.from(promoPerfMap.values())
      .map((pf) => {
        const pAov = pf.usageCount > 0 ? Math.round(pf.omsetGenerated / pf.usageCount) : 0;
        const upsellDiffPct =
          nonPromoAvgBasket > 0 ? ((pAov - nonPromoAvgBasket) / nonPromoAvgBasket) * 100 : 0;
        const pTotalVisits = pf.newCustomerCount + pf.repeatCustomerCount;
        const newCustomerPct = pTotalVisits > 0 ? (pf.newCustomerCount / pTotalVisits) * 100 : 0;
        const discountRatioPct =
          pf.omsetGenerated + pf.totalDiscount > 0
            ? (pf.totalDiscount / (pf.omsetGenerated + pf.totalDiscount)) * 100
            : 0;
        return {
          nama: pf.nama,
          jenis: pf.jenis,
          status: pf.status,
          periode: pf.periode,
          daysRemaining: pf.daysRemaining,
          usageCount: pf.usageCount,
          omsetGenerated: pf.omsetGenerated,
          totalDiscount: pf.totalDiscount,
          discountRatioPct: Number(discountRatioPct.toFixed(1)),
          avgBasket: pAov,
          nonPromoAvgBasket,
          upsellDiffPct: Number(upsellDiffPct.toFixed(1)),
          newCustomerCount: pf.newCustomerCount,
          repeatCustomerCount: pf.repeatCustomerCount,
          newCustomerPct: Number(newCustomerPct.toFixed(1)),
          cabangList: Array.from(pf.cabangSet)
        };
      })
      .sort((a, b) => b.omsetGenerated - a.omsetGenerated || b.usageCount - a.usageCount);

    // Promo / Paket Aktif yang belum ada pembelinya (0 transaksi) di periode ini
    const usedPromoNames = new Set(promoPerformance.map((p) => p.nama.toLowerCase()));
    const activeMarketingList = [
      ...activePromos.filter((p) => p.isActive).map((p) => ({ ...p, jenis: 'Promo' })),
      ...activePackages.filter((pk) => pk.isActive).map((pk) => ({ ...pk, jenis: 'Paket' }))
    ];
    const zeroUsageActivePromos = activeMarketingList
      .filter((m) => !usedPromoNames.has(String(m.nama || '').toLowerCase()))
      .slice(0, 40);

    // Customer Radar (dihitung dari SELURUH histori transaksi VPS agar akurat mendeteksi 45/90 hari tidak kembali!)
    const custMap = new Map();
    for (const t of allTrx) {
      if (t.status === 'void' || !t.tanggalISO) continue;
      if (!matchBranch(t.cabang)) continue;
      const cKey = getCustomerKey(t);
      if (!cKey) continue;
      if (!custMap.has(cKey)) {
        custMap.set(cKey, {
          key: cKey,
          nama: t.customer_nama || 'Pelanggan',
          hp: t.customer_hp || '',
          waPhone: normalizeIndoWaPhone(t.customer_hp),
          visitDates: new Set(),
          trxCount: 0,
          totalSpend: 0,
          firstVisitISO: t.tanggalISO,
          lastVisitISO: t.tanggalISO,
          lastItems: [],
          branchCounts: {},
          itemCounts: {}
        });
      }
      const c = custMap.get(cKey);
      if (t.customer_nama && (!c.nama || c.nama === 'Pelanggan')) c.nama = t.customer_nama;
      if (t.customer_hp && !c.hp) {
        c.hp = t.customer_hp;
        c.waPhone = normalizeIndoWaPhone(t.customer_hp);
      }
      c.visitDates.add(t.tanggalISO);
      c.trxCount++;
      c.totalSpend += Number(t.total_bayar || 0);
      if (t.tanggalISO < c.firstVisitISO) c.firstVisitISO = t.tanggalISO;
      const itNames = (Array.isArray(t.items) ? t.items : []).map((it) => it.nama).filter(Boolean);
      if (t.tanggalISO >= c.lastVisitISO) {
        c.lastVisitISO = t.tanggalISO;
        if (itNames.length > 0) c.lastItems = itNames.slice(0, 3);
      }
      const cab = t.cabang || 'Utama';
      c.branchCounts[cab] = (c.branchCounts[cab] || 0) + 1;
      for (const nm of itNames) {
        c.itemCounts[nm] = (c.itemCounts[nm] || 0) + 1;
      }
    }

    // Gabungkan data Ulang Tahun dari Kluto Report Ulang Tahun + Catatan Manual DD/MM Radar
    const dobIndexByKey = new Map();
    const dobIndexByName = new Map();
    const registerDob = (entry, source) => {
      if (!entry || !entry.day || !entry.month) return;
      const waP = normalizeIndoWaPhone(entry.hp || entry.waPhone || '');
      const nmLow = String(entry.nama || '').toLowerCase().replace(/\s+/g, ' ').trim();
      const rec = {
        key: entry.key || (waP && waP.length >= 9 ? `hp:${waP}` : `nm:${nmLow}`),
        nama: entry.nama || 'Pelanggan',
        hp: entry.hp || '',
        waPhone: waP,
        day: Number(entry.day),
        month: Number(entry.month),
        cabang: entry.cabang || 'Semua',
        source
      };
      if (rec.key) dobIndexByKey.set(rec.key, rec);
      if (waP && waP.length >= 9) dobIndexByKey.set(`hp:${waP}`, rec);
      if (nmLow) dobIndexByName.set(nmLow, rec);
    };
    for (const bd of store.birthdays || []) {
      if (matchBranch(bd.cabang)) registerDob(bd, 'kluto');
    }
    for (const cbd of Object.values(store.customBirthdays || {})) {
      if (!cbd) continue;
      if (cbd.cabang === 'Semua' || matchBranch(cbd.cabang)) registerDob(cbd, 'manual');
    }

    const findCustomerDob = (c) => {
      if (dobIndexByKey.has(c.key)) return dobIndexByKey.get(c.key);
      if (c.waPhone && dobIndexByKey.has(`hp:${c.waPhone}`)) return dobIndexByKey.get(`hp:${c.waPhone}`);
      const nmLow = String(c.nama || '').toLowerCase().replace(/\s+/g, ' ').trim();
      if (nmLow && dobIndexByName.has(nmLow)) return dobIndexByName.get(nmLow);
      return null;
    };

    const allCustomers = Array.from(custMap.values()).map((c) => {
      const visitCount = Math.max(c.visitDates.size, 1);
      const daysSince = daysBetweenISO(c.lastVisitISO, todayISO);
      const favoriteBranch = Object.entries(c.branchCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      const favoriteItem = Object.entries(c.itemCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || c.lastItems[0] || '-';
      const dob = findCustomerDob(c);
      return {
        key: c.key,
        nama: c.nama,
        hp: c.hp,
        waPhone: c.waPhone,
        visitCount,
        trxCount: c.trxCount,
        totalSpend: Math.round(c.totalSpend),
        avgSpend: Math.round(c.totalSpend / visitCount),
        firstVisitISO: c.firstVisitISO,
        lastVisitISO: c.lastVisitISO,
        daysSince,
        favoriteBranch,
        favoriteItem,
        lastItems: c.lastItems,
        dobDay: dob ? dob.day : null,
        dobMonth: dob ? dob.month : null,
        dobSource: dob ? dob.source : null
      };
    });

    // Hitung Birthday Radar (Hari Ini & 7 Hari Ke Depan)
    const nowJkt = getJakartaNow();
    const todayStartMs = Date.UTC(nowJkt.getFullYear(), nowJkt.getMonth(), nowJkt.getDate());
    const daysUntilBirthday = (day, month) => {
      const yr = nowJkt.getFullYear();
      let nextMs = Date.UTC(yr, month - 1, day);
      if (nextMs < todayStartMs) {
        nextMs = Date.UTC(yr + 1, month - 1, day);
      }
      return Math.round((nextMs - todayStartMs) / (24 * 60 * 60 * 1000));
    };

    const birthdayMap = new Map();
    const custByKey = new Map(allCustomers.map((c) => [c.key, c]));
    const custByName = new Map(
      allCustomers.map((c) => [String(c.nama || '').toLowerCase().replace(/\s+/g, ' ').trim(), c])
    );
    const allDobRecords = new Map();
    for (const r of dobIndexByKey.values()) allDobRecords.set(r.key, r);
    for (const r of dobIndexByName.values()) {
      if (!allDobRecords.has(r.key)) allDobRecords.set(r.key, r);
    }

    for (const rec of allDobRecords.values()) {
      const matchedCust =
        custByKey.get(rec.key) ||
        (rec.waPhone ? custByKey.get(`hp:${rec.waPhone}`) : null) ||
        custByName.get(String(rec.nama || '').toLowerCase().replace(/\s+/g, ' ').trim()) ||
        null;
      const dUntil = daysUntilBirthday(rec.day, rec.month);
      birthdayMap.set(rec.key, {
        key: matchedCust?.key || rec.key,
        nama: matchedCust?.nama || rec.nama,
        hp: matchedCust?.hp || rec.hp,
        waPhone: matchedCust?.waPhone || rec.waPhone,
        day: rec.day,
        month: rec.month,
        daysUntil: dUntil,
        isToday: dUntil === 0,
        source: rec.source,
        favoriteBranch: matchedCust?.favoriteBranch || rec.cabang || 'Flow Salon',
        favoriteItem: matchedCust?.favoriteItem || '-',
        visitCount: matchedCust?.visitCount || 0,
        totalSpend: matchedCust?.totalSpend || 0,
        lastVisitISO: matchedCust?.lastVisitISO || ''
      });
    }

    const allBirthdayList = Array.from(birthdayMap.values()).sort(
      (a, b) => a.daysUntil - b.daysUntil || b.totalSpend - a.totalSpend
    );
    const birthdaysToday = allBirthdayList.filter((b) => b.daysUntil === 0);
    const birthdaysUpcoming7d = allBirthdayList.filter((b) => b.daysUntil > 0 && b.daysUntil <= 7);
    const birthdaysUpcoming30d = allBirthdayList.filter((b) => b.daysUntil >= 0 && b.daysUntil <= 30);

    // Hitung Follow-Up "Sudah Waktunya Treatment" berdasarkan siklus perawatan terakhir
    const classifyTreatmentCycle = (itemsArr, favItem) => {
      const combined = [...(itemsArr || []), favItem || ''].filter(Boolean);
      for (const rawName of combined) {
        const nm = String(rawName).toLowerCase();
        // Skip item minuman/snack F&B
        if (/aqua|mineral|kopi|coffee|teh|tea|drink|snack|minum|botol|tissue/i.test(nm)) continue;
        if (/eyelash|lash|bulu\s*mata|nail|kuku|gel\s*polish|brow|alis|wax/i.test(nm)) {
          return { treatment: rawName, idealDays: 21, minDays: 18, maxDays: 55, cycleLabel: 'Siklus 3–4 Minggu' };
        }
        if (/color|warna|balayage|highlight|bleach|smooth|keratin|rebond|perm|keriting|toning|gloss/i.test(nm)) {
          return { treatment: rawName, idealDays: 60, minDays: 50, maxDays: 120, cycleLabel: 'Siklus 2–3 Bulan' };
        }
        if (/cut|potong|gunting|cream|mask|spa|facial|mani|pedi|totok|scrub|massage|treatment|blow|cuci|catok/i.test(nm)) {
          return { treatment: rawName, idealDays: 30, minDays: 25, maxDays: 75, cycleLabel: 'Siklus 1 Bulan' };
        }
      }
      const fallback = combined[0];
      if (!fallback || fallback === '-') return null;
      return { treatment: fallback, idealDays: 30, minDays: 25, maxDays: 75, cycleLabel: 'Siklus 1 Bulan' };
    };

    const treatmentFollowUp = allCustomers
      .map((c) => {
        const cycle = classifyTreatmentCycle(c.lastItems, c.favoriteItem);
        if (!cycle) return null;
        if (c.daysSince < cycle.minDays || c.daysSince > cycle.maxDays) return null;
        return {
          ...c,
          lastTreatment: cycle.treatment,
          idealDays: cycle.idealDays,
          cycleLabel: cycle.cycleLabel,
          overdueDays: Math.max(0, c.daysSince - cycle.idealDays)
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.totalSpend - a.totalSpend || b.visitCount - a.visitCount)
      .slice(0, 100);

    const vipLoyal = allCustomers
      .filter((c) => c.visitCount >= 2)
      .sort((a, b) => b.totalSpend - a.totalSpend || b.visitCount - a.visitCount)
      .slice(0, 80);

    const coolingDown = allCustomers
      .filter((c) => c.visitCount >= minVisits && c.daysSince >= coldDays && c.daysSince < churnDays)
      .sort((a, b) => b.totalSpend - a.totalSpend || b.visitCount - a.visitCount)
      .slice(0, 120);

    const atRiskChurn = allCustomers
      .filter((c) => c.visitCount >= minVisits && c.daysSince >= churnDays)
      .sort((a, b) => b.totalSpend - a.totalSpend || b.visitCount - a.visitCount)
      .slice(0, 120);

    const oneTimeGone = allCustomers
      .filter((c) => c.visitCount === 1 && c.daysSince >= coldDays)
      .sort((a, b) => b.totalSpend - a.totalSpend)
      .slice(0, 100);

    const potentialWinBackValue = [...coolingDown, ...atRiskChurn].reduce((s, c) => s + c.avgSpend, 0);

    voidList.sort((a, b) => String(b.waktu || b.tanggalISO).localeCompare(String(a.waktu || a.tanggalISO)));

    const periodHasData = periodTrx.length > 0;
    const isPeriodCovered = Boolean(
      allTrx.length > 0 && minStoredDate && maxStoredDate && minStoredDate <= startISO && maxStoredDate >= endISO
    );

    const staffRetention = Array.from(staffRetentionMap.values())
      .map((sr) => {
        const knownVisits = sr.repeatTrx + sr.newTrx;
        const repeatRate = knownVisits > 0 ? (sr.repeatTrx / knownVisits) * 100 : 0;
        return {
          nama: sr.nama,
          normNama: sr.normNama,
          totalTrx: sr.totalTrx,
          repeatTrx: sr.repeatTrx,
          newTrx: sr.newTrx,
          uniqueCustomers: sr.uniqueCustomers.size,
          repeatCustomers: sr.repeatCustomers.size,
          repeatRate: Number(repeatRate.toFixed(1))
        };
      })
      .sort((a, b) => b.totalTrx - a.totalTrx);

    return {
      status: 'sukses',
      meta: {
        startISO,
        endISO,
        branch: branchFilter,
        todayISO,
        coldDays,
        churnDays,
        minVisits,
        totalStoredTransactions: allTrx.length,
        periodTransactionCount: periodTrx.length,
        periodHasData,
        isPeriodCovered,
        minStoredDate,
        maxStoredDate,
        lastUpdatedAt: store.lastUpdatedAt,
        availableBranches: ['Semua', ...Array.from(branchSet)]
      },
      kpis: {
        totalSubtotal: Math.round(totalSubtotal),
        totalChargeFee: Math.round(totalChargeFee),
        totalOmset: Math.round(totalOmset),
        omsetLayanan: Math.round(omsetLayanan),
        omsetProduk: Math.round(omsetProduk),
        omsetPaket: Math.round(omsetPaket),
        omsetNonTerapis: Math.round(omsetNonTerapis),
        nonTerapisQty,
        totalTransaksi,
        avgBasket,
        totalPotongan: Math.round(totalPotongan),
        discountRate: Number(discountRate.toFixed(1)),
        totalTips: Math.round(totalTips),
        totalDp: Math.round(totalDp),
        totalPointUsed: Math.round(totalPointUsed),
        totalBelumBayar: Math.round(totalBelumBayar),
        voidCount,
        voidTotal: Math.round(voidTotal),
        voidRate: Number(voidRate.toFixed(2)),
        customerBaruCount,
        customerRepeatCount,
        repeatRate: Number(repeatRate.toFixed(1))
      },
      dailyTrend,
      hourlyTrend,
      weeklyTrend,
      monthlyTrend,
      branchBreakdown,
      paymentBreakdown,
      voidList: voidList.slice(0, 100),
      menuPerformance,
      staffRetention,
      promoRadar: {
        activePromos: activePromos.filter((p) => p.isActive).slice(0, 60),
        activePackages: activePackages.filter((pk) => pk.isActive).slice(0, 60),
        totalPromosStored: store.promos.length,
        totalPackagesStored: store.packages.length,
        nonPromoAvgBasket,
        promoPerformance: promoPerformance.slice(0, 40),
        zeroUsageActivePromos
      },
      customerRadar: {
        totalUniqueCustomers: allCustomers.length,
        vipCount: allCustomers.filter((c) => c.visitCount >= 2).length,
        coolingCount: coolingDown.length,
        churnCount: atRiskChurn.length,
        oneTimeCount: oneTimeGone.length,
        treatmentFollowUpCount: treatmentFollowUp.length,
        potentialWinBackValue: Math.round(potentialWinBackValue),
        vipLoyal,
        coolingDown,
        atRiskChurn,
        oneTimeGone,
        treatmentFollowUp
      },
      birthdayRadar: {
        todayCount: birthdaysToday.length,
        upcoming7dCount: birthdaysUpcoming7d.length,
        totalWithDob: allBirthdayList.length,
        customCount: Object.keys(store.customBirthdays || {}).length,
        today: birthdaysToday.slice(0, 50),
        upcoming7d: birthdaysUpcoming7d.slice(0, 60),
        upcoming30d: birthdaysUpcoming30d.slice(0, 80)
      }
    };
  }

  async function sendDiscordReport({ mode = 'daily', start, end, branch = 'Semua' } = {}) {
    if (!discordConfig.webhookUrl) {
      return { status: 'error', message: 'Discord Webhook URL belum diatur.' };
    }
    const check = validateDiscordWebhookUrl(discordConfig.webhookUrl);
    if (!check.valid) {
      return { status: 'error', message: check.message };
    }

    const todayISO = getJakartaDateISO(0);
    const reportStart = start || (mode === 'weekly' ? getJakartaDateISO(-6) : todayISO);
    const reportEnd = end || todayISO;
    const summary = computeSummary({ start: reportStart, end: reportEnd, branch });
    const { kpis, branchBreakdown, menuPerformance, promoRadar, customerRadar } = summary;

    const fmtRp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
    const isWeekly = mode === 'weekly';
    const hasHighVoid = kpis.voidCount > 0;
    const embedColor = kpis.voidCount >= 3 ? 0xf59e0b : 0x10b981;

    const branchLines =
      branchBreakdown.length > 0
        ? branchBreakdown
            .map(
              (b) =>
                `• **${b.cabang}**: ${fmtRp(b.omset)} (${b.transaksi} trx | AOV ${fmtRp(b.avgBasket)}${
                  b.voidCount > 0 ? ` | ⚠️ ${b.voidCount} Void` : ''
                })`
            )
            .join('\n')
        : '_Belum ada transaksi pada periode ini._';

    const topMenuLines =
      menuPerformance.all.topByOmset.length > 0
        ? menuPerformance.all.topByOmset
            .slice(0, 5)
            .map((m, idx) => `${idx + 1}. **${m.nama}** — ${m.qty}x (${fmtRp(m.omset)})`)
            .join('\n')
        : '_Belum ada data menu._';

    const fields = [
      {
        name: '💰 Ringkasan Omset',
        value: [
          `**Total Omset:** ${fmtRp(kpis.totalOmset)}`,
          `• Jasa: ${fmtRp(kpis.omsetLayanan)} | Produk: ${fmtRp(kpis.omsetProduk)} | Paket: ${fmtRp(kpis.omsetPaket)}`,
          `• Transaksi: **${kpis.totalTransaksi} trx** (Rata-rata struk ${fmtRp(kpis.avgBasket)})`,
          `• Diskon/Promo: ${fmtRp(kpis.totalPotongan)} (${kpis.discountRate}%)`
        ].join('\n'),
        inline: false
      },
      {
        name: '🏢 Performa Per Cabang',
        value: branchLines.slice(0, 1000),
        inline: false
      },
      {
        name: '🏆 Top 5 Menu Terlaris',
        value: topMenuLines.slice(0, 1000),
        inline: false
      }
    ];

    if (hasHighVoid && discordConfig.voidAlertEnabled !== false) {
      const topVoids = summary.voidList
        .slice(0, 5)
        .map((v) => `• \`${v.no_invoice}\` (${v.cabang}) — ${fmtRp(v.total_harga)} • Kasir: ${v.kasir}`)
        .join('\n');
      fields.push({
        name: `🚨 Alert Transaksi Void (${kpis.voidCount} trx • ${fmtRp(kpis.voidTotal)})`,
        value: topVoids.slice(0, 1000),
        inline: false
      });
    } else {
      fields.push({
        name: '✅ Monitor Void',
        value: '0 transaksi Void — bersih.',
        inline: true
      });
    }

    fields.push({
      name: '👥 Pelanggan',
      value: `Baru: **${kpis.customerBaruCount}** | Repeat: **${kpis.customerRepeatCount}** (${kpis.repeatRate}%)`,
      inline: true
    });

    if (isWeekly) {
      const topPromoLines =
        promoRadar.promoPerformance.length > 0
          ? promoRadar.promoPerformance
              .slice(0, 3)
              .map(
                (p, i) =>
                  `${i + 1}. **${p.nama}** — ${p.usageCount}x pakai (${fmtRp(p.omsetGenerated)}, upsell ${
                    p.upsellDiffPct >= 0 ? '+' : ''
                  }${p.upsellDiffPct}%)`
              )
              .join('\n')
          : '_Belum ada pemakaian promo tercatat._';

      fields.push({
        name: '🏷️ Promo Paling Ngefek',
        value: topPromoLines.slice(0, 1000),
        inline: false
      });

      fields.push({
        name: '🔔 Radar Win-Back Pelanggan',
        value: `• Mulai Dingin (45–89 hr): **${customerRadar.coolingCount} pelanggan**\n• Risiko Hilang (≥ 90 hr): **${customerRadar.churnCount} pelanggan**\n• Estimasi Potensi Kembali: **${fmtRp(customerRadar.potentialWinBackValue)}**`,
        inline: false
      });
    }

    const payload = {
      username: 'Flow Radar',
      embeds: [
        {
          title: isWeekly
            ? `📊 Flow Radar — Rekap Mingguan (${reportStart} s/d ${reportEnd})`
            : `📡 Flow Radar — Laporan Harian (${reportStart === reportEnd ? reportStart : `${reportStart} s/d ${reportEnd}`})`,
          description: `Cabang: **${branch}** • Data tersimpan hingga: \`${summary.meta.maxStoredDate || '-'}\``,
          color: embedColor,
          fields,
          footer: {
            text: 'Flow Salon Owner Radar • app.flowsalon.id'
          },
          timestamp: new Date().toISOString()
        }
      ]
    };

    try {
      const resp = await fetch(check.normalized, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (!resp.ok) {
        const errText = await resp.text().catch(() => '');
        const msg = `Discord menolak request (HTTP ${resp.status}): ${errText.slice(0, 180)}`;
        discordConfig.lastError = msg;
        saveDiscordConfig();
        return { status: 'error', message: msg };
      }
      discordConfig.lastSentAt = new Date().toISOString();
      discordConfig.lastError = null;
      if (mode === 'daily') discordConfig.lastDailySentDate = reportEnd;
      if (mode === 'weekly') discordConfig.lastWeeklySentKey = `${reportStart}_${reportEnd}`;
      saveDiscordConfig();
      return { status: 'sukses', message: 'Laporan Radar berhasil dikirim ke Discord!' };
    } catch (err) {
      discordConfig.lastError = err.message || 'Gagal menghubungi Discord';
      saveDiscordConfig();
      return { status: 'error', message: discordConfig.lastError };
    }
  }

  function checkScheduledDiscordReports() {
    if (!discordConfig.webhookUrl) return;
    const nowJkt = getJakartaNow();
    const hh = String(nowJkt.getHours()).padStart(2, '0');
    const mm = String(nowJkt.getMinutes()).padStart(2, '0');
    const nowHHMM = `${hh}:${mm}`;
    const todayISO = getJakartaDateISO(0);
    const dayOfWeek = nowJkt.getDay(); // 0=Minggu, 1=Senin

    if (
      discordConfig.dailyEnabled &&
      nowHHMM === (discordConfig.dailyTime || '21:30') &&
      discordConfig.lastDailySentDate !== todayISO
    ) {
      discordConfig.lastDailySentDate = todayISO;
      saveDiscordConfig();
      console.log(`[RADAR DISCORD] Mengirim Laporan Harian otomatis (${todayISO})...`);
      sendDiscordReport({ mode: 'daily', start: todayISO, end: todayISO }).catch((e) =>
        console.error('Radar daily Discord error:', e.message)
      );
    }

    const weekStart = getJakartaDateISO(-7);
    const weekEnd = getJakartaDateISO(-1);
    const weekKey = `${weekStart}_${weekEnd}`;
    if (
      discordConfig.weeklyEnabled &&
      dayOfWeek === Number(discordConfig.weeklyDay ?? 1) &&
      nowHHMM === (discordConfig.weeklyTime || '08:00') &&
      discordConfig.lastWeeklySentKey !== weekKey
    ) {
      discordConfig.lastWeeklySentKey = weekKey;
      saveDiscordConfig();
      console.log(`[RADAR DISCORD] Mengirim Rekap Mingguan otomatis (${weekStart} s/d ${weekEnd})...`);
      sendDiscordReport({ mode: 'weekly', start: weekStart, end: weekEnd }).catch((e) =>
        console.error('Radar weekly Discord error:', e.message)
      );
    }
  }

  return {
    mergeKlutoResult,
    computeSummary,
    saveCustomBirthday,
    getCachedAiInsight,
    setCachedAiInsight,
    getPublicDiscordConfig,
    updateDiscordConfig,
    sendDiscordReport,
    checkScheduledDiscordReports
  };
}

function getCustomerKey(trx) {
  const hp = normalizeIndoWaPhone(trx.customer_hp);
  if (hp && hp.length >= 9) return `hp:${hp}`;
  const cid = String(trx.cust_id || '').trim();
  if (cid && cid !== '0') return `id:${cid}`;
  const nm = String(trx.customer_nama || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  if (!nm || nm.length < 2 || /^(umum|walk\s*in|guest|pelanggan|customer|-)$/i.test(nm)) return '';
  return `nm:${nm}`;
}
