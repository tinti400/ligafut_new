'use client'

// Carta colecionável do técnico (Liga das Ligas): azul-marinho, dourado e
// verde neon. Faixa bronze/prata/ouro/lenda pelo overall.
import { faixaOverall, nomeBaseLdl, type LdlTecnico } from '@/utils/ligaDasLigas'

export default function CartaTecnico({
  tecnico,
  temporadaNumero,
  grande = false,
}: {
  tecnico: LdlTecnico
  temporadaNumero?: number
  grande?: boolean
}) {
  const faixa = faixaOverall(tecnico.overall)
  return (
    <div
      className="relative overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#0a2242] via-[#071a30] to-[#030812] text-center text-white shadow-[0_30px_80px_-30px_rgba(250,204,21,0.45)] ring-2"
      style={{ ['--tw-ring-color' as string]: faixa.cor }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        aria-hidden
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 85% 0%, rgba(250,204,21,0.28), transparent 65%), radial-gradient(ellipse 70% 45% at 0% 100%, rgba(34,255,136,0.20), transparent 65%)',
        }}
      />
      <div className={`relative ${grande ? 'px-6 py-8' : 'px-4 py-5'}`}>
        <span className="inline-block rounded-full bg-[#22ff88] px-4 py-1 text-[11px] font-black uppercase tracking-[0.2em] text-[#04140a]">
          Liga das Ligas{temporadaNumero ? ` · Temporada ${temporadaNumero}` : ''}
        </span>

        <p
          className={`font-black italic leading-none tracking-tight drop-shadow-[0_10px_30px_rgba(0,0,0,0.8)] ${grande ? 'mt-4 text-[7.5rem]' : 'mt-2 text-7xl'}`}
          style={{ color: faixa.cor }}
        >
          {tecnico.overall}
        </p>
        <p className="text-[11px] font-black uppercase tracking-[0.32em] text-white/70">
          Overall · {faixa.nome}
        </p>

        <h2 className={`mt-3 truncate font-black uppercase italic leading-none ${grande ? 'text-4xl' : 'text-2xl'}`}>
          {tecnico.tecnico}
        </h2>
        <p className="mt-1.5 truncate text-sm font-bold text-yellow-200/90">
          {[tecnico.clube, tecnico.liga].filter(Boolean).join(' · ') || 'Técnico ProLiga FC'}
          {tecnico.base ? ` · ${nomeBaseLdl(tecnico.base)}` : ''}
        </p>

        <p className={`mt-4 font-black uppercase italic ${grande ? 'text-3xl' : 'text-xl'} text-[#22ff88]`}>
          {tecnico.posicao ? `#${tecnico.posicao} do Brasil` : 'Em busca do topo'}
        </p>
        <p className="text-sm font-bold text-white/80">{tecnico.pontos} pontos na temporada</p>

        <div className="mx-auto mt-5 grid max-w-sm grid-cols-4 gap-2">
          {[
            ['Jogos', tecnico.jogos],
            ['Vitórias', tecnico.vitorias],
            ['Gols', tecnico.gols],
            ['Títulos', tecnico.titulos],
          ].map(([rotulo, valor]) => (
            <div key={rotulo as string} className="rounded-2xl bg-black/35 px-1 py-2.5 ring-1 ring-white/10">
              <p className="text-xl font-black leading-none" style={{ color: faixa.cor }}>
                {valor}
              </p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/55">{rotulo}</p>
            </div>
          ))}
        </div>

        {tecnico.forma?.length > 0 && (
          <div className="mt-4 flex items-center justify-center gap-1.5" aria-label="Forma recente">
            <span className="mr-1 text-[10px] font-black uppercase tracking-[0.25em] text-white/50">Forma</span>
            {tecnico.forma.slice(0, 5).map((r, i) => (
              <span
                key={i}
                className={`grid h-7 w-7 place-items-center rounded-full text-xs font-black ${
                  r === 'V'
                    ? 'bg-[#22ff88] text-[#04140a]'
                    : r === 'E'
                      ? 'bg-yellow-300 text-black'
                      : 'bg-red-500/85 text-white'
                }`}
              >
                {r}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
