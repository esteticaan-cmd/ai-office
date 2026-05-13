import Link from 'next/link';

export default function Landing() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 py-16">
      <div className="max-w-3xl text-center">
        <p className="uppercase tracking-widest text-xs text-slate-500 mb-4">AI-Office · UGC-фабрика</p>
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          Из одного фото товара — сотни UGC-роликов для WB и Ozon
        </h1>
        <p className="mt-6 text-lg text-slate-600">
          Сценарии с вирусными хуками, продукт в кадре, разные форматы и актёры.
          Гибрид open-source и Kling/Veo — себестоимость в 10× ниже Arcads.
        </p>
        <div className="mt-10 flex justify-center gap-3">
          <Link
            href="/signup"
            className="rounded-md bg-brand-accent px-5 py-3 text-white font-medium hover:opacity-90"
          >
            Создать бренд
          </Link>
          <Link
            href="/signin"
            className="rounded-md border border-slate-300 px-5 py-3 font-medium hover:bg-slate-100"
          >
            Войти
          </Link>
        </div>
      </div>
    </main>
  );
}
