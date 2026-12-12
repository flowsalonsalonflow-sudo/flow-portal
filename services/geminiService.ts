export async function askAI(query: string, context: any[], type: 'SOP' | 'Tips'): Promise<string> {
  const trimmedQuery = String(query || '').trim();
  if (!trimmedQuery) {
    return 'Silakan tulis pertanyaan terlebih dahulu.';
  }

  const simplifiedContext = (Array.isArray(context) ? context : []).slice(0, 60).map((item) => {
    if (type === 'SOP') {
      return { judul: item.title, kategori: item.category, langkah: item.steps, tips: item.tips };
    }
    return { judul: item.judul, kategori: item.kategori, isi: item.isi };
  });

  const isVpsHost = typeof window !== 'undefined' && window.location.hostname === 'app.flowsalon.id';
  const endpoint = isVpsHost ? '/absen/api/ai/ask' : '/api/ai/ask';

  try {
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: trimmedQuery,
        type,
        context: simplifiedContext
      })
    });

    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || data.status === 'error') {
      return data?.message || 'Asisten AI belum merespon saat ini. Silakan coba lagi sebentar.';
    }
    return data.answer || 'Tidak ada respon dari AI.';
  } catch (error: any) {
    return 'Gagal terhubung ke server AI. Pastikan koneksi internet stabil lalu coba lagi.';
  }
}

export async function searchSOP(query: string, sopContext: any[]) {
  return askAI(query, sopContext, 'SOP');
}
