'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api, getToken } from '@/lib/api';
import type { Product, Script, Job, PersonaModel } from '@ai-office/shared';

type ProductDetail = Product & { assets: any[]; scripts: Script[] };

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [personas, setPersonas] = useState<PersonaModel[]>([]);
  const [selectedPersona, setSelectedPersona] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [selectedScripts, setSelectedScripts] = useState<Set<string>>(new Set());
  const [err, setErr] = useState<string | null>(null);
  const [latestJob, setLatestJob] = useState<Job | null>(null);

  useEffect(() => {
    if (!getToken()) { router.replace('/signin'); return; }
    (async () => {
      const [p, ps] = await Promise.all([
        api<ProductDetail>(`/products/${params.id}`),
        api<PersonaModel[]>('/personas'),
      ]);
      setProduct(p);
      setPersonas(ps);
    })();
  }, [params.id, router]);

  async function generate() {
    setBusy(true); setErr(null);
    try {
      const scripts = await api<Script[]>(`/products/${params.id}/scripts/generate`, {
        method: 'POST',
        body: JSON.stringify({ count: 12, personaModelId: selectedPersona || undefined }),
      });
      setProduct(prev => prev ? { ...prev, scripts: [...scripts, ...prev.scripts] } : prev);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  function toggle(id: string) {
    setSelectedScripts(s => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function startRender() {
    if (selectedScripts.size === 0) return;
    setBusy(true); setErr(null);
    try {
      const job = await api<Job>('/jobs', {
        method: 'POST',
        body: JSON.stringify({
          productId: params.id,
          personaModelId: selectedPersona || undefined,
          scriptIds: Array.from(selectedScripts),
        }),
      });
      setLatestJob(job);
      setSelectedScripts(new Set());
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  if (!product) return <div className="p-8 text-slate-500">Загрузка…</div>;

  return (
    <main className="max-w-5xl mx-auto px-6 py-10">
      <button onClick={() => router.push('/dashboard')} className="text-sm text-slate-500 mb-4">← К товарам</button>
      <h1 className="text-2xl font-semibold">{product.title}</h1>
      <p className="text-slate-600 mt-2">{product.description}</p>

      <section className="mt-8">
        <div className="bg-white border border-slate-200 rounded-lg p-4 mb-4">
          <label className="block text-sm font-medium text-slate-700 mb-2">AI-актёр (одно лицо во всех роликах)</label>
          <select
            value={selectedPersona}
            onChange={e => setSelectedPersona(e.target.value)}
            className="input"
          >
            <option value="">— без персоны (только товар) —</option>
            {personas.map(p => (
              <option key={p.id} value={p.id} disabled={p.status !== 'READY'}>
                {p.name} {p.status !== 'READY' ? `(${p.status})` : '✓'}
              </option>
            ))}
          </select>
          {personas.length === 0 && (
            <p className="text-xs text-slate-500 mt-2">
              Создай актёра в <a href="/personas" className="text-brand-accent hover:underline">разделе AI-актёров</a> — и его лицо будет в каждом ролике.
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Сценарии ({product.scripts.length})</h2>
          <div className="flex gap-2">
            <button onClick={generate} disabled={busy} className="btn-primary">
              {busy ? '…' : 'Сгенерировать 12 сценариев'}
            </button>
            <button onClick={startRender} disabled={busy || selectedScripts.size === 0} className="btn-outline">
              Рендерить {selectedScripts.size > 0 ? `(${selectedScripts.size})` : ''}
            </button>
          </div>
        </div>

        {err && <p className="text-sm text-red-600 mt-2">{err}</p>}

        {product.scripts.length === 0 ? (
          <p className="text-slate-500 mt-6">Сценариев пока нет. Жми «Сгенерировать».</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2 mt-4">
            {product.scripts.map(s => (
              <li
                key={s.id}
                onClick={() => toggle(s.id)}
                className={`bg-white border rounded-lg p-4 cursor-pointer transition ${
                  selectedScripts.has(s.id) ? 'border-brand-accent ring-2 ring-brand-accent/30' : 'border-slate-200 hover:shadow-sm'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs uppercase tracking-wider text-slate-500">{s.format}</span>
                  <span className="text-xs text-slate-400">{s.duration}s</span>
                </div>
                <p className="font-medium leading-snug">{s.hook}</p>
                <p className="text-sm text-slate-600 mt-2 whitespace-pre-line">{s.body}</p>
                {s.cta && <p className="text-sm text-slate-500 mt-2 italic">→ {s.cta}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      {latestJob && (
        <section className="mt-10 bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-sm text-slate-600">Запущен рендер. Задача <code>{latestJob.id}</code>, варианты: {latestJob.totalCount}.</p>
          <button onClick={() => router.push(`/jobs/${latestJob.id}`)} className="mt-2 text-brand-accent text-sm font-medium">Открыть статус →</button>
        </section>
      )}

      <style jsx global>{`
        .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50 text-sm; }
        .btn-outline { @apply rounded-md border border-slate-300 py-2 px-4 font-medium hover:bg-slate-50 disabled:opacity-40 text-sm; }
      `}</style>
    </main>
  );
}
