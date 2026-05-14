'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { PersonaModel, TrainingMethod } from '@ai-office/shared';

export default function NewPersonaPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    bio: '',
    gender: 'female',
    ageRange: '25-30',
    style: '',
    trainingMethod: 'FLUX_LORA_LOCAL' as TrainingMethod,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const p = await api<PersonaModel>('/personas', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      router.push(`/personas/${p.id}`);
    } catch (e: any) { setErr(e.message); }
    finally { setBusy(false); }
  }

  return (
    <main className="max-w-xl mx-auto px-6 py-10">
      <button onClick={() => router.back()} className="text-sm text-slate-500 mb-4">← Назад</button>
      <h1 className="text-2xl font-semibold">Новый AI-актёр</h1>
      <p className="text-slate-500 text-sm mt-1">
        Назови и опиши персонажа. На следующем шаге зальёшь 15–30 фото и запустишь тренировку LoRA.
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4 bg-white border border-slate-200 rounded-lg p-5">
        <Field label="Имя персонажа">
          <input required className="input" placeholder="Маша 25"
            value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Описание / лор">
          <textarea rows={3} className="input"
            placeholder="дружелюбная мама из Москвы, мягкий голос, любит делиться лайфхаками"
            value={form.bio} onChange={e => setForm({ ...form, bio: e.target.value })} />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Пол">
            <select className="input" value={form.gender} onChange={e => setForm({ ...form, gender: e.target.value })}>
              <option value="female">Ж</option>
              <option value="male">М</option>
              <option value="other">Другое</option>
            </select>
          </Field>
          <Field label="Возраст">
            <input className="input" value={form.ageRange} onChange={e => setForm({ ...form, ageRange: e.target.value })} />
          </Field>
          <Field label="Стиль">
            <input className="input" placeholder="casual mom" value={form.style} onChange={e => setForm({ ...form, style: e.target.value })} />
          </Field>
        </div>
        <Field label="Метод тренировки">
          <select className="input" value={form.trainingMethod} onChange={e => setForm({ ...form, trainingMethod: e.target.value as TrainingMethod })}>
            <option value="FLUX_LORA_LOCAL">Flux LoRA — локально (свой GPU)</option>
            <option value="FLUX_LORA_FAL">Flux LoRA — облако (fal.ai)</option>
            <option value="PULID_REFERENCE">PuLID — без тренировки (по фото)</option>
            <option value="HIGGSFIELD_SOUL_ID">Higgsfield Soul ID</option>
          </select>
        </Field>
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="btn-primary">{busy ? 'Создаю…' : 'Создать и перейти к фото'}</button>
        <style jsx global>{`
          .input { @apply w-full rounded-md border border-slate-300 px-3 py-2 outline-none focus:ring-2 focus:ring-brand-accent/40; }
          .btn-primary { @apply rounded-md bg-brand-accent text-white py-2 px-4 font-medium hover:opacity-90 disabled:opacity-50; }
        `}</style>
      </form>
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
