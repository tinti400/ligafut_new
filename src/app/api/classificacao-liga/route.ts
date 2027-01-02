import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabaseLiga'
import { exigirSessao, exigirPodeLiga, extrairTokenSessao, clienteAnonComSessao } from '@/lib/sessaoServidor'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Linha = {
  id_time: string
  pontos: number
  vitorias: number
  empates: number
  derrotas: number
  gols_pro: number
  gols_contra: number
  jogos: number
  divisao: any
  dono: string | null
  times: { nome: string; logo_url: string | null }
}

function aplicarResultado(mapa: Record<string, Linha>, mandante: string, visitante: string, gm: any, gv: any) {
  if (gm == null || gv == null || !mapa[mandante] || !mapa[visitante]) return false
  const golsM = Number(gm)
  const golsV = Number(gv)
  if (!Number.isFinite(golsM) || !Number.isFinite(golsV)) return false

  mapa[mandante].gols_pro += golsM
  mapa[mandante].gols_contra += golsV
  mapa[mandante].jogos += 1
  mapa[visitante].gols_pro += golsV
  mapa[visitante].gols_contra += golsM
  mapa[visitante].jogos += 1

  if (golsM > golsV) {
    mapa[mandante].vitorias += 1
    mapa[mandante].pontos += 3
    mapa[visitante].derrotas += 1
  } else if (golsM < golsV) {
    mapa[visitante].vitorias += 1
    mapa[visitante].pontos += 3
    mapa[mandante].derrotas += 1
  } else {
    mapa[mandante].empates += 1
    mapa[visitante].empates += 1
    mapa[mandante].pontos += 1
    mapa[visitante].pontos += 1
  }
  return true
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const temporadaParam = searchParams.get('temporada') || '1'
  // A rota roda no servidor, sem localStorage: a liga ativa vem explícita
  // do cliente. Sem ela, misturava os clubes de todas as ligas (duplicado).
  let ligaId = searchParams.get('ligaId') || searchParams.get('liga_id')

  // Isolamento: sessão + vínculo com a liga. Sem ligaId, deriva da sessão
  // só quando ela tem exatamente uma liga (ex.: /jogos chama sem ligaId);
  // com zero ou várias, 400 — nunca mistura ligas.
  const { sessao, erro: erroSessao } = await exigirSessao(req)
  if (erroSessao) return erroSessao
  if (!ligaId) {
    if (sessao.ligaIds.length === 1) ligaId = sessao.ligaIds[0]
    else return Response.json({ erro: 'Informe ligaId.' }, { status: 400 })
  }
  const erroAuth = await exigirPodeLiga(req, ligaId)
  if (erroAuth) return erroAuth
  // Repassa o header da sessão pro PostgREST (RLS enxerga o chamador).
  const token = extrairTokenSessao(req)
  const cliente = (token && clienteAnonComSessao(token)) || supabase

  let queryTimes = cliente.from('times').select('id, nome, logo_url, logo, divisao')
  if (ligaId) queryTimes = queryTimes.eq('liga_id', ligaId)
  const { data: times, error: errorTimes } = await queryTimes

  if (errorTimes || !times) {
    console.error('classificacao-liga: erro ao buscar times', errorTimes)
    return Response.json({ erro: 'Erro ao buscar times' }, { status: 500 })
  }

  const { data: vinculos } = await cliente
    .from('usuario_clubes')
    .select('time_id, usuario')
    .in('time_id', (times || []).map((t: any) => t.id))
  const donoPorTime = new Map<string, string>(
    (vinculos || []).map((v: any) => [String(v.time_id), String(v.usuario)])
  )

  const novoMapa = (): Record<string, Linha> => {
    const mapa: Record<string, Linha> = {}
    for (const time of times) {
      mapa[time.id] = {
        id_time: time.id,
        pontos: 0,
        vitorias: 0,
        empates: 0,
        derrotas: 0,
        gols_pro: 0,
        gols_contra: 0,
        jogos: 0,
        divisao: time.divisao,
        dono: donoPorTime.get(String(time.id)) || null,
        times: { nome: time.nome, logo_url: time.logo_url || time.logo || null },
      }
    }
    return mapa
  }

  // Sistema atual: liga + liga_jogos (temporada textual, ex.: "2025-26",
  // a mesma de NEXT_PUBLIC_TEMPORADA na página /liga). As páginas antigas
  // mandam temporada numérica (1, 2, ...); nesse caso usa a liga vigente.
  const temporadaLiga = process.env.NEXT_PUBLIC_TEMPORADA || '2025-26'
  const candidatas = Array.from(new Set([temporadaParam, temporadaLiga]))

  for (const temporada of candidatas) {
    let queryLiga = cliente
      .from('liga')
      .select('id, temporada')
      .eq('temporada', temporada)
      .order('criado_em', { ascending: false })
      .limit(1)
    if (ligaId) queryLiga = queryLiga.eq('liga_id', ligaId)
    const { data: ligas } = await queryLiga
    const liga = ligas?.[0]

    if (!liga?.id) continue

    // liga_jogos.liga_id é o id da LINHA `liga` (quem gera as rodadas grava
    // assim), não o id da liga da plataforma que o cliente manda em ligaId.
    // Filtrar pelo ligaId zerava a tabela no fluxo real.
    const { data: jogosLiga, error: errorJogos } = await cliente
      .from('liga_jogos')
      .select('id_time1, id_time2, gols_time1, gols_time2')
      .eq('liga_id', liga.id)

    if (errorJogos || !jogosLiga?.length) continue

    const mapa = novoMapa()
    let comPlacar = 0
    for (const jogo of jogosLiga) {
      if (aplicarResultado(mapa, jogo.id_time1, jogo.id_time2, jogo.gols_time1, jogo.gols_time2)) {
        comPlacar++
      }
    }
    // Só usa a liga atual se houver jogo com placar; senão tenta o legado.
    if (comPlacar > 0) return Response.json(Object.values(mapa))
  }

  // Legado: rodadas (JSONB) por temporada numérica.
  const temporada = Number(temporadaParam) || 1
  let queryRodadas = cliente.from('rodadas').select('*').eq('temporada', temporada)
  if (ligaId) queryRodadas = queryRodadas.eq('liga_id', ligaId)
  const { data: rodadas, error: errorRodadas } = await queryRodadas

  if (errorRodadas) {
    console.error('classificacao-liga: erro ao buscar rodadas', errorRodadas)
    return Response.json({ erro: 'Erro ao buscar rodadas' }, { status: 500 })
  }

  const mapa = novoMapa()
  for (const rodada of rodadas || []) {
    if (!rodada.jogos) continue
    for (const jogo of rodada.jogos) {
      aplicarResultado(mapa, jogo.mandante, jogo.visitante, jogo.gols_mandante, jogo.gols_visitante)
    }
  }

  return Response.json(Object.values(mapa))
}
