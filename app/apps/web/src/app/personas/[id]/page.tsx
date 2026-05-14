'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import type { PersonaModel } from '@ai-office/shared';

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Черновик · нужно ≥12 фото для тренировки',
  TRAINING: 'Тренируется… (15–30 мин на 4090)',
  READY: 'Готова — можно использовать в роликах',
  FAILED: 'Ошибка тренировки',
};

const MIN_FOR_TRAINING = 12;

export default function PersonaDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [persona, setPersona] = useState<PersonaModel | null>(null);
  const [urls, setUrls] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function reload() {
    const p = await api<PersonaModel>(`/personas/${params.id}`);
    setPersona(p);
  }

  useEffect(() => {
    if (!getToken()) { router.replace('/signin'); return; }
    reload();
    const poll = setInterval(() => {
      if (persona?.status === 'TRAINING') reload();
    }, 5000);
    return () => clearInterval(poll);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function addUrls() {
    const urlList = urls.split('\n').map(s => s.trim()).filter(Boolean);
    if (urlList.length === 0) return;
    setBusy(true); setErr(null);
    try {
      await api(`/personas/${params.id}/images`, {
        method: 'POST',
        body: JSON.stringify({
          images: urlList.map(url => ({ url, role: 'TRAINING' })),
        }),
      });
      setUrls('');
      await reload();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  async function startTraining() {
    setBusy(true); setErr(null);
    try {
      await api(`/personas/${params.id}/train`, { method: 'POST' });
      await reload();
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  if (!persona) return <div className="p-8 text-slate-500">Загрузка…</div>;

  const trainingImages = persona.images?.filter(i => i.role === 'TRAINING') ?? [];
  const canTrain = persona.status !== 'TRAINING' && trainingImages.length >= MIN_FOR_TRAINING;

  return (
    <main className="max-w-4xl mx-auto px-6 py-10">
      <button onClick={() => router.push('/personas')} className="text-sm text-slate-500 mb-4">← К актёрам</button>

      <header className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold">{persona.name}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {persona.ageRange} · {persona.gender} · {persona.style || '—'}
          </p>
          {persona.bio && <p className="text-slate-600 mt-2 max-w-2xl">{persona.bio}</p>}
          <p className="text-xs text-slate-400 mt-3">
            Триггер-слово в промптах: <code className="bg-slate-100 px-1.5 py-0.5 rounded">{persona.triggerWord}</code>
            {persona.loraUrl && <> · LoRA: <span className="text-emerald-600">готова</span></>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium">{STATUS_LABEL[persona.status]}</p>
          {persona.error && <p className="text-xs text-red-600 mt-1 max-w-xs">{persona.error}</p>}
        </div>
      </header>

      <section className="mt-10">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold">Фото для тренировки ({trainingImages.length} / минимум {MIN_FOR_TRAINING})</h2>
          <button onClick={startTraining} disabled={!canTrain || busy} className="btn-primary">
            {persona.status === 'TRAINING' ? 'Тренируется…' : 'Запустить тренировку LoRA'}
          </button>
        </div>

        <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
          {trainingImages.map(img => (
            <div key={img.id} className="aspect-square bg-slate-100 rounded overflow-hidden">
              <img src={img.url} alt="" className="w-full h-full object-cover" />
            </div>
          ))}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-sm text-slate-600 mb-2">
            Вставь 15–30 URL фотографий персонажа (по одной на строку). Лучше разные ракурсы, освещение, выражение лица. На MVP — публичные URL, далее подключим загрузку с диска.
          </p>
          <textarea
            rows={5}
            value={urls}
            onChange={e => setUrls(e.target.value)}
            className="input font-mono text-xs"
            placeholder="https://…/photo1.jpg&#10;https://…/photo2.jpg"
          />
          {err && <p className="text-sm text-red-600 mt-2">{err}</p>}
          <div className="mt-3">
            <button onClick={addUrls} disabled={busy} className="btn-outline">Добавить фото</button>
          </div>
        </div>
      </section>

      <style jsx global>{`
        .input { @apply w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-accent/40; }
        .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50 text-sm; }
        .btn-outline { @apply rounded-md border border-slate-300 py-2 px-4 font-medium hover:bg-slate-50 disabled:opacity-40 text-sm; }
      `}</style>
    </main>
  );
}
