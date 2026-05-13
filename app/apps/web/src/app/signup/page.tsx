'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '@/lib/api';
import type { AuthResponse, Marketplace } from '@ai-office/shared';

export default function SignUpPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: '',
    password: '',
    brandName: '',
    marketplace: 'WB' as Marketplace,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { accessToken } = await api<AuthResponse>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      setToken(accessToken);
      router.push('/dashboard');
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-slate-200 p-6 space-y-4">
        <h1 className="text-xl font-semibold">Создать бренд</h1>
        <Field label="Email">
          <input required type="email" className="input"
            value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        </Field>
        <Field label="Пароль (≥ 8 символов)">
          <input required minLength={8} type="password" className="input"
            value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
        </Field>
        <Field label="Название бренда">
          <input required type="text" className="input"
            value={form.brandName} onChange={e => setForm({ ...form, brandName: e.target.value })} />
        </Field>
        <Field label="Маркетплейс">
          <select className="input" value={form.marketplace}
            onChange={e => setForm({ ...form, marketplace: e.target.value as Marketplace })}>
            <option value="WB">Wildberries</option>
            <option value="OZON">Ozon</option>
            <option value="YANDEX">Яндекс Маркет</option>
            <option value="OTHER">Другое</option>
          </select>
        </Field>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="btn-primary w-full">
          {busy ? 'Создаём…' : 'Создать бренд'}
        </button>
      </form>
      <style jsx global>{`
        .input { @apply w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-accent/40; }
        .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50; }
      `}</style>
    </main>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm text-slate-700">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
