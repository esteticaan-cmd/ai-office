'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import type { Job } from '@ai-office/shared';

export default function JobPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);

  useEffect(() => {
    if (!getToken()) { router.replace('/signin'); return; }
    let cancelled = false;
    async function tick() {
      try {
        const j = await api<Job>(`/jobs/${params.id}`);
        if (cancelled) return;
        setJob(j);
        if (j.status === 'RENDERING' || j.status === 'QUEUED') {
          setTimeout(tick, 3000);
        }
      } catch {}
    }
    tick();
    return () => { cancelled = true; };
  }, [params.id, router]);

  if (!job) return <div className="p-8 text-slate-500">Загрузка…</div>;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <button onClick={() => router.back()} className="text-sm text-slate-500 mb-4">← Назад</button>
      <h1 className="text-2xl font-semibold">Рендер: {job.product?.title}</h1>
      <p className="text-slate-500 mt-1 text-sm">
        Статус: <b>{job.status}</b> · готово {job.doneCount} из {job.totalCount}
        {job.failedCount > 0 && <> · ошибок {job.failedCount}</>}
      </p>

      <ul className="grid gap-4 md:grid-cols-3 mt-8">
        {job.variants?.map(v => (
          <li key={v.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            {v.videoUrl ? (
              <video src={v.videoUrl} poster={v.thumbUrl ?? undefined} controls className="w-full aspect-[9/16] bg-black" />
            ) : (
              <div className="w-full aspect-[9/16] bg-slate-100 flex items-center justify-center text-slate-400 text-sm">
                {v.status === 'FAILED' ? `Ошибка: ${v.error ?? '—'}` : 'Рендерим…'}
              </div>
            )}
            <div className="p-3">
              <p className="text-xs uppercase tracking-wider text-slate-400">{v.script?.format}</p>
              <p className="text-sm font-medium mt-1 line-clamp-2">{v.script?.hook}</p>
              <p className="text-xs text-slate-400 mt-1">{v.status}{v.provider ? ` · ${v.provider}` : ''}</p>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
