import { useEffect, useState } from 'react';
import { CheckCircle2, Moon, Sun } from 'lucide-react';

export default function App() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex items-center justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>SELARAS Siap Dibangun</span>
          </div>

          <button
            type="button"
            onClick={() => setDark((prev) => !prev)}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700"
            aria-label={dark ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          SELARAS — AXIS 2026
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Fondasi React 19, Vite 8, Tailwind CSS v4 (IMK Teal + Slate), dan ikon
          Lucide berhasil berjalan. Tekan tombol bulan/matahari atau gunakan tombol{' '}
          <kbd className="rounded border border-slate-300 px-1.5 py-0.5 text-xs dark:border-slate-600">
            Tab
          </kbd>{' '}
          untuk menguji fokus keyboard.
        </p>
      </section>
    </main>
  );
}