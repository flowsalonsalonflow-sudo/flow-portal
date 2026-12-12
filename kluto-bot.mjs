/**
 * ============================================================================
 * FLOW SALON - ROBOT PENARIK OTOMATIS POS KLUTO (https://my.kluto.id)
 * ============================================================================
 * Mode Direct HTTP API Engine (Tanpa Browser / Bebas Timeout Playwright):
 * 1. Login langsung via endpoint resmi `ab-action.php?jen=sign-in`
 * 2. Mendeteksi seluruh cabang di `<select onchange="gantiStore(this.value)">`
 *    - Flow - Cilegon -> Pagebangan
 *    - Flow - Cibeber -> Cibeber
 *    - Flow - Serang  -> Serang
 * 3. Menarik Report Komisi per tanggal per cabang langsung dari:
 *    `boss/pages/report/report-komisi/data.php?start=YYYY-MM-DD&end=YYYY-MM-DD`
 *    Lengkap 9 Kolom:
 *    Tanggal | Cabang | ID Pegawai | Pegawai | Jml Transaksi | Jml Layanan | Omzet Bruto | Omzet Netto | Komisi
 * 4. Menarik Report Transaksi Produk per tanggal per cabang langsung dari JSON API:
 *    `boss/pages/report/report-transaksi/data_table.php?mulai=YYYY-MM-DD&akhir=YYYY-MM-DD&item_type=product&length=2147483647`
 *    (Otomatis mengabaikan transaksi Void & menyertakan kode SKU produk).
 * ============================================================================
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

export function cleanRupiah(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  let s = String(val).replace(/Rp\s*/gi, '').trim();
  if (!s) return 0;
  s = s.replace(/[^\d,.-]/g, '');
  if (s.includes(',') && s.includes('.')) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
      return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
    }
    return parseFloat(s.replace(/,/g, '')) || 0;
  }
  if (s.includes('.')) {
    if ((s.match(/\./g) || []).length > 1) return parseFloat(s.replace(/\./g, '')) || 0;
    const parts = s.split('.');
    if (parts[1] && parts[1].length === 3) return parseFloat(s.replace(/\./g, '')) || 0;
    return parseFloat(s) || 0;
  }
  if (s.includes(',')) {
    if ((s.match(/,/g) || []).length > 1) return parseFloat(s.replace(/,/g, '')) || 0;
    const parts = s.split(',');
    if (parts[1] && parts[1].length <= 2) return parseFloat(parts[0] + '.' + parts[1]) || 0;
    return parseFloat(s.replace(/,/g, '')) || 0;
  }
  return parseFloat(s) || 0;
}

export function cleanStaffName(rawName) {
  if (!rawName) return '';
  const cleaned = String(rawName)
    .replace(/<[^>]*>/g, '')
    .replace(/\(sendiri\)/gi, '')
    .replace(/\(berdua\)/gi, '')
    .replace(/\(bertiga\)/gi, '')
    .replace(/\(berempat\)/gi, '')
    .replace(/\(dua\)/gi, '')
    .replace(/\(tiga\)/gi, '')
    .replace(/\(bantu\)/gi, '')
    .replace(/\(sharing\)/gi, '')
    .replace(/^\d+\.\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned === '-' ? '' : cleaned;
}

export function normalizeBranchLabel(rawLabel) {
  const clean = String(rawLabel || '')
    .replace(/^Flow\s*-\s*/i, '')
    .trim();
  if (/^cilegon$/i.test(clean)) return 'Pagebangan';
  return clean || 'Utama';
}

export function formatToDDMMYYYY(dateObj) {
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const yyyy = dateObj.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function formatToMMDDYYYY(dateObj) {
  // Format sesuai screenshot Google Sheet user: M/D/YYYY (contoh: 4/1/2026)
  const d = dateObj.getDate();
  const m = dateObj.getMonth() + 1;
  const yyyy = dateObj.getFullYear();
  return `${m}/${d}/${yyyy}`;
}

export function formatToYYYYMMDD(dateObj) {
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const yyyy = dateObj.getFullYear();
  return `${yyyy}-${mm}-${dd}`;
}

export function parseISODateString(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).trim();
  const m = clean.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const d = new Date(clean);
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function expandDateRange(startDateStr, endDateStr) {
  let start = parseISODateString(startDateStr);
  let end = parseISODateString(endDateStr || startDateStr);

  if (!start) {
    const now = new Date();
    if (now.getHours() < 5) {
      now.setDate(now.getDate() - 1);
    }
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  if (!end) {
    end = new Date(start.getTime());
  }
  if (start.getTime() > end.getTime()) {
    const tmp = start;
    start = end;
    end = tmp;
  }

  const dates = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const maxDays = 120;
  while (cursor.getTime() <= end.getTime() && dates.length < maxDays) {
    dates.push(new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function extractSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie().map((c) => c.split(';')[0]);
  }
  const raw = headers.get('set-cookie');
  if (!raw) return [];
  return raw.split(/,(?=\s*[A-Za-z0-9_-]+=)/).map((c) => c.split(';')[0].trim());
}

function mergeCookies(existingCookieStr, newCookieList) {
  const map = {};
  const parts = (existingCookieStr || '')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const p of [...parts, ...newCookieList]) {
    const eq = p.indexOf('=');
    if (eq !== -1) {
      const k = p.slice(0, eq).trim();
      const v = p.slice(eq + 1).trim();
      map[k] = v;
    }
  }
  return Object.entries(map)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function decodeHtmlText(str) {
  return String(str || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse tabel HTML dari `boss/pages/report/report-komisi/data.php`
 */
function parseKomisiHtmlTable(html) {
  const rows = [];
  if (!html) return rows;

  const theadMatch = html.match(/<thead[\s\S]*?<\/thead>/i);
  let headers = [];
  if (theadMatch) {
    const thMatches = theadMatch[0].match(/<th[^>]*>[\s\S]*?<\/th>/gi) || [];
    headers = thMatches.map((th) => decodeHtmlText(th).toLowerCase());
  }

  const tbodyMatch = html.match(/<tbody[\s\S]*?<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[0] : html;
  const trMatches = bodyHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];

  for (const tr of trMatches) {
    const tdMatches = tr.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || [];
    if (tdMatches.length < 5) continue;
    const cells = tdMatches.map((td) => decodeHtmlText(td));
    rows.push({ headers, cells });
  }
  return rows;
}

/**
 * Parse tabel HTML sederhana (Promo / Paket Layanan) dengan >= 3 kolom
 */
function parseGenericHtmlTable(html) {
  const rows = [];
  if (!html) return rows;
  const theadMatch = html.match(/<thead[\s\S]*?<\/thead>/i);
  let headers = [];
  if (theadMatch) {
    const thMatches = theadMatch[0].match(/<th[^>]*>[\s\S]*?<\/th>/gi) || [];
    headers = thMatches.map((th) => decodeHtmlText(th).toLowerCase());
  }
  const tbodyMatch = html.match(/<tbody[\s\S]*?<\/tbody>/i);
  const bodyHtml = tbodyMatch ? tbodyMatch[0] : html;
  const trMatches = bodyHtml.match(/<tr[^>]*>[\s\S]*?<\/tr>/gi) || [];
  for (const tr of trMatches) {
    const tdMatches = tr.match(/<td[^>]*>[\s\S]*?<\/td>/gi) || [];
    if (tdMatches.length < 3) continue;
    const cells = tdMatches.map((td) => decodeHtmlText(td));
    rows.push({ headers, cells });
  }
  return rows;
}

function parsePeriodeRange(periodeStr) {
  const s = String(periodeStr || '').trim();
  const matches = s.match(/\d{4}-\d{2}-\d{2}/g);
  if (matches && matches.length >= 2) {
    return { startDate: matches[0], endDate: matches[1] };
  }
  if (matches && matches.length === 1) {
    return { startDate: matches[0], endDate: matches[0] };
  }
  return { startDate: '', endDate: '' };
}

function resolveKlutoHref(baseUrl, rawHref) {
  if (!rawHref) return '';
  const clean = String(rawHref).replace(/&amp;/g, '&').trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.startsWith('/')) return `${baseUrl}${clean}`;
  if (clean.startsWith('boss/')) return `${baseUrl}/${clean}`;
  if (clean.startsWith('?')) return `${baseUrl}/boss/index${clean}`;
  return `${baseUrl}/boss/${clean.replace(/^\.\//, '')}`;
}

function discoverMarketingLinks(dashHtml, baseUrl) {
  const result = { promoUrl: '', paketUrl: '', birthdayUrl: '' };
  if (!dashHtml) return result;
  const linkRegex = /<a[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = linkRegex.exec(dashHtml)) !== null) {
    const href = m[1].trim();
    const label = decodeHtmlText(m[2]).toLowerCase();
    if (!href || href === '#' || href.startsWith('javascript:')) continue;
    if (!result.promoUrl && (label === 'promo' || label === 'master data promo')) {
      result.promoUrl = resolveKlutoHref(baseUrl, href);
    }
    if (!result.paketUrl && (label === 'paket layanan' || label === 'master paket layanan')) {
      result.paketUrl = resolveKlutoHref(baseUrl, href);
    }
    if (
      !result.birthdayUrl &&
      (/ulang\s*tahun|birthday|ultah/i.test(label) || /ulang-tahun|birthday|ultah/i.test(href))
    ) {
      result.birthdayUrl = resolveKlutoHref(baseUrl, href);
    }
  }
  return result;
}

function parseDobDayMonth(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '-' || /^0000/.test(s)) return null;
  // ISO: YYYY-MM-DD
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    const y = Number(iso[1]);
    const mo = Number(iso[2]);
    const d = Number(iso[3]);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return { day: d, month: mo, year: y > 1900 ? y : null };
  }
  // DD/MM/YYYY or DD-MM-YYYY (format Indonesia di Kluto: 23/4/2008)
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{2,4}))?/);
  if (dmy) {
    const d = Number(dmy[1]);
    const mo = Number(dmy[2]);
    const y = dmy[3] ? Number(dmy[3]) : null;
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return { day: d, month: mo, year: y && y > 1900 ? y : null };
  }
  // Named Indonesian/English month: "23 April 2008" or "23 Apr"
  const monthNames = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, november: 11,
    des: 12, desember: 12, dec: 12, december: 12
  };
  const named = s.toLowerCase().match(/(\d{1,2})\s+([a-z]{3,10})(?:\s+(\d{4}))?/);
  if (named && monthNames[named[2]]) {
    const d = Number(named[1]);
    const mo = monthNames[named[2]];
    const y = named[3] ? Number(named[3]) : null;
    if (d >= 1 && d <= 31) return { day: d, month: mo, year: y };
  }
  return null;
}

