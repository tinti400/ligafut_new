'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabaseLiga'
import { getLigaAtivaId } from '@/utils/ligaAtiva'
import { ROUBO, ROUBO_CONFIG_ID, embaralharOrdemRoubo } from '@/utils/rouboRegras'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
)

export default function EventoRouboAdminPage() {
  // Defaults das regras (3/3/3) — antes a tela abria 5/5 contra o regulamento.
  const [limiteBloqueios, setLimiteBloqueios] = useState<number>(ROUBO.bloqueiosPadrao)
  const [limitePerda, setLimitePerda] = useState<number>(ROUBO.limitePerdaPadrao)
  const [limiteRoubo, setLimiteRoubo] = useState<number>(ROUBO.limiteRoubosPorTimePadrao)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)

  const idEvento = ROUBO_CONFIG_ID

  useEffect(() => {
    carregarConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function carregarConfig() {
    const { data } = await supabase
      .from('configuracoes')
      .select('*')
      .eq('id', idEvento)
      .maybeSingle()

    if (data) {
      setLimiteBloqueios(data.limite_bloqueios ?? ROUBO.bloqueiosPadrao)
      setLimitePerda(data.limite_perda ?? ROUBO.limitePerdaPadrao)
      // Efetivo é limite_roubos_por_time; limite_roubo é o legado sincronizado.
      setLimiteRoubo(data.limite_roubos_por_time ?? data.limite_roubo ?? ROUBO.limiteRoubosPorTimePadrao)
    }
    setLoading(false)
  }

  async function iniciarEvento() {
    const ligaId = getLigaAtivaId()
    if (!ligaId) {
      alert('❌ Liga ativa não identificada. Entre pela sua liga em Minhas Ligas e tente de novo.')
      return
    }
    const limites = [limiteBloqueios, limitePerda, limiteRoubo]
    if (limites.some((v) => !Number.isInteger(v) || v < 1)) {
      alert('❌ Limites precisam ser números inteiros a partir de 1.')
      return
    }

    setSalvando(true)
    try {
      const { data: times, error: errTimes } = await supabase
        .from('times')
        .select('id, nome')
      if (errTimes || !times?.length) {
        alert('❌ Não foi possível carregar os clubes desta liga.')
        return
      }

      // Sorteio puro de todos os clubes (antes o Palmeiras era sempre o
      // primeiro) e evento novo avança o número (persistentes vencem).
      const { data: cfgAtual } = await supabase
        .from('configuracoes')
        .select('roubo_evento_num, bloqueios_persistentes')
        .eq('id', idEvento)
        .maybeSingle()
      const novaOrdem = embaralharOrdemRoubo(times.map((t) => t.id))

      // Upsert: liga nova sem linha de estado não pode "iniciar" no vazio.
      // Confirma a linha gravada antes de anunciar sucesso.
      const { data: gravado, error } = await supabase
        .from('configuracoes')
        .upsert(
          {
            id: idEvento,
            liga_id: ligaId,
            ativo: true,
            fase: 'bloqueio',
            ordem: novaOrdem,
            vez: '0',
            roubos: {},
            bloqueios: {},
            ultimos_bloqueios: {},
            ja_perderam: {},
            concluidos: [],
            inicio: new Date().toISOString(),
            roubo_evento_num: Number(cfgAtual?.roubo_evento_num || 0) + 1,
            bloqueios_persistentes: cfgAtual?.bloqueios_persistentes || {},
            pausado: false,
            pausado_em: null,
            pausa_acumulada: 0,
            vez_started_at: null,
            limite_bloqueios: limiteBloqueios,
            limite_perda: limitePerda,
            // Grava os dois campos iguais: o efetivo e o legado.
            limite_roubo: limiteRoubo,
            limite_roubos_por_time: limiteRoubo,
          },
          { onConflict: 'id,liga_id' }
        )
        .select('id, fase, ativo')

      if (error || !gravado?.length) {
        alert(`❌ Não foi possível iniciar o evento${error ? `: ${error.message}` : ''}. Nada foi alterado.`)
        return
      }

      alert('✅ Evento iniciado: fase de bloqueio aberta. Quando os clubes protegerem, sorteie a ordem na tela de ação (as proteções são mantidas).')
      window.location.reload()
    } finally {
      setSalvando(false)
    }
  }

  return (
    <div className="p-6 bg-gray-900 text-white rounded shadow-md max-w-xl mx-auto">
      <h1 className="text-3xl font-bold mb-6 text-center">⚙️ Configurar Evento de Roubo</h1>

      {loading ? (
        <p className="text-center">Carregando configurações...</p>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="block mb-1">🔒 Limite de Bloqueios</label>
            <input
              type="number"
              min={1}
              max={5}
              value={limiteBloqueios}
              onChange={(e) => setLimiteBloqueios(parseInt(e.target.value))}
              className="border p-2 rounded w-full bg-gray-800 text-white"
            />
          </div>

          <div>
            <label className="block mb-1">❌ Limite de Perda por Time</label>
            <input
              type="number"
              min={1}
              max={10}
              value={limitePerda}
              onChange={(e) => setLimitePerda(parseInt(e.target.value))}
              className="border p-2 rounded w-full bg-gray-800 text-white"
            />
          </div>

          <div>
            <label className="block mb-1">⚔️ Limite Total de Roubos por Time</label>
            <input
              type="number"
              min={1}
              max={10}
              value={limiteRoubo}
              onChange={(e) => setLimiteRoubo(parseInt(e.target.value))}
              className="border p-2 rounded w-full bg-gray-800 text-white"
            />
          </div>

          <button
            onClick={iniciarEvento}
            disabled={salvando}
            className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white font-semibold py-2 rounded mt-4"
          >
            {salvando ? 'Iniciando…' : '✅ Salvar e Iniciar Evento (fase de bloqueio)'}
          </button>
        </div>
      )}
    </div>
  )
}
