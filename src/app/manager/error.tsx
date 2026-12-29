'use client'

// Rede de segurança do Manager: se algo quebrar no cliente, mostra
// tela amigável com recarregar em vez da tela preta de exceção.
export default function ManagerError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#04140d] px-4 text-white">
      <div className="w-full max-w-md rounded-[1.75rem] bg-black/50 p-6 text-center ring-1 ring-emerald-300/35">
        <p className="text-4xl">⚽</p>
        <h1 className="mt-3 text-2xl font-black italic">Ops, o Manager tropeçou</h1>
        <p className="mt-2 text-sm font-bold leading-relaxed text-white/65">
          Algo quebrou ao carregar a tela — tua liga e teu clube estão salvos.
          Recarrega que volta ao normal.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-5 rounded-full bg-emerald-400 px-8 py-3.5 text-lg font-black text-black transition hover:bg-emerald-300"
        >
          🔄 Recarregar o Manager
        </button>
        <button
          onClick={reset}
          className="mt-3 block w-full text-sm font-bold text-white/55 underline"
        >
          Tentar de novo sem recarregar
        </button>
      </div>
    </main>
  )
}