async function fetchKlutoBirthdays({ baseUrl, cookieHeader, pageUrl, fallbackUrls, branchName }) {
  const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';
  const candidates = [pageUrl, ...(fallbackUrls || [])].filter(Boolean);
  const items = [];
  const seen = new Set();

  const pushEntry = ({ custId, nama, hp, dobRaw }) => {
    const cleanNama = decodeHtmlText(nama || '');
    const cleanHp = String(hp || '').replace(/[^\d+]/g, '').trim();
    const dob = parseDobDayMonth(dobRaw);
    if (!cleanNama || !dob) return;
    if (/no data|tidak ada data/i.test(cleanNama)) return;
    const dedupKey = cleanHp ? `hp:${cleanHp}` : `nm:${cleanNama.toLowerCase()}_${dob.day}_${dob.month}`;
    if (seen.has(dedupKey)) return;
    seen.add(dedupKey);
    items.push({
      id: `${branchName.toLowerCase()}__${dedupKey}`,
      cust_id: custId ? String(custId) : '',
      nama: cleanNama,
      hp: cleanHp,
      dobRaw: String(dobRaw || '').trim(),
      day: dob.day,
      month: dob.month,
      year: dob.year,
      cabang: branchName
    });
  };

  for (const url of candidates) {
    try {
      const resp = await fetch(url, { headers: { Cookie: cookieHeader, 'User-Agent': ua } });
      if (!resp.ok) continue;
      const html = await resp.text();
      if (!html || html.length < 200) continue;

      // 1. Cek AJAX endpoint DataTable jika ada
      const ajaxMatch = html.match(/["']([^"']*pages\/[^"']*(?:data_table|data|list|get)[^"']*\.php[^"']*)["']/i);
      if (ajaxMatch) {
        const ajaxBase = resolveKlutoHref(baseUrl, ajaxMatch[1]);
        const sep = ajaxBase.includes('?') ? '&' : '?';
        const now = new Date();
        const curMonth = String(now.getMonth() + 1).padStart(2, '0');
        const nextMonth = String(((now.getMonth() + 1) % 12) + 1).padStart(2, '0');
        const ajaxCandidates = [
          `${ajaxBase}${sep}length=2000&start=0`,
          `${ajaxBase}${sep}bulan=${curMonth}&length=2000&start=0`,
          `${ajaxBase}${sep}month=${curMonth}&length=2000&start=0`,
          `${ajaxBase}${sep}bulan=${nextMonth}&length=2000&start=0`
        ];
        for (const ajaxUrl of ajaxCandidates) {
          try {
            const ajaxResp = await fetch(ajaxUrl, { headers: { Cookie: cookieHeader, 'User-Agent': ua } });
            const ajaxText = await ajaxResp.text();
            if (ajaxText.trim().startsWith('{') || ajaxText.trim().startsWith('[')) {
              const parsed = JSON.parse(ajaxText);
              const rows = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];
              for (const row of rows) {
                if (Array.isArray(row)) {
                  const dobCell = row.find((c) => parseDobDayMonth(decodeHtmlText(c)));
                  const hpCell = row.find((c) => /\b08\d{7,}|\b628\d{7,}/.test(String(c || '').replace(/[^\d]/g, '')));
                  pushEntry({
                    custId: '',
                    nama: row[1] || row[0] || '',
                    hp: hpCell || row[2] || '',
                    dobRaw: dobCell || row[3] || ''
                  });
                } else if (row && typeof row === 'object') {
                  pushEntry({
                    custId: row.cust_id || row.id || '',
                    nama: row.cust_nama || row.customer_nama || row.nama || row.name || '',
                    hp: row.cust_no_hp || row.no_hp || row.hp || row.telp || row.phone || '',
                    dobRaw:
                      row.cust_tgl_lahir ||
                      row.tgl_lahir ||
                      row.tanggal_lahir ||
                      row.birthday ||
                      row.dob ||
                      row.ttl ||
                      ''
                  });
                }
              }
            } else {
              const tblRows = parseGenericHtmlTable(ajaxText);
              for (const r of tblRows) {
                const idxNama = r.headers.findIndex((h) => /nama|pelanggan|customer/i.test(h));
                const idxHp = r.headers.findIndex((h) => /hp|telp|telepon|whatsapp|wa|phone/i.test(h));
                const idxDob = r.headers.findIndex((h) => /lahir|ultah|birthday|ttl/i.test(h));
                const dobCell = idxDob !== -1 ? r.cells[idxDob] : r.cells.find((c) => parseDobDayMonth(c));
                pushEntry({
                  custId: '',
                  nama: r.cells[idxNama !== -1 ? idxNama : 1] || '',
                  hp: r.cells[idxHp !== -1 ? idxHp : 2] || '',
                  dobRaw: dobCell || ''
                });
              }
            }
          } catch (_) {}
          if (items.length > 0 && ajaxUrl.includes('length=2000') && !ajaxUrl.includes('bulan=')) break;
        }
        if (items.length > 0) return items;
      }

      // 2. Fallback: parse tabel HTML langsung di halaman Report Ulang Tahun
      const directRows = parseGenericHtmlTable(html);
      for (const r of directRows) {
        const idxNama = r.headers.findIndex((h) => /nama|pelanggan|customer/i.test(h));
        const idxHp = r.headers.findIndex((h) => /hp|telp|telepon|whatsapp|wa|phone/i.test(h));
        const idxDob = r.headers.findIndex((h) => /lahir|ultah|birthday|ttl/i.test(h));
        const dobCell = idxDob !== -1 ? r.cells[idxDob] : r.cells.find((c) => parseDobDayMonth(c));
        pushEntry({
          custId: '',
          nama: r.cells[idxNama !== -1 ? idxNama : 1] || '',
          hp: r.cells[idxHp !== -1 ? idxHp : 2] || '',
          dobRaw: dobCell || ''
        });
      }
      if (items.length > 0) return items;
    } catch (_) {}
  }

  return items;
}

