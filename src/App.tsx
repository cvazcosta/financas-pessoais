export function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-indigo-600" />
            <h1 className="text-lg font-semibold tracking-tight">
              Finanças &amp; Mordomia
            </h1>
          </div>
          <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-600 tabular-nums">
            schema v1 · local-first
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Estrutura inicial pronta
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Base React + TypeScript + Tailwind CSS configurada com modelos de
            domínio para contas, extrato, regime de caixa e mordomia cristã.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Dinheiro efetivo
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                R$ 0,00
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Balanço do mês
              </p>
              <p className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                R$ 0,00
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Restituição de dízimo
              </p>
              <p className="mt-1 text-xl font-semibold text-indigo-600 tabular-nums">
                R$ 0,00
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App
