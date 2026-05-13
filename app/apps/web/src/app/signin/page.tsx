'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, setToken } from '@/lib/api';
import type { AuthResponse } from '@ai-office/shared';

export default function SignInPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const { accessToken } = await api<AuthResponse>('/auth/signin', {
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
        <h1 className="text-xl font-semibold">Вход</h1>
        <input required type="email" placeholder="Email" className="input"
          value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <input required type="password" placeholder="Пароль" className="input"
          value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="btn-primary w-full">
          {busy ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <style jsx global>{`
        .input { @apply w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-accent/40; }
        .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50; }
      `}</style>
    </main>
  );
}
