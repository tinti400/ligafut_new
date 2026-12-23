// Entrada tardia de clubes no campeonato — sempre em dupla.
//
// GET  ?ligaId=<plataforma>&temporada=1&divisao=1
//      -> clubes com usuário que ainda não estão na tabela de jogos
// POST { ligaId, temporada, divisao, clubeIds: [...] }
//      -> gera só os jogos novos em rodadas extras, sem tocar nos existentes
//
// Os jogos vivem em dois sistemas: `rodadas` (temporada numérica, página
// /jogos) e `liga` + `liga_jogos`/`liga_participantes` (campeonato da página
// /liga). A inclusão vale pros sistemas que já têm jogos na liga; clube que
// já está em qualquer um deles não entra de novo (anti-duplicidade).
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { gerarRodadasEntradaTardia, ehDuploTurno, ERRO_DUPLA, type ConfrontoEntrada } from '@/utils/entradaTardia'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
)

type EstadoCampeonato = {
  /** clubes que já estão na tabela de jogos (união dos dois sistemas) */
  jaNoCampeonato: Set<string>
  /** sistema rodadas (página /jogos) */
  rodadas: { confrontos: ConfrontoEntrada[]; clubes: Set<string>; ultimaRodada: number } | null
  /** sistema liga_jogos (página /liga) */
  ligaJogos: {
    ligaCampeonatoId: string
    confrontos: ConfrontoEntrada[]
    clubes: Set<string>
    ultimaRodada: number
  } | null
}

async function estadoCampeonato(ligaId: string, temporada: number, divisao: number): Promise<EstadoCampeonato> {
  const jaNoCampeonato = new Set<string>()

  // Sistema 1: rodadas da temporada/divisão nesta liga da plataforma
  const { data: rodadasData } = await supabase
    .from('rodadas')
    .select('numero, jogos')
    .eq('liga_id', ligaId)
    .eq('temporada', temporada)
    .eq('divisao', divisao)
    .order('numero', { ascending: true })

  let rodadas: EstadoCampeonato['rodadas'] = null
  if (rodadasData && rodadasData.length > 0) {
    const confrontos: ConfrontoEntrada[] = []
    const clubes = new Set<string>()
    let ultimaRodada = 0
    for (const r of rodadasData) {
      ultimaRodada = Math.max(ultimaRodada, Number(r.numero) || 0)
      for (const j of (r.jogos || []) as any[]) {
        if (!j?.mandante || !j?.visitante) continue
        confrontos.push({ mandante: String(j.mandante), visitante: String(j.visitante) })
        clubes.add(String(j.mandante))
        clubes.add(String(j.visitante))
      }
    }
    if (confrontos.length > 0) {
      rodadas = { confrontos, clubes, ultimaRodada }
      clubes.forEach((c) => jaNoCampeonato.add(c))
    }
  }

  // Sistema 2: campeonato da página /liga (liga.liga_id = liga da plataforma)
  let ligaJogos: EstadoCampeonato['ligaJogos'] = null
  const { data: campeonatos } = await supabase
    .from('liga')
    .select('id, temporada, status, criado_em')
    .eq('liga_id', ligaId)
    .order('criado_em', { ascending: false })
    .limit(1)
  const campeonato = campeonatos?.[0]

  if (campeonato?.id) {
    const [{ data: jogosData }, { data: participantesData }] = await Promise.all([
      supabase
        .from('liga_jogos')
        .select('rodada, id_time1, id_time2')
        .eq('liga_id', campeonato.id)
        .order('rodada', { ascending: true }),
      supabase.from('liga_participantes').select('id_time').eq('liga_id', campeonato.id),
    ])

    if (jogosData && jogosData.length > 0) {
      const confrontos: ConfrontoEntrada[] = []
      const clubes = new Set<string>()
      let ultimaRodada = 0
      for (const j of jogosData) {
        ultimaRodada = Math.max(ultimaRodada, Number(j.rodada) || 0)
        if (!j.id_time1 || !j.id_time2) continue
        confrontos.push({ mandante: String(j.id_time1), visitante: String(j.id_time2) })
        clubes.add(String(j.id_time1))
        clubes.add(String(j.id_time2))
      }
      ;(participantesData || []).forEach((p: any) => p.id_time && clubes.add(String(p.id_time)))
      ligaJogos = { ligaCampeonatoId: campeonato.id, confrontos, clubes, ultimaRodada }
      clubes.forEach((c) => jaNoCampeonato.add(c))
    }
  }

  return { jaNoCampeonato, rodadas, ligaJogos }
}