async function fetchKlutoMarketingList({ baseUrl, cookieHeader, pageUrl, fallbackUrls, kind, branchName }) {
  const ua = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36';
  const candidates = [pageUrl, ...(fallbackUrls || [])].filter(Boolean);
  const items = [];

  for (const url of candidates) {
    try {
      const resp = await fetch(url, { headers: { Cookie: cookieHeader, 'User-Agent': ua } });
      if (!resp.ok) continue;
      const html = await resp.text();
      if (!html || html.length < 200) continue;

      // Cek apakah halaman memuat DataTable via AJAX endpoint (contoh: pages/marketing/promo/data_table.php)
      const ajaxMatch = html.match(/["']([^"']*pages\/[^"']*(?:data_table|data|list|get)[^"']*\.php[^"']*)["']/i);
      if (ajaxMatch) {
        const ajaxRaw = ajaxMatch[1];
        const ajaxBase = resolveKlutoHref(baseUrl, ajaxRaw);
        const sep = ajaxBase.includes('?') ? '&' : '?';
        const ajaxUrl = `${ajaxBase}${sep}length=500&start=0`;
        try {
          const ajaxResp = await fetch(ajaxUrl, { headers: { Cookie: cookieHeader, 'User-Agent': ua } });
          const ajaxText = await ajaxResp.text();
          if (ajaxText.trim().startsWith('{') || ajaxText.trim().startsWith('[')) {
            const parsed = JSON.parse(ajaxText);
            const rows = Array.isArray(parsed?.data) ? parsed.data : Array.isArray(parsed) ? parsed : [];
            for (const row of rows) {
              let nama = '';
              let periode = '';
              let status = '';
              if (Array.isArray(row)) {
                nama = decodeHtmlText(row[1] || row[0] || '');
                periode = decodeHtmlText(row[2] || '');
                status = decodeHtmlText(row[3] || '');
              } else if (row && typeof row === 'object') {
                nama = decodeHtmlText(
                  row.nama_promo || row.promo_nama || row.nama_paket || row.package_name || row.nama || row.name || ''
                );
                periode = decodeHtmlText(
                  row.periode ||
                    row.periode_promo ||
                    (row.tgl_mulai && row.tgl_berakhir ? `${row.tgl_mulai} - ${row.tgl_berakhir}` : '') ||
                    (row.start_date && row.end_date ? `${row.start_date} - ${row.end_date}` : '')
                );
                status = decodeHtmlText(row.status || row.status_label || (row.is_active === 1 || row.status === 'y' ? 'Aktif' : ''));
              }
              if (!nama) continue;
              const { startDate, endDate } = parsePeriodeRange(periode);
              const isActive = /aktif|active|^y$|^1$/i.test(status) && !/nonaktif|tidak aktif|berakhir|expired/i.test(status);
              items.push({
                id: `${kind}__${branchName.toLowerCase()}__${nama.toLowerCase()}`,
                kind,
                nama,
                periode,
                startDate,
                endDate,
                status: status || (isActive ? 'Aktif' : 'Berakhir'),
                isActive,
                cabang: branchName
              });
            }
            if (items.length > 0) return items;
          } else {
            const tblRows = parseGenericHtmlTable(ajaxText);
            for (const r of tblRows) {
              const nama = r.cells[1] || '';
              const periode = r.cells[2] || '';
              const status = r.cells[3] || '';
              if (!nama || /no data|tidak ada data/i.test(nama)) continue;
              const { startDate, endDate } = parsePeriodeRange(periode);
              const isActive = /aktif|active/i.test(status) && !/nonaktif|tidak aktif|berakhir/i.test(status);
              items.push({
                id: `${kind}__${branchName.toLowerCase()}__${nama.toLowerCase()}`,
                kind,
                nama,
                periode,
                startDate,
                endDate,
                status: status || (isActive ? 'Aktif' : 'Berakhir'),
                isActive,
                cabang: branchName
              });
            }
            if (items.length > 0) return items;
          }
        } catch (_) {}
      }

      // Fallback: parse tabel HTML langsung di halaman
      const directRows = parseGenericHtmlTable(html);
      for (const r of directRows) {
        const idxNama = r.headers.findIndex((h) => /nama\s*promo|nama\s*paket|nama/i.test(h));
        const idxPeriode = r.headers.findIndex((h) => /periode/i.test(h));
        const idxStatus = r.headers.findIndex((h) => /status/i.test(h));
        const nama = r.cells[idxNama !== -1 ? idxNama : 1] || '';
        const periode = r.cells[idxPeriode !== -1 ? idxPeriode : 2] || '';
        const status = r.cells[idxStatus !== -1 ? idxStatus : 3] || '';
        if (!nama || /no data|tidak ada data/i.test(nama)) continue;
        const { startDate, endDate } = parsePeriodeRange(periode);
        const isActive = /aktif|active/i.test(status) && !/nonaktif|tidak aktif|berakhir/i.test(status);
        items.push({
          id: `${kind}__${branchName.toLowerCase()}__${nama.toLowerCase()}`,
          kind,
          nama,
          periode,
          startDate,
          endDate,
          status: status || (isActive ? 'Aktif' : 'Berakhir'),
          isActive,
          cabang: branchName
        });
      }
      if (items.length > 0) return items;
    } catch (_) {}
  }

  return items;
}

/**
 * Jalankan penarikan otomatis dari https://my.kluto.id via Direct HTTP API
 */
