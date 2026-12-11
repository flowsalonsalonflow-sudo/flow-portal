
export type Division = 'Stylist' | 'Therapist' | 'Training' | 'Kasir' | 'PKL' | 'Manager';

export interface User {
  id_pegawai?: string;
  id_pos?: string;
  nama: string;
  email: string;
  jabatan: string;
  jamKhusus?: string;
  ttl?: string;
  alamat?: string;
  wa?: string;
  fotoKTP?: string;
  kNama?: string;
  kHub?: string;
  kWa?: string;
  joinDate?: string;
  join_date?: string;
  Join_Date?: string;
  masuk_tgl?: string;
  Masuk_Tgl?: string;
  timestamp?: string;
  Timestamp?: string;
  keluar_tgl?: string;
  Keluar_Tgl?: string;
  status?: string;
  Status?: string;
  is_inactive?: boolean;
  tipe_gaji?: 'Reguler' | 'Flat' | 'Harian' | string;
  Tipe_Gaji?: string;
  cabang?: string;
}

export type TipeGaji = 'Reguler' | 'Flat' | 'Harian';

export const normalizeTipeGaji = (val: any): TipeGaji => {
  const s = String(val ?? '').toLowerCase().trim();
  if (s === 'flat' || s === 'bulanan' || s === 'bulanan flat' || s === 'bulanan_flat' || s === 'tetap') {
    return 'Flat';
  }
  if (s === 'harian' || s === 'daily' || s === 'harian manual' || s === 'harian_manual') {
    return 'Harian';
  }
  return 'Reguler';
};

export const isStatusInactive = (statusVal: any): boolean => {
  const s = String(statusVal ?? '').toLowerCase().trim();
  return (
    s === 'tidak aktif' ||
    s === 'non-aktif' ||
    s === 'nonaktif' ||
    s === 'non aktif' ||
    s === 'inactive' ||
    s === 'resign' ||
    s === 'keluar' ||
    s === 'false' ||
    s === '0'
  );
};

export interface Task {
  jenis: 'Harian' | 'Mingguan' | 'Bulanan';
  tugas: string;
  jabatan: string;
}

export interface SOPItem {
  id: string;
  title: string;
  category: string;
  steps: string[];
  tips: string;
}

export interface MateriItem {
  judul: string;
  sub_judul: string;
  bab: string;
  isi: string;
}

export const parseUserRoles = (user?: User | null): string[] => {
  if (!user || !user.jabatan) return [];
  return String(user.jabatan)
    .split(',')
    .map((r) => r.trim().toLowerCase().replace(/\s+/g, '-'))
    .filter(Boolean);
};

export const isOwner = (user?: User | null): boolean => {
  const roles = parseUserRoles(user);
  return roles.includes('owner');
};

export const canAccessRadar = (user?: User | null): boolean => {
  return isOwner(user);
};

export const canAccessHRHub = (user?: User | null): boolean => {
  const roles = parseUserRoles(user);
  return roles.includes('hr-hub') || roles.includes('owner');
};