async function clubesComUsuario(ligaId: string) {
  const { data: times, error } = await supabase
    .from('times')
    .select('id, nome, logo_url, logo, divisao')
    .eq('liga_id', ligaId)
    .order('nome', { ascending: true })
  if (error) throw new Error(error.message)

  const { data: vinculos } = await supabase
    .from('usuario_clubes')
    .select('time_id, usuario')
    .eq('liga_id', ligaId)
  const donoPorTime = new Map<string, string>(
    (vinculos || []).map((v: any) => [String(v.time_id), String(v.usuario)]),
  )

  return (times || [])
    .filter((t: any) => donoPorTime.has(String(t.id)))
    .map((t: any) => ({
      id: String(t.id),
      nome: t.nome,
      logo_url: t.logo_url || t.logo || null,
      divisao: t.divisao,
      dono: donoPorTime.get(String(t.id)) || null,
    }))
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const ligaId = searchParams.get('ligaId') || searchParams.get('liga_id')
    const temporada = Number(searchParams.get('temporada') || 1)
    const divisao = Number(searchParams.get('divisao') || 1)
    if (!ligaId) return NextResponse.json({ erro: 'Informe a liga.' }, { status: 400 })

    const [estado, comUsuario] = await Promise.all([
      estadoCampeonato(ligaId, temporada, divisao),
      clubesComUsuario(ligaId),
    ])

    const campeonatoComecou = !!(estado.rodadas || estado.ligaJogos)
    const candidatos = comUsuario.filter((c) => !estado.jaNoCampeonato.has(c.id))

    return NextResponse.json({
      ok: true,
      campeonatoComecou,
      clubesNoCampeonato: estado.jaNoCampeonato.size,
      candidatos,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || 'Falha ao listar clubes.' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    const ligaId = body.ligaId || body.liga_id
    const temporada = Number(body.temporada || 1)
    const divisao = Number(body.divisao || 1)
    const clubeIds: string[] = Array.from(new Set((body.clubeIds || []).map(String).filter(Boolean)))

    if (!ligaId) return NextResponse.json({ erro: 'Informe a liga.' }, { status: 400 })
    if (clubeIds.length < 2 || clubeIds.length % 2 !== 0) {
      return NextResponse.json({ erro: ERRO_DUPLA }, { status: 400 })
    }

    const [estado, comUsuario] = await Promise.all([
      estadoCampeonato(ligaId, temporada, divisao),
      clubesComUsuario(ligaId),
    ])

    if (!estado.rodadas && !estado.ligaJogos) {
      return NextResponse.json(
        { erro: 'O campeonato ainda não começou: dê start com os clubes atuais antes de incluir novos.' },
        { status: 400 },
      )
    }

    const porId = new Map(comUsuario.map((c) => [c.id, c]))
    const semUsuario = clubeIds.filter((id) => !porId.has(id))
    if (semUsuario.length > 0) {
      return NextResponse.json(
        { erro: 'Só clube com usuário vinculado pode entrar no campeonato.' },
        { status: 400 },
      )
    }

    const repetidos = clubeIds.filter((id) => estado.jaNoCampeonato.has(id))
    if (repetidos.length > 0) {
      const nomes = repetidos.map((id) => porId.get(id)?.nome || id).join(', ')
      return NextResponse.json(
        { erro: `Clube já incluído no campeonato não entra de novo: ${nomes}.` },
        { status: 400 },
      )
    }

    const resumo: Record<string, { rodadasNovas: number; jogosNovos: number; primeiraRodada: number }> = {}

    // Sistema rodadas (/jogos): rodadas extras após a última existente
    if (estado.rodadas) {
      const duplo = ehDuploTurno(estado.rodadas.confrontos)
      const novas = gerarRodadasEntradaTardia(
        Array.from(estado.rodadas.clubes),
        clubeIds,
        duplo,
      )
      const inserts = novas.map((jogos, i) => ({
        id: crypto.randomUUID(),
        numero: estado.rodadas!.ultimaRodada + i + 1,
        temporada,
        divisao,
        liga_id: ligaId,
        jogos: jogos.map((j) => ({
          mandante: j.mandante,
          visitante: j.visitante,
          gols_mandante: null,
          gols_visitante: null,
          renda: null,
          publico: null,
          bonus_pago: false,
          simulado: false,
          status: 'pendente',
        })),
      }))
      const { error } = await supabase.from('rodadas').insert(inserts)
      if (error) return NextResponse.json({ erro: error.message }, { status: 500 })
      resumo.rodadas = {
        rodadasNovas: inserts.length,
        jogosNovos: inserts.reduce((a, r) => a + r.jogos.length, 0),
        primeiraRodada: estado.rodadas.ultimaRodada + 1,
      }
    }

    // Sistema liga_jogos (/liga): participantes + jogos em rodadas extras
    if (estado.ligaJogos) {
      const duplo = ehDuploTurno(estado.ligaJogos.confrontos)
      const novas = gerarRodadasEntradaTardia(
        Array.from(estado.ligaJogos.clubes),
        clubeIds,
        duplo,
      )
      const metade = duplo ? novas.length / 2 : novas.length
      const rows = novas.flatMap((jogos, i) =>
        jogos.map((j, ordem) => ({
          liga_id: estado.ligaJogos!.ligaCampeonatoId,
          rodada: estado.ligaJogos!.ultimaRodada + i + 1,
          ordem: ordem + 1,
          id_time1: j.mandante,
          id_time2: j.visitante,
          gols_time1: null,
          gols_time2: null,
          vencedor_id: null,
          status: 'pendente',
          bonus_pago: false,
          jogo_tipo: i < metade ? 'ida' : 'volta',
          publico: null,
          renda: 0,
          receita_time1: 0,
          receita_time2: 0,
          participacao_time1: 0,
          participacao_time2: 0,
          premiacao_time1: 0,
          premiacao_time2: 0,
          salarios_time1: 0,
          salarios_time2: 0,
          simulado: false,
          simulando: false,
          eventos_simulacao: [],
          ficha_tecnica: null,
          notas_jogadores: [],
          metodo_resultado: null,
          play_time1: false,
          play_time2: false,
          play_solicitado_por: null,
        })),
      )

      const { error: errJogos } = await supabase.from('liga_jogos').insert(rows)
      if (errJogos) return NextResponse.json({ erro: errJogos.message }, { status: 500 })

      // Participantes: só quem ainda não está (anti-duplicidade)
      const { data: jaParticipantes } = await supabase
        .from('liga_participantes')
        .select('id_time')
        .eq('liga_id', estado.ligaJogos.ligaCampeonatoId)
      const jaTem = new Set((jaParticipantes || []).map((p: any) => String(p.id_time)))
      const novosParticipantes = clubeIds
        .filter((id) => !jaTem.has(id))
        .map((id) => ({ liga_id: estado.ligaJogos!.ligaCampeonatoId, id_time: id }))
      if (novosParticipantes.length > 0) {
        const { error: errPart } = await supabase.from('liga_participantes').insert(novosParticipantes)
        if (errPart) return NextResponse.json({ erro: errPart.message }, { status: 500 })
      }

      resumo.ligaJogos = {
        rodadasNovas: novas.length,
        jogosNovos: rows.length,
        primeiraRodada: estado.ligaJogos.ultimaRodada + 1,
      }
    }

    return NextResponse.json({
      ok: true,
      clubesIncluidos: clubeIds.map((id) => porId.get(id)?.nome || id),
      ...resumo,
    })
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || 'Falha ao incluir clubes.' }, { status: 500 })
  }
}
