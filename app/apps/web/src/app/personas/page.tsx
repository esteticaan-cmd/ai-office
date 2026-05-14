'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import type { PersonaModel } from '@ai-office/shared';

type Row = PersonaModel & {
  images: { id: string; url: string }[];
  _count: { images: number; scripts: number; jobs: number };
};

const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Черновик',
  TRAINING: 'Тренируется…',
  READY: 'Готова',
  FAILED: 'Ошибка',
};

const STATUS_TONE: Record<string, string> = {
  DRAFT: 'bg-slate-100 text-slate-600',
  TRAINING: 'bg-amber-100 text-amber-700',
  READY: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
};

export default function PersonasPage() {
  const router = useRouter();
  const [items, setItems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) { router.replace('/signin'); return; }
    api<Row[]>('/personas').then(setItems).finally(() => setLoading(false));
  }, [router]);

  if (loading) return <div className="p-8 text-slate-500">Загрузка…</div>;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <button onClick={() => router.push('/dashboard')} className="text-sm text-slate-500 mb-4">← На главную</button>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold">AI-актёры бренда</h1>
          <p className="text-slate-500 text-sm mt-1">
            Каждый актёр — постоянный персонаж: одно лицо во всех роликах. Обучается один раз по 15–30 фото.
          </p>
        </div>
        <Link href="/personas/new" className="rounded-md bg-brand-accent text-white px-4 py-2 text-sm font-medium hover:opacity-90">
          + Создать актёра
        </Link>
      </header>

      {items.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-lg p-8 text-center text-slate-500">
          Актёров пока нет. Создай первого — это даст постоянное лицо для всех будущих роликов.
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {items.map(p => (
            <li key={p.id} className="bg-white border border-slate-200 rounded-lg p-4 hover:shadow-sm transition">
              <Link href={`/personas/${p.id}`} className="block">
                <div className="flex gap-3 items-start">
                  {p.images[0] ? (
                    <img src={p.images[0].url} alt="" className="w-16 h-16 rounded-md object-cover bg-slate-100" />
                  ) : (
                    <div className="w-16 h-16 rounded-md bg-slate-100" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium truncate">{p.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${STATUS_TONE[p.status]}`}>
                        {STATUS_LABEL[p.status]}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {p.ageRange || '—'} · {p.gender || '—'} · {p.style || '—'}
                    </p>
                    <p className="text-xs text-slate-400 mt-2">
                      Фото: {p._count.images} · Сценариев: {p._count.scripts} · Видео: {p._count.jobs}
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
