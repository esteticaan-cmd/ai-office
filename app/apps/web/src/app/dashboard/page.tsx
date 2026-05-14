'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, getToken, setToken } from '@/lib/api';
import type { Brand, Product } from '@ai-office/shared';

type ProductRow = Product & {
  assets: Array<{ id: string; kind: string; url: string }>;
  _count: { scripts: number; jobs: number };
};

export default function Dashboard() {
  const router = useRouter();
  const [brand, setBrand] = useState<Brand | null>(null);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!getToken()) {
      router.replace('/signin');
      return;
    }
    (async () => {
      try {
        const [b, p] = await Promise.all([
          api<Brand>('/brands/me'),
          api<ProductRow[]>('/products'),
        ]);
        setBrand(b);
        setProducts(p);
      } catch {
        setToken(null);
        router.replace('/signin');
      } finally {
        setLoading(false);
      }
    })();
  }, [router]);

  if (loading) return <Center>Загрузка…</Center>;

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-8">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Бренд</p>
          <h1 className="text-2xl font-semibold">{brand?.name}</h1>
          <p className="text-sm text-slate-500">Маркетплейс: {brand?.marketplace}</p>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/personas" className="text-sm font-medium text-brand-accent hover:underline">AI-актёры</Link>
          <button onClick={() => { setToken(null); router.push('/'); }} className="text-sm text-slate-500 hover:text-slate-800">Выйти</button>
        </div>
      </header>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Товары</h2>
          <button onClick={() => setShowForm(s => !s)} className="rounded-md bg-brand-accent text-white px-4 py-2 text-sm font-medium hover:opacity-90">
            {showForm ? 'Отмена' : '+ Добавить товар'}
          </button>
        </div>

        {showForm && (
          <NewProductForm onCreated={p => { setProducts(prev => [{ ...p, assets: [], _count: { scripts: 0, jobs: 0 } } as ProductRow, ...prev]); setShowForm(false); }} />
        )}

        {products.length === 0 ? (
          <p className="text-slate-500">Пока ни одного товара. Добавь первый — и сразу сгенерируем 12 UGC-сценариев.</p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {products.map(p => (
              <li key={p.id} className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow transition">
                <Link href={`/products/${p.id}`} className="block">
                  <p className="font-medium">{p.title}</p>
                  <p className="text-sm text-slate-500 line-clamp-2 mt-1">{p.description}</p>
                  <p className="text-xs text-slate-400 mt-2">Сценариев: {p._count.scripts} · Задач: {p._count.jobs}</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function NewProductForm({ onCreated }: { onCreated: (p: Product) => void }) {
  const [form, setForm] = useState({ title: '', description: '', category: '', priceRub: '', audience: '', keyBenefits: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const product = await api<Product>('/products', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          priceRub: form.priceRub ? Number(form.priceRub) : undefined,
        }),
      });
      onCreated(product);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="bg-white border border-slate-200 rounded-lg p-4 space-y-3 mb-6">
      <input required placeholder="Название товара" className="input"
        value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
      <textarea required placeholder="Описание для целевой аудитории" rows={3} className="input"
        value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <input placeholder="Категория" className="input"
          value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} />
        <input placeholder="Цена, ₽" type="number" className="input"
          value={form.priceRub} onChange={e => setForm({ ...form, priceRub: e.target.value })} />
      </div>
      <input placeholder="Целевая аудитория (опционально)" className="input"
        value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })} />
      <textarea placeholder="Ключевые преимущества — через запятую" rows={2} className="input"
        value={form.keyBenefits} onChange={e => setForm({ ...form, keyBenefits: e.target.value })} />
      {err && <p className="text-sm text-red-600">{err}</p>}
      <button disabled={busy} className="btn-primary">{busy ? 'Сохраняю…' : 'Создать товар'}</button>
      <style jsx global>{`
        .input { @apply w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-accent/40; }
        .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50; }
      `}</style>
    </form>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen flex items-center justify-center text-slate-500">{children}</div>;
}