export async function runKlutoSync(options = {}) {
  const logs = [];
  const log = (msg) => {
    const line = `[${new Date().toLocaleTimeString('id-ID')}] ${msg}`;
    console.log(line);
    logs.push(line);
    if (options.onLog) options.onLog(line);
  };

  const username = options.username || process.env.KLUTO_USERNAME || '';
  const password = options.password || process.env.KLUTO_PASSWORD || '';
  const baseUrl = (process.env.KLUTO_BASE_URL || 'https://my.kluto.id').replace(/\/$/, '');
  const includeFullTransactions = options.includeFullTransactions !== false;
  const includeMarketing = options.includeMarketing !== false;
  const skipKomisi = options.skipKomisi === true;

  if (!username || !password) {
    throw new Error('KLUTO_USERNAME dan KLUTO_PASSWORD belum diatur di file .env VPS.');
  }

  const startStr = options.startDateStr || options.targetDateStr || '';
  const endStr = options.endDateStr || options.startDateStr || options.targetDateStr || '';
  const targetDates = expandDateRange(startStr, endStr);

  const firstISO = formatToYYYYMMDD(targetDates[0]);
  const lastISO = formatToYYYYMMDD(targetDates[targetDates.length - 1]);

  if (targetDates.length === 1) {
    log(`Memulai Robot Kluto POS (Direct API) untuk tanggal ${formatToDDMMYYYY(targetDates[0])} (${firstISO})...`);
  } else {
    log(`Memulai Robot Kluto POS (Direct API) Rentang Tanggal: ${firstISO} s/d ${lastISO} (${targetDates.length} hari)...`);
  }

  // 1. Ambil session awal dari /form-login
  log(`Menghubungi ${baseUrl}/form-login...`);
  const initResp = await fetch(`${baseUrl}/form-login`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36' }
  });
  let cookieHeader = mergeCookies('', extractSetCookies(initResp.headers));

  // 2. Login via ab-action.php?jen=sign-in
  const loginBody = new URLSearchParams({
    pegawai_email: username,
    pegawai_password: password,
    remember: 'on'
  });

  const loginResp = await fetch(`${baseUrl}/ab-action.php?jen=sign-in`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Cookie: cookieHeader,
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
    },
    body: loginBody.toString(),
    redirect: 'manual'
  });

  cookieHeader = mergeCookies(cookieHeader, extractSetCookies(loginResp.headers));
  const loginText = await loginResp.text();

  if (!cookieHeader || (/gagal|salah|incorrect|failed/i.test(loginText) && !loginText.includes('boss/index'))) {
    throw new Error('Login ke my.kluto.id gagal. Periksa KLUTO_USERNAME & KLUTO_PASSWORD di .env.');
  }

  log('Login ke my.kluto.id berhasil. Membaca daftar cabang...');

  // 3. Buka boss/index untuk mengambil daftar cabang dari <select onchange="gantiStore(this.value);">
  const dashResp = await fetch(`${baseUrl}/boss/index?page=report-komisi`, {
    headers: {
      Cookie: cookieHeader,
      'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
    }
  });
  cookieHeader = mergeCookies(cookieHeader, extractSetCookies(dashResp.headers));
  const dashHtml = await dashResp.text();
  const marketingLinks = discoverMarketingLinks(dashHtml, baseUrl);

  const branchList = [];
  const storeSelectMatch = dashHtml.match(/<select[^>]*gantiStore[^>]*>([\s\S]*?)<\/select>/i);
  if (storeSelectMatch) {
    const cleanSelectHtml = storeSelectMatch[1].replace(/<!--[\s\S]*?-->/g, '');
    const optRegex = /<option[^>]*value="([^"]+)"[^>]*>([\s\S]*?)<\/option>/gi;
    let m;
    while ((m = optRegex.exec(cleanSelectHtml)) !== null) {
      const val = m[1].trim();
      const label = decodeHtmlText(m[2]);
      if (val && label && !/semua cabang|pilih/i.test(label)) {
        branchList.push({
          value: val,
          rawLabel: label,
          cleanName: normalizeBranchLabel(label)
        });
      }
    }
  }

  if (branchList.length === 0) {
    branchList.push(
      { value: '21b29648a47a45ad16bb0da0c004dfba', rawLabel: 'Flow - Cibeber', cleanName: 'Cibeber' },
      { value: 'b27d5296bede63b1493a5d321d4e8092', rawLabel: 'Flow - Cilegon', cleanName: 'Pagebangan' },
      { value: 'b7046757c3682a28c5bf2024e57678a0', rawLabel: 'Flow - Serang', cleanName: 'Serang' }
    );
  }

  log(
    `Ditemukan ${branchList.length} cabang: ${branchList
      .map((b) => `${b.rawLabel} (-> ${b.cleanName})`)
      .join(', ')}`
  );

  const switchBranchSession = async (branch) => {
    const switchResp = await fetch(`${baseUrl}/boss/ab-action.php?jen=ganti-store`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Cookie: cookieHeader,
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
      },
      body: `domainstid=${encodeURIComponent(branch.value)}`
    });
    cookieHeader = mergeCookies(cookieHeader, extractSetCookies(switchResp.headers));
    await switchResp.text().catch(() => '');
  };

  // 3b. Inspeksi halaman report-transaksi sekali saja untuk mengetahui parameter filter status (Semua Status / Void)
  let trxStatusParamName = 'status';
  let trxAllStatusVal = '';
  let trxVoidStatusVal = '';
  try {
    const rtResp = await fetch(`${baseUrl}/boss/index?page=report-transaksi`, {
      headers: {
        Cookie: cookieHeader,
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
      }
    });
    cookieHeader = mergeCookies(cookieHeader, extractSetCookies(rtResp.headers));
    const rtHtml = await rtResp.text();

    // Cari <select> yang memiliki option "Semua Status" atau "Void"
    let statusSelectId = '';
    const selectRegex = /<select([^>]*)>([\s\S]*?)<\/select>/gi;
    let sm;
    while ((sm = selectRegex.exec(rtHtml)) !== null) {
      const attrs = sm[1] || '';
      const body = sm[2] || '';
      if (!/semua\s*status|void/i.test(body)) continue;
      const nameMatch = attrs.match(/name=["']([^"']+)["']/i);
      const idMatch = attrs.match(/id=["']([^"']+)["']/i);
      if (idMatch) statusSelectId = idMatch[1].trim();
      if (nameMatch) trxStatusParamName = nameMatch[1].trim();
      else if (idMatch) trxStatusParamName = idMatch[1].trim();
      const optRegex = /<option[^>]*value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi;
      let om;
      while ((om = optRegex.exec(body)) !== null) {
        const v = om[1].trim();
        const txt = decodeHtmlText(om[2]).toLowerCase();
        if (/semua\s*status/i.test(txt)) trxAllStatusVal = v;
        if (/void|batal/i.test(txt) && !trxVoidStatusVal) trxVoidStatusVal = v;
      }
      break;
    }

    // Cek juga nama parameter query yang dikirim ke data_table.php di <script> (termasuk d.param = $('#id').val())
    const dtParamMatch = rtHtml.match(/data_table\.php[^"'`]*[?&]([a-zA-Z0-9_]*status[a-zA-Z0-9_]*)=/i);
    if (dtParamMatch) {
      trxStatusParamName = dtParamMatch[1];
    } else if (statusSelectId) {
      const escapedId = statusSelectId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const jsAssignMatch = rtHtml.match(
        new RegExp(`(?:d\\.|[?&])([a-zA-Z0-9_]+)\\s*=\\s*[^;\\n]*#${escapedId}`, 'i')
      );
      if (jsAssignMatch) trxStatusParamName = jsAssignMatch[1];
    }
    log(
      `[Report Transaksi Meta] param="${trxStatusParamName}", all="${trxAllStatusVal || '(kosong)'}", void="${trxVoidStatusVal || '(auto)'}"`
    );
  } catch (rtErr) {
    log(`[Report Transaksi Meta] Peringatan: ${rtErr.message}`);
  }

  const combinedImportKomisi = [];
  const combinedTransaksiProd = [];
  const combinedFullTransactions = [];
  const dayResults = [];
  let hasLoggedSampleSchema = false;

  const pickFirstRaw = (obj, keys) => {
    if (!obj || typeof obj !== 'object') return undefined;
    for (const k of keys) {
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
    }
    return undefined;
  };

  const pickByPattern = (obj, includeRe, excludeRe = null) => {
    if (!obj || typeof obj !== 'object') return undefined;
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined || v === null || v === '' || typeof v === 'object') continue;
      if (!includeRe.test(k)) continue;
      if (excludeRe && excludeRe.test(k)) continue;
      return v;
    }
    return undefined;
  };

  const detectIsVoid = (trx, forceVoid = false) => {
    if (forceVoid) return true;
    const rawStatus = String(
      pickFirstRaw(trx, ['service_status', 'status', 'status_transaksi', 'trx_status', 'state']) ?? 'y'
    )
      .toLowerCase()
      .trim();
    if (
      ['n', '0', 'void', 'cancel', 'canceled', 'cancelled', 'batal', 'dibatalkan', 'false', 'deleted'].includes(
        rawStatus
      )
    ) {
      return true;
    }
    if (
      trx.is_void === 1 ||
      trx.is_void === '1' ||
      trx.is_void === true ||
      trx.void === 1 ||
      trx.void === '1' ||
      trx.void === true ||
      Boolean(trx.void_at || trx.void_date || trx.void_by || trx.deleted_at)
    ) {
      return true;
    }
    const voidAmt = Math.abs(
      cleanRupiah(
        pickFirstRaw(trx, ['filtered_void', 'service_void', 'total_void', 'void_nominal', 'nominal_void', 'void_amount']) ?? 0
      )
    );
    return voidAmt > 0;
  };

  // 4. Loop setiap tanggal dalam rentang periode
  for (let dayIdx = 0; dayIdx < targetDates.length; dayIdx++) {
    const targetDate = targetDates[dayIdx];
    const ddmmyyyy = formatToDDMMYYYY(targetDate);
    const mmddyyyy = formatToMMDDYYYY(targetDate);
    const yyyymmdd = formatToYYYYMMDD(targetDate);

    if (options.onProgress) {
      options.onProgress({
        currentDayIndex: dayIdx + 1,
        totalDays: targetDates.length,
        currentDateISO: yyyymmdd,
        currentDateDisplay: ddmmyyyy
      });
    }

    log(`--- [Hari ${dayIdx + 1}/${targetDates.length}] Menarik Data Tanggal ${ddmmyyyy} (${yyyymmdd}) ---`);

    const aggregatedKomisiMap = new Map();
    const dayTransaksiProdMap = new Map();
    const dayFullTrxMap = new Map();

    for (const branch of branchList) {
      const cleanBranchName = branch.cleanName;
      await switchBranchSession(branch);

      let branchKomisiCount = 0;
      if (!skipKomisi) {
        // A. Tarik Report Komisi langsung dari data.php?start=YYYY-MM-DD&end=YYYY-MM-DD
        const komisiUrl = `${baseUrl}/boss/pages/report/report-komisi/data.php?start=${yyyymmdd}&end=${yyyymmdd}`;
        const komResp = await fetch(komisiUrl, {
          headers: {
            Cookie: cookieHeader,
            'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
          }
        });
        const komHtml = await komResp.text();
        const parsedRows = parseKomisiHtmlTable(komHtml);

        for (const r of parsedRows) {
          const { headers, cells } = r;
          if (!cells || cells.length < 6) continue;
          if (/no data|tidak ada data|kosong|^total$/i.test(cells[0])) continue;

          const idxIdPegawai = headers.findIndex((h) => /id\s*pegawai|id\s*staff/i.test(h));
          const idxNama = headers.findIndex(
            (h) => !/id/i.test(h) && /pegawai|nama|staff|karyawan/i.test(h)
          );
          const idxJmlTrx = headers.findIndex((h) => /jml\s*transaksi|jumlah\s*transaksi/i.test(h));
          const idxJmlLay = headers.findIndex((h) => /jml\s*layanan|jumlah\s*layanan/i.test(h));
          const idxBruto = headers.findIndex((h) => /omzet\s*bruto|omset\s*bruto|bruto/i.test(h));
          const idxNetto = headers.findIndex((h) => /omzet\s*netto|omset\s*netto|netto/i.test(h));
          const idxKomisi = headers.findIndex((h) => /^komisi$/i.test(h));

          const idPegawai = String(cells[idxIdPegawai !== -1 ? idxIdPegawai : 1] || '').trim();
          const nama = cleanStaffName(cells[idxNama !== -1 ? idxNama : 2] || '');
          if (!nama || /^total|grand total$/i.test(nama)) continue;

          const jmlTransaksi = cleanRupiah(cells[idxJmlTrx !== -1 ? idxJmlTrx : 3]);
          const jmlLayanan = cleanRupiah(cells[idxJmlLay !== -1 ? idxJmlLay : 4]);
          const omzetBruto = cleanRupiah(cells[idxBruto !== -1 ? idxBruto : 6]);
          const omzetNetto = cleanRupiah(cells[idxNetto !== -1 ? idxNetto : 7]);
          const komisiVal = cleanRupiah(cells[idxKomisi !== -1 ? idxKomisi : 8]);

          if (omzetBruto === 0 && omzetNetto === 0 && komisiVal === 0 && jmlTransaksi === 0) continue;

          const mapKey = `${yyyymmdd}__${cleanBranchName.toLowerCase()}__${idPegawai || nama.toLowerCase()}`;
          const existing = aggregatedKomisiMap.get(mapKey) || {
            tanggal: mmddyyyy,
            tanggalISO: yyyymmdd,
            cabang: cleanBranchName,
            id_pegawai: idPegawai,
            pegawai: nama,
            nama,
            jml_transaksi: 0,
            jml_layanan: 0,
            omzet_bruto: 0,
            omzet_netto: 0,
            omset: 0,
            komisi: 0
          };
          if (!existing.id_pegawai && idPegawai) existing.id_pegawai = idPegawai;
          existing.jml_transaksi += jmlTransaksi;
          existing.jml_layanan += jmlLayanan;
          existing.omzet_bruto += omzetBruto;
          existing.omzet_netto += omzetNetto;
          existing.omset += omzetNetto || omzetBruto;
          existing.komisi += komisiVal;
          aggregatedKomisiMap.set(mapKey, existing);
          branchKomisiCount++;
        }
      }

      // B. Tarik Report Transaksi Produk langsung dari JSON API data_table.php
      const prodUrl = `${baseUrl}/boss/pages/report/report-transaksi/data_table.php?mulai=${yyyymmdd}&akhir=${yyyymmdd}&item_type=product&length=2147483647`;
      const prodResp = await fetch(prodUrl, {
        headers: {
          Cookie: cookieHeader,
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
        }
      });
      const prodJson = await prodResp.json().catch(() => ({ data: [] }));
      const prodRows = Array.isArray(prodJson?.data) ? prodJson.data : [];

      const productSignatureSet = new Set();
      let branchProdCount = 0;
      for (const trx of prodRows) {
        const noInvoice = String(trx.service_no_inv || '').trim();
        const items = Array.isArray(trx.items) ? trx.items : [];
        for (const item of items) {
          const nm = decodeHtmlText(item.barang_nama || item.package_name || '').toLowerCase();
          if (nm) productSignatureSet.add(`${noInvoice.toLowerCase()}__${nm}`);
        }

        // Lewati transaksi yang berstatus Void ('n') untuk sheet Transaksi Prod
        if (detectIsVoid(trx, false)) continue;

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          const itemName = String(item.barang_nama || item.package_name || '').trim();
          const skuCode = String(item.barang_kode || '').trim();
          const staffName = cleanStaffName(item.terapis_name || '');
          const qty = cleanRupiah(item.service_qty) || 1;
          const harga = cleanRupiah(item.harga_item);

          if (!itemName || !staffName) continue;

          const prodKey = `${yyyymmdd}__${cleanBranchName.toLowerCase()}__${noInvoice}__${i}__${staffName.toLowerCase()}__${itemName.toLowerCase()}`;
          if (!dayTransaksiProdMap.has(prodKey)) {
            dayTransaksiProdMap.set(prodKey, {
              tanggal: mmddyyyy,
              tanggalISO: yyyymmdd,
              no_invoice: noInvoice,
              cabang: cleanBranchName,
              pegawai: staffName,
              nama: staffName,
              sku: skuCode,
              item: itemName,
              produk: itemName,
              jumlah: qty,
              harga_item: harga,
              total_harga: qty * harga,
              komisi: 0,
              pembayaran: String(trx.pembayaran_nama || trx.payment_name || trx.pembayaran || '').trim(),
              customer: decodeHtmlText(trx.customer_nama || trx.customer_name || ''),
              kasir: decodeHtmlText(trx.pegawai_nama || trx.kasir_nama || '')
            });
            branchProdCount++;
          }
        }
      }

      // C. Tarik Seluruh Transaksi Lengkap (Layanan + Produk + Paket + Void + Customer + Potongan Promo) untuk Radar Owner
      let branchFullCount = 0;
      let branchVoidCount = 0;
      if (includeFullTransactions) {
        try {
          const statusQueryPart =
            trxStatusParamName && trxAllStatusVal !== ''
              ? `&${encodeURIComponent(trxStatusParamName)}=${encodeURIComponent(trxAllStatusVal)}`
              : '';
          const fullUrl = `${baseUrl}/boss/pages/report/report-transaksi/data_table.php?mulai=${yyyymmdd}&akhir=${yyyymmdd}${statusQueryPart}&length=2147483647`;
          const fullResp = await fetch(fullUrl, {
            headers: {
              Cookie: cookieHeader,
              'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
            }
          });
          const fullJson = await fullResp.json().catch(() => ({ data: [] }));
          const rawAllRows = Array.isArray(fullJson?.data) ? fullJson.data : [];

          if (!hasLoggedSampleSchema && rawAllRows.length > 0) {
            hasLoggedSampleSchema = true;
            const topKeys = Object.keys(fullJson || {}).join(', ');
            const rowKeys = Object.keys(rawAllRows[0] || {}).join(', ');
            const itemKeys =
              Array.isArray(rawAllRows[0]?.items) && rawAllRows[0].items.length > 0
                ? Object.keys(rawAllRows[0].items[0] || {}).join(', ')
                : '-';
            log(`[Radar Schema] Top: [${topKeys}] | Row: [${rowKeys}] | Item: [${itemKeys}]`);
          }

          const processTrxRow = (trx, forceVoid = false) => {
            const noInvoice = String(
              pickFirstRaw(trx, ['service_no_inv', 'no_invoice', 'invoice', 'no_nota']) || ''
            ).trim();
            if (!noInvoice) return;

            const isVoid = detectIsVoid(trx, forceVoid);

            const rawItems = Array.isArray(trx.items) ? trx.items : [];
            const mappedItems = rawItems
              .map((item) => {
                const pkgName = decodeHtmlText(item.package_name || item.paket_nama || '');
                const barangName = decodeHtmlText(item.barang_nama || item.layanan_nama || item.item_nama || '');
                const nama = pkgName || barangName;
                if (!nama) return null;
                const sku = String(item.barang_kode || item.sku || '').trim();
                const rawTerapis = cleanStaffName(item.terapis_name || item.pegawai_nama || '');
                const terapis = /^[-—–]+$|^none$|^null$/i.test(rawTerapis) ? '' : rawTerapis;
                const qty = Math.abs(cleanRupiah(item.service_qty ?? item.qty)) || 1;
                const hargaItem = Math.abs(cleanRupiah(item.harga_item ?? item.harga ?? item.price ?? 0));
                const diskonItem = Math.abs(
                  cleanRupiah(
                    pickFirstRaw(item, [
                      'diskon_item',
                      'service_diskon',
                      'potongan',
                      'potongan_item',
                      'discount',
                      'promo_diskon'
                    ]) ??
                      pickByPattern(item, /diskon|disc|potong/i, /persen|pct|nama|kode|id/i) ??
                      0
                  )
                );
                // Hitung sendiri subtotal normal dari qty * harga_item (sesuai kolom Harga Item Kluto)
                const normalLineTotal = qty * hargaItem;
                const subtotal =
                  normalLineTotal > 0
                    ? normalLineTotal
                    : Math.abs(cleanRupiah(pickFirstRaw(item, ['total_amount', 'subtotal', 'total_harga']) ?? 0));

                const sig = `${noInvoice.toLowerCase()}__${nama.toLowerCase()}`;
                const rawItemType = String(item.item_type || item.tipe || item.jenis || '').toLowerCase();
                let tipe = 'layanan';
                if (pkgName || rawItemType.includes('pack') || rawItemType.includes('paket') || item.package_id) {
                  tipe = 'paket';
                } else if (productSignatureSet.has(sig) || rawItemType.includes('prod')) {
                  tipe = 'produk';
                }

                return {
                  nama,
                  sku,
                  tipe,
                  terapis,
                  has_terapis: Boolean(terapis),
                  qty,
                  harga_item: hargaItem,
                  diskon_item: diskonItem,
                  subtotal
                };
              })
              .filter(Boolean);

            const sumItems = mappedItems.reduce((s, it) => s + (Number(it.subtotal) || 0), 0);
            const sumItemDiscounts = mappedItems.reduce((s, it) => s + (Number(it.diskon_item) || 0), 0);

            // Prioritaskan kolom resmi Kluto Report Transaksi (`filtered_*`) agar 100% cocok sampai satuan rupiah!
            const rawFilteredSubtotal = pickFirstRaw(trx, [
              'filtered_subtotal',
              'total_harga',
              'service_total_harga',
              'service_subtotal',
              'subtotal',
              'sub_total',
              'harga_total'
            ]);
            const parsedFilteredSubtotal = Math.abs(cleanRupiah(rawFilteredSubtotal ?? 0));
            const totalHarga = parsedFilteredSubtotal > 0 ? parsedFilteredSubtotal : sumItems;

            const rawVoidAmt = pickFirstRaw(trx, ['filtered_void', 'void_nominal', 'total_void']);
            const voidNominal = isVoid ? Math.abs(cleanRupiah(rawVoidAmt ?? 0)) || totalHarga : 0;

            const rawCharge =
              pickFirstRaw(trx, [
                'filtered_charges',
                'service_cc',
                'charge_fee',
                'service_charge_fee',
                'service_charge',
                'biaya_charge',
                'biaya_admin',
                'service_fee'
              ]) ?? pickByPattern(trx, /charge|edc_fee|biaya_admin|payment_fee/i, /persen|pct|nama|kode|id/i);
            let chargeFee = isVoid ? 0 : Math.abs(cleanRupiah(rawCharge ?? 0));

            const rawFilteredPotongan = pickFirstRaw(trx, [
              'filtered_potongan',
              'total_potongan',
              'service_total_potongan',
              'service_potongan',
              'potongan',
              'total_diskon'
            ]);
            const rawManualPotongan =
              Math.abs(cleanRupiah(trx.service_diskon_langsung ?? 0)) +
              Math.abs(cleanRupiah(trx.service_nom_voc ?? 0)) +
              Math.abs(cleanRupiah(trx.service_cashback ?? 0));
            let totalPotongan = isVoid
              ? 0
              : rawFilteredPotongan !== undefined
              ? Math.abs(cleanRupiah(rawFilteredPotongan))
              : rawManualPotongan > 0
              ? rawManualPotongan
              : sumItemDiscounts;

            const dp = isVoid
              ? 0
              : Math.abs(
                  cleanRupiah(pickFirstRaw(trx, ['filtered_dp', 'service_dp', 'dp', 'total_dp', 'uang_muka']) ?? 0)
                );
            const tips = isVoid
              ? 0
              : Math.abs(cleanRupiah(pickFirstRaw(trx, ['filtered_tips', 'service_tips', 'tips', 'total_tips']) ?? 0));
            const pointUsed = isVoid
              ? 0
              : Math.abs(
                  cleanRupiah(
                    pickFirstRaw(trx, ['service_points', 'point', 'service_point', 'potongan_point', 'redeem_point']) ??
                      0
                  )
                );
            const belumBayar = isVoid
              ? 0
              : Math.abs(
                  cleanRupiah(
                    pickFirstRaw(trx, [
                      'filtered_payment_left',
                      'payment_left',
                      'belum_bayar',
                      'service_belum_bayar',
                      'kurang_bayar'
                    ]) ?? 0
                  )
                );

            const rawBayarVal = pickFirstRaw(trx, [
              'filtered_payment',
              'total_bayar',
              'service_total_bayar',
              'service_grand_total',
              'grand_total',
              'service_bayar',
              'service_total'
            ]);
            const parsedBayar = Math.abs(cleanRupiah(rawBayarVal ?? 0));
            const computedNet = Math.max(
              0,
              totalHarga + chargeFee - totalPotongan - dp - tips - pointUsed - belumBayar
            );
            const totalBayar = isVoid
              ? 0
              : rawBayarVal !== undefined
              ? parsedBayar
              : computedNet;

            // Kunjungan Baru vs Kembali dari `is_returning_cust` resmi Kluto
            let kunjungan = '';
            if (trx.is_returning_cust !== undefined && trx.is_returning_cust !== null && trx.is_returning_cust !== '') {
              const rc = String(trx.is_returning_cust).toLowerCase().trim();
              if (rc === '1' || rc === 'true' || rc === 'y' || rc === 'yes' || /kembali|repeat/i.test(rc)) {
                kunjungan = 'Kembali';
              } else if (rc === '0' || rc === 'false' || rc === 'n' || rc === 'no' || /baru|new/i.test(rc)) {
                kunjungan = 'Baru';
              }
            }
            if (!kunjungan) {
              const rawVisit = decodeHtmlText(
                pickFirstRaw(trx, ['kunjungan', 'service_kunjungan', 'visit_type', 'status_kunjungan']) ?? ''
              );
              if (/baru|new|first/i.test(rawVisit)) kunjungan = 'Baru';
              else if (/kembali|repeat|lama|return/i.test(rawVisit)) kunjungan = 'Kembali';
            }

            const nestedCust = trx.customer && typeof trx.customer === 'object' ? trx.customer : null;
            const customerNama = decodeHtmlText(
              pickFirstRaw(trx, [
                'cust_nama',
                'customer_nama',
                'customer_name',
                'cust_name',
                'pelanggan_nama',
                'nama_pelanggan'
              ]) ??
                (typeof trx.customer === 'string' ? trx.customer : undefined) ??
                (nestedCust ? pickFirstRaw(nestedCust, ['nama', 'name', 'cust_nama']) : undefined) ??
                ''
            );
            const customerHp = String(
              pickFirstRaw(trx, [
                'cust_no_hp',
                'customer_telp',
                'customer_hp',
                'customer_no_hp',
                'cust_hp',
                'cust_telp',
                'no_hp'
              ]) ??
                (nestedCust ? pickFirstRaw(nestedCust, ['no_hp', 'telp', 'hp', 'phone']) : undefined) ??
                ''
            )
              .replace(/[^\d+]/g, '')
              .trim();
            const kasir = decodeHtmlText(
              pickFirstRaw(trx, ['pegawai_nama', 'kasir_nama', 'user_nama', 'kasir']) ?? ''
            );
            const pembayaran = decodeHtmlText(
              pickFirstRaw(trx, ['pembayaran_nama', 'jenis_pembayaran', 'payment_name', 'pembayaran']) ?? ''
            );
            const promoNama = decodeHtmlText(
              pickFirstRaw(trx, ['service_voc_name', 'service_voc_kode', 'promo_nama', 'nama_promo', 'voucher_nama']) ??
                ''
            );
            const voidDesc = decodeHtmlText(trx.void_desc || '');
            const waktu = String(
              trx.service_create && trx.service_jam
                ? `${trx.service_create} ${trx.service_jam}`
                : pickFirstRaw(trx, ['service_create', 'service_tgl', 'tanggal', 'created_at']) ?? ''
            ).trim();

            const trxKey = `${cleanBranchName.toLowerCase()}__${noInvoice.toLowerCase()}`;
            const prev = dayFullTrxMap.get(trxKey);
            if (!prev) {
              branchFullCount++;
              if (isVoid) branchVoidCount++;
            } else if (isVoid && prev.status !== 'void') {
              branchVoidCount++;
            }

            dayFullTrxMap.set(trxKey, {
              id: trxKey,
              no_invoice: noInvoice,
              tanggal: mmddyyyy,
              tanggalISO: yyyymmdd,
              waktu,
              cabang: cleanBranchName,
              status: isVoid ? 'void' : 'valid',
              void_desc: voidDesc,
              void_nominal: voidNominal,
              total_harga: totalHarga,
              charge_fee: chargeFee,
              total_potongan: totalPotongan,
              total_bayar: totalBayar,
              dp,
              tips,
              point_used: pointUsed,
              belum_bayar: belumBayar,
              pembayaran,
              cust_id: trx.cust_id ? String(trx.cust_id) : '',
              customer_nama: customerNama,
              customer_hp: customerHp,
              kunjungan,
              kasir,
              promo_nama: promoNama,
              items: mappedItems
            });
          };

          for (const trx of rawAllRows) {
            processTrxRow(trx, false);
          }

          // Jika query default tidak mengembalikan baris Void, tarik secara eksplisit filter Void dari Kluto
          if (branchVoidCount === 0) {
            const voidCandidates = trxVoidStatusVal
              ? [trxVoidStatusVal]
              : ['n', 'void'];
            for (const vVal of voidCandidates) {
              try {
                const voidUrl = `${baseUrl}/boss/pages/report/report-transaksi/data_table.php?mulai=${yyyymmdd}&akhir=${yyyymmdd}&${encodeURIComponent(
                  trxStatusParamName || 'status'
                )}=${encodeURIComponent(vVal)}&length=2147483647`;
                const voidResp = await fetch(voidUrl, {
                  headers: {
                    Cookie: cookieHeader,
                    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0.0.0 Safari/537.36'
                  }
                });
                const voidJson = await voidResp.json().catch(() => ({ data: [] }));
                const voidRows = Array.isArray(voidJson?.data) ? voidJson.data : [];
                // Pastikan endpoint benar-benar memfilter Void (bukan mengembalikan seluruh transaksi valid!)
                if (voidRows.length > 0 && voidRows.length < rawAllRows.length) {
                  for (const vTrx of voidRows) {
                    processTrxRow(vTrx, true);
                  }
                  break;
                } else if (voidRows.length > 0 && rawAllRows.length === 0) {
                  for (const vTrx of voidRows) {
                    if (detectIsVoid(vTrx, trxVoidStatusVal !== '')) {
                      processTrxRow(vTrx, true);
                    }
                  }
                  break;
                }
              } catch (_) {}
            }
          }
        } catch (fullErr) {
          log(`[${cleanBranchName} - ${ddmmyyyy}] Peringatan tarik full transaksi: ${fullErr.message}`);
        }
      }

      log(
        `[${cleanBranchName} - ${ddmmyyyy}] ${branchKomisiCount} komisi, ${branchProdCount} produk, ${branchFullCount} trx lengkap (${branchVoidCount} void).`
      );
    }

    const dayKomisiList = Array.from(aggregatedKomisiMap.values());
    const dayProdukList = Array.from(dayTransaksiProdMap.values());
    const dayFullList = Array.from(dayFullTrxMap.values());

    combinedImportKomisi.push(...dayKomisiList);
    combinedTransaksiProd.push(...dayProdukList);
    combinedFullTransactions.push(...dayFullList);

    const dayPayload = {
      tanggal: mmddyyyy,
      tanggalISO: yyyymmdd,
      tanggalDisplay: ddmmyyyy,
      importKomisi: dayKomisiList,
      transaksiProd: dayProdukList,
      fullTransactions: dayFullList
    };
    dayResults.push(dayPayload);

    if (options.onDayResult) {
      await options.onDayResult(dayPayload);
    }
  }

  // 5. Tarik Master Promo, Paket Layanan & Report Ulang Tahun Pelanggan aktif per cabang (1x di akhir sync)
  const promosMap = new Map();
  const packagesMap = new Map();
  const birthdaysMap = new Map();
  if (includeMarketing) {
    log('Membaca Master Data Promo, Paket Layanan & Report Ulang Tahun Pelanggan dari Kluto...');
    for (const branch of branchList) {
      try {
        await switchBranchSession(branch);
        const branchPromos = await fetchKlutoMarketingList({
          baseUrl,
          cookieHeader,
          pageUrl: marketingLinks.promoUrl,
          fallbackUrls: [
            `${baseUrl}/boss/index?page=promo`,
            `${baseUrl}/boss/index?page=master-promo`,
            `${baseUrl}/boss/index?page=marketing-promo`
          ],
          kind: 'promo',
          branchName: branch.cleanName
        });
        for (const p of branchPromos) promosMap.set(p.id, p);

        const branchPackages = await fetchKlutoMarketingList({
          baseUrl,
          cookieHeader,
          pageUrl: marketingLinks.paketUrl,
          fallbackUrls: [
            `${baseUrl}/boss/index?page=paket-layanan`,
            `${baseUrl}/boss/index?page=master-paket`,
            `${baseUrl}/boss/index?page=package`
          ],
          kind: 'paket',
          branchName: branch.cleanName
        });
        for (const pk of branchPackages) packagesMap.set(pk.id, pk);

        const branchBirthdays = await fetchKlutoBirthdays({
          baseUrl,
          cookieHeader,
          pageUrl: marketingLinks.birthdayUrl,
          fallbackUrls: [
            `${baseUrl}/boss/index?page=report-ulang-tahun`,
            `${baseUrl}/boss/index?page=report-birthday`,
            `${baseUrl}/boss/index?page=report-pelanggan-ulang-tahun`,
            `${baseUrl}/boss/index?page=ulang-tahun`
          ],
          branchName: branch.cleanName
        });
        for (const bd of branchBirthdays) birthdaysMap.set(bd.id, bd);
      } catch (mErr) {
        log(`[${branch.cleanName}] Peringatan baca Promo/Paket/Ultah: ${mErr.message}`);
      }
    }
    log(
      `Ditemukan ${promosMap.size} Promo, ${packagesMap.size} Paket Layanan, & ${birthdaysMap.size} Data Ulang Tahun Pelanggan.`
    );
  }

  const promos = Array.from(promosMap.values());
  const packages = Array.from(packagesMap.values());
  const birthdays = Array.from(birthdaysMap.values());

  log(
    `=== SELESAI TOTAL (${targetDates.length} Hari): ${combinedImportKomisi.length} Komisi, ${combinedTransaksiProd.length} Produk, ${combinedFullTransactions.length} Transaksi Lengkap ===`
  );

  return {
    status: 'sukses',
    tanggal: dayResults.length === 1 ? dayResults[0].tanggal : `${firstISO} s/d ${lastISO}`,
    tanggalISO: dayResults.length === 1 ? dayResults[0].tanggalISO : lastISO,
    startDate: firstISO,
    endDate: lastISO,
    totalDays: targetDates.length,
    importKomisi: combinedImportKomisi,
    transaksiProd: combinedTransaksiProd,
    fullTransactions: combinedFullTransactions,
    promos,
    packages,
    birthdays,
    dayResults,
    logs
  };
}

// Jika dijalankan langsung dari terminal VPS:
// 1 Tanggal: `node kluto-bot.mjs 2026-04-01`
// Rentang Tanggal: `node kluto-bot.mjs 2026-04-01 2026-04-27`
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const argStart = process.argv[2];
  const argEnd = process.argv[3] || argStart;
  const gasUrl =
    process.env.GAS_URL ||
    'https://script.google.com/macros/s/AKfycby7_TYAxQcEhY9qDb2MhtIWaigpzyG08FnYTuRvlzTLrn_H-2zNdDVqJljL403PxoBJOw/exec';

  runKlutoSync({
    startDateStr: argStart,
    endDateStr: argEnd
  })
    .then(async (result) => {
      if (gasUrl && (result.importKomisi.length > 0 || result.transaksiProd.length > 0)) {
        console.log(`Mengirim Batch hasil tarikan Kluto (${result.startDate} s/d ${result.endDate}) ke Google Sheets...`);
        const resp = await fetch(gasUrl, {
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
        console.log(`Respon Google Sheets (${result.startDate} s/d ${result.endDate}):`, await resp.text());
      }
      process.exit(0);
    })
    .catch((err) => {
      console.error('Gagal menjalankan Kluto Bot:', err);
      process.exit(1);
    });
}
