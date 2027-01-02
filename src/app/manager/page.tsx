'use client'

// ProLiga Manager — simulação estilo Brasfoot.
// Universo vivo: clube sem dono é comandado pela simulação; humano pode
// assumir um time no meio da temporada herdando posição, caixa e moral.

import Link from 'next/link'
import CardJogador from '@/components/CardJogador'
import CabecalhoClube from '@/components/CabecalhoClube'
import RodadaAoVivoManager, { type GrupoExibicaoAoVivo } from '@/components/RodadaAoVivoManager'
import PartidaAoVivoManager, { type ResultadoPartidaAoVivoReal } from '@/components/PartidaAoVivoManager'
import { desbloquearSomGol, instalarDesbloqueioSomGol } from '@/utils/managerSomGol'
import {
  ehCraque, mediaOverallElenco, energiaAposJogo, recuperarEnergia,
  diasEntreDatas, mesesSalarioDevidos, bonusArtilheiro, folhaMensal,
  overallEfetivo as overallEfetivoEnergia, corEnergia, faixaEtariaJogador,
} from '@/utils/managerEnergia'
import {
  filtrarJogadoresTransferencia, enriquecerJogadoresTransferencia,
} from '@/utils/managerBuscaTransferencias'
import { separarGruposAoVivo, notificacoesDoLado, selecionarJogosCompeticaoAoVivo, type JogoAoVivo } from '@/utils/managerRodadaAoVivo'
import EscudoClube from '@/components/EscudoClube'
import { identidadeDoClube } from '@/utils/identidadeClube'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  supabaseManager, decodificarPacoteUniverso, type Universo, type CompeticaoManager,
  type ClubeManagerRow, type JogoManagerRow, type ElencoManagerRow,
  type PropostaManagerRow, type DireitoManagerRow, type EventoManagerRow, type ClubeCompeticaoManagerRow,
  type RodadaManagerRow, type ConfirmacaoManagerRow, type CalendarioAnualManagerRow,
} from '@/utils/managerClient'
import { precoJustoVendedor, valorMercadoManager } from '@/utils/managerTransferencias'
import {
  montarProximoConfronto, ordenarElencoBrasfoot, rotuloSituacao, formatarValorMi,
  type ProximoConfronto,
} from '@/utils/managerPaginaClube'
import {
  LIGAS_SUL_AMERICA, ligaDoPais, ehClubeSulAmericano, zonaLigaSulAmerica,
} from '@/utils/managerSulAmerica'
import {
  CALENDARIO_CONTINENTAL, NOME_ETAPA_CONTINENTAL, NOME_FASE_ENTRADA,
  confrontosContinental, desfechoContinental, classificarContinentalNovaTemporada,
  regulamentoContinental, sortearGruposContinental, participantesGrupos,
  type JogoContinental,
} from '@/utils/managerContinental'
import {
  calendarioDoClube, estadualDoClube, ufDoClube, vagasSerieD,
  FASES_CALENDARIO, ESTADUAL_POR_UF, competicaoRegionalDoClube,
  divisaoRegionalDoClube, nomesDivisoesRegionais, regulamentoRegional,
  ehCompeticaoEstadual, movimentoRegional, qtdDivisoesRegionais,
} from '@/utils/managerCalendario'
import {
  gerarRodada, tabelaManager, acessoRebaixamento,
  moralPosJogo, premiacaoJogo, forcaDoElenco, simularPartida, DIVISOES, NOME_DIVISAO,
} from '@/utils/managerRegras'
import { lerSessaoManager, salvarSessaoManager, limparSessaoManager, ehAdminManager, type SessaoManager } from '@/utils/managerSessao'
import {
  resumirLigas, separarLigas, rotuloPapelManager, filtrarClubesEscolha,
  paisesDosClubes, paisDoClubeEscolha, DATA_INICIO_MANAGER_BR,
  type ClubeLigaResumo, type ClubeEscolha,
} from '@/utils/managerLigas'
import {
  estadoRodada, podeSimular, tempoRestanteMs, formatarTempoRestante,
  escalacaoMaquina, gerarJornalRodada, type JogoJornal,
} from '@/utils/managerRodadaSimultanea'
import {
  formatoEstadual, confrontosEstadual, confrontosCopaBrasil, faseEstadualDaRodada,
  etapasEstadual, gruposEstadual, ultimaRodadaEstadual,
  etapaPendenteEstadual, faseEstadualDoJogoReal,
  finalistasEstadual, regulamentoCopaBrasil, regulamentoBrasileirao, zonaBrasileirao,
  RODADAS_ESTADUAL, FASES_COPA_BRASIL, NOME_FASE_COPA,
} from '@/utils/managerFormatos'
import {
  LIGAS_MUNDO, CONFEDERACOES_MUNDO, COMPETICOES_MUNDO, ligaMundoPorNome,
  ehClubeMundo, rodadasLigaMundo, zonaLigaMundo, numeroDoTexto,
  confrontosMundo, desfechoMundo, CALENDARIO_MUNDO, CALENDARIO_MUNDIAL_CLUBES,
  ehAnoMundialClubes, proximoMundialClubes, classificarMundoNovaTemporada,
  inscritosIntercontinental, regulamentoMundo, NOMES_COMPETICOES_MUNDO,
  classificarMundialClubes, confederacaoDoPais, sortearGruposMundo,
} from '@/utils/managerMundo'
import {
  secoesDaCompeticao, jogosDaSecao, agruparConfrontos, inscritosDaSecao,
  nomeEtapaExibicao, rotuloFaseDoJogo, tituloCompeticaoFase, type SecaoExibicao,
} from '@/utils/managerExibicaoFases'
import {
  gerarCalendarioAnual, calendarioAnualDoClube, proximoStart,
  formatarDataCalendario, statusDaData,
} from '@/utils/managerCalendarioAnual'
import {
  bandeiraDoPais, agruparCompeticoes, paisesDasCompeticoes,
  ORDEM_CONFEDERACOES, type OpcaoCompeticao,
} from '@/utils/managerSeletorCompeticoes'
import {
  slotsDaFormacao, compativel, penalidadePosicao, overallEfetivo,
  validarEscalacao, forcaDaEscalacao, autoEscalar, escalacaoSalva, MAX_RESERVAS,
  validarSubstituicoes, filtrarSubstituicoesValidas, MAX_SUBSTITUICOES,
  MINUTOS_SUBSTITUICAO, FORMACOES_MANAGER, coordenadasCampinho,
  trocarTitularReserva, type SubstituicaoPlanejada,
} from '@/utils/managerEscalacao'
import {
  lerPacoteCacheado, salvarPacoteCacheado, cacheServe,
} from '@/utils/managerCacheUniverso'
import {
  indisponiveisParaPartida, lesionadosAtivos, suspensoesDoClube,
  adicionarDias, type Indisponivel,
} from '@/utils/managerDisciplina'

const FORMACOES = FORMACOES_MANAGER
const TATICAS: [string, string][] = [
  ['defensiva', '🛡️ Defensiva'], ['equilibrada', '⚖️ Equilibrada'],
  ['ofensiva', '⚔️ Ofensiva'], ['pressao_total', '🔥 Pressão total'],
]

export default function ManagerPage() {
  const [sessao, setSessao] = useState<SessaoManager | null>(null)
  const [sessaoCarregada, setSessaoCarregada] = useState(false)
  const [nomeExibicao, setNomeExibicao] = useState('')
  const [authUsuario, setAuthUsuario] = useState('')
  const [authNome, setAuthNome] = useState('')
  const [authNomeExibicao, setAuthNomeExibicao] = useState('')
  const [authSenha, setAuthSenha] = useState('')
  const [authNovaSenha, setAuthNovaSenha] = useState('')
  const [authCadastro, setAuthCadastro] = useState(false)
  const [authQuerAdm, setAuthQuerAdm] = useState(false)
  const [modoAdmCriador, setModoAdmCriador] = useState(false)
  const [ligas, setLigas] = useState<Universo[]>([])
  const [clubesResumo, setClubesResumo] = useState<ClubeLigaResumo[]>([])
  const [telaLigas, setTelaLigas] = useState(true)
  const [nomeNovaLiga, setNomeNovaLiga] = useState('')
  // Criar liga: página de escolha do clube que o técnico vai representar.
  const [telaEscolherClube, setTelaEscolherClube] = useState(false)
  const [clubesModelo, setClubesModelo] = useState<ClubeEscolha[]>([])
  const [carregandoClubesModelo, setCarregandoClubesModelo] = useState(false)
  const [buscaClubeNovaLiga, setBuscaClubeNovaLiga] = useState('')
  const [paisClubeNovaLiga, setPaisClubeNovaLiga] = useState('Brasil')
  const [clubeEscolhido, setClubeEscolhido] = useState<ClubeEscolha | null>(null)
  const [feedbackCriarLiga, setFeedbackCriarLiga] = useState('')
  const [universo, setUniverso] = useState<Universo | null>(null)
  const [competicoes, setCompeticoes] = useState<CompeticaoManager[]>([])
  const [clubes, setClubes] = useState<ClubeManagerRow[]>([])
  const [jogos, setJogos] = useState<JogoManagerRow[]>([])
  const [elencos, setElencos] = useState<ElencoManagerRow[]>([])
  const [clubeElencoId, setClubeElencoId] = useState<string>('')
  const [divisao, setDivisao] = useState<string>('A')
  const [aba, setAba] = useState<'calendario' | 'tabela' | 'rodada' | 'clubes' | 'elenco' | 'artilharia' | 'transferencias' | 'universo' | 'clube'>('calendario')
  const [clubePaginaId, setClubePaginaId] = useState<string>('')
  const [secaoClube, setSecaoClube] = useState<'inicio' | 'escalacao' | 'elenco' | 'financas' | 'estadio' | 'transferencias' | 'tabela' | 'calendario'>('inicio')
  const [escFormacao, setEscFormacao] = useState('4-4-2')
  const [escTatica, setEscTatica] = useState('equilibrada')
  const [escTitulares, setEscTitulares] = useState<(string | null)[]>([])
  const [escReservas, setEscReservas] = useState<string[]>([])
  const [escSubstituicoes, setEscSubstituicoes] = useState<SubstituicaoPlanejada[]>([])
  // Campinho da Escalação: slot selecionado pra trocar com um reserva.
  const [escSlotSelecionado, setEscSlotSelecionado] = useState<number | null>(null)
  const [escAviso, setEscAviso] = useState('')
  const [filtroCompeticaoTabela, setFiltroCompeticaoTabela] = useState<string>('liga')
  // Divisão estadual escolhida no filtro (Paulistão A1/A2/A3…): nunca
  // consolidado de todas as divisões (Bruno, 2026-12-29).
  const [divisaoEstadualFiltro, setDivisaoEstadualFiltro] = useState<string>('')
  // Seletor de competições organizado (Bruno, 2026-12-29): destaques
  // do clube primeiro, catálogo do mundo colapsado com busca/filtros.
  const [seletorCompeticoesAberto, setSeletorCompeticoesAberto] = useState(false)
  const [buscaCompeticao, setBuscaCompeticao] = useState('')
  const [confedFiltroCompeticao, setConfedFiltroCompeticao] = useState('Todas')
  const [paisFiltroCompeticao, setPaisFiltroCompeticao] = useState('')
  const escCarregadaPara = useRef<string>('')
  // Universo já pintado na tela: cache só pinta na primeira abertura
  // (depois, revalidação por versão sem reverter a tela).
  const universoCarregadoRef = useRef<string>('')
  const [busca, setBusca] = useState('')
  const [propostas, setPropostas] = useState<PropostaManagerRow[]>([])
  const [direitos, setDireitos] = useState<DireitoManagerRow[]>([])
  const [eventos, setEventos] = useState<EventoManagerRow[]>([])
  const [clubeCompeticoes, setClubeCompeticoes] = useState<ClubeCompeticaoManagerRow[]>([])
  const [ufCalendario, setUfCalendario] = useState<string>('SP')
  const [buscaJogador, setBuscaJogador] = useState('')
  const [jogadorAlvoId, setJogadorAlvoId] = useState('')
  const [valorProposta, setValorProposta] = useState('')
  const [percentualProposta, setPercentualProposta] = useState(100)
  const [contraValores, setContraValores] = useState<Record<string, string>>({})
  const [contraPercentuais, setContraPercentuais] = useState<Record<string, number>>({})
  const [rodadaSimultanea, setRodadaSimultanea] = useState<RodadaManagerRow | null>(null)
  const [ultimaRodadaSimulada, setUltimaRodadaSimulada] = useState<RodadaManagerRow | null>(null)
  const [confirmacoes, setConfirmacoes] = useState<ConfirmacaoManagerRow[]>([])
  const [calendarioAnual, setCalendarioAnual] = useState<CalendarioAnualManagerRow[]>([])
  const [filtroAgenda, setFiltroAgenda] = useState<'clube' | 'ano'>('clube')
  const [prazoHoras, setPrazoHoras] = useState('24')
  const [prazoDataHora, setPrazoDataHora] = useState('')
  const [autoAbrirProxima, setAutoAbrirProxima] = useState(true)
  const [agoraTick, setAgoraTick] = useState(() => new Date())
  const simulandoRef = useRef(false)
  const [janelaAbre, setJanelaAbre] = useState('')
  const [janelaFecha, setJanelaFecha] = useState('')
  const [aoVivo, setAoVivo] = useState<{
    titulo: string; jogos: JogoAoVivo[]; jornal: string | null
    modo: 'ao_vivo' | 'replay'; inicio: string | null
  } | null>(null)
  // Start solo cai direto na tela ao vivo: overlay de "simulando"
  // aparece no clique e vira a exibição minuto a minuto assim que a
  // rodada grava — sem recarregar o universo inteiro no meio.
  const [simulandoAoVivo, setSimulandoAoVivo] = useState<{
    titulo: string; erro: string | null; etapa?: string; desde?: number
  } | null>(null)
  const [tecnicosOnline, setTecnicosOnline] = useState(1)
  // Partida ao vivo DE VERDADE do meu clube (Bruno, 2026-12-29):
  // simularRodada pausa aqui, o técnico joga minuto a minuto com
  // substituição a qualquer hora, e o resultado só grava no apito.
  const [partidaReal, setPartidaReal] = useState<{
    competicao: string
    fase?: string
    mandante: ClubeManagerRow; visitante: ClubeManagerRow
    elencoMandante: ElencoManagerRow[]; elencoVisitante: ElencoManagerRow[]
    /** Jogos do campeonato dele já simulados em segundo plano: a tela
     *  principal do ao vivo é a lista; clicar no jogo dele abre o
     *  campinho com o tempo pausado (Bruno, 2026-12-29). */
    listaJogos: JogoAoVivo[]
    /** Mata-mata decisivo: agregado da ida; empate abre a janela
     *  de pênaltis pro técnico (Bruno, 2026-12-29). */
    penaltisDecisivo: { agregadoMandante: number; agregadoVisitante: number } | null
    resolver: (r: ResultadoPartidaAoVivoReal) => void
  } | null>(null)
  const [extrato, setExtrato] = useState<{
    id: string; tipo: string; descricao: string; valor: number
    saldo_apos?: number | null; data_calendario?: string | null; created_at: string
  }[]>([])
  const [filtroPosicaoTransf, setFiltroPosicaoTransf] = useState('')
  const [filtroNacionalidadeTransf, setFiltroNacionalidadeTransf] = useState('')
  const [filtroLigaTransf, setFiltroLigaTransf] = useState('')
  const [filtroClubeTransf, setFiltroClubeTransf] = useState('')
  const [filtroOverallTransf, setFiltroOverallTransf] = useState('')
  const [clubesOnlineIds, setClubesOnlineIds] = useState<string[]>([])
  const rodadaSimuladaVista = useRef<string | null>(null)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const carregarLigas = useCallback(async () => {
    const [{ data: universos }, { data: resumo }] = await Promise.all([
      supabaseManager.from('manager_universos').select('*').order('created_at'),
      supabaseManager.from('manager_clubes')
        .select('id, universo_id, nome, divisao, dono_manager_id, aberto_humano'),
    ])
    setLigas((universos as Universo[]) || [])
    setClubesResumo((resumo as ClubeLigaResumo[]) || [])
    return (universos as Universo[]) || []
  }, [])

  const carregar = useCallback(async (universoId?: string) => {
    const alvo = universoId || universo?.id
    if (!alvo) return
    // Pacote do universo numa requisição só (RPC), com cache
    // persistente no IndexedDB (Bruno, 2026-12-29): na abertura a
    // tela pinta do cache na hora e a revalidação é uma consulta de
    // ~50 bytes na versão do universo — pacote inteiro (9,65 MB de
    // JSON na Liga Tinti) só baixa de novo se a versão mudou.
    const aplicarPacote = (pacote: NonNullable<ReturnType<typeof decodificarPacoteUniverso>>) => {
      universoCarregadoRef.current = alvo
      setUniverso(pacote.universo)
      setCompeticoes(pacote.competicoes)
      setClubes(pacote.clubes)
      setJogos(pacote.jogos)
      // Preserva detalhes (foto/valor) já buscados sob demanda.
      setElencos((anteriores) => {
        const detalhes = new Map(anteriores
          .filter((j) => j.imagem_url || j.valor != null)
          .map((j) => [j.id, j]))
        if (!detalhes.size) return pacote.elencos
        return pacote.elencos.map((j) => {
          const d = detalhes.get(j.id)
          return d ? { ...j, imagem_url: d.imagem_url, clube_origem: d.clube_origem,
            nacionalidade: d.nacionalidade, valor: d.valor, salario: d.salario,
            fonte: d.fonte, base_jogador_id: d.base_jogador_id } : j
        })
      })
      setClubeCompeticoes(pacote.clubeCompeticoes)
      setCalendarioAnual(pacote.calendario)
      setPropostas(pacote.propostas)
      setEventos(pacote.eventos)
      const aberta = pacote.rodadas.find(
        (r) => r.status === 'aberta' || r.status === 'simulando') || null
      setRodadaSimultanea(aberta)
      setUltimaRodadaSimulada(
        pacote.rodadas.find((r) => r.status === 'simulada') || null)
      setConfirmacoes(aberta ? pacote.confirmacoes : [])
    }
    const cache = await lerPacoteCacheado(alvo)
    const pacoteCache = cache ? decodificarPacoteUniverso(cache.pacote) : null
    if (pacoteCache && universoCarregadoRef.current !== alvo) {
      aplicarPacote(pacoteCache)
    }
    const { data: versaoRow, error: erroVersao } = await supabaseManager
      .from('manager_universo_versoes').select('versao')
      .eq('universo_id', alvo).maybeSingle()
    const versaoAtual = !erroVersao && versaoRow
      ? Number((versaoRow as { versao: number }).versao) : null
    if (pacoteCache && cacheServe(cache, versaoAtual)) return
    const { data: pacoteBruto, error: erroPacote } = await supabaseManager
      .rpc('manager_pacote_universo', { p_universo: alvo })
    const pacote = !erroPacote ? decodificarPacoteUniverso(pacoteBruto) : null
    if (pacote) {
      aplicarPacote(pacote)
      const versaoPacote = Number(
        (pacoteBruto as { versao?: number } | null)?.versao ?? versaoAtual ?? 0)
      void salvarPacoteCacheado(alvo, versaoPacote, pacoteBruto)
      return
    }
    // RPC falhou mas tem cache: fica no cache, sem tela travada.
    if (pacoteCache) return
    // Reserva: caminho paginado antigo, se a RPC não responder.
    const { data: universos } = await supabaseManager
      .from('manager_universos').select('*').eq('id', alvo).limit(1)
    const u = (universos?.[0] as Universo) || null
    setUniverso(u)
    if (!u) return
    const paginar = async <T,>(criar: (de: number) => PromiseLike<{ data: T[] | null }>): Promise<T[]> => {
      const todos: T[] = []
      for (let base = 0; ; base += 5000) {
        const paginas = await Promise.all(
          [0, 1000, 2000, 3000, 4000].map((extra) => criar(base + extra)))
        let acabou = false
        for (const pagina of paginas) {
          const linhas = pagina.data || []
          todos.push(...linhas)
          if (linhas.length < 1000) acabou = true
        }
        if (acabou) break
      }
      const vistos = new Set<string>()
      return todos.filter((linha) => {
        const id = (linha as { id?: string }).id
        if (!id) return true
        if (vistos.has(id)) return false
        vistos.add(id)
        return true
      })
    }
    const [{ data: comps }, cls, jgs, todos, ccs] = await Promise.all([
      supabaseManager.from('manager_competicoes').select('*').eq('universo_id', u.id).order('ordem'),
      paginar<ClubeManagerRow>((de) => supabaseManager.from('manager_clubes')
        .select('*').eq('universo_id', u.id)
        .order('forca', { ascending: false }).order('id').range(de, de + 999) as never),
      paginar<JogoManagerRow>((de) => supabaseManager.from('manager_jogos')
        .select('*').eq('universo_id', u.id).eq('temporada', u.temporada)
        .order('rodada').order('id').range(de, de + 999) as never),
      paginar<ElencoManagerRow>((de) => supabaseManager.from('manager_elencos')
        .select('*').eq('universo_id', u.id)
        .order('overall', { ascending: false }).order('id').range(de, de + 999) as never),
      paginar<ClubeCompeticaoManagerRow>((de) =>
        supabaseManager.from('manager_clube_competicoes')
          .select('*').eq('universo_id', u.id).eq('temporada', u.temporada)
          .order('id').range(de, de + 999) as never),
    ])
    setCompeticoes((comps as CompeticaoManager[]) || [])
    setClubes(cls)
    setJogos(jgs)
    setElencos(todos)
    setClubeCompeticoes(ccs)
    const [{ data: props }, { data: evts }, { data: agenda }, { data: rodadas }] =
      await Promise.all([
        supabaseManager.from('manager_propostas').select('*').eq('universo_id', u.id)
          .order('created_at', { ascending: false }).limit(200),
        supabaseManager.from('manager_eventos').select('*').eq('universo_id', u.id)
          .in('tipo', ['transferencia', 'proposta', 'janela'])
          .order('created_at', { ascending: false }).limit(80),
        supabaseManager.from('manager_calendario_anual')
          .select('*').eq('universo_id', u.id).eq('temporada', u.temporada)
          .order('ordem'),
        supabaseManager.from('manager_rodadas')
          .select('*').eq('universo_id', u.id)
          .order('created_at', { ascending: false }).limit(5),
      ])
    setPropostas((props as PropostaManagerRow[]) || [])
    setEventos((evts as EventoManagerRow[]) || [])
    setCalendarioAnual((agenda as CalendarioAnualManagerRow[]) || [])
    const listaRodadas = (rodadas as RodadaManagerRow[]) || []
    const aberta = listaRodadas.find((r) => r.status === 'aberta' || r.status === 'simulando') || null
    setRodadaSimultanea(aberta)
    setUltimaRodadaSimulada(listaRodadas.find((r) => r.status === 'simulada') || null)
    if (aberta) {
      const { data: confs } = await supabaseManager.from('manager_confirmacoes')
        .select('*').eq('rodada_id', aberta.id)
      setConfirmacoes((confs as ConfirmacaoManagerRow[]) || [])
    } else {
      setConfirmacoes([])
    }
  }, [universo?.id])

  // Áudio do gol/apitos: primeiro toque em qualquer lugar do
  // Manager já libera (Chrome Android barra som sem gesto).
  useEffect(() => instalarDesbloqueioSomGol(), [])

  useEffect(() => {
    const salva = lerSessaoManager()
    setSessao(salva)
    // nome_exibicao mora na mesma chave da sessao Manager; lerSessaoManager
    // ainda nao o devolve no tipo, entao lemos o campo direto daqui.
    try {
      const bruto = JSON.parse(localStorage.getItem('proliga_manager_sessao') || 'null')
      if (bruto?.nome_exibicao) setNomeExibicao(String(bruto.nome_exibicao))
    } catch { /* sem nome de exibicao salvo: cai pro primeiro nome */ }
    setSessaoCarregada(true)
    const params = new URLSearchParams(window.location.search)
    const clubeParam = params.get('clube')
    const secaoParam = params.get('secao')
    if (clubeParam) {
      setClubePaginaId(clubeParam)
      setClubeElencoId(clubeParam)
      setAba('clube')
      // Tática mora dentro da Escalação (Bruno, 2026-12-29): link
      // antigo ?secao=tatica cai na Escalação.
      if (secaoParam === 'tatica') setSecaoClube('escalacao')
      else if (secaoParam && ['inicio', 'escalacao', 'elenco', 'financas', 'estadio', 'transferencias', 'tabela', 'calendario'].includes(secaoParam)) {
        setSecaoClube(secaoParam as typeof secaoClube)
      }
    }
    // Sem sessao Manager nao despeja o universo: a tela e so login/cadastro.
    // Pos-login vai pra escolha da liga (nao direto pra uma liga); o
    // ?clube= abre a liga daquele clube e o ?liga= abre aquela liga.
    if (salva) {
      carregarLigas()
      const ligaParam = params.get('liga')
      if (clubeParam) {
        supabaseManager.from('manager_clubes').select('universo_id')
          .eq('id', clubeParam).limit(1)
          .then(({ data }) => {
            const uid = (data?.[0] as { universo_id?: string } | undefined)?.universo_id
            if (uid) { setTelaLigas(false); carregar(uid) }
          })
      } else if (ligaParam) {
        setTelaLigas(false); carregar(ligaParam)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carregar])

  // Relógio da rodada simultânea + polling leve (só estado da rodada).
  // Performance: sem rodada aberta o relógio não precisa bater de 1 em
  // 1s re-renderizando a página inteira (universo mundial); e o polling
  // pausa com a aba oculta ou com a tela ao vivo aberta.
  useEffect(() => {
    const relogio = setInterval(() => {
      if (!document.hidden) setAgoraTick(new Date())
    }, rodadaSimultanea ? 1000 : 30000)
    const poll = setInterval(async () => {
      if (!universo || document.hidden || aoVivo) return
      const { data: rodadas } = await supabaseManager.from('manager_rodadas')
        .select('*').eq('universo_id', universo.id)
        .order('created_at', { ascending: false }).limit(5)
      const lista = (rodadas as RodadaManagerRow[]) || []
      const aberta = lista.find((r) => r.status === 'aberta' || r.status === 'simulando') || null
      setRodadaSimultanea((anterior) => {
        if (anterior?.status === 'simulando' && !aberta) carregar()
        return aberta
      })
      setUltimaRodadaSimulada(lista.find((r) => r.status === 'simulada') || null)
      if (aberta) {
        const { data: confs } = await supabaseManager.from('manager_confirmacoes')
          .select('*').eq('rodada_id', aberta.id)
        setConfirmacoes((confs as ConfirmacaoManagerRow[]) || [])
      } else {
        setConfirmacoes([])
      }
    }, 20000)
    return () => { clearInterval(relogio); clearInterval(poll) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universo?.id, !!rodadaSimultanea, !!aoVivo])

  // Prazo da rodada salvo pelo ADM da liga alimenta o input.
  useEffect(() => {
    if (universo?.prazo_rodada_horas) setPrazoHoras(String(universo.prazo_rodada_horas))
  }, [universo?.id, universo?.prazo_rodada_horas])

  // Presença na liga: heartbeat de 30s; a contagem trava o "pular"
  // da rodada ao vivo quando há 2+ técnicos online (regra do Bruno).
  useEffect(() => {
    if (!sessao || !universo || telaLigas) return
    let vivo = true
    const bater = async () => {
      if (document.hidden) return
      const { data } = await supabaseManager.rpc('manager_registrar_presenca', {
        p_universo: universo.id, p_ator_manager_id: sessao.manager_usuario_id,
      })
      if (vivo && data?.ok) {
        setTecnicosOnline(Math.max(1, Number(data.online) || 1))
        if (Array.isArray(data.clubes_online)) setClubesOnlineIds(data.clubes_online)
      }
    }
    bater()
    const timer = setInterval(bater, 30000)
    return () => { vivo = false; clearInterval(timer) }
  }, [sessao?.manager_usuario_id, universo?.id, telaLigas])

  const meuClube = useMemo(
    () => clubes.find((c) => sessao && c.dono_manager_id === sessao.manager_usuario_id) || null,
    [clubes, sessao]
  )
  const ligaEstrangeira = LIGAS_SUL_AMERICA.find((l) => l.competicao === divisao) || null
  const ligaMundo = ligaMundoPorNome(divisao)
  const clubesDivisao = useMemo(
    () => ligaMundo
      ? clubes.filter((c) => c.liga_pais === ligaMundo.nome)
      : ligaEstrangeira
        ? clubes.filter((c) => c.pais === ligaEstrangeira.pais)
        : clubes.filter((c) => c.divisao === divisao && (!c.pais || c.pais === 'Brasil')),
    [clubes, divisao, ligaEstrangeira, ligaMundo]
  )
  const tabela = useMemo(
    () => tabelaManager(clubesDivisao, jogos.filter((j) => ligaEstrangeira || ligaMundo
      ? j.competicao === divisao
      : j.competicao === 'liga' && j.divisao === divisao)),
    [clubesDivisao, jogos, divisao, ligaEstrangeira, ligaMundo]
  )
  const clubesPorId = useMemo(
    () => new Map(clubes.map((c) => [c.id, c])), [clubes])
  const nomeClube = useCallback(
    (id: string) => clubesPorId.get(id)?.nome || '—',
    [clubesPorId]
  )
  const elencosPorClube = useMemo(() => {
    const mapa = new Map<string, ElencoManagerRow[]>()
    for (const j of elencos) {
      const lista = mapa.get(j.clube_id)
      if (lista) lista.push(j)
      else mapa.set(j.clube_id, [j])
    }
    return mapa
  }, [elencos])
  const elencoDoClube = useCallback(
    (clubeId: string) => elencosPorClube.get(clubeId) || [],
    [elencosPorClube]
  )
  // Indisponíveis do meu clube (Bruno, 2026-12-29): suspenso por
  // 3 amarelos/vermelho e lesionado pelo calendário não iniciam.
  const indisponiveisMeuClube = useMemo(() => {
    const mapa = new Map<string, Indisponivel>()
    if (!meuClube) return mapa
    for (const ind of suspensoesDoClube(jogos, meuClube.id)) mapa.set(ind.jogador_id, ind)
    for (const [id, ind] of lesionadosAtivos(
      jogos, meuClube.id, universo?.data_atual || '2026-01-01')) mapa.set(id, ind)
    return mapa
  }, [jogos, meuClube, universo?.data_atual])
  const clubeElenco = clubes.find((c) => c.id === clubeElencoId) || meuClube || clubes[0] || null
  const artilharia = useMemo(
    () => [...elencos].filter((j) => j.gols_temporada > 0)
      .sort((a, b) => b.gols_temporada - a.gols_temporada || b.overall - a.overall).slice(0, 30),
    [elencos]
  )
  const ultimaRodada = universo?.rodada_atual || 0
  const jogosUltima = useMemo(() => (ligaEstrangeira || ligaMundo
    ? jogos.filter((j) => j.competicao === divisao).sort((a, b) => b.rodada - a.rodada)
        .filter((j, _, arr) => j.rodada === arr[0]?.rodada)
    : jogos.filter((j) => j.competicao === 'liga' && j.rodada === ultimaRodada && j.divisao === divisao)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [jogos, divisao, ultimaRodada])
  const ehAdmin = ehAdminManager(sessao)
  // ADM global (inclui criador universal) ou ADM desta liga (criador dela).
  const ehAdminLiga = ehAdmin || (!!sessao && universo?.criado_por_manager === sessao.manager_usuario_id)
  const { minhas: minhasLigas, outras: outrasLigas } = useMemo(
    () => separarLigas(resumirLigas(ligas, clubesResumo, sessao?.manager_usuario_id)),
    [ligas, clubesResumo, sessao?.manager_usuario_id])
  const podeCriarLiga = !!sessao // todo usuário pode criar a própria liga
  const faseAtual = universo?.fase_atual || 'estadual'
  const rodadaFase = universo?.rodada_fase || 0
  const faseInfo = FASES_CALENDARIO.find((f) => f.id === faseAtual) || FASES_CALENDARIO[0]
  const clubeCalendario = clubes.find((c) => c.id === clubeElencoId) || meuClube || clubes.find((c) => c.nome === 'Palmeiras') || clubes[0] || null
  // Performance: tabelas/calendário do universo mundial só recalculam
  // quando clubes/jogos mudam — nunca a cada tick do relógio.
  const calendarioMeuClube = useMemo(
    () => (clubeCalendario
      ? calendarioDoClube(clubeCalendario, clubes, { temporada: universo?.temporada })
      : []),
    [clubeCalendario, clubes, universo?.temporada])
  const clubesUf = useMemo(
    () => clubes.filter((c) => ufDoClube(c) === ufCalendario),
    [clubes, ufCalendario])
  const divisoesRegionaisUf = nomesDivisoesRegionais(ufCalendario, clubesUf.length)
  const tabelasRegionaisUf = useMemo(
    () => divisoesRegionaisUf.map((nomeComp, i) => {
      const daDivisao = clubesUf.filter((c) => divisaoRegionalDoClube(c, clubes) === i + 1)
      const limite = formatoEstadual(ufCalendario, i + 1, daDivisao.length).rodadasClassificatoria
      return {
        nome: nomeComp, nivel: i + 1,
        tabela: tabelaManager(daDivisao,
          jogos.filter((j) => j.rodada <= limite &&
            (j.competicao === nomeComp || (i === 0 && j.competicao === ESTADUAL_POR_UF[ufCalendario])))),
      }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clubes, clubesUf, jogos, ufCalendario])
  const classificadosSerieD = useMemo(
    () => vagasSerieD(clubes, tabelaManager(clubes,
      jogos.filter((j) => ehCompeticaoEstadual(j.competicao) && j.rodada <= 15))),
    [clubes, jogos])
  const clubesHumanos = useMemo(
    () => clubes.filter((c) => c.dono_manager_id), [clubes])
  const confirmadosIds = new Set(confirmacoes.map((c) => c.clube_id))
  const estadoDaRodada = estadoRodada(rodadaSimultanea, confirmacoes.length, clubesHumanos.length, agoraTick)
  const euConfirmei = !!(meuClube && confirmadosIds.has(meuClube.id))
  // Calendário anual pronto: agenda do banco ou gerada igual no cliente.
  const progressoUniverso = {
    fase_atual: universo?.fase_atual, rodada_fase: universo?.rodada_fase,
    rodada_atual: universo?.rodada_atual,
  }
  const agendaAno = useMemo(() => {
    if (calendarioAnual.length) {
      return calendarioAnual.map((r) => ({
        ordem: r.ordem, fase: r.fase as 'estadual' | 'nacional', rodada: r.rodada,
        data: r.data_jogo, titulo: r.titulo, competicoes: r.competicoes || [],
        status: statusDaData(r.ordem, progressoUniverso),
      }))
    }
    return gerarCalendarioAnual(universo?.temporada || 2026)
      .map((item) => ({ ...item, status: statusDaData(item.ordem, progressoUniverso) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarioAnual, universo?.temporada, universo?.fase_atual, universo?.rodada_fase, universo?.rodada_atual])
  const proximaData = universo ? proximoStart(universo.temporada, progressoUniverso) : null
  const agendaDoMeuClube = useMemo(
    () => (clubeCalendario && universo
      ? calendarioAnualDoClube(clubeCalendario, clubes, universo.temporada,
          progressoUniverso, clubeCompeticoes.filter((cc) => cc.clube_id === clubeCalendario.id))
      : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clubeCalendario, clubes, universo?.temporada, universo?.fase_atual,
     universo?.rodada_fase, universo?.rodada_atual, clubeCompeticoes])


  // Nome da fase na contagem da PRÓPRIA competição (Bruno,
  // 2026-12-29): rodada 9 do Paulistão é Quartas de final, 10
  // Semifinal, 11/12 Final ida/volta; acabou o estadual, o
  // Brasileirão começa na rodada 1 e a Libertadores na pré-fase
  // dela. Nada de contador global vazando entre competições.
  const etapaEstadualDoJogo = (jogo: { competicao: string; divisao?: string | null; rodada: number }): string | undefined => {
    if (!ehCompeticaoEstadual(jogo.competicao)) return undefined
    const chave = (jogo.divisao || '').match(/^([A-Z]{2})-(\d)$/)
    let uf = chave?.[1]; let nivel = chave ? Number(chave[2]) : 0
    if (!uf || !nivel) {
      const entrada = Object.entries(ESTADUAL_POR_UF).find(([, nome]) =>
        jogo.competicao === nome || jogo.competicao.startsWith(`${nome} `))
      if (!entrada) return undefined
      uf = entrada[0]
      const doEstado = clubes.filter((c) => ufDoClube(c) === uf)
      nivel = nomesDivisoesRegionais(uf, doEstado.length).indexOf(jogo.competicao) + 1 || 1
    }
    const jogosComp = jogos.filter((j) => j.competicao === jogo.competicao)
    const participantes = new Set(
      jogosComp.flatMap((j) => [j.mandante_id, j.visitante_id])).size
    const formato = formatoEstadual(uf, nivel, participantes || 16)
    return faseEstadualDoJogoReal(formato, jogosComp, jogo.rodada)
  }
  const rotuloDoJogo = (jogo: { competicao: string; divisao?: string | null; rodada: number }): string => {
    if (jogo.competicao === 'liga') {
      return `${NOME_DIVISAO[jogo.divisao || 'A'] || 'Brasileirão'} · rodada ${jogo.rodada}`
    }
    const etapaEstadual = etapaEstadualDoJogo(jogo)
    if (etapaEstadual) {
      return tituloCompeticaoFase(jogo.competicao, jogo, { etapaEstadual })
    }
    // Playoff de liga sul-americana/do mundo: rodada além da liga
    // vira Quartas/Semifinal/Final, não "rodada 31".
    const sul = LIGAS_SUL_AMERICA.find((l) => l.competicao === jogo.competicao)
    const mundo = ligaMundoPorNome(jogo.competicao)
    const rodadasLiga = sul ? sul.rodadasLiga
      : mundo ? rodadasLigaMundo(mundo,
          clubes.filter((c) => c.liga_pais === mundo.nome).length).liga
      : 0
    if (rodadasLiga && jogo.rodada > rodadasLiga) {
      const etapa = ['quartas', 'semifinal', 'final'][jogo.rodada - rodadasLiga - 1]
      if (etapa) return `${jogo.competicao} · ${nomeEtapaExibicao(etapa)}`
    }
    return tituloCompeticaoFase(jogo.competicao, jogo)
  }
  // Título da data visto pelo clube do técnico: a competição dele
  // naquela data, com a fase dela (start, ao vivo, cabeçalhos).
  const tituloDataDoClube = (
    fase: string, rodada: number, clube = meuClube || clubeCalendario
  ): string => {
    if (fase === 'estadual') {
      if (clube && (!clube.pais || clube.pais === 'Brasil')) {
        const uf = ufDoClube(clube)
        const nivel = divisaoRegionalDoClube(clube, clubes)
        const total = clubes.filter((c) => ufDoClube(c) === uf &&
          divisaoRegionalDoClube(c, clubes) === nivel).length
        const formato = formatoEstadual(uf, nivel, total)
        const regional = competicaoRegionalDoClube(clube, clubes)
        // Mata-mata pendente manda no título: se a semi não jogou na
        // data dela, a próxima data é Semifinal — nunca "Final
        // (volta)" sem jogo nem outra competição (Liga Tinti).
        if (rodada > formato.rodadasClassificatoria) {
          const grupo = clubes.filter((c) => ufDoClube(c) === uf &&
            divisaoRegionalDoClube(c, clubes) === nivel)
            .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
          const previos = jogos.filter((j) =>
            j.competicao === regional ||
            (nivel === 1 && j.competicao === ESTADUAL_POR_UF[uf]))
          const pendente = etapaPendenteEstadual(grupo, previos, formato)
          if (pendente) {
            return tituloCompeticaoFase(regional,
              { competicao: regional, rodada }, { etapaEstadual: pendente })
          }
        }
        if (rodada <= ultimaRodadaEstadual(formato)) {
          return tituloCompeticaoFase(regional,
            { competicao: regional, rodada },
            { etapaEstadual: faseEstadualDaRodada(formato, rodada) })
        }
        // Estadual dele acabou: a próxima competição tem nome e
        // contagem próprios (Libertadores na fase dele ou
        // Brasileirão rodada 1), sem continuar contando estadual.
        const cont = CALENDARIO_CONTINENTAL[`estadual:${rodada}`]
        const inscrito = clubeCompeticoes.find((cc) => cc.clube_id === clube.id &&
          (cc.competicao === 'Libertadores' || cc.competicao === 'Sul-Americana') &&
          cc.status !== 'eliminado')
        const etapaCont = inscrito && cont
          ? (inscrito.competicao === 'Libertadores' ? cont.libertadores : cont.sulAmericana)
          : null
        if (inscrito && etapaCont) {
          return tituloCompeticaoFase(inscrito.competicao,
            { competicao: inscrito.competicao, divisao: etapaCont, rodada })
        }
        return clube.divisao !== 'SEM' && clube.divisao !== 'EXT'
          ? `${NOME_DIVISAO[clube.divisao]} · rodada 1`
          : 'Estaduais · mata-mata'
      }
      return rodada <= 6
        ? `Estaduais · fase classificatória · rodada ${rodada}`
        : 'Estaduais · mata-mata'
    }
    if (clube && clube.divisao !== 'SEM' && clube.divisao !== 'EXT') {
      return `${NOME_DIVISAO[clube.divisao]} · rodada ${rodada}`
    }
    if (clube?.liga_pais) return `${clube.liga_pais} · rodada ${rodada}`
    return `Brasileiro · rodada ${rodada}`
  }
  const tituloDataGenerica = (fase: string, rodada: number): string =>
    fase === 'estadual'
      ? (rodada <= 6
        ? `Estaduais · fase classificatória · rodada ${rodada}`
        : 'Estaduais · mata-mata')
      : `Brasileiro · rodada ${rodada}`
  const tituloProximoStart = proximaData
    ? tituloDataDoClube(proximaData.fase, proximaData.rodada)
    : ''

  // Hooks sempre antes dos retornos antecipados (login/escolha/ligas):
  // hook depois de return condicional derruba a página ao entrar na liga.
  // Tela ao vivo: competição dos times online na frente; o resto do
  // universo continua lá, mas só aparece na pesquisa (Bruno, 2026-12-28).
  const gruposExibicaoAoVivo: GrupoExibicaoAoVivo[] = useMemo(() => {
    if (!aoVivo) return []
    // Competição do clube do técnico naquela data: estadual dele na
    // fase estadual, divisão dele na nacional. Sem jogo dele, o ao
    // vivo abre nela — nunca na Champions League (Liga Tinti).
    const competicaoPreferida = meuClube
      ? (universo?.fase_atual === 'estadual' && (!meuClube.pais || meuClube.pais === 'Brasil')
          ? competicaoRegionalDoClube(meuClube, clubes)
          : meuClube.divisao !== 'SEM' && meuClube.divisao !== 'EXT' ? 'liga' : null)
      : null
    const { online, universo: resto } = separarGruposAoVivo(
      aoVivo.jogos, clubesOnlineIds, meuClube?.id || null, competicaoPreferida)
    const nomePorId = new Map(clubes.map((c) => [c.id, c.nome]))
    const anterioresPorGrupo = new Map<string, JogoAoVivo[]>()
    for (const j of jogos) {
      const chave = `${j.competicao}|${j.competicao === 'liga' ? j.divisao || '' : ''}`
      const lista = anterioresPorGrupo.get(chave)
      if (lista) lista.push(j as unknown as JogoAoVivo)
      else anterioresPorGrupo.set(chave, [j as unknown as JogoAoVivo])
    }
    const montar = (g: (typeof online)[number], ehOnline: boolean): GrupoExibicaoAoVivo => {
      const chave = `${g.competicao}|${g.competicao === 'liga' ? g.divisao || '' : ''}`
      const anteriores = (anterioresPorGrupo.get(chave) || [])
        .filter((j) => j.rodada < g.rodada)
      const ids = new Set<string>()
      for (const j of [...anteriores, ...g.jogos]) { ids.add(j.mandante_id); ids.add(j.visitante_id) }
      const clubesTabela = [...ids]
        .filter((id) => nomePorId.has(id))
        .map((id) => ({ id, nome: nomePorId.get(id)! }))
      return {
        ...g,
        online: ehOnline,
        rotulo: rotuloDoJogo(g),
        clubesTabela,
        jogosAnteriores: anteriores,
        mostrarTabela: clubesTabela.length >= 4 && (
          g.competicao === 'liga' || ehCompeticaoEstadual(g.competicao) ||
          !!LIGAS_SUL_AMERICA.find((l) => l.competicao === g.competicao) ||
          !!ligaMundoPorNome(g.competicao)),
      }
    }
    return [
      ...online.map((g) => montar(g, true)),
      ...resto.map((g) => montar(g, false)),
    ]
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aoVivo, clubesOnlineIds, meuClube?.id, jogos, clubes, universo?.fase_atual])


  // Página inicial de cada clube: identidade, resumo e seções internas
  // (Escalação, Elenco, Calendário, Transferências do clube).
  const clubePagina = clubes.find((c) => c.id === clubePaginaId) || null
  const abrirClube = useCallback((clube: ClubeManagerRow, secao: typeof secaoClube = 'inicio') => {
    setClubePaginaId(clube.id)
    setClubeElencoId(clube.id)
    setSecaoClube(secao)
    setAba('clube')
    window.history.replaceState(null, '', `/manager?clube=${clube.id}&secao=${secao}`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [])

  // Editor de escalação carrega a salva quando o técnico abre a seção
  // do próprio clube (uma vez por clube; edição não é sobrescrita).
  useEffect(() => {
    if (aba !== 'clube' || secaoClube !== 'escalacao' || !meuClube) return
    if (clubePaginaId !== meuClube.id) return
    if (escCarregadaPara.current === meuClube.id) return
    const elenco = elencoDoClube(meuClube.id)
    if (!elenco.length) return
    const salva = escalacaoSalva(elenco, meuClube.formacao)
    setEscFormacao(meuClube.formacao)
    setEscTatica(meuClube.tatica)
    setEscTitulares(salva.titulares)
    setEscReservas(salva.reservas)
    setEscSubstituicoes(filtrarSubstituicoesValidas(
      elenco, salva, meuClube.substituicoes || []))
    escCarregadaPara.current = meuClube.id
  }, [aba, secaoClube, meuClube, clubePaginaId, elencoDoClube])


  // Login do Manager: conta própria, separada da Master Liga.
  async function entrarManager() {
    if (ocupado) return
    const u = authUsuario.trim().toLowerCase()
    if (!u || !authSenha.trim()) { setMsg('Preenche usuário e senha do Manager.'); return }
    if (authCadastro && !authNome.trim()) { setMsg('Preenche teu nome de técnico.'); return }
    setOcupado(true)
    try {
      const { data, error } = authCadastro
        ? await supabaseManager.rpc('cadastrar_manager', {
            p_usuario: u, p_nome: authNome.trim(), p_senha: authSenha.trim(), p_contato: null,
            p_nome_exibicao: authNomeExibicao.trim() || authNome.trim().split(' ')[0],
            p_quer_adm: authQuerAdm,
          })
        : await supabaseManager.rpc('autenticar_manager', { p_usuario: u, p_senha: authSenha.trim() })
      if (error || !data?.ok) {
        setMsg(data?.erro === 'usuario_existe'
          ? 'Esse usuário Manager já existe. Entra com ele ou escolhe outro.'
          : data?.erro === 'adm_universal'
            ? 'O usuário adm é o criador universal da plataforma: entra com ele na opção ADM criador, sem cadastrar.'
            : modoAdmCriador
              ? 'Login universal não conferiu. Usa a senha atual do adm da plataforma.'
              : 'Usuário ou senha do Manager inválidos.')
        return
      }
      // Token de sessão: se o cadastro não emitir, autentica na sequência
      // pra sessão já nascer com token (o servidor valida por ele).
      let sessaoToken: string | null = data.sessao_token || null
      if (!sessaoToken && authCadastro) {
        const { data: auth } = await supabaseManager.rpc('autenticar_manager', {
          p_usuario: u, p_senha: authSenha.trim(),
        })
        if (auth?.ok && auth.sessao_token) sessaoToken = auth.sessao_token
      }
      const exibicao = String(data.nome_exibicao || '').trim()
        || String(data.nome || '').trim().split(' ')[0] || data.usuario
      const nova = {
        manager_usuario_id: data.manager_usuario_id, usuario: data.usuario,
        nome: data.nome, nome_exibicao: exibicao, papel_manager: data.papel_manager,
        precisa_trocar_senha: data.precisa_trocar_senha === true,
        quer_adm_liga: data.quer_adm_liga === true,
        sessao_token: sessaoToken,
      } as SessaoManager & { nome_exibicao: string }
      salvarSessaoManager(nova)
      setSessao(nova)
      setNomeExibicao(exibicao)
      setAuthSenha('')
      setMsg(nova.precisa_trocar_senha
        ? 'Senha temporária do Manager: troca abaixo pra continuar.'
        : `Bem-vindo, ${exibicao}! Você entrou como ${rotuloPapelManager(nova.papel_manager)}. Escolhe a liga pra jogar.`)
      setTelaLigas(true)
      carregarLigas()
    } finally { setOcupado(false) }
  }

  async function trocarSenhaManager() {
    if (!sessao || ocupado) return
    if (authSenha.trim().length < 1 || authNovaSenha.trim().length < 6) {
      setMsg('Senha nova do Manager precisa de pelo menos 6 caracteres.'); return
    }
    setOcupado(true)
    try {
      const { data, error } = await supabaseManager.rpc('trocar_senha_manager', {
        p_usuario: sessao.usuario, p_senha_atual: authSenha.trim(), p_nova_senha: authNovaSenha.trim(),
      })
      if (error || !data?.ok) { setMsg('Não consegui trocar: confere a senha atual.'); return }
      // Troca de senha pode revogar o token antigo no servidor: reautentica
      // com a nova pra guardar um token válido (best-effort).
      let sessaoToken: string | null = sessao.sessao_token || null
      const { data: auth } = await supabaseManager.rpc('autenticar_manager', {
        p_usuario: sessao.usuario, p_senha: authNovaSenha.trim(),
      })
      if (auth?.ok && auth.sessao_token) sessaoToken = auth.sessao_token
      const nova = { ...sessao, nome_exibicao: nomeExibicao, precisa_trocar_senha: false, sessao_token: sessaoToken } as SessaoManager & { nome_exibicao: string }
      salvarSessaoManager(nova); setSessao(nova)
      setAuthSenha(''); setAuthNovaSenha('')
      setMsg('Senha do Manager atualizada.')
    } finally { setOcupado(false) }
  }

  function selecionarLiga(ligaId: string) {
    setTelaLigas(false)
    setAba('calendario')
    carregar(ligaId)
  }

  // Apertar "criar liga" abre a página de escolha do time (Bruno,
  // 2026-12-28): busca nos clubes do universo modelo, escolhe o clube
  // que vai representar e confirma pra startar em 01/01/2026.
  async function abrirEscolhaClube() {
    if (!sessao || ocupado) return
    setFeedbackCriarLiga('')
    setClubeEscolhido(null)
    setTelaEscolherClube(true)
    window.scrollTo({ top: 0 })
    if (clubesModelo.length) return
    setCarregandoClubesModelo(true)
    try {
      const lista = ligas.length ? ligas : await carregarLigas()
      const modelo = lista.find((l) => l.nome === 'Brasil') || lista[0]
      if (!modelo) { setFeedbackCriarLiga('Não achei o universo modelo pra listar os clubes. Tenta de novo.'); return }
      const paginas = await Promise.all([0, 1000, 2000, 3000].map((de) =>
        supabaseManager.from('manager_clubes')
          .select('id, nome, divisao, forca, caixa, pais, liga_pais, uf, divisao_regional')
          .eq('universo_id', modelo.id)
          .order('forca', { ascending: false }).range(de, de + 999)))
      const todos = paginas.flatMap((p) => (p.data as ClubeEscolha[]) || [])
      if (!todos.length) { setFeedbackCriarLiga('Não consegui carregar os clubes. Confere a conexão e tenta de novo.'); return }
      setClubesModelo(todos)
    } catch {
      setFeedbackCriarLiga('Não consegui carregar os clubes. Confere a conexão e tenta de novo.')
    } finally { setCarregandoClubesModelo(false) }
  }

  async function criarLigaComClube() {
    if (!sessao || ocupado) return
    if (nomeNovaLiga.trim().length < 3) {
      setFeedbackCriarLiga('Dá um nome pra tua liga (mín. 3 letras) no campo aqui em cima.')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    if (!clubeEscolhido) {
      setFeedbackCriarLiga('Escolhe o time que você quer representar na lista abaixo.')
      return
    }
    setOcupado(true)
    setFeedbackCriarLiga(`Criando a liga ${nomeNovaLiga.trim()} e montando o universo inteiro pro ${clubeEscolhido.nome}… pode levar uns 15 segundos, não fecha a tela.`)
    try {
      const { data, error } = await supabaseManager.rpc('manager_criar_liga_com_clube', {
        p_nome: nomeNovaLiga.trim(), p_ator: sessao.manager_usuario_id,
        p_clube_modelo_id: clubeEscolhido.id,
      })
      if (error || !data?.ok) {
        setFeedbackCriarLiga(data?.erro === 'liga_existe' ? 'Já existe uma liga com esse nome. Escolhe outro nome aqui em cima.'
          : data?.erro === 'nome_curto' ? 'Dá um nome pra tua liga (mín. 3 letras).'
          : data?.erro === 'clube_invalido' ? 'Esse clube não foi encontrado no universo modelo. Escolhe outro time.'
          : error?.code === '57014' ? 'A criação demorou demais e o servidor cancelou. Aperta Startar de novo.'
          : `Não consegui criar a liga agora${error?.message ? ` (${error.message})` : ''}. Tenta de novo em instantes.`)
        return
      }
      setNomeNovaLiga('')
      setTelaEscolherClube(false)
      setFeedbackCriarLiga('')
      setMsg(`Liga ${data.nome} criada! Você comanda o ${data.clube_nome} e o calendário startou em ${DATA_INICIO_MANAGER_BR}, com as competições dele nas datas reais. Você é o ADM da liga.`)
      await carregarLigas()
      setTelaLigas(false)
      setClubePaginaId(data.clube_id)
      setClubeElencoId(data.clube_id)
      setSecaoClube('calendario')
      setAba('clube')
      window.history.replaceState(null, '', `/manager?clube=${data.clube_id}&secao=calendario`)
      carregar(data.universo_id)
    } catch {
      setFeedbackCriarLiga('Não consegui criar a liga agora. Confere a conexão e tenta de novo.')
    } finally { setOcupado(false) }
  }

  function sairManager() {
    limparSessaoManager()
    setSessao(null)
    setTelaLigas(true)
    setUniverso(null)
    setNomeExibicao('')
    setMsg('Você saiu do Manager. Teu login da Master Liga continua como estava.')
  }

  async function assumir(clube: ClubeManagerRow) {
    if (!sessao) { setMsg('Entra na tua conta Manager pra assumir um clube — login do Manager é separado do login da Master Liga.'); return }
    if (meuClube) { setMsg(`Nesta liga você já comanda o ${meuClube.nome} (um clube por liga). Em outra liga pode assumir outro time.`); return }
    setOcupado(true)
    const { data, error } = await supabaseManager
      .from('manager_clubes')
      .update({ dono_manager_id: sessao.manager_usuario_id, dono_usuario: sessao.usuario, assumido_em: new Date().toISOString() })
      .eq('id', clube.id).is('dono_manager_id', null).eq('aberto_humano', true)
      .select()
    if (!error && data?.length) {
      await supabaseManager.from('manager_eventos').insert({
        universo_id: clube.universo_id, clube_id: clube.id, tipo: 'assumiu',
        descricao: `${sessao.nome} assumiu o ${clube.nome} na rodada ${ultimaRodada}`,
      })
      setMsg(`Você assumiu o ${clube.nome} do jeito que ele está: ${NOME_DIVISAO[clube.divisao]}, caixa R$ ${Number(clube.caixa).toFixed(0)} mi, moral da torcida ${clube.moral_torcida}. Boa sorte, professor!`)
    } else {
      setMsg('Esse clube acabou de ser assumido por outro técnico ou está fechado pelo ADM.')
    }
    setOcupado(false)
    carregar(); carregarLigas()
  }

  async function sairDoClube() {
    if (!meuClube) return
    setOcupado(true)
    await supabaseManager.from('manager_clubes')
      .update({ dono_manager_id: null, dono_usuario: null, assumido_em: null }).eq('id', meuClube.id)
    await supabaseManager.from('manager_eventos').insert({
      universo_id: meuClube.universo_id, clube_id: meuClube.id, tipo: 'saiu',
      descricao: `${sessao?.nome} deixou o ${meuClube.nome}; simulação reassumiu`,
    })
    setMsg(`Você deixou o ${meuClube.nome}. A simulação reassumiu e a liga não para.`)
    setOcupado(false)
    carregar()
  }


  // START: o calendário do ano já vem pronto; o ADM só dá o start na
  // próxima data. A data do calendário (ex.: 14/01) é referência do
  // universo e NÃO trava: único técnico online, simula na hora. Com
  // mais técnicos online, vale o prazo que o ADM configurou pra liga
  // (input abaixo, salvo no banco): gira quando todos confirmarem ou
  // o prazo vencer.
  async function startRodada() {
    // Dentro do clique do START: libera o áudio (gol/apitos) no
    // Chrome Android, que barra som sem gesto do usuário.
    desbloquearSomGol()
    if (!universo || !sessao || ocupado) return
    const horas = Number(prazoHoras.replace(',', '.'))
    setOcupado(true)
    // Overlay ao vivo já no clique: o RPC do start roda por trás e a
    // exibição abre assim que a competição do teu clube simular —
    // sem esperar o universo inteiro simular e gravar.
    if (proximaData) {
      setSimulandoAoVivo({
        titulo: tituloProximoStart,
        erro: null, etapa: 'Dando o start…', desde: Date.now(),
      })
    }
    const { data, error } = await supabaseManager.rpc('manager_start_rodada', {
      p_universo: universo.id, p_ator_manager_id: sessao.manager_usuario_id,
      p_prazo_horas: prazoDataHora ? null : (horas > 0 ? horas : null),
      p_prazo_em: prazoDataHora ? new Date(prazoDataHora).toISOString() : null,
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'temporada_encerrada'
        ? '🏁 Calendário do ano completo! Encerra a temporada pra gerar o calendário do ano seguinte.'
        : data?.erro === 'sem_permissao'
          ? 'Só o ADM desta liga dá o start.'
          : data?.erro === 'prazo_passado'
            ? 'Esse prazo já passou — escolhe um horário futuro pro limite da rodada.'
            : 'Não consegui dar o start — tenta de novo em alguns segundos.')
      setSimulandoAoVivo(null)
      setOcupado(false); carregar(); return
    }
    setPrazoDataHora('')
    setMsg(data.pronta
      ? `▶ Start agora! ${tituloDataDoClube(data.fase, data.rodada)} simulando de uma vez${data.solo_online ? ' — você é o único técnico online, a data do calendário (' + formatarDataCalendario(data.data_jogo) + ') é só referência e não trava' : ''}${data.destravada ? ' (rodada estava travada em simulação e foi destravada)' : ''}…`
      : `▶ Start dado: ${tituloDataDoClube(data.fase, data.rodada)}. ${data.confirmados} de ${data.total_humanos} técnicos prontos (${data.tecnicos_online} online) — gira quando todos confirmarem ou até ${new Date(data.prazo_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}, limite que você definiu como ADM.`)
    setOcupado(false)
    if (data.pronta && data.rodada_id) {
      // Direto pra tela ao vivo do teu clube: overlay já, simulação
      // dispara pelo efeito sem recarregar o universo (41 mil
      // jogadores) no meio — era isso que matava o fluxo no celular.
      if (data.solo_online) setTecnicosOnline(1)
      else if (data.tecnicos_online) setTecnicosOnline(data.tecnicos_online)
      setSimulandoAoVivo({
        titulo: tituloDataDoClube(data.fase, data.rodada),
        erro: null, etapa: 'Reivindicando a rodada…', desde: Date.now(),
      })
      setRodadaSimultanea({
        id: data.rodada_id, universo_id: universo.id,
        temporada: universo.temporada, fase: data.fase, rodada: data.rodada,
        status: 'aberta', prazo_em: data.prazo_em,
        prazo_horas: data.prazo_horas || 24, auto_abrir_proxima: true,
        aberta_em: new Date().toISOString(), reivindicada_em: null,
        simulada_em: null, jornal: null,
      } as RodadaManagerRow)
    } else {
      setSimulandoAoVivo(null)
      carregar()
    }
  }

  // ADM decide o limite pra rodada ir: salva o prazo na liga e aplica
  // na rodada já aberta, se houver.
  async function salvarPrazoRodada() {
    if (!universo || !sessao || ocupado) return
    const horas = Number(prazoHoras.replace(',', '.'))
    if (!prazoDataHora && (!horas || horas <= 0)) {
      setMsg('Informa o prazo da rodada em horas ou uma data/hora fixa.'); return
    }
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_definir_prazo_rodada', {
      p_universo: universo.id, p_ator_manager_id: sessao.manager_usuario_id,
      p_prazo_horas: prazoDataHora ? null : horas,
      p_prazo_em: prazoDataHora ? new Date(prazoDataHora).toISOString() : null,
    })
    setMsg(error || !data?.ok
      ? data?.erro === 'prazo_passado' ? 'Esse prazo já passou — escolhe um horário futuro.'
        : 'Não consegui salvar o prazo (só ADM desta liga).'
      : `⏱️ Prazo da rodada salvo: gira quando todos confirmarem ou até ${new Date(data.prazo_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} (${data.prazo_horas}h a partir do start). Vale pras próximas rodadas.`)
    setPrazoDataHora('')
    setOcupado(false); carregar()
  }

  // Rodada simultânea: ADM abre com prazo, técnicos confirmam "pronto",
  // todos prontos ou prazo vencido simula de uma vez pra todo mundo.
  async function abrirRodadaSimultanea() {
    if (!universo || !sessao || ocupado) return
    const horas = Number(prazoHoras.replace(',', '.'))
    if (!prazoDataHora && (!horas || horas <= 0)) {
      setMsg('Informa o prazo da rodada em horas ou uma data/hora fixa.'); return
    }
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_abrir_rodada', {
      p_universo: universo.id,
      p_prazo_horas: horas || 24,
      p_prazo_em: prazoDataHora ? new Date(prazoDataHora).toISOString() : null,
      p_auto_abrir: autoAbrirProxima,
      p_ator_manager_id: sessao.manager_usuario_id,
    })
    setMsg(error || !data?.ok
      ? data?.erro === 'rodada_ja_aberta' ? 'Já tem uma rodada aberta aguardando confirmação.'
        : data?.erro === 'prazo_passado' ? 'Esse prazo já passou — escolhe um horário futuro.'
        : 'Não consegui abrir a rodada (só ADM do Manager).'
      : `⏱️ ${tituloDataDoClube(data.fase, data.rodada)} aberta! Técnicos confirmam "pronto" até ${new Date(data.prazo_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}. Todos prontos ou prazo vencido, simula de uma vez.`)
    setOcupado(false); carregar()
  }

  async function cancelarRodadaSimultanea() {
    if (!rodadaSimultanea || !sessao || ocupado) return
    if (!confirm('Cancelar a rodada aberta? As confirmações se perdem e o ADM pode abrir outra com novo prazo.')) return
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_cancelar_rodada', {
      p_rodada: rodadaSimultanea.id, p_ator_manager_id: sessao.manager_usuario_id,
    })
    setMsg(error || !data?.ok ? 'Não consegui cancelar a rodada.' : 'Rodada cancelada. Abre outra quando quiser.')
    setOcupado(false); carregar()
  }

  async function confirmarPronto(override?: { formacao: string; tatica: string }) {
    if (!rodadaSimultanea || !meuClube || !sessao || ocupado) return
    const formacao = override?.formacao || meuClube.formacao
    const tatica = override?.tatica || meuClube.tatica
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_confirmar_pronto', {
      p_rodada: rodadaSimultanea.id, p_clube: meuClube.id,
      p_formacao: formacao, p_tatica: tatica,
      p_ator_manager_id: sessao.manager_usuario_id,
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'prazo_vencido'
        ? 'Prazo vencido: a rodada vai simular com tua última escalação salva.'
        : 'Não consegui confirmar — confere se a rodada ainda está aberta.')
      setOcupado(false); carregar(); return
    }
    setMsg(data.pronta
      ? '✅ Todos prontos! A rodada vai simular de uma vez pra todo mundo.'
      : `✅ Pronto confirmado (${formacao}, ${tatica}, com teus 11 e reservas). ${data.confirmados} de ${data.total_humanos} técnicos confirmaram.`)
    setOcupado(false); carregar()
  }

  // Escalação do técnico: formação, tática, 11 titulares e reservas.
  function trocarFormacaoEditor(novaFormacao: string) {
    if (!meuClube) return
    const elenco = elencoDoClube(meuClube.id)
    const slotsAntigos = slotsDaFormacao(escFormacao)
    // Remapeia os escolhidos pros slots da nova formação, sem perder ninguém à toa.
    const fake = elenco.map((j) => {
      const i = escTitulares.indexOf(j.id)
      return {
        ...j,
        titular: i >= 0,
        reserva: escReservas.includes(j.id),
        posicao_escalacao: i >= 0 ? slotsAntigos[i].posicao : null,
      }
    })
    const remapeada = escalacaoSalva(fake, novaFormacao)
    setEscFormacao(novaFormacao)
    setEscTitulares(remapeada.titulares)
    setEscReservas(remapeada.reservas)
  }

  async function salvarEscalacao(confirmarDepois = false) {
    if (!meuClube || !sessao || ocupado) return
    const elenco = elencoDoClube(meuClube.id)
    const escolha = { formacao: escFormacao, titulares: escTitulares, reservas: escReservas }
    const validacao = validarEscalacao(elenco, escolha)
    if (!validacao.ok) { setMsg('Escalação inválida: ' + validacao.erros.join(' ')); return }
    const foraEscalados = [...escTitulares, ...escReservas]
      .filter(Boolean)
      .map((id) => indisponiveisMeuClube.get(id as string))
      .filter(Boolean) as Indisponivel[]
    if (foraEscalados.length) {
      setMsg('🚫 Indisponível não inicia: ' +
        foraEscalados.map((i) => `${i.nome} (${i.detalhe})`).join('; ') +
        '. Troca na escalação antes de salvar.')
      return
    }
    const subsValidas = filtrarSubstituicoesValidas(elenco, escolha, escSubstituicoes)
    const validacaoSubs = validarSubstituicoes(elenco, escolha, subsValidas)
    if (!validacaoSubs.ok) { setMsg('Substituição inválida: ' + validacaoSubs.erros.join(' ')); return }
    setOcupado(true)
    const slots = slotsDaFormacao(escFormacao)
    const { data, error } = await supabaseManager.rpc('manager_salvar_escalacao', {
      p_clube: meuClube.id,
      p_ator_manager_id: sessao.manager_usuario_id,
      p_formacao: escFormacao,
      p_tatica: escTatica,
      p_titulares: escTitulares.map((id, i) => ({ jogador_id: id, posicao: slots[i].posicao })),
      p_reservas: escReservas,
      p_substituicoes: subsValidas,
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'clube_nao_e_seu' ? 'Esse clube não é teu no Manager.'
        : data?.erro === 'jogador_repetido' ? 'Jogador repetido na escalação.'
        : data?.erro === 'posicao_incompativel' ? 'Jogador em posição incompatível (goleiro só no gol).'
        : data?.erro === 'um_goleiro' ? 'Tem que ter exatamente 1 goleiro titular.'
        : 'Não consegui salvar a escalação.')
      setOcupado(false); return
    }
    setEscSubstituicoes(subsValidas)
    setMsg(`✅ Escalação salva: ${escFormacao}, força ${data.forca} (média dos teus 11), ${data.reservas} reservas no banco${subsValidas.length ? ` e ${subsValidas.length} substituição(ões) planejada(s)` : ''}. A simulação usa esse time.`)
    setOcupado(false)
    if (confirmarDepois && rodadaSimultanea) {
      await confirmarPronto({ formacao: escFormacao, tatica: escTatica })
    } else {
      carregar()
    }
  }

  // Disparo da simulação simultânea: reivindica no banco (só um cliente
  // simula), roda a rodada inteira e conclui com jornal + avanço automático.
  const tentarSimularSimultanea = useCallback(async (forcar = false) => {
    // Tela ao vivo aberta: nunca re-simula por trás da exibição. Sem
    // esta trava, o relógio de 1s re-disparava a simulação com a
    // rodada local ainda "aberta" depois de concluir.
    if (aoVivo) return
    if (!rodadaSimultanea || rodadaSimultanea.status === 'simulada' || !sessao || simulandoRef.current) return
    // Depois de um erro, só tenta de novo pelo botão — sem loop.
    if (!forcar && simulandoAoVivo?.erro) return
    if (!podeSimular(rodadaSimultanea, confirmacoes.length, clubesHumanos.length)) return
    // Universo ainda carregando: NÃO reivindica nem simula. Simular com
    // clubes/elencos vazios gerava 0 jogos e mesmo assim concluía a
    // rodada e avançava o calendário — foi assim que a rodada 2 dos
    // estaduais da Liga Tinti foi pulada (Palmeiras sem jogo nela).
    // O efeito re-dispara quando o carregar() terminar (dep abaixo).
    if (clubes.length < 100 || elencos.length === 0) {
      setSimulandoAoVivo((s) => s ? { ...s, etapa: 'Carregando o universo…' } : s)
      return
    }
    simulandoRef.current = true
    setSimulandoAoVivo((s) => s ? { ...s, etapa: 'Reivindicando a rodada…' } : s)
    const tituloRodada = tituloDataDoClube(rodadaSimultanea.fase, rodadaSimultanea.rodada)
    try {
      const { data, error } = await supabaseManager.rpc('manager_reivindicar_simulacao', {
        p_rodada: rodadaSimultanea.id, p_ator_manager_id: sessao.manager_usuario_id,
      })
      if (error || !data?.ok) {
        if (data?.erro === 'ja_simulada') {
          // Já girou (outro cliente ou esta tela): marca local e sai
          // sem erro — a exibição abre pelo efeito da última rodada
          // simulada assim que o carregar() trouxer os jogos.
          setRodadaSimultanea((r) => r && r.id === rodadaSimultanea.id
            ? { ...r, status: 'simulada' } : r)
          setSimulandoAoVivo(null)
          carregar()
        } else if (data?.erro !== 'simulando') {
          // Outro cliente simulando: espera o polling trazer o resultado.
          setSimulandoAoVivo((s) => s ? { ...s, erro: 'Não consegui reivindicar a simulação. Tenta de novo.' } : s)
        }
        return
      }
      if (data.tecnicos_online) setTecnicosOnline(Math.max(1, data.tecnicos_online))
      setSimulandoAoVivo((s) => s
        ? { ...s, etapa: 'Simulando os jogos do universo…' }
        : { titulo: tituloRodada, erro: null, etapa: 'Simulando os jogos do universo…', desde: Date.now() })
      // Deixa a tela pintar a etapa antes do motor (síncrono) travar a UI.
      await new Promise((r) => setTimeout(r, 30))
      // Rodada/fase vêm do banco (rodada reivindicada), nunca do estado
      // local rodadaFase — estado velho já fez a simulação gravar outra
      // rodada que não a aberta.
      // Ao vivo abre assim que a competição do teu clube simula; o
      // resto do universo simula e grava em segundo plano enquanto a
      // exibição já anda. No fim, jogos/jornal completos entram na
      // mesma tela (mesmo início = relógio não reinicia); se você já
      // fechou, nada reabre sozinho.
      const inicioAoVivo = new Date().toISOString()
      let abriuAoVivoCedo = false
      const resultado = await simularRodada(
        confirmacoes, rodadaSimultanea.rodada, rodadaSimultanea.fase,
        (etapa) => setSimulandoAoVivo((s) => s ? { ...s, etapa } : s),
        (jogosCedo) => {
          abriuAoVivoCedo = true
          setSimulandoAoVivo(null)
          setAoVivo({
            titulo: tituloRodada, jogos: jogosCedo, jornal: null,
            modo: 'ao_vivo', inicio: inicioAoVivo,
          })
          setAba('rodada')
        })
      if (!resultado) throw new Error('gravar_rodada')
      const jornal = gerarJornalRodada(
        data.fase === 'estadual' ? 'Estaduais' : 'Brasileiro',
        data.rodada, resultado.jogosJornal
      )
      const { data: fim } = await supabaseManager.rpc('manager_concluir_rodada', {
        p_rodada: rodadaSimultanea.id, p_jornal: jornal,
        p_ator_manager_id: sessao.manager_usuario_id,
      })
      setMsg(`${resultado.descricao} ${jornal}${fim?.proxima_rodada_id
        ? ` ⏭️ Próxima rodada (${fim.proxima_rodada}) já aberta pra confirmação.`
        : ''}`)
      rodadaSimuladaVista.current = rodadaSimultanea.id
      // Rodada local nasce "simulada": sem isso ela seguia "aberta"
      // com prazo vencido e o efeito tentava simular de novo a cada
      // segundo por trás da tela ao vivo.
      setRodadaSimultanea((r) => r && r.id === rodadaSimultanea.id
        ? { ...r, status: 'simulada', simulada_em: new Date().toISOString(), jornal }
        : r)
      // Abre o ao vivo NA HORA com os jogos simulados — recarregar o
      // universo inteiro fica pra quando fechar a exibição. A tela
      // fica aberta minuto a minuto até o Bruno fechar/pular.
      setSimulandoAoVivo(null)
      if (resultado.jogouAoVivoReal) {
        // Já vivi a partida minuto a minuto: sem replay por cima.
        setAba('rodada'); carregar()
      } else if (abriuAoVivoCedo) {
        setAoVivo((prev) => prev && prev.inicio === inicioAoVivo
          ? { ...prev, jogos: resultado.jogosAoVivo, jornal }
          : prev)
      } else {
        setAoVivo({
          titulo: tituloRodada,
          jogos: resultado.jogosAoVivo, jornal, modo: 'ao_vivo',
          inicio: inicioAoVivo,
        })
      }
      setAba('rodada')
    } catch (e) {
      // Erro nunca mais silencioso nem rodada travada em "simulando":
      // libera a reivindicação e mostra retry na tela ao vivo.
      try {
        await supabaseManager.rpc('manager_liberar_simulacao', {
          p_rodada: rodadaSimultanea.id, p_ator_manager_id: sessao.manager_usuario_id,
        })
      } catch { /* destravamento por tempo continua valendo */ }
      setRodadaSimultanea((r) => r ? { ...r, status: 'aberta', reivindicada_em: null } : r)
      // Se o ao vivo já abriu, o erro vai só na mensagem (a exibição
      // continua; a rodada destravada tenta de novo no próximo start).
      setSimulandoAoVivo((s) => s ? {
        titulo: tituloRodada,
        erro: 'A simulação tropeçou no caminho. A rodada foi destravada — aperta em tentar de novo.',
      } : s)
      setMsg('⚠️ A simulação da rodada tropeçou e foi destravada. Tenta de novo pelo botão na tela ao vivo.')
    } finally {
      simulandoRef.current = false
      setOcupado(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rodadaSimultanea?.id, rodadaSimultanea?.status, confirmacoes.length, clubesHumanos.length, sessao?.manager_usuario_id, agoraTick, simulandoAoVivo?.erro, !!aoVivo, clubes.length >= 100, elencos.length > 0])

  useEffect(() => { tentarSimularSimultanea() }, [tentarSimularSimultanea])

  // Timeout visível do overlay ao vivo: passou de 15s sem abrir a
  // exibição, a tela oferece tentar de novo/fechar — nunca mais
  // "Carregando o universo…" preso sem saída (Liga Tinti, rodada 4).
  useEffect(() => {
    if (!simulandoAoVivo || simulandoAoVivo.erro) return
    const timer = setInterval(() => setAgoraTick(new Date()), 1000)
    return () => clearInterval(timer)
  }, [!!simulandoAoVivo, simulandoAoVivo?.erro])

  useEffect(() => {
    const r = ultimaRodadaSimulada
    if (!r || telaLigas || aoVivo) return
    if (rodadaSimuladaVista.current === null) {
      rodadaSimuladaVista.current = r.id
      return
    }
    if (rodadaSimuladaVista.current === r.id) return
    const jogosRodada = jogos.filter((j) => j.rodada === r.rodada &&
      (r.fase !== 'estadual' || ehCompeticaoEstadual(j.competicao)))
    if (!jogosRodada.length) return // espera o carregar() trazer os jogos
    rodadaSimuladaVista.current = r.id
    // Só entra ao vivo se girou há pouco; rodada antiga é replay manual.
    if (r.simulada_em && Date.now() - new Date(r.simulada_em).getTime() > 180000) return
    setAoVivo({
      titulo: tituloDataDoClube(r.fase, r.rodada),
      jogos: jogosRodada as unknown as JogoAoVivo[], jornal: r.jornal || null,
      modo: 'ao_vivo', inicio: r.simulada_em || new Date().toISOString(),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ultimaRodadaSimulada?.id, jogos, telaLigas, aoVivo])


  // Simulação segue o calendário real: estaduais primeiro (jan–mar),
  // depois Brasileiro A–D com Copa do Brasil e continentais no meio
  // do ano. Clube sem divisão só joga o regional.
  async function simularRodada(
    snapshotConfirmacoes: ConfirmacaoManagerRow[] = [],
    rodadaAlvo?: number,
    faseAlvo?: string,
    onEtapa?: (etapa: string) => void,
    onAoVivoPronto?: (jogos: JogoAoVivo[]) => void
  ): Promise<{ descricao: string; jogosJornal: JogoJornal[]; jogosAoVivo: JogoAoVivo[]; jogouAoVivoReal: boolean } | null> {
    // Respira entre blocos do motor pra tela de progresso pintar.
    const respirar = () => new Promise((r) => setTimeout(r, 0))
    // Abre a exibição e espera ela pintar antes do resto do universo
    // simular/gravar em segundo plano (start -> ao vivo em ~1s, não
    // depois dos ~800 jogos gravados).
    let aoVivoAberto = false
    const abrirAoVivoCedo = async () => {
      // Meu jogo vai ser jogado ao vivo de verdade: nada de replay
      // com placar pré-simulado abrindo antes.
      if (pendentesAoVivoReal.length) return
      if (aoVivoAberto || !onAoVivoPronto || !novosJogos.length) return
      if (meuClube && !novosJogos.some((j) =>
        j.mandante_id === meuClube.id || j.visitante_id === meuClube.id)) return
      aoVivoAberto = true
      onAoVivoPronto([...novosJogos] as unknown as JogoAoVivo[])
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)))
    }
    const confirmacoesPorClube = new Map(
      snapshotConfirmacoes.map((c) => [c.clube_id, c]))
    const clubesPorPais = new Map<string, ClubeManagerRow[]>()
    const clubesPorLigaPais = new Map<string, ClubeManagerRow[]>()
    for (const c of clubes) {
      if (c.pais) {
        const l = clubesPorPais.get(c.pais)
        if (l) l.push(c); else clubesPorPais.set(c.pais, [c])
      }
      if (c.liga_pais) {
        const l = clubesPorLigaPais.get(c.liga_pais)
        if (l) l.push(c); else clubesPorLigaPais.set(c.liga_pais, [c])
      }
    }
    if (!universo) return null
    setOcupado(true)
    const jogosJornal: JogoJornal[] = []
    // Escalação da rodada: humano que confirmou usa o snapshot; humano que
    // não confirmou joga com a última salva; máquina escala sozinha.
    const cacheEscalacao = new Map<string, ClubeManagerRow>()
    const escalacaoDe = (clube: ClubeManagerRow) => {
      const cache = cacheEscalacao.get(clube.id)
      if (cache) return cache
      const conf = confirmacoesPorClube.get(clube.id)
      let resultado: ClubeManagerRow
      if (conf) resultado = { ...clube, formacao: conf.formacao, tatica: conf.tatica }
      else if (clube.dono_manager_id) resultado = clube
      else {
        const maq = escalacaoMaquina(clube.forca, clube.moral_elenco, clube.id)
        resultado = { ...clube, formacao: maq.formacao, tatica: maq.tatica }
      }
      cacheEscalacao.set(clube.id, resultado)
      return resultado
    }
    // Elenco que entra em campo: humano confirmado usa o snapshot dos 11
    // + reservas; humano sem confirmar, a escalação salva; máquina escala
    // o melhor XI da formação dela.
    const cacheElencoEfetivo = new Map<string, ElencoManagerRow[]>()
    const elencoEfetivoDe = (clube: ClubeManagerRow): ElencoManagerRow[] => {
      const cache = cacheElencoEfetivo.get(clube.id)
      if (cache) return cache
      const elenco = elencoDoClube(clube.id)
      const conf = confirmacoesPorClube.get(clube.id)
      let resultado: ElencoManagerRow[]
      if (conf?.titulares && conf.titulares.length === 11) {
        resultado = elenco.map((j) => {
          const t = conf.titulares!.find((x) => x.jogador_id === j.id)
          return {
            ...j, titular: !!t,
            reserva: (conf.reservas || []).includes(j.id),
            posicao_escalacao: t?.posicao || null,
          }
        })
      }
      else if (!clube.dono_manager_id) {
        const maq = escalacaoMaquina(clube.forca, clube.moral_elenco, clube.id)
        const esc = autoEscalar(elenco, maq.formacao)
        const slots = slotsDaFormacao(maq.formacao)
        resultado = elenco.map((j) => {
          const i = esc.titulares.indexOf(j.id)
          return {
            ...j, titular: i >= 0,
            reserva: esc.reservas.includes(j.id),
            posicao_escalacao: i >= 0 ? slots[i].posicao : null,
          }
        })
      } else {
        resultado = elenco
      }
      cacheElencoEfetivo.set(clube.id, resultado)
      return resultado
    }
    const cacheForca = new Map<string, number>()
    const forcaEfetivaDe = (clube: ClubeManagerRow, elenco: ElencoManagerRow[]) => {
      const cache = cacheForca.get(clube.id)
      if (cache != null) return cache
      // Energia pesa na força: cansado rende menos (managerEnergia).
      const forca = elenco.length
        ? forcaDoElenco(elenco.map((j) => ({
            ...j, overall: overallEfetivoEnergia(j.overall, j.energia ?? 100),
          })))
        : clube.forca
      cacheForca.set(clube.id, forca)
      return forca
    }
    const novosJogos: Record<string, unknown>[] = []
    const atualizacoes = new Map<string, Partial<ClubeManagerRow>>()
    const golsPorJogador = new Map<string, number>()
    // Partida ao vivo de verdade (Bruno, 2026-12-29): jogo do meu
    // clube NÃO simula de uma vez — entra na fila, o resto do
    // universo simula em segundo plano e, antes de gravar, eu jogo
    // minuto a minuto substituindo a qualquer hora.
    type PendenteAoVivoReal = {
      competicao: string; divisaoJogo: string | null; rodadaJogo: number
      mandante: ClubeManagerRow; visitante: ClubeManagerRow
      elencoM: ElencoManagerRow[]; elencoV: ElencoManagerRow[]
      decisivo: boolean; final: boolean; volta: boolean
      indiceJogo: number; indiceJornal: number
    }
    const pendentesAoVivoReal: PendenteAoVivoReal[] = []
    // Minutos jogados por jogador na rodada (desgaste de energia).
    const minutosPorJogador = new Map<string, { clube_id: string; minutos: number; posicao: string }>()
    const registrarMinutos = (jogadorId: string, clubeId: string, minutos: number, posicao: string) => {
      const atual = minutosPorJogador.get(jogadorId)
      minutosPorJogador.set(jogadorId, {
        clube_id: clubeId, posicao,
        minutos: (atual?.minutos || 0) + minutos,
      })
    }
    const eliminados: { clube_id: string; competicao: string }[] = []
    const campeoes: { clube_id: string; competicao: string }[] = []
    const transferidos: { clube_id: string; fase_entrada: string }[] = []

    // Disciplina e lesões (Bruno, 2026-12-29): 3 amarelos ou
    // vermelho suspendem do próximo jogo da competição; lesionado
    // fica fora até a data de retorno do calendário. Indisponível
    // não inicia nem entra — sai do elenco da partida e o XI é
    // refeito com quem está disponível.
    const dataJogoUniverso = universo.data_atual || '2026-01-01'
    const cacheIndisponiveis = new Map<string, Map<string, Indisponivel>>()
    const indisponiveisDe = (competicao: string, clubeId: string) => {
      const chave = `${competicao}|${clubeId}`
      const cache = cacheIndisponiveis.get(chave)
      if (cache) return cache
      const mapa = indisponiveisParaPartida(jogos, clubeId, competicao, dataJogoUniverso)
      cacheIndisponiveis.set(chave, mapa)
      return mapa
    }
    const elencoDisponivelDe = (clube: ClubeManagerRow, competicao: string) => {
      const fora = indisponiveisDe(competicao, clube.id)
      const elenco = elencoEfetivoDe(clube).filter((j) => !fora.has(j.id))
      if (!fora.size || elenco.filter((j) => j.titular).length >= 11) return elenco
      // Titular indisponível: refaz o XI com os disponíveis.
      const formacao = escalacaoDe(clube).formacao || '4-4-2'
      const esc = autoEscalar(elenco, formacao)
      const slots = slotsDaFormacao(formacao)
      return elenco.map((j) => {
        const i = esc.titulares.indexOf(j.id)
        return {
          ...j, titular: i >= 0, reserva: esc.reservas.includes(j.id),
          posicao_escalacao: i >= 0 ? slots[i].posicao : null,
        }
      })
    }
    const comRetornoLesao = <T extends { tipo: string; dias_fora?: number; retorno_data?: string }>(
      eventos: T[]
    ): T[] => eventos.map((e) => e.tipo === 'lesao' && !e.retorno_data
      ? { ...e, retorno_data: adicionarDias(dataJogoUniverso, e.dias_fora || 7) }
      : e)

    const registrar = (
      competicao: string, divisaoJogo: string | null, rodadaJogo: number,
      mandante: ClubeManagerRow, visitante: ClubeManagerRow,
      opcoes: { decisivo?: boolean; final?: boolean; volta?: boolean } = {}
    ) => {
      // Confronto sem clube (chaveamento de divisão pequena) nunca
      // derruba a rodada inteira: pula o jogo inválido.
      if (!mandante || !visitante || mandante.id === visitante.id) {
        return { gols_mandante: 0, gols_visitante: 0, vencedor_penaltis_id: null }
      }
      const elencoM = elencoDisponivelDe(mandante, competicao)
      const elencoV = elencoDisponivelDe(visitante, competicao)
      // Meu jogo: fila do ao vivo real, placar provisório 0x0 que o
      // apito final substitui antes de gravar. Moral/caixa/gols só
      // entram com o resultado de verdade.
      if (meuClube && (mandante.id === meuClube.id || visitante.id === meuClube.id)) {
        pendentesAoVivoReal.push({
          competicao, divisaoJogo, rodadaJogo, mandante, visitante,
          elencoM, elencoV, decisivo: !!opcoes.decisivo,
          volta: !!opcoes.volta || !!divisaoJogo?.endsWith('-volta'),
          final: !!opcoes.final || /final/i.test(divisaoJogo || ''),
          indiceJogo: novosJogos.length, indiceJornal: jogosJornal.length,
        })
        jogosJornal.push({
          competicao, mandante: mandante.nome, visitante: visitante.nome,
          gols_mandante: 0, gols_visitante: 0,
        })
        novosJogos.push({
          universo_id: universo.id, competicao, divisao: divisaoJogo,
          temporada: universo.temporada, rodada: rodadaJogo,
          mandante_id: mandante.id, visitante_id: visitante.id,
          gols_mandante: 0, gols_visitante: 0, artilheiros: [],
          eventos_partida: [], vencedor_penaltis_id: null,
        })
        return { gols_mandante: 0, gols_visitante: 0, vencedor_penaltis_id: null }
      }
      const subsDe = (clube: ClubeManagerRow) => {
        const conf = confirmacoesPorClube.get(clube.id)
        return (conf?.substituicoes || clube.substituicoes || []) as SubstituicaoPlanejada[]
      }
      // Partida completa: cenários de gol, cartões com um a menos
      // rendendo menos, substituições — tudo vira notificação ao vivo.
      const partida = simularPartida(
        { ...escalacaoDe(mandante), forca: forcaEfetivaDe(mandante, elencoM) },
        { ...escalacaoDe(visitante), forca: forcaEfetivaDe(visitante, elencoV) },
        elencoM, elencoV, subsDe(mandante), subsDe(visitante)
      )
      const placar = {
        gols_mandante: partida.gols_mandante,
        gols_visitante: partida.gols_visitante,
      }
      // Mata-mata decisivo empatado no agregado: pênaltis, sem adulterar
      // o placar — vencedor registrado à parte (regulamento: sem gol fora).
      let vencedorPenaltisId: string | null = null
      if (opcoes.decisivo) {
        // Só volta soma a ida. Jogo único decisivo empatado vai pros
        // pênaltis direto — antes somava o encontro da classificatória
        // entre os mesmos clubes e o empate ficava sem vencedor,
        // travando semi/final (São Paulo 3x3 Mirassol, Liga Tinti).
        const ehVolta = opcoes.volta || divisaoJogo?.endsWith('-volta')
        const ida = ehVolta
          ? jogos
            .filter((j) => j.competicao === competicao && j.rodada < rodadaJogo &&
              (divisaoJogo?.endsWith('-volta')
                ? j.divisao === divisaoJogo.replace('-volta', '-ida')
                : j.divisao === divisaoJogo) &&
              ((j.mandante_id === mandante.id && j.visitante_id === visitante.id) ||
               (j.mandante_id === visitante.id && j.visitante_id === mandante.id)))
            .sort((a, b) => b.rodada - a.rodada)[0]
          : undefined
        let aggM = placar.gols_mandante; let aggV = placar.gols_visitante
        if (ida && ida.gols_mandante != null && ida.gols_visitante != null) {
          if (ida.mandante_id === mandante.id) { aggM += ida.gols_mandante; aggV += ida.gols_visitante }
          else { aggM += ida.gols_visitante; aggV += ida.gols_mandante }
        }
        if (aggM === aggV) {
          vencedorPenaltisId =
            mandante.forca + Math.random() * 8 >= visitante.forca + Math.random() * 8
              ? mandante.id : visitante.id
        }
      }
      const artilheiros = partida.artilheiros
      for (const gol of artilheiros) {
        golsPorJogador.set(gol.jogador_id, (golsPorJogador.get(gol.jogador_id) || 0) + 1)
      }
      // Minutos pra energia: titular 90, quem entrou/saiu/expulso
      // pelo minuto do evento.
      for (const [elenco, clube] of [[elencoM, mandante], [elencoV, visitante]] as const) {
        const subs = subsDe(clube)
        for (const j of elenco) {
          let minutos = j.titular ? 90 : 0
          for (const sub of subs) {
            if (sub.sai_id === j.id) minutos = Math.min(minutos, sub.minuto)
            if (sub.entra_id === j.id) minutos = 90 - sub.minuto
          }
          const expulso = partida.eventos.find((e) =>
            (e.tipo === 'cartao_vermelho' || e.tipo === 'lesao') && e.jogador_id === j.id)
          if (expulso) minutos = Math.min(minutos || 90, expulso.minuto)
          if (minutos > 0) registrarMinutos(j.id, clube.id, minutos, j.posicao)
        }
      }
      jogosJornal.push({
        competicao, mandante: mandante.nome, visitante: visitante.nome,
        gols_mandante: placar.gols_mandante, gols_visitante: placar.gols_visitante,
      })
      novosJogos.push({
        universo_id: universo.id, competicao, divisao: divisaoJogo,
        temporada: universo.temporada, rodada: rodadaJogo,
        mandante_id: mandante.id, visitante_id: visitante.id,
        gols_mandante: placar.gols_mandante, gols_visitante: placar.gols_visitante, artilheiros,
        eventos_partida: comRetornoLesao(partida.eventos),
        vencedor_penaltis_id: vencedorPenaltisId,
      })
      const resM = placar.gols_mandante > placar.gols_visitante ? 'vitoria' : placar.gols_mandante === placar.gols_visitante ? 'empate' : 'derrota'
      const resV = resM === 'vitoria' ? 'derrota' : resM === 'empate' ? 'empate' : 'vitoria'
      for (const [clube, res] of [[mandante, resM], [visitante, resV]] as const) {
        const anterior = atualizacoes.get(clube.id)
        // Bônus de artilheiro (Bruno, 2026-12-29): gol paga "bicho"
        // do caixa e levanta a moral do elenco.
        const golsClube = artilheiros.filter((g) => g.clube_id === clube.id).length
        const bonus = bonusArtilheiro(golsClube, clube.divisao)
        atualizacoes.set(clube.id, {
          moral_torcida: moralPosJogo(anterior?.moral_torcida ?? clube.moral_torcida, res),
          moral_elenco: Math.min(100,
            moralPosJogo(anterior?.moral_elenco ?? clube.moral_elenco, res) + bonus.moralBonus),
          caixa: Number(anterior?.caixa ?? clube.caixa) +
            premiacaoJogo(clube.divisao, res) - bonus.valorMi,
        })
      }
      return { ...placar, vencedor_penaltis_id: vencedorPenaltisId }
    }

    // Libertadores e Sul-Americana pelo formato real: preliminares e
    // 1ª fase durante os estaduais, grupos abr–mai, playoffs da Sula
    // contra os terceiros da Liberta, mata-mata ida/volta, final única.
    const simularContinental = (faseCalendario: 'estadual' | 'nacional', rodadaJogo: number) => {
      const etapas = CALENDARIO_CONTINENTAL[`${faseCalendario}:${rodadaJogo}`]
      if (!etapas) return
      const entradas = [
        ...clubeCompeticoes,
        ...transferidos.map((t) => ({
          clube_id: t.clube_id, competicao: 'Sul-Americana',
          status: 'classificado', fase_entrada: t.fase_entrada,
        })),
      ]
      for (const [competicao, etapa] of [
        ['Libertadores', etapas.libertadores],
        ['Sul-Americana', etapas.sulAmericana],
      ] as const) {
        if (!etapa) continue
        const confrontos = confrontosContinental(
          competicao, etapa, clubes, entradas, jogos as JogoContinental[])
        for (const conf of confrontos) {
          const mandante = clubesPorId.get(conf.mandante_id)!
          const visitante = clubesPorId.get(conf.visitante_id)!
          if (!mandante || !visitante) continue
          registrar(competicao, etapa, rodadaJogo, mandante, visitante, { decisivo: conf.decisivo })
        }
        if (!confrontos.length) continue
        const jogosTodos = [
          ...(jogos as JogoContinental[]),
          ...novosJogos.map((j) => j as unknown as JogoContinental),
        ]
        const desfecho = desfechoContinental(competicao, etapa, clubes, entradas, jogosTodos)
        for (const id of desfecho.eliminados) eliminados.push({ clube_id: id, competicao })
        for (const t of desfecho.transferidos) {
          if (!transferidos.some((x) => x.clube_id === t.clube_id)) {
            transferidos.push({ clube_id: t.clube_id, fase_entrada: t.faseEntrada })
          }
        }
        if (desfecho.campeao) campeoes.push({ clube_id: desfecho.campeao, competicao })
      }
    }

    // Ligas sul-americanas correm o ano inteiro (fev–dez): rodada global
    // 1–21 nos estaduais brasileiros, 22–59 no nacional, com ritmo 2/3
    // pra caber no formato de cada país. Playoff dos 8 melhores onde o
    // regulamento pede (Argentina, Uruguai, Colômbia, Peru, Venezuela).
    const simularLigasSulAmerica = async (rodadaGlobal: number) => {
      let bloco = 0
      const ligasOrdem = [...LIGAS_SUL_AMERICA].sort((a, b) =>
        (a.pais === meuClube?.pais ? 0 : 1) - (b.pais === meuClube?.pais ? 0 : 1))
      for (const liga of ligasOrdem) {
        if (++bloco % 3 === 0) await respirar()
        if (bloco === 2) await abrirAoVivoCedo() // liga do teu clube (1ª) já simulou
        const doPais = clubesPorPais.get(liga.pais) || []
        if (doPais.length < 2) continue
        const total = liga.rodadasLiga + liga.rodadasPlayoff
        const rodadaLiga = Math.floor((rodadaGlobal - 1) * 2 / 3) + 1
        const anterior = Math.floor((rodadaGlobal - 2) * 2 / 3) + 1
        if (rodadaGlobal > 1 && rodadaLiga === anterior) continue
        if (rodadaLiga > total) continue
        if (rodadaLiga <= liga.rodadasLiga) {
          const ordenados = [...doPais].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
          for (const { mandante, visitante } of gerarRodada(ordenados, rodadaLiga)) {
            registrar(liga.competicao, liga.pais, rodadaLiga, mandante, visitante)
          }
        } else {
          const tab = tabelaManager(doPais, jogos.filter((j) => j.competicao === liga.competicao))
          const etapa = rodadaLiga - liga.rodadasLiga // 1 quartas, 2 semi, 3 final
          const qtd = etapa === 1 ? 8 : etapa === 2 ? 4 : 2
          let vivos = tab.slice(0, 8).map((l) => clubesPorId.get(l.clube_id)!).filter(Boolean)
          if (etapa > 1) {
            const previos = jogos.filter((j) => j.competicao === liga.competicao && j.rodada === rodadaLiga - 1)
            vivos = previos.map((j) => {
              const vencedorId = j.vencedor_penaltis_id ||
                ((j.gols_mandante || 0) > (j.gols_visitante || 0) ? j.mandante_id : j.visitante_id)
              return clubesPorId.get(vencedorId)!
            }).filter(Boolean)
          }
          const ordenados = [...vivos].sort((a, b) => b.forca - a.forca).slice(0, qtd)
          for (let i = 0; i < Math.floor(ordenados.length / 2); i++) {
            const a = ordenados[i]; const b = ordenados[ordenados.length - 1 - i]
            if (a.id === b.id) continue
            const placar = registrar(liga.competicao, liga.pais, rodadaLiga, a, b, { decisivo: true })
            if (etapa === liga.rodadasPlayoff) {
              const vencedorId = placar.vencedor_penaltis_id ||
                (placar.gols_mandante > placar.gols_visitante ? a.id : b.id)
              campeoes.push({ clube_id: vencedorId, competicao: liga.competicao })
            }
          }
        }
      }
    }

    // Ligas do mundo (UEFA/AFC/CAF/Concacaf/OFC): cada uma no seu
    // formato fiel, espalhadas pela rodada global do universo, com
    // playoff dos melhores onde o regulamento pede.
    const simularLigasMundo = async (rodadaGlobal: number) => {
      let bloco = 0
      const ligasOrdem = [...LIGAS_MUNDO].sort((a, b) =>
        (a.nome === meuClube?.liga_pais ? 0 : 1) - (b.nome === meuClube?.liga_pais ? 0 : 1))
      for (const liga of ligasOrdem) {
        if (++bloco % 15 === 0) await respirar()
        if (bloco === 2) await abrirAoVivoCedo() // liga do teu clube (1ª) já simulou
        const daLiga = clubesPorLigaPais.get(liga.nome) || []
        if (daLiga.length < 2) continue
        const { liga: rodadasLiga, playoff } = rodadasLigaMundo(liga, daLiga.length)
        const total = rodadasLiga + playoff
        const devidas = Math.floor(rodadaGlobal * total / 59) -
          Math.floor((rodadaGlobal - 1) * total / 59)
        const primeira = Math.floor((rodadaGlobal - 1) * total / 59) + 1
        for (let k = 0; k < devidas; k++) {
          const rodadaLiga = primeira + k
          if (rodadaLiga > total) continue
          if (rodadaLiga <= rodadasLiga) {
            const ordenados = [...daLiga].sort((a, b) =>
              b.forca - a.forca || a.nome.localeCompare(b.nome))
            for (const { mandante, visitante } of gerarRodada(ordenados, rodadaLiga)) {
              registrar(liga.nome, liga.pais, rodadaLiga, mandante, visitante)
            }
          } else {
            const jogosLiga = [
              ...jogos.filter((j) => j.competicao === liga.nome),
              ...novosJogos.filter((j) => j.competicao === liga.nome),
            ]
            const tab = tabelaManager(daLiga, jogosLiga as never)
            const etapa = rodadaLiga - rodadasLiga
            const qtd = etapa === 1 ? 8 : etapa === 2 ? 4 : 2
            let vivos = tab.slice(0, 8)
              .map((l) => clubesPorId.get(l.clube_id)!).filter(Boolean)
            if (etapa > 1) {
              const previos = jogosLiga.filter((j) => j.rodada === rodadaLiga - 1)
              vivos = previos.map((j) => {
                const vencedorId = j.vencedor_penaltis_id ||
                  ((j.gols_mandante || 0) > (j.gols_visitante || 0)
                    ? j.mandante_id : j.visitante_id)
                return clubesPorId.get(vencedorId as string)!
              }).filter(Boolean)
            }
            const ordenados = [...vivos].sort((a, b) => b.forca - a.forca).slice(0, qtd)
            for (let i = 0; i < Math.floor(ordenados.length / 2); i++) {
              const a = ordenados[i]; const b = ordenados[ordenados.length - 1 - i]
              if (a.id === b.id) continue
              const placar = registrar(liga.nome, liga.pais, rodadaLiga, a, b, { decisivo: true })
              if (etapa === playoff) {
                const vencedorId = placar.vencedor_penaltis_id ||
                  (placar.gols_mandante > placar.gols_visitante ? a.id : b.id)
                campeoes.push({ clube_id: vencedorId, competicao: liga.nome })
              }
            }
          }
        }
      }
    }

    // Continentais do mundo + Intercontinental + Mundial de Clubes,
    // nas etapas do calendário global.
    const simularContinentaisMundo = (rodadaGlobal: number) => {
      const etapas = [
        ...(CALENDARIO_MUNDO[rodadaGlobal] || []),
        ...(ehAnoMundialClubes(universo.temporada)
          ? CALENDARIO_MUNDIAL_CLUBES[rodadaGlobal] || [] : []),
      ]
      for (const [competicao, etapa] of etapas) {
        const confrontos = confrontosMundo(
          competicao, etapa, clubes, clubeCompeticoes, jogos as never)
        for (const conf of confrontos) {
          const mandante = clubesPorId.get(conf.mandante_id)!
          const visitante = clubesPorId.get(conf.visitante_id)!
          if (!mandante || !visitante) continue
          registrar(competicao, etapa, rodadaGlobal, mandante, visitante,
            { decisivo: conf.decisivo })
        }
        if (!confrontos.length) continue
        const jogosTodos = [
          ...(jogos as never[]),
          ...novosJogos.map((j) => j as never),
        ]
        const desfecho = desfechoMundo(
          competicao, etapa, clubes, clubeCompeticoes, jogosTodos as never)
        for (const id of desfecho.eliminados) eliminados.push({ clube_id: id, competicao })
        if (desfecho.campeao) campeoes.push({ clube_id: desfecho.campeao, competicao })
      }
    }

    // Joga as partidas do meu clube ao vivo de verdade, uma a uma,
    // e injeta o resultado real no lugar do provisório antes de
    // gravar a rodada. O resto do universo já simulou em segundo
    // plano enquanto isso.
    let jogouAoVivoReal = false
    const jogarPendentesAoVivoReal = async () => {
      for (const pend of pendentesAoVivoReal) {
        onEtapa?.(`⚽ ${pend.mandante.nome} × ${pend.visitante.nome} ao vivo — você comanda!`)
        // Agregado da ida (só volta soma; jogo único decisivo
        // começa 0x0) pra janela de pênaltis saber se empatou.
        let agregadoMandante = 0; let agregadoVisitante = 0
        if (pend.decisivo && pend.volta) {
          const ida = jogos
            .filter((j) => j.competicao === pend.competicao && j.rodada < pend.rodadaJogo &&
              ((j.mandante_id === pend.mandante.id && j.visitante_id === pend.visitante.id) ||
               (j.mandante_id === pend.visitante.id && j.visitante_id === pend.mandante.id)))
            .sort((a, b) => b.rodada - a.rodada)[0]
          if (ida && ida.gols_mandante != null && ida.gols_visitante != null) {
            if (ida.mandante_id === pend.mandante.id) {
              agregadoMandante = ida.gols_mandante; agregadoVisitante = ida.gols_visitante
            } else {
              agregadoMandante = ida.gols_visitante; agregadoVisitante = ida.gols_mandante
            }
          }
        }
        const resultado = await new Promise<ResultadoPartidaAoVivoReal>((resolver) => {
          setSimulandoAoVivo(null)
          setPartidaReal({
            penaltisDecisivo: pend.decisivo
              ? { agregadoMandante, agregadoVisitante } : null,
            competicao: pend.competicao,
            fase: rotuloDoJogo(
              { competicao: pend.competicao, divisao: pend.divisaoJogo, rodada: pend.rodadaJogo }),
            mandante: escalacaoDe(pend.mandante) as ClubeManagerRow,
            visitante: escalacaoDe(pend.visitante) as ClubeManagerRow,
            elencoMandante: pend.elencoM, elencoVisitante: pend.elencoV,
            // Tela principal do ao vivo: TODOS os jogos do campeonato
            // dele nesta rodada (com fallback se a divisão não casar),
            // não só o confronto dele.
            listaJogos: selecionarJogosCompeticaoAoVivo(
              novosJogos as unknown as JogoAoVivo[], {
                competicao: pend.competicao,
                divisao: pend.divisaoJogo,
                rodada: pend.rodadaJogo,
                mandanteId: pend.mandante.id,
                visitanteId: pend.visitante.id,
                meuClubeId: meuClube?.id || null,
              }),
            resolver,
          })
        })
        setPartidaReal(null)
        jogouAoVivoReal = true
        // Mata-mata decisivo empatado no agregado: pênaltis.
        let vencedorPenaltisId: string | null = null
        let aggM = resultado.gols_mandante; let aggV = resultado.gols_visitante
        if (pend.decisivo) {
          const ida = jogos
            .filter((j) => j.competicao === pend.competicao && j.rodada < pend.rodadaJogo &&
              ((j.mandante_id === pend.mandante.id && j.visitante_id === pend.visitante.id) ||
               (j.mandante_id === pend.visitante.id && j.visitante_id === pend.mandante.id)))
            .sort((a, b) => b.rodada - a.rodada)[0]
          if (ida && ida.gols_mandante != null && ida.gols_visitante != null &&
              pend.volta) {
            if (ida.mandante_id === pend.mandante.id) { aggM += ida.gols_mandante; aggV += ida.gols_visitante }
            else { aggM += ida.gols_visitante; aggV += ida.gols_mandante }
          }
          if (aggM === aggV) {
            // Janela de pênaltis jogada pelo técnico manda; sorteio
            // só como reserva se a disputa não veio no resultado.
            vencedorPenaltisId = resultado.vencedor_penaltis_id ||
              (pend.mandante.forca + Math.random() * 8 >= pend.visitante.forca + Math.random() * 8
                ? pend.mandante.id : pend.visitante.id)
          }
          // Campeão/eliminado calculados com o provisório saem e
          // entram os do resultado real.
          for (let i = campeoes.length - 1; i >= 0; i--) {
            if (campeoes[i].competicao === pend.competicao &&
                [pend.mandante.id, pend.visitante.id].includes(campeoes[i].clube_id)) {
              campeoes.splice(i, 1)
            }
          }
          for (let i = eliminados.length - 1; i >= 0; i--) {
            if (eliminados[i].competicao === pend.competicao &&
                [pend.mandante.id, pend.visitante.id].includes(eliminados[i].clube_id)) {
              eliminados.splice(i, 1)
            }
          }
          const vencedorId = vencedorPenaltisId || (aggM > aggV ? pend.mandante.id : pend.visitante.id)
          eliminados.push({
            clube_id: vencedorId === pend.mandante.id ? pend.visitante.id : pend.mandante.id,
            competicao: pend.competicao,
          })
          if (pend.final) campeoes.push({ clube_id: vencedorId, competicao: pend.competicao })
        }
        novosJogos[pend.indiceJogo] = {
          ...novosJogos[pend.indiceJogo],
          gols_mandante: resultado.gols_mandante,
          gols_visitante: resultado.gols_visitante,
          artilheiros: resultado.artilheiros,
          eventos_partida: [
            ...comRetornoLesao(resultado.eventos),
            ...(resultado.penaltis || []).map((c) => ({
              tipo: 'penalti_disputa' as const, clube_id: c.clube_id,
              jogador_id: c.jogador_id, nome: c.nome, posicao: c.posicao,
              minuto: 90, narracao: c.narracao,
              penalti_resultado: c.resultado, penalti_zona: c.zona,
              penalti_zona_goleiro: c.zona_goleiro, penalti_numero: c.numero,
            })),
          ],
          vencedor_penaltis_id: vencedorPenaltisId,
        }
        jogosJornal[pend.indiceJornal] = {
          competicao: pend.competicao, mandante: pend.mandante.nome,
          visitante: pend.visitante.nome,
          gols_mandante: resultado.gols_mandante,
          gols_visitante: resultado.gols_visitante,
        }
        for (const gol of resultado.artilheiros) {
          golsPorJogador.set(gol.jogador_id, (golsPorJogador.get(gol.jogador_id) || 0) + 1)
        }
        for (const m of resultado.minutos) {
          registrarMinutos(m.jogador_id, m.clube_id, m.minutos, m.posicao)
        }
        const resM = resultado.gols_mandante > resultado.gols_visitante ? 'vitoria'
          : resultado.gols_mandante === resultado.gols_visitante ? 'empate' : 'derrota'
        const resV = resM === 'vitoria' ? 'derrota' : resM === 'empate' ? 'empate' : 'vitoria'
        for (const [clube, res] of [[pend.mandante, resM], [pend.visitante, resV]] as const) {
          const anterior = atualizacoes.get(clube.id)
          const golsClube = resultado.artilheiros.filter((g) => g.clube_id === clube.id).length
          const bonus = bonusArtilheiro(golsClube, clube.divisao)
          atualizacoes.set(clube.id, {
            moral_torcida: moralPosJogo(anterior?.moral_torcida ?? clube.moral_torcida, res),
            moral_elenco: Math.min(100,
              moralPosJogo(anterior?.moral_elenco ?? clube.moral_elenco, res) + bonus.moralBonus),
            caixa: Number(anterior?.caixa ?? clube.caixa) +
              premiacaoJogo(clube.divisao, res) - bonus.valorMi,
          })
        }
      }
    }

    // Start sem espera (Bruno, 2026-12-29): o jogo dele começa com a
    // tela ao vivo aberta enquanto o resto do universo simula E grava
    // em segundo plano — nada de gravar o universo primeiro pra só
    // depois iniciar o jogo dele. A gravação final (com o resultado
    // dele, moral/caixa/gols) continua depois do apito, idempotente.
    const emParaleloComAoVivo = async (restoDoUniverso: () => Promise<void>) => {
      let erroFundo: unknown = null
      const fundo = (async () => {
        try {
          // Respira primeiro: a tela do jogo dele pinta antes do
          // motor de fundo ocupar a thread em blocos.
          await respirar()
          await restoDoUniverso()
          const jogosUniverso = novosJogos.filter((_, i) =>
            !pendentesAoVivoReal.some((p) => p.indiceJogo === i))
          if (jogosUniverso.length) {
            // Só os jogos do universo, sem moral/caixa/gols (vão na
            // gravação final). Falha aqui não derruba: a final tenta
            // de novo com tudo, upsert idempotente.
            await gravarSimulacao(jogosUniverso, new Map(), new Map(), [], [], [])
          }
        } catch (e) { erroFundo = e }
      })()
      await jogarPendentesAoVivoReal()
      await fundo
      if (erroFundo) throw erroFundo
    }

    // Energia + salário depois de gravar: desgaste de quem jogou,
    // recuperação pelos dias de calendário até a próxima data e
    // folha descontada no dia 5 (RPC idempotente por mês, extrato).
    const persistirEnergiaESalario = async (fase: string, rodada: number) => {
      const dataAtual = universo.data_atual || '2026-01-01'
      const linhaCalendario = calendarioAnual.find(
        (l) => l.fase === fase && l.rodada === rodada)
      const dataJogo = linhaCalendario?.data_jogo || dataAtual
      const proxima = calendarioAnual
        .filter((l) => l.data_jogo > dataJogo)
        .sort((a, b) => a.data_jogo.localeCompare(b.data_jogo))[0]
      const diasRecuperacao = proxima ? diasEntreDatas(dataJogo, proxima.data_jogo) : 4
      // Energia persistida dos clubes humanos (o que o técnico vê e
      // comanda); máquina segue com a energia do pacote.
      const loteEnergia: { jogador_id: string; energia: number }[] = []
      for (const clube of clubes.filter((c) => c.dono_manager_id)) {
        for (const j of elencoDoClube(clube.id)) {
          const minutos = minutosPorJogador.get(j.id)?.minutos || 0
          const aposJogo = minutos > 0
            ? energiaAposJogo(j.energia ?? 100, minutos,
                { posicao: j.posicao, setor: j.setor, tatica: clube.tatica, id: j.id, nome: j.nome })
            : (j.energia ?? 100)
          const nova = Math.round(recuperarEnergia(aposJogo, diasRecuperacao,
            { posicao: j.posicao, setor: j.setor, id: j.id, nome: j.nome }))
          if (nova !== Math.round(j.energia ?? 100)) {
            loteEnergia.push({ jogador_id: j.id, energia: nova })
          }
        }
      }
      if (loteEnergia.length) {
        await supabaseManager.rpc('manager_atualizar_energia', { p_lote: loteEnergia })
      }
      // Intervalo do salário é data anterior do calendário → data
      // desta rodada. universo.data_atual já é a data DESTA rodada
      // (o calendário sincroniza pra próxima data), então usar ela
      // como início fazia o dia 5 nunca cair no intervalo e a folha
      // nunca descontar (Liga Tinti, rodada 8 em 07/02).
      const ordenado = [...calendarioAnual].sort((a, b) => a.ordem - b.ordem)
      const idxLinha = linhaCalendario
        ? ordenado.findIndex((l) => l.id === linhaCalendario.id) : -1
      const dataAnterior = idxLinha > 0
        ? ordenado[idxLinha - 1].data_jogo : '2026-01-01'
      const meses = mesesSalarioDevidos(dataAnterior, dataJogo)
      const avisos: string[] = []
      for (const referencia of meses) {
        const { data } = await supabaseManager.rpc('manager_pagar_folha', {
          p_universo: universo.id, p_referencia: referencia, p_data: dataJogo,
        })
        if (data?.ok && data.clubes_pagos > 0) {
          avisos.push(`🧾 Salário de ${referencia.split('-').reverse().join('/')} descontado no dia 5: folha de ${data.clubes_pagos} clubes, R$ ${Number(data.total_mi).toFixed(1)} mi no total (extrato em Finanças).`)
        }
      }
      return avisos
    }

    let descricao = ''
    if ((faseAlvo || faseAtual) === 'estadual') {
      const rodada = rodadaAlvo ?? (rodadaFase + 1)
      onEtapa?.('Simulando os estaduais…')
      // Agrupamento regional em uma passada só: divisaoRegionalDoClube
      // por clube varria os 3.400 clubes e ordenava o estado a cada
      // chamada (361x) — custava centenas de ms no celular antes do
      // primeiro jogo. Mesma regra, mapa pré-computado.
      const porUf = new Map<string, ClubeManagerRow[]>()
      const brasileirosPorUf = new Map<string, ClubeManagerRow[]>()
      for (const c of clubes) {
        if (c.pais && c.pais !== 'Brasil') continue
        const uf = ufDoClube(c)
        const l = brasileirosPorUf.get(uf)
        if (l) l.push(c); else brasileirosPorUf.set(uf, [c])
      }
      for (const [uf, doEstado] of brasileirosPorUf) {
        const q = qtdDivisoesRegionais(uf, doEstado.length)
        const ordenadosEstado = [...doEstado]
          .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
        const posicao = new Map(ordenadosEstado.map((c, i) => [c.id, i]))
        for (const c of doEstado) {
          const nivel = c.divisao_regional && c.divisao_regional >= 1
            ? Math.min(c.divisao_regional, q)
            : Math.min(q, Math.floor((posicao.get(c.id) || 0) * q /
                Math.max(1, ordenadosEstado.length)) + 1)
          const chave = `${uf}-${nivel}`
          const l = porUf.get(chave)
          if (l) l.push(c); else porUf.set(chave, [c])
        }
      }
      // Competição do teu clube primeiro: simula, abre o ao vivo e o
      // resto do universo vai em segundo plano.
      const gruposEstaduais = [...porUf.entries()].sort((a, b) => {
        const meuA = meuClube && a[1].some((c) => c.id === meuClube.id) ? 0 : 1
        const meuB = meuClube && b[1].some((c) => c.id === meuClube.id) ? 0 : 1
        return meuA - meuB
      })
      // Mata-mata estadual jogo a jogo, no formato de cada federação:
      // classificatória (grupos cruzados ou turno único) e depois
      // quartas/semi/final com ida e volta onde o regulamento pede.
      let faseRodada = ''
      const simularGrupoEstadual = async (chave: string, doGrupo: ClubeManagerRow[]) => {
        const [uf, nivelTxt] = chave.split('-')
        const formato = formatoEstadual(uf, Number(nivelTxt), doGrupo.length)
        faseRodada = faseEstadualDaRodada(formato, rodada)
        const ordenados = [...doGrupo].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
        const nomeComp = nomesDivisoesRegionais(uf, brasileirosPorUf.get(uf)?.length || doGrupo.length)[Number(nivelTxt) - 1]
        const previos = jogos.filter((j) => j.competicao === nomeComp)
        for (const conf of confrontosEstadual(ordenados, previos, formato, rodada)) {
          const mandante = clubesPorId.get(conf.mandante_id)!
          const visitante = clubesPorId.get(conf.visitante_id)!
          const placar = registrar(nomeComp, chave, rodada, mandante, visitante, {
            decisivo: conf.decisivo, final: conf.final,
            volta: conf.fase.endsWith('-volta'),
          })
          if (conf.final && conf.decisivo) {
            // Ida da final é o encontro mais recente do mata-mata,
            // nunca o da classificatória entre os mesmos clubes.
            const ida = conf.fase.endsWith('-volta')
              ? previos
                .filter((j) => j.rodada > formato.rodadasClassificatoria &&
                  ((j.mandante_id === mandante.id && j.visitante_id === visitante.id) ||
                   (j.mandante_id === visitante.id && j.visitante_id === mandante.id)))
                .sort((a, b) => b.rodada - a.rodada)[0]
              : undefined
            let aggM = placar.gols_mandante; let aggV = placar.gols_visitante
            if (ida && ida.gols_mandante != null && ida.gols_visitante != null) {
              if (ida.mandante_id === mandante.id) { aggM += ida.gols_mandante; aggV += ida.gols_visitante }
              else { aggM += ida.gols_visitante; aggV += ida.gols_mandante }
            }
            const campeaoId = placar.vencedor_penaltis_id || (aggM > aggV ? mandante.id : visitante.id)
            campeoes.push({ clube_id: campeaoId, competicao: nomeComp })
          }
        }
        // Teu grupo simulado: ao vivo abre já, resto em segundo plano.
        if (meuClube && doGrupo.some((c) => c.id === meuClube.id)) {
          await abrirAoVivoCedo()
        }
      }
      // Grupo do teu clube primeiro; com o jogo dele na fila, a tela
      // ao vivo abre na hora e o resto (outros estaduais, ligas do
      // mundo, continentais e a gravação) roda em segundo plano
      // enquanto ele joga. Sem jogo dele no estadual, fluxo normal.
      const [primeiroGrupo, ...restoGrupos] = gruposEstaduais
      if (primeiroGrupo) await simularGrupoEstadual(primeiroGrupo[0], primeiroGrupo[1])
      const restoEstadual = async () => {
        for (const [chave, doGrupo] of restoGrupos) {
          await simularGrupoEstadual(chave, doGrupo)
          await respirar()
        }
        await abrirAoVivoCedo()
        await simularLigasSulAmerica(rodada)
        await simularLigasMundo(rodada)
        simularContinental('estadual', rodada)
        simularContinentaisMundo(rodada)
        await abrirAoVivoCedo()
      }
      if (pendentesAoVivoReal.length) {
        await emParaleloComAoVivo(restoEstadual)
      } else {
        await restoEstadual()
        await jogarPendentesAoVivoReal()
      }
      const fimEstadual = rodada >= RODADAS_ESTADUAL
      if (!(await gravarSimulacao(novosJogos, atualizacoes, golsPorJogador, eliminados, campeoes, transferidos, onEtapa))) {
        setOcupado(false); return null
      }
      // Contador avança ANTES de energia/salário e a conclusão no
      // banco também avança (manager_concluir_rodada): se o celular
      // cair no meio do resto, a rodada não repete (Liga Tinti,
      // rodada 8 gravada com contador parado em 7).
      await supabaseManager.from('manager_universos').update(
        fimEstadual
          ? { fase_atual: 'nacional', rodada_fase: 0 }
          : { rodada_fase: rodada }
      ).eq('id', universo.id)
      let avisosSalarioEstadual: string[] = []
      try {
        avisosSalarioEstadual = await persistirEnergiaESalario('estadual', rodada)
      } catch { /* energia/salário não travam a conclusão da rodada */ }
      descricao = fimEstadual
        ? `Estaduais encerrados com as finais (${novosJogos.length} jogos na rodada final). Agora começa o calendário nacional: Brasileiro, Copa do Brasil e continentais. Clube sem divisão para por aqui e espera a vaga na Série D pela campanha no regional.`
        : `${tituloDataDoClube('estadual', rodada)} simulado: ${novosJogos.length} jogos em ${porUf.size} divisões regionais — Paulistão, Carioca, Mineiro e todos os regionais juntos, como em janeiro.`
      if (avisosSalarioEstadual.length) descricao += ' ' + avisosSalarioEstadual.join(' ')
      setAba('calendario')
    } else {
      const rodada = rodadaAlvo ?? (universo.rodada_atual + 1)
      onEtapa?.('Simulando Brasileiro e Copa do Brasil…')
      const divisoesOrdem = [...['A', 'B', 'C', 'D']].sort((a, b) =>
        (a === meuClube?.divisao ? 0 : 1) - (b === meuClube?.divisao ? 0 : 1))
      for (const div of divisoesOrdem) {
        const daDivisao = clubes.filter((c) => c.divisao === div)
        for (const { mandante, visitante } of gerarRodada(daDivisao, rodada)) {
          registrar('liga', div, rodada, mandante, visitante)
        }
        if (div === meuClube?.divisao) await abrirAoVivoCedo()
      }
      await abrirAoVivoCedo()
      // Copa do Brasil pelo regulamento: 1ª/2ª fases em jogo único,
      // 3ª fase em diante ida e volta, campeão com vaga na Libertadores.
      const faseCopa = FASES_COPA_BRASIL[rodada]
      if (faseCopa) {
        const libertadoresIds = clubeCompeticoes
          .filter((cc) => cc.competicao === 'Libertadores' && cc.status !== 'eliminado')
          .map((cc) => cc.clube_id)
        const previosCopa = jogos.filter((j) => j.competicao === 'Copa do Brasil')
        for (const conf of confrontosCopaBrasil(clubes, previosCopa, rodada, libertadoresIds)) {
          const mandante = clubesPorId.get(conf.mandante_id)!
          const visitante = clubesPorId.get(conf.visitante_id)!
          const placar = registrar('Copa do Brasil', conf.fase, rodada, mandante, visitante, { decisivo: conf.decisivo, final: conf.final })
          if (conf.decisivo) {
            const ida = previosCopa.find((j) =>
              (j.mandante_id === mandante.id && j.visitante_id === visitante.id) ||
              (j.mandante_id === visitante.id && j.visitante_id === mandante.id))
            let aggM = placar.gols_mandante; let aggV = placar.gols_visitante
            if (ida && ida.gols_mandante != null && ida.gols_visitante != null && conf.fase.endsWith('-volta')) {
              if (ida.mandante_id === mandante.id) { aggM += ida.gols_mandante; aggV += ida.gols_visitante }
              else { aggM += ida.gols_visitante; aggV += ida.gols_mandante }
            }
            const vencedorId = placar.vencedor_penaltis_id || (aggM > aggV ? mandante.id : visitante.id)
            eliminados.push({ clube_id: vencedorId === mandante.id ? visitante.id : mandante.id, competicao: 'Copa do Brasil' })
            if (conf.final) campeoes.push({ clube_id: vencedorId, competicao: 'Copa do Brasil' })
          }
        }
      }
      // Jogo dele já na fila (divisão/Copa): ao vivo abre na hora e
      // ligas do mundo, continentais e gravação vão em segundo plano.
      const restoNacional = async () => {
        await simularLigasSulAmerica(21 + rodada)
        await simularLigasMundo(21 + rodada)
        simularContinental('nacional', rodada)
        simularContinentaisMundo(21 + rodada)
        await abrirAoVivoCedo()
      }
      if (pendentesAoVivoReal.length) {
        await emParaleloComAoVivo(restoNacional)
      } else {
        await restoNacional()
        await jogarPendentesAoVivoReal()
      }
      if (!(await gravarSimulacao(novosJogos, atualizacoes, golsPorJogador, eliminados, campeoes, transferidos, onEtapa))) {
        setOcupado(false); return null
      }
      await supabaseManager.from('manager_universos')
        .update({ rodada_atual: rodada, rodada_fase: rodada }).eq('id', universo.id)
      let avisosSalarioNacional: string[] = []
      try {
        avisosSalarioNacional = await persistirEnergiaESalario('nacional', rodada)
      } catch { /* energia/salário não travam a conclusão da rodada */ }
      descricao = `Brasileirão · rodada ${rodada} simulada (Séries A a D, pontos corridos): ${novosJogos.length} jogos${faseCopa ? `, incluindo ${NOME_FASE_COPA[faseCopa.fase]}` : ''}${eliminados.length ? `, com ${eliminados.length} eliminados no mata-mata` : ''}.`
      if (avisosSalarioNacional.length) descricao += ' ' + avisosSalarioNacional.join(' ')
      setAba('rodada')
    }
    setMsg(descricao)
    setOcupado(false)
    // Sem carregar() aqui: recarregar o universo inteiro antes de
    // abrir o ao vivo travava o fluxo no celular. Quem chama abre a
    // exibição e recarrega ao fechar.
    return { descricao, jogosJornal, jogosAoVivo: novosJogos as unknown as JogoAoVivo[], jogouAoVivoReal }
  }

  async function gravarSimulacao(
    novosJogos: Record<string, unknown>[],
    atualizacoes: Map<string, Partial<ClubeManagerRow>>,
    golsPorJogador: Map<string, number>,
    eliminados: { clube_id: string; competicao: string }[],
    campeoes: { clube_id: string; competicao: string }[],
    transferidos: { clube_id: string; fase_entrada: string }[] = [],
    onEtapa?: (etapa: string) => void
  ): Promise<boolean> {
    if (!universo) return false
    // Rodada sem jogo nenhum NUNCA conclui nem avança o calendário:
    // era o caminho que pulava rodada em silêncio.
    if (!novosJogos.length) {
      setMsg('⚠️ A simulação não gerou jogo nenhum (universo ainda carregando?). A rodada foi destravada — tenta de novo.')
      return false
    }
    // Gravação idempotente: simulação abandonada pode ter gravado parte
    // da rodada; na retomada, fixture repetida é ignorada em vez de
    // derrubar a rodada inteira com duplicate key.
    const chaveJogo = (j: Record<string, unknown>) =>
      [j.universo_id, j.competicao, j.temporada, j.rodada, j.mandante_id, j.visitante_id].join('|')
    const vistos = new Set<string>()
    const jogosUnicos = novosJogos.filter((j) => {
      const chave = chaveJogo(j)
      if (vistos.has(chave)) return false
      vistos.add(chave)
      return true
    })
    // Gravação paralela: antes era tudo em sequência (jogos em lotes,
    // depois clubes, depois gols…), somando RTT + upload de cada lote
    // no 4G. Jogos primeiro (lotes em paralelo); o resto, tabelas
    // independentes, tudo junto.
    onEtapa?.(`Gravando ${jogosUnicos.length} jogos…`)
    const lotesJogos: Record<string, unknown>[][] = []
    for (let i = 0; i < jogosUnicos.length; i += 1000) {
      lotesJogos.push(jogosUnicos.slice(i, i + 1000))
    }
    // Upsert idempotente: retry em falha de rede não duplica jogo —
    // e com o ao vivo já aberto, a gravação tem que se recuperar
    // sozinha em segundo plano.
    let erroJogos: { message: string } | null = null
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      const resultadosJogos = await Promise.all(lotesJogos.map((lote) =>
        supabaseManager.from('manager_jogos').upsert(lote, {
          onConflict: 'universo_id,competicao,temporada,rodada,mandante_id,visitante_id',
          ignoreDuplicates: true,
        })))
      erroJogos = resultadosJogos.find((r) => r.error)?.error || null
      if (!erroJogos) break
      if (tentativa < 2) await new Promise((r) => setTimeout(r, 800 * (tentativa + 1)))
    }
    if (erroJogos) { setMsg('Erro ao gravar a rodada: ' + erroJogos.message); return false }
    onEtapa?.('Atualizando moral, caixa e artilharia…')
    const loteClubes = [...atualizacoes.entries()].map(([id, dados]) => ({ id, ...dados }))
    const loteGols = [...golsPorJogador.entries()]
      .map(([jogador_id, gols]) => ({ jogador_id, gols }))
    await Promise.all([
      (async () => {
        const { error: erroLote } = await supabaseManager
          .rpc('manager_atualizar_clubes', { p_lote: loteClubes })
        // Fallback linha a linha só pra lote pequeno: com o universo
        // inteiro são milhares de requisições no 4G e a conclusão da
        // rodada nunca chega (rodada gravada repetindo no start).
        if (erroLote && loteClubes.length <= 60) {
          await Promise.all(loteClubes.map(({ id, ...dados }) =>
            supabaseManager.from('manager_clubes').update(dados).eq('id', id)))
        }
      })(),
      (async () => {
        const { error: erroGols } = await supabaseManager
          .rpc('manager_somar_gols', { p_lote: loteGols })
        if (erroGols && loteGols.length <= 60) {
          await Promise.all(loteGols.map(({ jogador_id, gols }) => {
            const atual = elencos.find((j) => j.id === jogador_id)
            return supabaseManager.from('manager_elencos')
              .update({ gols_temporada: (atual?.gols_temporada || 0) + gols })
              .eq('id', jogador_id)
          }))
        }
      })(),
      Promise.all(eliminados.map((e) =>
        supabaseManager.from('manager_clube_competicoes').update({ status: 'eliminado' })
          .eq('universo_id', universo.id).eq('clube_id', e.clube_id)
          .eq('competicao', e.competicao).eq('temporada', universo.temporada)
      )),
      // Perdedor da 3ª fase / 3º do grupo da Libertadores entra na Sul-Americana.
      Promise.all(transferidos.map((t) =>
        supabaseManager.from('manager_clube_competicoes').upsert({
          universo_id: universo.id, clube_id: t.clube_id, competicao: 'Sul-Americana',
          temporada: universo.temporada, status: 'classificado',
          fase_entrada: t.fase_entrada,
          criterio: t.fase_entrada === 'playoff'
            ? '3º do grupo da Libertadores: playoffs da Sul-Americana'
            : 'Perdedor da 3ª fase preliminar da Libertadores: grupos da Sul-Americana',
        }, { onConflict: 'universo_id,clube_id,competicao,temporada' })
      )),
      Promise.all(campeoes.map((e) =>
        supabaseManager.from('manager_clube_competicoes').update({ status: 'campeao' })
          .eq('universo_id', universo.id).eq('clube_id', e.clube_id)
          .eq('competicao', e.competicao).eq('temporada', universo.temporada)
      )),
    ])
    onEtapa?.('Abrindo a exibição ao vivo…')
    return true
  }

  async function encerrarTemporada() {
    if (!universo || !ehAdminLiga) return
    if (!confirm('Encerrar a temporada? Brasileiro: 4 sobem e 4 caem entre A–D. Série D: os 4 piores caem pra sem divisão, e as vagas vêm dos melhores sem divisão no estadual (critério federativo).')) return
    setOcupado(true)
    const tabelas: Record<string, ReturnType<typeof tabelaManager>> = {}
    for (const div of ['A', 'B', 'C', 'D']) {
      tabelas[div] = tabelaManager(
        clubes.filter((c) => c.divisao === div),
        jogos.filter((j) => j.competicao === 'liga' && j.divisao === div)
      )
    }
    // Acesso/rebaixamento nacional só entre A–D; SEM não tem liga.
    const nova: Record<string, string> = {}
    for (const c of clubes) nova[c.id] = c.divisao
    const ordem = ['A', 'B', 'C', 'D']
    ordem.forEach((div, i) => {
      const tabela = tabelas[div]
      if (i > 0) for (const l of tabela.slice(0, 4)) nova[l.clube_id] = ordem[i - 1]
      for (const l of tabela.slice(-4)) nova[l.clube_id] = i < 3 ? ordem[i + 1] : 'SEM'
    })
    // Vagas na Série D pelo estadual: melhores sem divisão, 1 por estado primeiro.
    for (const id of classificadosSerieD) nova[id] = 'D'
    // Acesso/rebaixamento regional pelo regulamento: nas divisões de
    // acesso quem sobe são os 2 finalistas do mata-mata; rebaixamento
    // é pelos 2 piores da fase classificatória (2 caem, como no Paulistão).
    const novaRegional: Record<string, number> = {}
    for (const c of clubes) novaRegional[c.id] = divisaoRegionalDoClube(c, clubes)
    for (const uf of Object.keys(ESTADUAL_POR_UF)) {
      const doEstado = clubes.filter((c) => ufDoClube(c) === uf)
      const qtd = qtdDivisoesRegionais(uf, doEstado.length)
      for (let nivel = 1; nivel <= qtd; nivel++) {
        const nomeComp = nomesDivisoesRegionais(uf, doEstado.length)[nivel - 1]
        const jogosComp = jogos.filter((j) => j.competicao === nomeComp)
        const tab = tabelaManager(
          doEstado.filter((c) => divisaoRegionalDoClube(c, clubes) === nivel),
          jogosComp.filter((j) => j.rodada <= formatoEstadual(uf, nivel, doEstado.filter((c) => divisaoRegionalDoClube(c, clubes) === nivel).length).rodadasClassificatoria))
        const finalistas = nivel > 1 ? finalistasEstadual(jogosComp, formatoEstadual(uf, nivel, tab.length)) : []
        tab.forEach((l, i) => {
          if (finalistas.includes(l.clube_id)) novaRegional[l.clube_id] = nivel - 1
          else if (nivel > 1 && !finalistas.length && i < 2) novaRegional[l.clube_id] = nivel - 1
          if (movimentoRegional(nivel, qtd, i + 1, tab.length) === 'rebaixamento') {
            novaRegional[l.clube_id] = nivel + 1
          }
        })
      }
    }
    // Acesso/rebaixamento do mundo: entre divisões do mesmo país, pelo
    // número de vagas de cada liga (playoff decide campeão, tabela decide
    // quem sobe/cai onde não há mata-mata de acesso separado).
    const novaLigaPais: Record<string, string | null> = {}
    for (const c of clubes) novaLigaPais[c.id] = c.liga_pais || null
    const ordemPorLigaMundo: Record<string, string[]> = {}
    for (const liga of LIGAS_MUNDO) {
      const daLiga = clubes.filter((c) => c.liga_pais === liga.nome)
      if (!daLiga.length) continue
      ordemPorLigaMundo[liga.nome] = tabelaManager(daLiga,
        jogos.filter((j) => j.competicao === liga.nome)).map((l) => l.clube_id)
    }
    for (const liga of LIGAS_MUNDO) {
      const ordemLiga = ordemPorLigaMundo[liga.nome] || []
      if (!ordemLiga.length) continue
      const acima = LIGAS_MUNDO.find((l) => l.pais === liga.pais && l.nivel === liga.nivel - 1)
      const abaixo = LIGAS_MUNDO.find((l) => l.pais === liga.pais && l.nivel === liga.nivel + 1)
      const sobem = acima ? Math.max(1, numeroDoTexto(liga.acesso) || numeroDoTexto(acima.rebaixamento) || 2) : 0
      const caem = abaixo ? Math.max(1, numeroDoTexto(liga.rebaixamento) || numeroDoTexto(abaixo.acesso) || 2) : 0
      if (acima) for (const id of ordemLiga.slice(0, sobem)) novaLigaPais[id] = acima.nome
      if (abaixo) for (const id of ordemLiga.slice(-caem)) novaLigaPais[id] = abaixo.nome
    }
    const clubesNovaTemporada = clubes.map((c) => ({
      ...c, divisao: nova[c.id] || c.divisao,
      divisao_regional: novaRegional[c.id], liga_pais: novaLigaPais[c.id],
    }))
    const loteEncerrar = clubes.map((c) => ({
      id: c.id, divisao: nova[c.id] || c.divisao,
      divisao_regional: novaRegional[c.id], liga_pais: novaLigaPais[c.id],
      moral_torcida: 50, moral_elenco: 50,
    }))
    const { error: erroEncerrar } = await supabaseManager
      .rpc('manager_atualizar_clubes', { p_lote: loteEncerrar })
    if (erroEncerrar) {
      for (let i = 0; i < loteEncerrar.length; i += 100) {
        await Promise.all(loteEncerrar.slice(i, i + 100).map(({ id, ...dados }) =>
          supabaseManager.from('manager_clubes').update(dados).eq('id', id)))
      }
    }
    await supabaseManager.from('manager_elencos')
      .update({ gols_temporada: 0 }).eq('universo_id', universo.id)
    // Calendário da nova temporada, clube a clube, pelos critérios reais.
    const novaTemporada = universo.temporada + 1
    await supabaseManager.from('manager_clube_competicoes')
      .delete().eq('universo_id', universo.id).eq('temporada', novaTemporada)
    // Continental da nova temporada pelo regulamento: posição final na
    // Série A (G4 + G6) e campeão da Copa do Brasil com vaga garantida.
    const campeaoCopaId = clubeCompeticoes.find(
      (cc) => cc.competicao === 'Copa do Brasil' && cc.status === 'campeao')?.clube_id || null
    const ordemSerieA = (tabelas['A'] || []).map((l) => l.clube_id)
    const ordemPorPais: Record<string, string[]> = {}
    for (const liga of LIGAS_SUL_AMERICA) {
      const doPais = clubes.filter((c) => c.pais === liga.pais)
      ordemPorPais[liga.pais] = tabelaManager(doPais,
        jogos.filter((j) => j.competicao === liga.competicao)).map((l) => l.clube_id)
    }
    // Cada liga classifica pelos pré-requisitos do país: ordem final da
    // liga nacional + campeões da Libertadores, da Sul-Americana e da
    // Copa do Brasil, com a fase de entrada de cada vaga do regulamento.
    ordemPorPais['Brasil'] = ordemSerieA
    const campeaoLibertadoresId = clubeCompeticoes.find(
      (cc) => cc.competicao === 'Libertadores' && cc.status === 'campeao')?.clube_id || null
    const campeaoSulAmericanaId = clubeCompeticoes.find(
      (cc) => cc.competicao === 'Sul-Americana' && cc.status === 'campeao')?.clube_id || null
    const continental = classificarContinentalNovaTemporada({
      ordemPorPais, campeaoLibertadoresId, campeaoSulAmericanaId,
      campeaoCopaBrasilId: campeaoCopaId,
    })
    const campeoesPorCompeticao: Record<string, string | null> = {}
    for (const cc of clubeCompeticoes) {
      if (cc.status === 'campeao') campeoesPorCompeticao[cc.competicao] = cc.clube_id
    }
    const entradas = clubesNovaTemporada.flatMap((c) =>
      calendarioDoClube(c, clubesNovaTemporada, { ordemSerieA, campeaoCopaId, ordemPorPais })
        .filter((e) => e.competicao !== 'Libertadores' && e.competicao !== 'Sul-Americana'
          && !NOMES_COMPETICOES_MUNDO.includes(e.competicao))
        .map((e) => ({
          universo_id: universo.id, clube_id: c.id, competicao: e.competicao,
          temporada: novaTemporada, status: e.status, criterio: e.criterio, fase_entrada: null as string | null,
        }))
    )
    for (const e of continental) entradas.push({
      universo_id: universo.id, clube_id: e.clube_id, competicao: e.competicao,
      temporada: novaTemporada, status: 'classificado',
      fase_entrada: e.faseEntrada,
      criterio: `${e.criterio} · entra na ${NOME_FASE_ENTRADA[e.faseEntrada]}`,
    })
    // Continentais do mundo da nova temporada pelos critérios de cada país.
    for (const e of classificarMundoNovaTemporada({
      ordemPorLiga: ordemPorLigaMundo, campeoes: campeoesPorCompeticao,
    })) entradas.push({
      universo_id: universo.id, clube_id: e.clube_id, competicao: e.competicao,
      temporada: novaTemporada, status: 'classificado',
      fase_entrada: e.faseEntrada, criterio: e.criterio,
    })
    // Intercontinental FIFA: campeões continentais desta temporada.
    for (const e of inscritosIntercontinental(campeoesPorCompeticao)) entradas.push({
      universo_id: universo.id, clube_id: e.clube_id, competicao: e.competicao,
      temporada: novaTemporada, status: 'classificado',
      fase_entrada: e.faseEntrada, criterio: e.criterio,
    })
    // Copa do Mundo de Clubes: vagas do próximo Mundial pelos campeões
    // continentais + ranking (força) de cada confederação, 2 por país.
    const anoMundial = proximoMundialClubes(universo.temporada)
    const campeoesPorConfed: Record<string, string[]> = {}
    const principalPorConfed: Record<string, string> = {
      UEFA: 'Champions League', CONMEBOL: 'Libertadores',
      Concacaf: 'Concacaf Champions Cup', AFC: 'AFC Champions League Elite',
      CAF: 'CAF Champions League', OFC: 'OFC Champions League',
    }
    for (const [confed, comp] of Object.entries(principalPorConfed)) {
      const campeao = campeoesPorCompeticao[comp]
      campeoesPorConfed[confed] = campeao ? [campeao] : []
    }
    const rankingPorConfed: Record<string, string[]> = {}
    const paisPorClube: Record<string, string> = {}
    for (const c of clubes) paisPorClube[c.id] = c.pais || 'Brasil'
    for (const confed of ['UEFA', 'CONMEBOL', 'Concacaf', 'AFC', 'CAF', 'OFC']) {
      rankingPorConfed[confed] = clubes
        .filter((c) => confederacaoDoPais(c.pais || 'Brasil') === confed)
        .sort((a, b) => b.forca - a.forca).map((c) => c.id)
    }
    const classificadosMundial = classificarMundialClubes({
      campeoesPorConfed, rankingPorConfed, paisPorClube,
    })
    await supabaseManager.from('manager_clube_competicoes').delete()
      .eq('universo_id', universo.id).eq('temporada', anoMundial)
      .eq('competicao', 'Copa do Mundo de Clubes FIFA')
    for (let i = 0; i < classificadosMundial.length; i += 200) {
      await supabaseManager.from('manager_clube_competicoes').insert(
        classificadosMundial.slice(i, i + 200).map((e) => ({
          universo_id: universo.id, clube_id: e.clube_id,
          competicao: 'Copa do Mundo de Clubes FIFA', temporada: anoMundial,
          status: 'classificado', fase_entrada: e.confederacao,
          criterio: `${e.criterio} · Mundial de ${anoMundial} (32 clubes)`,
        })))
    }
    for (let i = 0; i < entradas.length; i += 500) {
      await supabaseManager.from('manager_clube_competicoes').insert(entradas.slice(i, i + 500))
    }
    await supabaseManager.from('manager_universos').update({
      temporada: novaTemporada, rodada_atual: 0,
      fase_atual: 'estadual', rodada_fase: 0,
    }).eq('id', universo.id)
    await supabaseManager.from('manager_eventos').insert({
      universo_id: universo.id, tipo: 'temporada',
      descricao: `Temporada ${universo.temporada} encerrada: acesso/rebaixamento nacional e vagas da Série D pelo estadual (${classificadosSerieD.map((id) => nomeClube(id)).join(', ') || 'nenhuma'})`,
    })
    setMsg(`Temporada ${universo.temporada} encerrada. ${novaTemporada} começa pelos estaduais, como na vida real. Vagas na Série D pelo regional: ${classificadosSerieD.map((id) => nomeClube(id)).join(', ') || 'nenhuma — estadual não foi jogado'}.`)
    setAba('calendario')
    setOcupado(false)
    carregar()
  }

  async function alternarCompeticao(comp: CompeticaoManager) {
    if (!ehAdminLiga) return
    await supabaseManager.from('manager_competicoes').update({ ativa: !comp.ativa }).eq('id', comp.id)
    carregar()
  }

  async function alternarAberto(clube: ClubeManagerRow) {
    if (!ehAdminLiga) return
    await supabaseManager.from('manager_clubes').update({ aberto_humano: !clube.aberto_humano }).eq('id', clube.id)
    carregar()
  }

  const janelaAberta = !!universo?.janela_aberta &&
    (!universo.janela_abre_em || new Date(universo.janela_abre_em) <= new Date()) &&
    (!universo.janela_fecha_em || new Date(universo.janela_fecha_em) >= new Date())
  const direitosDoJogador = useCallback(
    (jogadorId: string) => direitos.filter((d) => d.jogador_id === jogadorId)
      .sort((a, b) => b.percentual - a.percentual),
    [direitos]
  )
  const semAcento = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const temFiltroTransf = !!(filtroPosicaoTransf || filtroNacionalidadeTransf ||
    filtroLigaTransf || filtroClubeTransf || filtroOverallTransf)
  const alvos = useMemo(() => {
    if (!meuClube) return []
    if (buscaJogador.trim().length < 2 && !temFiltroTransf) return []
    const enriquecidos = enriquecerJogadoresTransferencia(elencos, clubes, clubeCompeticoes)
    return filtrarJogadoresTransferencia(enriquecidos, {
      busca: buscaJogador.trim().length >= 2 ? buscaJogador : undefined,
      posicao: filtroPosicaoTransf || undefined,
      nacionalidade: filtroNacionalidadeTransf || undefined,
      liga: filtroLigaTransf || undefined,
      clube: filtroClubeTransf || undefined,
      overallMin: filtroOverallTransf ? Number(filtroOverallTransf) : undefined,
      excluirClubeId: meuClube.id,
      limite: 30,
    })
  }, [elencos, clubes, clubeCompeticoes, meuClube, buscaJogador, temFiltroTransf,
    filtroPosicaoTransf, filtroNacionalidadeTransf, filtroLigaTransf,
    filtroClubeTransf, filtroOverallTransf])
  const nacionalidadesTransf = useMemo(() => [...new Set(
    elencos.map((j) => j.nacionalidade).filter(Boolean) as string[])].sort(), [elencos])
  const ligasTransf = useMemo(() => [
    { valor: 'A', rotulo: '🇧🇷 Brasileirão Série A' },
    { valor: 'B', rotulo: '🇧🇷 Brasileirão Série B' },
    { valor: 'C', rotulo: '🇧🇷 Brasileirão Série C' },
    { valor: 'D', rotulo: '🇧🇷 Brasileirão Série D' },
    ...[...new Set(clubes.map((c) => c.liga_pais).filter(Boolean) as string[])]
      .sort().map((nome) => ({ valor: nome, rotulo: nome })),
  ], [clubes])
  const jogadorAlvo = elencos.find((j) => j.id === jogadorAlvoId) || null
  const propostasDoMeuClube = meuClube
    ? propostas.filter((pr) => pr.clube_comprador_id === meuClube.id || pr.clube_vendedor_id === meuClube.id)
    : []

  // Detalhes do elenco (foto/valor/salário/origem) e direitos não vêm
  // no pacote do universo: busca só pros jogadores da tela aberta
  // (elenco do clube, resultados da busca de transferência).
  const detalhesBuscadosRef = useRef<Set<string>>(new Set())
  const direitosBuscadosRef = useRef<Set<string>>(new Set())
  useEffect(() => {
    if (!universo || !elencos.length) return
    const clubesTela = new Set<string>()
    if (aba === 'clube' && clubePaginaId) clubesTela.add(clubePaginaId)
    if (aba === 'elenco' && clubeElencoId) clubesTela.add(clubeElencoId)
    if (meuClube) clubesTela.add(meuClube.id)
    const ids = new Set<string>()
    for (const j of elencos) if (clubesTela.has(j.clube_id)) ids.add(j.id)
    for (const j of alvos) ids.add(j.id)
    if (jogadorAlvoId) ids.add(jogadorAlvoId)
    const faltamDetalhes = [...ids].filter((id) => !detalhesBuscadosRef.current.has(id))
    const faltamDireitos = [...ids].filter((id) => !direitosBuscadosRef.current.has(id))
    if (!faltamDetalhes.length && !faltamDireitos.length) return
    faltamDetalhes.forEach((id) => detalhesBuscadosRef.current.add(id))
    faltamDireitos.forEach((id) => direitosBuscadosRef.current.add(id))
    ;(async () => {
      if (faltamDetalhes.length) {
        const { data } = await supabaseManager.from('manager_elencos')
          .select('id, imagem_url, clube_origem, nacionalidade, valor, salario, fonte, base_jogador_id')
          .in('id', faltamDetalhes)
        if (data?.length) {
          const porId = new Map((data as ElencoManagerRow[]).map((d) => [d.id, d]))
          setElencos((anteriores) => anteriores.map((j) => {
            const d = porId.get(j.id)
            return d ? { ...j, imagem_url: d.imagem_url, clube_origem: d.clube_origem,
              nacionalidade: d.nacionalidade, valor: d.valor, salario: d.salario,
              fonte: d.fonte, base_jogador_id: d.base_jogador_id } : j
          }))
        }
      }
      if (faltamDireitos.length) {
        const { data } = await supabaseManager.from('manager_direitos')
          .select('*').eq('universo_id', universo.id)
          .in('jogador_id', faltamDireitos)
        if (data?.length) {
          setDireitos((anteriores) => {
            const chaves = new Set(anteriores.map((d) => `${d.jogador_id}|${d.clube_id}`))
            return [...anteriores, ...(data as DireitoManagerRow[])
              .filter((d) => !chaves.has(`${d.jogador_id}|${d.clube_id}`))]
          })
        }
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universo?.id, aba, secaoClube, clubePaginaId, clubeElencoId,
      meuClube?.id, alvos, jogadorAlvoId, elencos.length > 0])

  // Extrato do meu clube (salário dia 5, bônus): carrega ao abrir
  // Finanças, sem pesar o pacote do universo.
  useEffect(() => {
    if (!meuClube || secaoClube !== 'financas') return
    let vivo = true
    supabaseManager.from('manager_extrato')
      .select('id, tipo, descricao, valor, saldo_apos, data_calendario, created_at')
      .eq('clube_id', meuClube.id)
      .order('created_at', { ascending: false }).limit(30)
      .then(({ data }) => { if (vivo && data) setExtrato(data as typeof extrato) })
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meuClube?.id, secaoClube])

  async function definirJanela(aberta: boolean) {
    if (!universo || !sessao || ocupado) return
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_definir_janela', {
      p_universo: universo.id, p_aberta: aberta,
      p_abre_em: janelaAbre ? new Date(janelaAbre).toISOString() : null,
      p_fecha_em: janelaFecha ? new Date(janelaFecha).toISOString() : null,
      p_ator_manager_id: sessao.manager_usuario_id,
    })
    setMsg(error || !data?.ok ? 'Não consegui mexer na janela (só ADM do Manager).'
      : aberta ? '🪟 Janela de transferências aberta. Máquina e humano já podem negociar.'
               : '🪟 Janela fechada. Ninguém negocia até o ADM abrir de novo.')
    setOcupado(false); carregar()
  }

  async function rodarMercadoMaquina() {
    if (!universo || ocupado) return
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_rodar_mercado_maquina', {
      p_universo: universo.id, p_max: 12,
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'janela_fechada' ? 'Janela fechada: abre a janela antes de rodar o mercado da máquina.'
        : 'Erro ao rodar o mercado da máquina.')
    } else {
      const exemplos = (data.exemplos || []).slice(0, 3)
        .map((e: { comprador: string; jogador: string; vendedor: string; valor: number; percentual: number }) =>
          `${e.comprador} ← ${e.jogador} (${e.vendedor}) R$ ${e.valor} mi/${e.percentual}%`).join(' · ')
      setMsg(`🤖 Mercado da máquina: ${data.transferencias} transferências, ${data.propostas_para_humano} propostas pra humano, ${data.recusadas} recusadas. ${exemplos}`)
    }
    setOcupado(false); carregar()
  }

  async function propor() {
    if (!meuClube || !jogadorAlvo || !sessao || ocupado) return
    const valor = Number(valorProposta.replace(',', '.'))
    if (!valor || valor <= 0) { setMsg('Informa o valor da proposta em R$ mi.'); return }
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_criar_proposta', {
      p_jogador: jogadorAlvo.id, p_comprador: meuClube.id, p_valor: valor,
      p_percentual: percentualProposta, p_ator_manager_id: sessao.manager_usuario_id,
      p_origem: 'humano',
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'janela_fechada' ? 'Janela fechada: ninguém negocia agora.'
        : data?.erro === 'caixa_insuficiente' ? 'Teu caixa não cobre essa proposta.'
        : data?.erro === 'fatia_menor_que_socio' ? `Fatia menor ou igual à do sócio (${data.percentual_socio}%) é bloqueada — máximo 2 donos.`
        : data?.erro === 'proposta_ja_pendente' ? 'Já tem proposta tua pendente por esse jogador.'
        : 'Não consegui registrar a proposta.')
    } else if (data.status === 'aceita') {
      setMsg(`✅ ${nomeClube(data.vendedor === meuClube.nome ? '' : jogadorAlvo.clube_id)} aceitou: ${jogadorAlvo.nome} é do ${meuClube.nome} por R$ ${valor} mi (${percentualProposta}% dos direitos).`)
    } else if (data.status === 'recusada') {
      setMsg(`🚫 Proposta recusada pela máquina. Justo era R$ ${data.justo} mi por ${percentualProposta}%.`)
    } else if (data.status === 'aguardando_humano') {
      setMsg('📨 Proposta enviada. O técnico humano do outro clube responde na aba Transferências dele.')
    } else {
      setMsg('↩️ A máquina contrapropôs — confere nas tuas propostas abaixo e aceita, recusa ou contrapropõe de volta.')
    }
    setOcupado(false); carregar()
  }

  async function responder(proposta: PropostaManagerRow, acao: 'aceitar' | 'recusar' | 'contraproposta') {
    if (!sessao || ocupado) return
    const valor = Number((contraValores[proposta.id] || '').replace(',', '.'))
    if (acao === 'contraproposta' && (!valor || valor <= 0)) {
      setMsg('Informa o valor da contraproposta em R$ mi.'); return
    }
    setOcupado(true)
    const { data, error } = await supabaseManager.rpc('manager_responder_proposta', {
      p_proposta: proposta.id, p_acao: acao,
      p_valor: acao === 'contraproposta' ? valor : null,
      p_percentual: acao === 'contraproposta' ? (contraPercentuais[proposta.id] ?? proposta.percentual) : null,
      p_ator_manager_id: sessao.manager_usuario_id,
    })
    if (error || !data?.ok) {
      setMsg(data?.erro === 'janela_fechada' ? 'Janela fechada: ninguém negocia agora.'
        : data?.erro === 'caixa_insuficiente' ? 'Caixa do comprador não cobre mais esse valor.'
        : 'Não consegui responder essa proposta.')
    } else if (data.status === 'aceita') {
      setMsg(`✅ Transferência fechada: ${data.jogador} agora é do ${data.comprador} por R$ ${data.valor} mi (${data.percentual}% dos direitos).`)
    } else if (data.status === 'recusada') {
      setMsg('Proposta recusada e registrada no BID.')
    } else {
      setMsg('↩️ Contraproposta enviada — o outro lado responde, e se for máquina ela decide na hora.')
    }
    setOcupado(false); carregar()
  }

  const clubesFiltrados = clubes.filter((c) =>
    c.nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .includes(busca.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''))
  )


  // Elenco completo pré-jogo: TODOS os jogadores do clube aparecem —
  // titulares, banco e fora do banco — agrupados por setor, sem
  // esconder ninguém (setor desconhecido cai em "Outros").
  const renderElencoCompletoPreJogo = (
    clube: ClubeManagerRow,
    titularesIds: (string | null)[],
    reservasIds: string[]
  ) => {
    const elenco = elencoDoClube(clube.id)
    const setores: [string, string][] = [
      ['GOL', '🧤 Goleiros'], ['DEF', '🛡️ Defesa'],
      ['MEI', '🎩 Meio-campo'], ['ATA', '⚽ Ataque'], ['OUTROS', '👥 Outros'],
    ]
    const setorDe = (j: ElencoManagerRow) =>
      ['GOL', 'DEF', 'MEI', 'ATA'].includes(j.setor) ? j.setor : 'OUTROS'
    const selo = (j: ElencoManagerRow) =>
      titularesIds.includes(j.id) ? '⭐ Titular'
        : reservasIds.includes(j.id) ? '🪑 Banco' : 'Fora do banco'
    return (
      <div className="mt-5">
        <h4 className="font-black italic">
          👥 Elenco completo pré-jogo ({elenco.length} jogadores)
        </h4>
        <p className="mt-1 text-xs font-bold text-white/55">
          {titularesIds.filter(Boolean).length} titulares · {reservasIds.length} no banco ·{' '}
          {elenco.length - titularesIds.filter(Boolean).length - reservasIds.length} fora do banco.
          Ninguém fica escondido.
        </p>
        {elenco.length === 0
          ? <p className="mt-2 text-sm font-bold text-white/55">
              Elenco ainda não pesquisado pra este clube (pendência dos clubes pequenos).
            </p>
          : setores.map(([setor, rotulo]) => {
              const doSetor = elenco.filter((j) => setorDe(j) === setor)
                .sort((a, b) => b.overall - a.overall)
              if (!doSetor.length) return null
              return (
                <div key={setor} className="mt-3">
                  <p className="text-xs font-black uppercase tracking-widest text-emerald-300">
                    {rotulo} ({doSetor.length})
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {doSetor.map((j) => (
                      <span key={j.id}
                        className={`rounded-full px-3 py-1.5 text-xs font-black ring-1 ${
                          titularesIds.includes(j.id)
                            ? 'bg-emerald-400/20 ring-emerald-300/60'
                            : reservasIds.includes(j.id)
                              ? 'bg-white/10 ring-white/25'
                              : 'bg-white/5 text-white/55 ring-white/10'}`}>
                        {j.posicao} {j.nome} · {j.overall} · {selo(j)}
                      </span>
                    ))}
                  </div>
                </div>
              )
            })}
      </div>
    )
  }

  const renderElencoClube = (clube: ClubeManagerRow, naPaginaDoClube = false) => (
        
          <section className="mt-4">
            <CabecalhoClube pagina="Elenco" clubeNome={clube.nome}
              tecnico={clube.dono_manager_id ? clube.dono_usuario : 'Simulação'} identidadeLocal
              subtitulo={`${NOME_DIVISAO[clube.divisao]} · Força ${forcaDoElenco(elencoDoClube(clube.id))} (média dos titulares) · ${elencoDoClube(clube.id).filter((j) => j.origem_tipo === 'clube_real').length} jogadores do clube real · ${elencoDoClube(clube.id).filter((j) => j.origem_tipo === 'complemento_regional').length} complementos regionais da base. Complemento regional é jogador real sul-americano, com clube de origem na carta — nenhum nome inventado.`}>
              <select value={clube.id} onChange={(e) => { const alvo = clubes.find((c) => c.id === e.target.value); if (naPaginaDoClube && alvo) abrirClube(alvo, 'elenco'); else setClubeElencoId(e.target.value) }}
                className="rounded-xl bg-[#0a2418] p-3 font-black ring-1 ring-white/20">
                {[...clubes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => (
                  <option key={c.id} value={c.id}>{c.nome} ({c.divisao === 'EXT' ? `🌎 ${c.pais}` : c.divisao === 'SEM' ? 'Sem divisão' : `Série ${c.divisao}`})</option>
                ))}
              </select>
            </CabecalhoClube>
            <p className="mt-3 text-sm font-black text-emerald-200">
              Elenco completo: {elencoDoClube(clube.id).length} jogadores
            </p>
            {(['GOL','DEF','MEI','ATA','OUTROS'] as const).map((setor) => (
              <div key={setor} className="mt-6">
                <h3 className="mb-3 text-lg font-black italic">
                  {setor === 'GOL' ? '🧤 Goleiros' : setor === 'DEF' ? '🛡️ Defesa' : setor === 'MEI' ? '🎩 Meio-campo' : setor === 'ATA' ? '⚽ Ataque' : '👥 Outros'}
                </h3>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                  {elencoDoClube(clube.id)
                    .filter((j) => (['GOL','DEF','MEI','ATA'].includes(j.setor) ? j.setor : 'OUTROS') === setor)
                    .sort((a, b) => Number(b.titular) - Number(a.titular) || b.overall - a.overall)
                    .map((j) => (
                      <div key={j.id}>
                        <CardJogador compacta modo="elenco" jogador={{
                          id: j.id, nome: j.nome, posicao: j.posicao, overall: j.overall,
                          valor: j.valor, salario: j.salario, nacionalidade: j.nacionalidade,
                          time_origem: j.clube_origem, imagem_url: j.imagem_url,
                        }} />
                        <p className="mt-1 text-center text-[10px] font-black leading-tight text-white/65">
                          {j.titular ? `⭐ Titular${j.posicao_escalacao ? ` (${j.posicao_escalacao})` : ''}` : j.reserva ? '🪑 Reserva' : 'Fora do banco'} · {j.origem_tipo === 'clube_real' ? 'Clube real' : 'Complemento regional'}
                          {j.gols_temporada > 0 ? ` · ⚽ ${j.gols_temporada}` : ''}
                        </p>
                        <p className="text-center text-[10px] font-black leading-tight text-fuchsia-200/90">
                          Direitos: {direitosDoJogador(j.id).map((d) => `${nomeClube(d.clube_id)} ${d.percentual}%`).join(' · ') || `${clube.nome} 100%`}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </section>
  )

  // Posição atual do clube: tabela da divisão nacional, ou do estadual
  // pra quem não tem divisão.
  const posicaoDoClube = (clube: ClubeManagerRow): string => {
    if (clube.divisao !== 'SEM') {
      const tab = tabelaManager(
        clubes.filter((c) => c.divisao === clube.divisao),
        jogos.filter((j) => j.competicao === 'liga' && j.divisao === clube.divisao))
      const i = tab.findIndex((l) => l.clube_id === clube.id)
      return i >= 0 ? `${i + 1}º na ${NOME_DIVISAO[clube.divisao]}` : NOME_DIVISAO[clube.divisao]
    }
    const uf = ufDoClube(clube)
    const tab = tabelaManager(
      clubes.filter((c) => ufDoClube(c) === uf),
      jogos.filter((j) => j.competicao === competicaoRegionalDoClube(clube, clubes) || j.competicao === ESTADUAL_POR_UF[uf]))
    const i = tab.findIndex((l) => l.clube_id === clube.id)
    return i >= 0 ? `${i + 1}º no ${ESTADUAL_POR_UF[uf]}` : 'Sem divisão nacional'
  }

  // Próximo compromisso pelo calendário real (mesma geração da
  // simulação), com nome da fase na contagem da própria competição:
  // Paulistão Quartas/Semifinal/Final, depois Brasileirão rodada 1
  // ou Libertadores na pré-fase dele (Bruno, 2026-12-29).
  const proximoConfrontoDoClube = (clube: ClubeManagerRow): ProximoConfronto<ClubeManagerRow> | null => {
    if (faseAtual === 'estadual' && (!clube.pais || clube.pais === 'Brasil')) {
      const uf = ufDoClube(clube)
      const nivel = divisaoRegionalDoClube(clube, clubes)
      const grupo = clubes.filter((c) => ufDoClube(c) === uf &&
        divisaoRegionalDoClube(c, clubes) === nivel)
        .sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
      if (grupo.length < 2) return null
      const formato = formatoEstadual(uf, nivel, grupo.length)
      const regional = competicaoRegionalDoClube(clube, clubes)
      const rodada = rodadaFase + 1
      const previos = jogos.filter((j) =>
        j.competicao === regional || (nivel === 1 && j.competicao === ESTADUAL_POR_UF[uf]))
      // Mata-mata atrasado entra na próxima data mesmo depois da
      // rodada prevista da final (semi do Paulistão na rodada 13).
      const conf = confrontosEstadual(grupo, previos, formato, rodada)
        .find((c) => c.mandante_id === clube.id || c.visitante_id === clube.id)
      if (!conf) return null
      const etapa = conf.fase
      const mandante = clubesPorId.get(conf.mandante_id)
      const visitante = clubesPorId.get(conf.visitante_id)
      if (!mandante || !visitante) return null
      const emCasa = mandante.id === clube.id
      return {
        competicao: regional, rodada,
        fase: rotuloFaseDoJogo({ competicao: regional, rodada }, { etapaEstadual: etapa }),
        mandante, visitante, emCasa,
        adversario: emCasa ? visitante : mandante,
      }
    }
    if (clube.divisao === 'SEM' || clube.divisao === 'EXT' || ultimaRodada + 1 > 38) return null
    return montarProximoConfronto({
      clube,
      grupo: clubes.filter((c) => c.divisao === clube.divisao),
      competicao: NOME_DIVISAO[clube.divisao],
      rodada: ultimaRodada + 1,
      fase: `rodada ${ultimaRodada + 1}`,
      gerarRodada,
    })
  }

  const proximoJogoDoClube = (clube: ClubeManagerRow): string => {
    const confronto = proximoConfrontoDoClube(clube)
    if (confronto) {
      return `${confronto.competicao} · ${confronto.fase || `rodada ${confronto.rodada}`}: ${confronto.emCasa ? '🏠' : '✈️'} vs ${confronto.adversario.nome}`
    }
    if (faseAtual === 'estadual') {
      // Sem jogo no estadual (eliminado ou estadual dele acabou):
      // a próxima competição vem com nome e contagem próprios.
      const inscrito = clubeCompeticoes.find((cc) => cc.clube_id === clube.id &&
        (cc.competicao === 'Libertadores' || cc.competicao === 'Sul-Americana') &&
        cc.status !== 'eliminado')
      if (inscrito?.fase_entrada?.startsWith('pre')) {
        return `${inscrito.competicao} · ${nomeEtapaExibicao(`${inscrito.fase_entrada}-ida`)}: adversário a definir`
      }
      if (clube.divisao !== 'SEM' && clube.divisao !== 'EXT') {
        const daDivisao = clubes.filter((c) => c.divisao === clube.divisao)
        const jogo = gerarRodada(daDivisao, 1)
          .find((j) => j.mandante.id === clube.id || j.visitante.id === clube.id)
        const adversario = jogo
          ? (jogo.mandante.id === clube.id ? jogo.visitante : jogo.mandante) : null
        return `${NOME_DIVISAO[clube.divisao]} · rodada 1${adversario ? `: ${jogo!.mandante.id === clube.id ? '🏠' : '✈️'} vs ${adversario.nome}` : ''}`
      }
      if (clube.liga_pais) return `${clube.liga_pais}: próximo jogo no calendário da liga`
      return 'Sem divisão nacional: aguarda a vaga na Série D pela campanha no estadual'
    }
    if (clube.divisao === 'SEM') {
      return 'Sem divisão nacional: aguarda a vaga na Série D pela campanha no estadual'
    }
    if (clube.divisao === 'EXT') {
      return clube.liga_pais
        ? `${clube.liga_pais}: próximo jogo no calendário da liga`
        : 'Próximo jogo no calendário da liga do país'
    }
    return 'Temporada nacional encerrada'
  }

  const renderCalendarioDoClube = (clube: ClubeManagerRow) => (
    <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
      <h3 className="text-xl font-black italic">📅 Calendário do {clube.nome} · temporada {universo?.temporada}</h3>
      <p className="mt-1 text-sm font-bold text-white/60">Próximo jogo: {proximoJogoDoClube(clube)}</p>
      <p className="mt-1 text-xs font-bold text-white/50">
        Ano inteiro agendado desde 01/01/{universo?.temporada}: mata-mata com vaga a definir,
        preenchendo conforme os resultados. É só ir dando o start nas datas.
      </p>
      <div className="mt-4 grid gap-2">
        {calendarioDoClube(clube, clubes, { temporada: universo?.temporada }).map((e, i) => {
          const registro = clubeCompeticoes.find(
            (cc) => cc.clube_id === clube.id && cc.competicao === e.competicao)
          const status = registro?.status || e.status
          return (
            <div key={e.competicao} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
              <span className="text-lg font-black text-emerald-300">{i + 1}</span>
              <div className="min-w-0">
                <p className="font-black">{e.competicao}</p>
                <p className="text-xs font-bold text-white/55">{e.periodo} · {e.criterio}</p>
              </div>
              <span className={`ml-auto rounded-full px-3 py-1 text-xs font-black ${status === 'classificado' ? 'bg-emerald-400/25 text-emerald-100' : status === 'campeao' ? 'bg-yellow-300 text-black' : status === 'eliminado' ? 'bg-red-400/25 text-red-100' : 'bg-white/10 text-white/70'}`}>
                {status === 'classificado' ? '✅ Classificado' : status === 'campeao' ? '🏆 Campeão' : status === 'eliminado' ? 'Eliminado' : '⏳ A definir no estadual'}
              </span>
            </div>
          )
        })}
      </div>
      <h4 className="mt-5 text-sm font-black uppercase italic tracking-wide text-emerald-300">
        🗓️ Datas do {clube.nome} no ano
      </h4>
      <div className="mt-2 grid max-h-[28rem] gap-2 overflow-y-auto pr-1">
        {(clube.id === clubeCalendario?.id ? agendaDoMeuClube
          : calendarioAnualDoClube(clube, clubes, universo?.temporada || 2026,
              progressoUniverso, clubeCompeticoes.filter((cc) => cc.clube_id === clube.id))
        ).map((item) => (
          <div key={item.ordem}
            className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${item.status === 'atual' ? 'bg-emerald-400/20 ring-emerald-300/60' : item.status === 'concluido' ? 'bg-white/[0.03] opacity-60 ring-white/10' : 'bg-white/5 ring-white/10'}`}>
            <span className="w-24 shrink-0 text-sm font-black text-emerald-300">
              {formatarDataCalendario(item.data)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-black">{tituloDataDoClube(item.fase, item.rodada, clube)}</p>
              <p className="text-xs font-bold leading-relaxed text-white/55">{item.doClube.join(' · ')}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-black ${item.status === 'atual' ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white/65'}`}>
              {item.status === 'atual' ? '▶ Próxima — dar start' : item.status === 'concluido' ? '✅ Jogada' : '📅 Agendada'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )

  const renderTransferenciasDoClube = (clube: ClubeManagerRow) => {
    const props = propostas.filter(
      (pr) => pr.clube_comprador_id === clube.id || pr.clube_vendedor_id === clube.id)
    const bid = eventos.filter((ev) => ev.clube_id === clube.id ||
      props.some((pr) => ev.descricao.includes(nomeClube(pr.clube_comprador_id)) &&
        ev.descricao.includes(nomeClube(pr.clube_vendedor_id))))
    return (
      <div className="space-y-4">
        <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
          <h3 className="text-xl font-black italic">💸 Transferências do {clube.nome}</h3>
          <p className="mt-1 text-sm font-bold text-white/60">
            Janela {janelaAberta ? '🟢 aberta' : '🔴 fechada'} · Caixa R$ {Number(clube.caixa).toFixed(1)} mi
          </p>
          {meuClube?.id === clube.id && (
            <button onClick={() => setAba('transferencias')}
              className="mt-3 rounded-full bg-fuchsia-300 px-5 py-2.5 font-black text-black">
              Propor / responder propostas
            </button>
          )}
          {props.length === 0
            ? <p className="mt-3 text-sm font-bold text-white/55">Nenhuma proposta envolvendo o clube ainda.</p>
            : <div className="mt-3 grid gap-2">
                {props.map((pr) => {
                  const jog = elencos.find((j) => j.id === pr.jogador_id)
                  return (
                    <p key={pr.id} className="rounded-2xl bg-white/5 px-4 py-3 text-sm font-bold ring-1 ring-white/10">
                      {nomeClube(pr.clube_comprador_id)} → {jog?.nome || 'Jogador'} ({jog?.posicao} {jog?.overall}) do {nomeClube(pr.clube_vendedor_id)}
                      <span className="ml-2 rounded-full bg-fuchsia-400/25 px-2.5 py-1 text-xs font-black text-fuchsia-100">
                        R$ {Number(pr.valor).toFixed(1)} mi · {pr.percentual}%
                      </span>
                      <span className="ml-2 rounded-full bg-white/10 px-2.5 py-1 text-xs font-black text-white/70">
                        {pr.status === 'pendente' ? '⏳ Pendente' : pr.status === 'aceita' ? '✅ Aceita' : pr.status === 'recusada' ? '🚫 Recusada' : pr.status}
                      </span>
                      {pr.motivo && <span className="block text-xs font-bold text-white/55">{pr.motivo}</span>}
                    </p>
                  )
                })}
              </div>}
        </div>
        {bid.length > 0 && (
          <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h3 className="text-xl font-black italic">📋 BID do clube</h3>
            <div className="mt-3 grid gap-2">
              {bid.slice(0, 20).map((ev) => (
                <p key={ev.id} className="rounded-2xl bg-white/5 px-4 py-3 text-sm font-bold ring-1 ring-white/10">
                  {ev.descricao}
                  <span className="block text-xs font-bold text-white/45">{new Date(ev.created_at).toLocaleString('pt-BR')}</span>
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  // Escalação tática numa tela só (Bruno, 2026-12-29): campinho com
  // todas as formações, tática dentro da escalação (nada de campo à
  // parte), barrinha de cansaço em cada jogador, reservas ao lado do
  // campinho e troca titular/reserva clicando. Visitante só lê.
  const renderEscalacaoDoClube = (clube: ClubeManagerRow) => {
    const elenco = elencoDoClube(clube.id)
    const souTecnico = meuClube?.id === clube.id
    const mediaElenco = mediaOverallElenco(elenco)
    const efeitosTatica: Record<string, string> = {
      defensiva: 'Fecha a casinha: sofre menos, cria menos.',
      equilibrada: 'Ataque e defesa no mesmo peso.',
      ofensiva: 'Marca mais, deixa espaço atrás.',
      pressao_total: 'Sufoca o adversário, vaza no contra-ataque.',
    }
    const barraCansaco = (j: ElencoManagerRow) => {
      const energia = Math.max(0, Math.min(100, j.energia ?? 100))
      return (
        <span className="mt-0.5 block">
          <span className="block h-1 overflow-hidden rounded-full bg-white/20">
            <span className={`block h-full rounded-full bg-gradient-to-r ${corEnergia(energia)}`}
              style={{ width: `${energia}%` }} />
          </span>
        </span>
      )
    }
    // Campinho + reservas ao lado, compartilhado entre técnico e visitante.
    const campinhoComReservas = (
      formacao: string, titulares: (string | null)[], reservas: string[],
      editavel: boolean,
      aoClicarTitular?: (slotIdx: number) => void,
      aoClicarReserva?: (j: ElencoManagerRow) => void,
      aoAlternarBanco?: (j: ElencoManagerRow) => void
    ) => {
      const slots = slotsDaFormacao(formacao)
      const coords = coordenadasCampinho(formacao)
      const porId = new Map(elenco.map((j) => [j.id, j]))
      const foraDoBanco = elenco
        .filter((j) => !titulares.includes(j.id) && !reservas.includes(j.id))
        .sort((a, b) => b.overall - a.overall)
      const listaReservas = [
        ...reservas.map((id) => porId.get(id)).filter(Boolean) as ElencoManagerRow[],
        ...foraDoBanco,
      ]
      return (
        <div className="mt-4 grid items-start gap-3 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          {/* Campinho tático */}
          <div className="relative h-[540px] overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-emerald-800/90 via-emerald-900/90 to-emerald-950 ring-1 ring-emerald-300/35 sm:h-[580px]"
            aria-label={`Campinho tático ${formacao}`}>
            <div aria-hidden className="absolute inset-3 rounded-xl border-2 border-white/25" />
            <div aria-hidden className="absolute left-3 right-3 top-1/2 border-t-2 border-white/25" />
            <div aria-hidden className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/25" />
            <div aria-hidden className="absolute left-1/2 top-3 h-14 w-44 -translate-x-1/2 border-2 border-t-0 border-white/25" />
            <div aria-hidden className="absolute bottom-3 left-1/2 h-14 w-44 -translate-x-1/2 border-2 border-b-0 border-white/25" />
            {slots.map((slot, i) => {
              const j = titulares[i] ? porId.get(titulares[i] as string) : null
              const selecionado = editavel && escSlotSelecionado === i
              const pen = j ? penalidadePosicao(j.posicao, slot.posicao) : null
              return (
                <button key={i} type="button" disabled={!editavel || !j}
                  onClick={() => aoClicarTitular?.(i)}
                  aria-pressed={selecionado}
                  aria-label={j ? `${slot.rotulo}: ${j.nome}, overall ${j.overall}, energia ${Math.round(j.energia ?? 100)}` : `${slot.rotulo}: vazio`}
                  className={`absolute w-[30%] max-w-32 -translate-x-1/2 -translate-y-1/2 rounded-xl px-1.5 py-1 text-left ring-1 transition ${
                    selecionado
                      ? 'z-10 bg-yellow-300 text-black ring-yellow-100'
                      : 'bg-black/55 text-white ring-white/25'} ${editavel && j ? 'hover:bg-black/75' : ''}`}
                  style={{ left: `${coords[i]?.x ?? 50}%`, top: `${coords[i]?.y ?? 50}%` }}>
                  <span className={`block text-[9px] font-black uppercase tracking-wider ${selecionado ? 'text-black/60' : 'text-emerald-300'}`}>
                    {slot.rotulo}{pen ? ' · improv.' : ''}
                  </span>
                  <span className="block truncate text-[11px] font-black leading-tight">
                    {j ? `${ehCraque(j.overall, mediaElenco) ? '⭐ ' : ''}${indisponiveisMeuClube.has(j.id) ? '🚫 ' : ''}${j.nome}` : '— vazio —'}
                  </span>
                  {j && indisponiveisMeuClube.has(j.id) && (
                    <span className="block truncate text-[9px] font-black leading-tight text-red-300">
                      {indisponiveisMeuClube.get(j.id)?.detalhe}
                    </span>
                  )}
                  {j && (
                    <>
                      <span className={`block text-[10px] font-bold leading-tight ${selecionado ? 'text-black/70' : 'text-white/65'}`}>
                        {j.posicao} · {j.overall} · ⚡{Math.round(j.energia ?? 100)}
                      </span>
                      {barraCansaco(j)}
                    </>
                  )}
                </button>
              )
            })}
          </div>

          {/* Reservas ao lado do campinho */}
          <div className="rounded-[1.5rem] bg-black/50 p-3 ring-1 ring-white/15">
            <h4 className="font-black italic">
              🪑 Reservas ({reservas.length}/{MAX_RESERVAS})
              <span className="ml-2 text-xs font-bold not-italic text-white/50">
                {editavel
                  ? escSlotSelecionado != null
                    ? 'agora clica em quem entra'
                    : 'clica num titular e depois no reserva'
                  : 'banco do clube'}
              </span>
            </h4>
            <div className="mt-2 max-h-[500px] space-y-1.5 overflow-y-auto pr-1">
              {listaReservas.map((j) => {
                const noBanco = reservas.includes(j.id)
                return (
                  <div key={j.id}
                    className={`flex items-center gap-2 rounded-xl px-2.5 py-1.5 ring-1 ${
                      noBanco ? 'bg-emerald-400/15 ring-emerald-300/40' : 'bg-white/[0.04] ring-white/10 opacity-75'}`}>
                    <button type="button" disabled={!editavel}
                      onClick={() => aoClicarReserva?.(j)}
                      className="min-w-0 flex-1 text-left">
                      <span className="block truncate text-sm font-black">
                        {ehCraque(j.overall, mediaElenco) ? '⭐ ' : ''}{indisponiveisMeuClube.has(j.id) ? '🚫 ' : ''}{j.nome}
                      </span>
                      <span className="block text-[11px] font-bold text-white/55">
                        {j.posicao} · overall {j.overall} · ⚡{Math.round(j.energia ?? 100)}
                        {noBanco ? ' · no banco' : ' · fora do banco'}
                        {indisponiveisMeuClube.has(j.id)
                          ? ` · ${indisponiveisMeuClube.get(j.id)?.detalhe}` : ''}
                      </span>
                      {barraCansaco(j)}
                    </button>
                    {editavel && (
                      <button type="button"
                        aria-label={noBanco ? `Tirar ${j.nome} do banco` : `Pôr ${j.nome} no banco`}
                        onClick={() => aoAlternarBanco?.(j)}
                        className="shrink-0 rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-black ring-1 ring-white/25">
                        {noBanco ? '✅ banco' : '⬜ banco'}
                      </button>
                    )}
                  </div>
                )
              })}
              {listaReservas.length === 0 && (
                <p className="text-sm font-bold text-white/50">Sem reservas no elenco.</p>
              )}
            </div>
            {editavel && escAviso && (
              <p className="mt-3 rounded-xl bg-yellow-300/15 px-3 py-2 text-xs font-bold text-yellow-100 ring-1 ring-yellow-300/40">
                {escAviso}
              </p>
            )}
          </div>
        </div>
      )
    }

    if (!souTecnico) {
      const formacao = clube.dono_manager_id
        ? clube.formacao
        : escalacaoMaquina(clube.forca, clube.moral_elenco, clube.id).formacao
      const esc = clube.dono_manager_id
        ? escalacaoSalva(elenco, formacao)
        : autoEscalar(elenco, formacao)
      return (
        <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
          <h3 className="text-xl font-black italic">
            📋 Escalação tática do {clube.nome} · {formacao}
            {' · '}{TATICAS.find(([v]) => v === clube.tatica)?.[1] || clube.tatica}
            {clube.dono_manager_id ? ` · técnico ${clube.dono_usuario}` : ' · 🤖 máquina escala'}
          </h3>
          <p className="mt-1 text-sm font-bold text-white/60">
            Força {forcaDaEscalacao(elenco, esc)} (média dos 11)
            {clube.dono_manager_id ? '' : ' · clube sem dono: a máquina põe o melhor XI da formação dela'}
          </p>
          {campinhoComReservas(formacao, esc.titulares, esc.reservas, false)}
          {!clube.dono_manager_id && clube.aberto_humano && !meuClube && (
            <button onClick={() => assumir(clube)} disabled={ocupado}
              className="mt-5 rounded-full bg-emerald-400 px-6 py-3 font-black text-black disabled:opacity-50">
              Assumir o {clube.nome} e montar tua escalação
            </button>
          )}
        </div>
      )
    }

    const escolha = { formacao: escFormacao, titulares: escTitulares, reservas: escReservas }
    const validacao = validarEscalacao(elenco, escolha)
    const forcaPrevista = forcaDaEscalacao(elenco, escolha)
    const clicarTitular = (slotIdx: number) => {
      setEscAviso('')
      setEscSlotSelecionado((atual) => atual === slotIdx ? null : slotIdx)
    }
    const clicarReserva = (j: ElencoManagerRow) => {
      if (escSlotSelecionado == null) {
        // Sem titular selecionado, clicar no reserva alterna o banco.
        alternarBanco(j)
        return
      }
      const nova = trocarTitularReserva(elenco, escolha, escSlotSelecionado, j.id)
      if (!nova) {
        const slot = slotsDaFormacao(escFormacao)[escSlotSelecionado]
        setEscAviso(`${j.nome} (${j.posicao}) não pode jogar de ${slot?.rotulo}. Escolhe outro reserva ou outro titular.`)
        return
      }
      const saiu = elenco.find((x) => x.id === escTitulares[escSlotSelecionado])
      setEscTitulares(nova.titulares)
      setEscReservas(nova.reservas)
      setEscSubstituicoes(filtrarSubstituicoesValidas(elenco, nova, escSubstituicoes))
      setEscSlotSelecionado(null)
      setEscAviso(`🔁 ${j.nome} entra de titular${saiu ? `, ${saiu.nome} vai pro banco` : ''}. Salva pra valer.`)
    }
    const alternarBanco = (j: ElencoManagerRow) => {
      const noBanco = escReservas.includes(j.id)
      if (!noBanco && escReservas.length >= MAX_RESERVAS) {
        setEscAviso(`Banco cheio: no máximo ${MAX_RESERVAS} reservas. Tira alguém antes.`)
        return
      }
      const reservas = noBanco
        ? escReservas.filter((id) => id !== j.id)
        : [...escReservas, j.id]
      setEscReservas(reservas)
      setEscSubstituicoes(filtrarSubstituicoesValidas(
        elenco, { ...escolha, reservas }, escSubstituicoes))
      setEscAviso(noBanco ? `${j.nome} saiu do banco.` : `${j.nome} foi pro banco.`)
    }
    return (
      <div className="rounded-[1.75rem] bg-black/45 p-4 ring-1 ring-emerald-300/35 sm:p-5">
        <h3 className="text-xl font-black italic">📋 Escalação tática · {clube.nome}</h3>
        <p className="mt-1 text-sm font-bold leading-relaxed text-white/65">
          Formação, tática, os <strong className="text-emerald-300">11 no campinho</strong> e os
          <strong className="text-emerald-300"> reservas ao lado</strong> — tudo numa tela só.
          Força prevista: <strong className="text-emerald-300">{forcaPrevista}</strong> (média dos 11;
          improvisar custa overall, cansado rende menos). A simulação usa exatamente esse time.
        </p>

        {indisponiveisMeuClube.size > 0 && (
          <div className="mt-3 rounded-2xl bg-red-400/15 p-3 ring-1 ring-red-300/40">
            <p className="text-sm font-black text-red-100">🚫 Indisponíveis — não podem iniciar a partida</p>
            <ul className="mt-1 grid gap-0.5 text-sm font-bold text-red-100/85">
              {[...indisponiveisMeuClube.values()].map((ind) => (
                <li key={ind.jogador_id}>
                  {ind.motivo === 'lesionado' ? '🩹' : '🟥'} {ind.nome} — {ind.detalhe}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs font-bold text-red-100/70">
              Tira da escalação pra salvar: 3 amarelos ou vermelho suspendem do próximo jogo;
              lesionado volta na data do calendário.
            </p>
          </div>
        )}

        <h4 className="mt-4 text-xs font-black uppercase tracking-widest text-white/55">
          Formação ({FORMACOES.length} disponíveis)
        </h4>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {FORMACOES.map((f) => (
            <button key={f} type="button"
              onClick={() => { trocarFormacaoEditor(f); setEscSlotSelecionado(null); setEscAviso('') }}
              aria-pressed={escFormacao === f}
              className={`rounded-full px-3.5 py-2 text-sm font-black tabular-nums ring-1 ${
                escFormacao === f
                  ? 'bg-emerald-400 text-black ring-emerald-300'
                  : 'bg-white/5 text-white/75 ring-white/20 hover:bg-white/10'}`}>
              {f}
            </button>
          ))}
        </div>

        <h4 className="mt-4 text-xs font-black uppercase tracking-widest text-white/55">Tática</h4>
        <div className="mt-1.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
          {TATICAS.map(([v, rotulo]) => (
            <button key={v} type="button" onClick={() => setEscTatica(v)}
              aria-pressed={escTatica === v}
              className={`rounded-2xl px-3 py-2.5 text-left text-sm font-black ring-1 ${
                escTatica === v
                  ? 'bg-emerald-400/25 text-emerald-100 ring-emerald-300'
                  : 'bg-white/5 text-white/75 ring-white/15 hover:bg-white/10'}`}>
              {rotulo}
              <span className="block text-[11px] font-bold text-white/55">{efeitosTatica[v]}</span>
            </button>
          ))}
        </div>

        {campinhoComReservas(
          escFormacao, escTitulares, escReservas, true,
          clicarTitular, clicarReserva, alternarBanco)}

        <h4 className="mt-5 font-black italic">
          🔁 Substituições planejadas ({escSubstituicoes.length}/{MAX_SUBSTITUICOES})
        </h4>
        <p className="mt-1 text-xs font-bold text-white/55">
          Campo de substituição: quem sai, quem entra do banco e o minuto.
          Na simulação, quem saiu não marca depois e quem entrou só marca
          depois de entrar.
        </p>
        <div className="mt-2 grid gap-2">
          {escSubstituicoes.map((sub, i) => {
            const sai = elenco.find((j) => j.id === sub.sai_id)
            const entra = elenco.find((j) => j.id === sub.entra_id)
            const trocar = (patch: Partial<SubstituicaoPlanejada>) =>
              setEscSubstituicoes(escSubstituicoes.map((x, k) => (k === i ? { ...x, ...patch } : x)))
            return (
              <div key={i} className="flex flex-wrap items-center gap-2 rounded-2xl bg-white/5 px-3 py-2 ring-1 ring-white/10">
                <span className="text-xs font-black uppercase tracking-wide text-red-300">⬇️ Sai</span>
                <select value={sub.sai_id} aria-label="Jogador que sai"
                  onChange={(e) => trocar({ sai_id: e.target.value })}
                  className="min-w-0 flex-1 rounded-xl bg-[#0a2418] p-2.5 font-black text-white ring-1 ring-white/20">
                  {escTitulares.filter(Boolean).map((id) => {
                    const j = elenco.find((x) => x.id === id)
                    return j ? <option key={j.id} value={j.id}>{j.nome} · {j.posicao} {j.overall}</option> : null
                  })}
                </select>
                <span className="text-xs font-black uppercase tracking-wide text-emerald-300">⬆️ Entra</span>
                <select value={sub.entra_id} aria-label="Jogador que entra"
                  onChange={(e) => trocar({ entra_id: e.target.value })}
                  className="min-w-0 flex-1 rounded-xl bg-[#0a2418] p-2.5 font-black text-white ring-1 ring-white/20">
                  {escReservas.map((id) => {
                    const j = elenco.find((x) => x.id === id)
                    return j ? <option key={j.id} value={j.id}>{j.nome} · {j.posicao} {j.overall}</option> : null
                  })}
                </select>
                <select value={sub.minuto} aria-label="Minuto da substituição"
                  onChange={(e) => trocar({ minuto: Number(e.target.value) })}
                  className="rounded-xl bg-[#0a2418] p-2.5 font-black text-white ring-1 ring-white/20">
                  {MINUTOS_SUBSTITUICAO.map((m) => <option key={m} value={m}>{m}&apos;</option>)}
                </select>
                <button type="button" aria-label={`Remover substituição ${sai?.nome || ''} por ${entra?.nome || ''}`}
                  onClick={() => setEscSubstituicoes(escSubstituicoes.filter((_, k) => k !== i))}
                  className="rounded-full bg-white/10 px-3 py-2 text-sm font-black ring-1 ring-white/25">
                  ✕
                </button>
              </div>
            )
          })}
          {escSubstituicoes.length < MAX_SUBSTITUICOES && (
            <button type="button"
              disabled={!escTitulares.some(Boolean) || escReservas.length === 0}
              onClick={() => {
                const saiLivre = escTitulares.find(
                  (id) => id && !escSubstituicoes.some((x) => x.sai_id === id))
                const entraLivre = escReservas.find(
                  (id) => !escSubstituicoes.some((x) => x.entra_id === id))
                if (saiLivre && entraLivre) {
                  setEscSubstituicoes([...escSubstituicoes,
                    { sai_id: saiLivre, entra_id: entraLivre, minuto: 60 }])
                }
              }}
              className="rounded-full bg-white/10 px-4 py-2.5 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
              ➕ Adicionar substituição
            </button>
          )}
          {escReservas.length === 0 && (
            <p className="text-xs font-bold text-amber-200">
              Marca reservas no banco acima pra poder planejar substituição.
            </p>
          )}
        </div>

        {!validacao.ok && (
          <p className="mt-4 rounded-2xl bg-red-400/15 p-3 text-sm font-bold text-red-100 ring-1 ring-red-300/40">
            {validacao.erros.join(' ')}
          </p>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <button onClick={() => {
              const auto = autoEscalar(elenco, escFormacao)
              setEscTitulares(auto.titulares)
              setEscReservas(auto.reservas)
              setEscSlotSelecionado(null)
              setEscAviso('✨ Melhor XI sugerido no campinho. Salva pra valer.')
            }}
            className="rounded-full bg-white/10 px-5 py-3 text-sm font-black ring-1 ring-white/25">
            ✨ Sugerir melhor XI
          </button>
          <button onClick={() => salvarEscalacao(false)} disabled={ocupado || !validacao.ok}
            className="rounded-full bg-emerald-400 px-6 py-3 font-black text-black disabled:opacity-50">
            💾 Salvar escalação
          </button>
          {rodadaSimultanea && estadoDaRodada === 'aguardando' && (
            <button onClick={() => salvarEscalacao(true)} disabled={ocupado || !validacao.ok}
              className="rounded-full bg-yellow-300 px-6 py-3 font-black text-black disabled:opacity-50">
              {euConfirmei ? '✅ Salvar e atualizar o pronto' : '✅ Salvar e confirmar pronto'}
            </button>
          )}
        </div>
        {rodadaSimultanea && estadoDaRodada === 'aguardando' && (
          <p className="mt-2 text-xs font-bold text-white/55">
            Rodada aberta: faltam {formatarTempoRestante(tempoRestanteMs(rodadaSimultanea.prazo_em, agoraTick))}.
            Confirmar pronto guarda exatamente esses 11 + reservas pra simulação.
          </p>
        )}
      </div>
    )
  }

  // ---- Página do clube estilo Brasfoot clássico ----
  // Menu lateral de ícones, cabeçalho denso do clube, próximo jogo em
  // destaque e central de notícias/resumo da rodada. Visual de manager
  // clássico (painéis retos, números tabulares), legível no celular e
  // com a identidade visual de cada clube.
  const barraMoral = (rotulo: string, valor: number) => (
    <div>
      <div className="flex items-baseline justify-between text-[11px] font-black uppercase tracking-wider text-white/60">
        <span>{rotulo}</span>
        <span className="tabular-nums text-white">{valor}</span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-sm bg-white/10 ring-1 ring-white/15">
        <div className={`h-full ${valor >= 65 ? 'bg-emerald-400' : valor >= 45 ? 'bg-yellow-300' : 'bg-red-400'}`}
          style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
      </div>
    </div>
  )

  const renderFinancasDoClube = (clube: ClubeManagerRow) => {
    const elenco = elencoDoClube(clube.id)
    const valorElenco = elenco.reduce((s, j) => s + Number(j.valor || 0), 0)
    const folha = folhaMensal(elenco)
    const maisCaros = [...elenco].sort((a, b) => Number(b.valor || 0) - Number(a.valor || 0)).slice(0, 5)
    const pendentes = propostas.filter((pr) => pr.status === 'pendente' &&
      (pr.clube_comprador_id === clube.id || pr.clube_vendedor_id === clube.id))
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[
            ['💰 Caixa', `R$ ${Number(clube.caixa).toFixed(1)} mi`],
            ['👥 Valor do elenco', `R$ ${valorElenco.toFixed(0)} mi`],
            ['🧾 Folha salarial', `R$ ${folha.toFixed(1)} mi`],
            ['🪟 Janela', janelaAberta ? 'Aberta' : 'Fechada'],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="border border-white/15 bg-black/50 p-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-white/50">{rotulo}</p>
              <p className="mt-1 text-lg font-black tabular-nums">{valor}</p>
            </div>
          ))}
        </div>
        <div className="border border-white/15 bg-black/50 p-4 sm:p-5">
          <h3 className="text-lg font-black uppercase italic tracking-wide">💵 Finanças · {clube.nome}</h3>
          <p className="mt-1 text-sm font-bold leading-relaxed text-white/60">
            Premiação por jogo e bilheteria entram no caixa a cada rodada; o salário de cada
            jogador (2% do valor de mercado) é descontado todo dia 5 do calendário, e gol paga
            bônus de artilheiro do caixa. {pendentes.length > 0
              ? `${pendentes.length} proposta(s) pendente(s) envolvendo o clube.`
              : 'Nenhuma proposta pendente envolvendo o clube.'}
          </p>
          {clube.id === meuClube?.id && extrato.length > 0 && (
            <>
              <h4 className="mt-4 text-sm font-black uppercase tracking-wider text-white/60">🧾 Extrato (salário dia 5 e bônus)</h4>
              <div className="mt-2 divide-y divide-white/10 border border-white/10">
                {extrato.map((ev) => (
                  <p key={ev.id} className="flex items-center gap-2 bg-white/[0.03] px-3 py-2 text-sm font-bold">
                    <span className="min-w-0 flex-1 truncate">{ev.descricao}</span>
                    <span className={`shrink-0 tabular-nums ${Number(ev.valor) < 0 ? 'text-red-300' : 'text-emerald-300'}`}>
                      {Number(ev.valor) < 0 ? '−' : '+'}R$ {Math.abs(Number(ev.valor)).toFixed(2)} mi
                    </span>
                    {ev.saldo_apos != null && (
                      <span className="hidden shrink-0 text-xs tabular-nums text-white/45 sm:block">
                        saldo R$ {Number(ev.saldo_apos).toFixed(1)} mi
                      </span>
                    )}
                  </p>
                ))}
              </div>
            </>
          )}
          <h4 className="mt-4 text-sm font-black uppercase tracking-wider text-white/60">Jogadores mais valiosos</h4>
          <div className="mt-2 divide-y divide-white/10 border border-white/10">
            {maisCaros.map((j) => (
              <p key={j.id} className="flex items-center gap-2 bg-white/[0.03] px-3 py-2 text-sm font-bold">
                <span className="w-12 shrink-0 text-xs font-black text-emerald-300">{j.posicao}</span>
                <span className="min-w-0 truncate font-black">{j.nome}</span>
                <span className="ml-auto shrink-0 tabular-nums text-white/70">
                  R$ {Number(j.valor || 0).toFixed(0)} mi · salário R$ {Number(j.salario || 0).toFixed(2)} mi
                </span>
              </p>
            ))}
          </div>
        </div>
      </div>
    )
  }

  const renderEstadioDoClube = (clube: ClubeManagerRow) => {
    // Estimativa do universo (sem nome real inventado): capacidade pela
    // divisão e força, público pela moral da torcida e fase do clube.
    const base: Record<string, number> = { A: 42000, B: 30000, C: 20000, D: 14000, SEM: 9000 }
    const capacidade = Math.round(((base[clube.divisao] || 12000) * (0.75 + clube.forca / 200)) / 100) * 100
    const ocupacao = Math.max(18, Math.min(96, Math.round(clube.moral_torcida * 0.85 + (clube.forca - 65))))
    const publico = Math.round(capacidade * ocupacao / 100)
    const precoMedio = clube.divisao === 'A' ? 70 : clube.divisao === 'B' ? 50 : clube.divisao === 'C' ? 35 : 25
    const renda = Math.min(8, publico * precoMedio / 1_000_000)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {[
            ['🏟️ Capacidade', `${capacidade.toLocaleString('pt-BR')} lugares`],
            ['🎟️ Público esperado', `${publico.toLocaleString('pt-BR')} (${ocupacao}%)`],
            ['💵 Ingresso médio', `R$ ${precoMedio}`],
            ['💰 Bilheteria estimada', `R$ ${renda.toFixed(2)} mi/jogo`],
          ].map(([rotulo, valor]) => (
            <div key={rotulo} className="border border-white/15 bg-black/50 p-3">
              <p className="text-[11px] font-black uppercase tracking-wider text-white/50">{rotulo}</p>
              <p className="mt-1 text-lg font-black tabular-nums">{valor}</p>
            </div>
          ))}
        </div>
        <div className="border border-white/15 bg-black/50 p-4 sm:p-5">
          <h3 className="text-lg font-black uppercase italic tracking-wide">🏟️ Estádio do {clube.nome}</h3>
          <div className="mt-3 space-y-3">
            {barraMoral('Moral da torcida', clube.moral_torcida)}
            {barraMoral('Ocupação esperada', ocupacao)}
          </div>
          <p className="mt-3 text-sm font-bold leading-relaxed text-white/60">
            Torcida empolgada lota e empurra o time em casa; moral baixa esvazia a arquibancada e a
            bilheteria cai junto. Valores estimados pelo universo a partir de divisão, força e moral —
            teto de bilheteria de R$ 8 mi por jogo.
          </p>
          <p className="mt-2 text-sm font-black">⚽ Próximo jogo em casa/fora: <span className="text-emerald-300">{proximoJogoDoClube(clube)}</span></p>
        </div>
      </div>
    )
  }


  // Filtro de competições das tabelas (Bruno, 2026-12-28): Paulista/
  // estadual, Brasileiro, Libertadores, Copa do Brasil, Intercontinental
  // e as demais competições do clube/universo.
  const estadualFiltro = meuClube
    ? ESTADUAL_POR_UF[ufDoClube(meuClube)] || 'Paulistão'
    : 'Paulistão'
  // Divisões do estadual do filtro: Paulista → Série A1, A2, A3
  // separadas, idem pra todo estadual com mais de uma divisão.
  const ufEstadualFiltro = meuClube ? ufDoClube(meuClube) : 'SP'
  const clubesUfFiltro = clubes.filter((c) => ufDoClube(c) === ufEstadualFiltro)
  const divisoesEstaduaisFiltro = nomesDivisoesRegionais(ufEstadualFiltro, clubesUfFiltro.length)
  const divisaoEstadualAtual = divisoesEstaduaisFiltro.includes(divisaoEstadualFiltro)
    ? divisaoEstadualFiltro
    : (meuClube && divisoesEstaduaisFiltro.includes(competicaoRegionalDoClube(meuClube, clubes))
      ? competicaoRegionalDoClube(meuClube, clubes)
      : divisoesEstaduaisFiltro[0])
  const nivelEstadualAtual = divisoesEstaduaisFiltro.indexOf(divisaoEstadualAtual) + 1
  const participantesEstadualAtual = clubesUfFiltro
    .filter((c) => divisaoRegionalDoClube(c, clubes) === nivelEstadualAtual)
  const rotuloDivisaoEstadual = (nomeComp: string) => {
    const sufixo = nomeComp.replace(estadualFiltro, '').trim()
    if (!sufixo) return nomeComp
    return /^A\d/.test(sufixo) ? `Série ${sufixo}` : sufixo
  }
  // Catálogo completo de competições do universo, organizado por
  // confederação/país com bandeira (Bruno, 2026-12-29). Fica
  // colapsado atrás de "Todas as competições" — nada de parede de chips.
  const catalogoCompeticoes = useMemo<OpcaoCompeticao[]>(() => {
    const semSufixoPais = (nome: string, pais: string) =>
      nome.replace(` (${pais})`, '')
    const opcoes: OpcaoCompeticao[] = [
      { valor: 'liga', rotulo: 'Brasileirão', pais: 'Brasil', confederacao: 'CONMEBOL', icone: '🇧🇷' },
      { valor: 'Copa do Brasil', rotulo: 'Copa do Brasil', pais: 'Brasil', confederacao: 'CONMEBOL', icone: '🇧🇷' },
      { valor: 'Libertadores', rotulo: 'Libertadores', pais: 'América do Sul', confederacao: 'CONMEBOL', icone: '🌎' },
      { valor: 'Sul-Americana', rotulo: 'Sul-Americana', pais: 'América do Sul', confederacao: 'CONMEBOL', icone: '🌎' },
    ]
    for (const l of LIGAS_SUL_AMERICA) {
      opcoes.push({
        valor: `liga:${l.competicao}`, rotulo: semSufixoPais(l.competicao, l.pais),
        pais: l.pais, confederacao: 'CONMEBOL', icone: bandeiraDoPais(l.pais),
      })
    }
    const regiaoDaConfed: Record<string, string> = {
      UEFA: 'Europa', AFC: 'Ásia', CAF: 'África',
      Concacaf: 'América do Norte e Central', OFC: 'Oceania', FIFA: 'Mundo',
    }
    for (const comp of COMPETICOES_MUNDO) {
      opcoes.push({
        valor: comp.nome, rotulo: comp.nome,
        pais: regiaoDaConfed[comp.confederacao] || comp.confederacao,
        confederacao: comp.confederacao,
        icone: bandeiraDoPais(regiaoDaConfed[comp.confederacao]),
      })
    }
    for (const l of LIGAS_MUNDO) {
      opcoes.push({
        valor: `liga:${l.nome}`,
        rotulo: semSufixoPais(l.nome, l.pais) + (l.nivel > 1 ? ` · divisão ${l.nivel}` : ''),
        pais: l.pais, confederacao: l.confederacao, icone: bandeiraDoPais(l.pais),
      })
    }
    // Competições do universo fora do catálogo conhecido (ex.: ligas
    // só continentais) entram em "Outras", sem sumir do seletor.
    const conhecidas = new Set(opcoes.map((o) => o.valor.replace(/^liga:/, '')))
    for (const cc of clubeCompeticoes) {
      if (ehCompeticaoEstadual(cc.competicao) || conhecidas.has(cc.competicao)) continue
      conhecidas.add(cc.competicao)
      opcoes.push({
        valor: cc.competicao, rotulo: cc.competicao,
        confederacao: 'Outras', icone: '🏆',
      })
    }
    return opcoes
  }, [clubeCompeticoes])

  // Destaques: competições do clube do técnico primeiro (Paulista,
  // Brasileiro, Libertadores, Copa do Brasil, Intercontinental…).
  const destaquesCompeticoes: OpcaoCompeticao[] = (() => {
    const porValor = new Map(catalogoCompeticoes.map((o) => [o.valor, o]))
    const lista: OpcaoCompeticao[] = []
    const empurrar = (opcao?: OpcaoCompeticao) => {
      if (opcao && !lista.some((o) => o.valor === opcao.valor)) lista.push(opcao)
    }
    const ehBrasil = !meuClube || !meuClube.pais || meuClube.pais === 'Brasil'
    if (ehBrasil) {
      empurrar({
        valor: estadualFiltro,
        rotulo: estadualFiltro === 'Paulistão' ? 'Paulista' : estadualFiltro,
        pais: 'Brasil', confederacao: 'CONMEBOL', icone: '🇧🇷',
      })
      empurrar(porValor.get('liga'))
      empurrar(porValor.get('Libertadores'))
      empurrar(porValor.get('Copa do Brasil'))
      empurrar(porValor.get('Sul-Americana'))
    } else if (meuClube?.liga_pais) {
      empurrar(porValor.get(`liga:${meuClube.liga_pais}`))
    }
    // Demais competições em que o clube está inscrito nesta temporada.
    if (meuClube) {
      for (const cc of clubeCompeticoes) {
        if (cc.clube_id !== meuClube.id || ehCompeticaoEstadual(cc.competicao)) continue
        empurrar(porValor.get(cc.competicao) || {
          valor: cc.competicao, rotulo: cc.competicao,
          confederacao: 'Outras', icone: '🏆',
        })
      }
    }
    empurrar(porValor.get('Intercontinental FIFA'))
    empurrar(porValor.get('Copa do Mundo de Clubes FIFA'))
    return lista.slice(0, 8)
  })()

  const selecaoCompeticaoAtual = filtroCompeticaoTabela === 'liga'
    ? (ligaMundo || ligaEstrangeira ? `liga:${divisao}` : 'liga')
    : filtroCompeticaoTabela
  const opcaoSelecionada = [...destaquesCompeticoes, ...catalogoCompeticoes]
    .find((o) => o.valor === selecaoCompeticaoAtual)

  const escolherCompeticao = (valor: string) => {
    if (valor.startsWith('liga:')) {
      setDivisao(valor.slice('liga:'.length))
      setFiltroCompeticaoTabela('liga')
    } else if (valor === 'liga') {
      if (!(DIVISOES as readonly string[]).includes(divisao)) {
        setDivisao(meuClube && (DIVISOES as readonly string[]).includes(meuClube.divisao)
          ? meuClube.divisao : 'A')
      }
      setFiltroCompeticaoTabela('liga')
    } else {
      setFiltroCompeticaoTabela(valor)
    }
    setSeletorCompeticoesAberto(false)
  }

  const gruposCatalogo = agruparCompeticoes(catalogoCompeticoes, {
    busca: buscaCompeticao,
    confederacao: confedFiltroCompeticao,
    pais: paisFiltroCompeticao,
  })
  const paisesFiltro = paisesDasCompeticoes(catalogoCompeticoes, confedFiltroCompeticao)
  const confedsPresentes = ORDEM_CONFEDERACOES.filter((confed) =>
    catalogoCompeticoes.some((o) => o.confederacao === confed))

  const chipCompeticao = (opcao: OpcaoCompeticao) => (
    <button key={opcao.valor} onClick={() => escolherCompeticao(opcao.valor)}
      aria-pressed={selecaoCompeticaoAtual === opcao.valor}
      className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${
        selecaoCompeticaoAtual === opcao.valor
          ? 'bg-emerald-400 text-black ring-emerald-300'
          : 'bg-white/10 ring-white/20'}`}>
      {opcao.icone} {opcao.rotulo}
    </button>
  )

  const renderFiltroCompeticoes = () => (
    <div>
      <p className="mb-2 text-[11px] font-black uppercase tracking-widest text-emerald-300">
        ⭐ {meuClube ? `Competições do ${meuClube.nome}` : 'Competições em destaque'}
      </p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Competições do meu clube">
        {destaquesCompeticoes.map(chipCompeticao)}
        {opcaoSelecionada &&
          !destaquesCompeticoes.some((o) => o.valor === opcaoSelecionada.valor) &&
          chipCompeticao(opcaoSelecionada)}
        <button onClick={() => setSeletorCompeticoesAberto((aberto) => !aberto)}
          aria-expanded={seletorCompeticoesAberto}
          className="rounded-full bg-sky-300/15 px-4 py-2 text-sm font-black ring-1 ring-sky-300/40">
          🌍 Todas as competições {seletorCompeticoesAberto ? '▴' : '▾'}
        </button>
      </div>

      {seletorCompeticoesAberto && (
        <div className="mt-3 rounded-3xl bg-black/60 p-3 ring-1 ring-white/15 sm:p-4">
          <div className="flex flex-wrap gap-2">
            <input value={buscaCompeticao}
              onChange={(e) => setBuscaCompeticao(e.target.value)}
              placeholder="🔎 Buscar competição ou país…"
              aria-label="Buscar competição ou país"
              className="min-w-0 flex-1 rounded-full bg-white/10 px-4 py-2.5 text-sm font-bold ring-1 ring-white/20 placeholder:text-white/40" />
            <select value={paisFiltroCompeticao}
              onChange={(e) => setPaisFiltroCompeticao(e.target.value)}
              aria-label="Filtrar por país"
              className="rounded-full bg-[#0a2418] px-4 py-2.5 text-sm font-black ring-1 ring-white/20">
              <option value="">🌍 Todos os países</option>
              {paisesFiltro.map(({ pais, bandeira }) => (
                <option key={pais} value={pais}>{bandeira} {pais}</option>
              ))}
            </select>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto pb-1" role="group"
            aria-label="Filtrar por confederação">
            {['Todas', ...confedsPresentes].map((confed) => (
              <button key={confed}
                onClick={() => { setConfedFiltroCompeticao(confed); setPaisFiltroCompeticao('') }}
                aria-pressed={confedFiltroCompeticao === confed}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-black ring-1 ${
                  confedFiltroCompeticao === confed
                    ? 'bg-sky-300 text-black ring-sky-200'
                    : 'bg-white/10 ring-white/20'}`}>
                {confed}
              </button>
            ))}
          </div>
          <div className="mt-2 max-h-80 overflow-y-auto pr-1">
            {gruposCatalogo.length === 0 && (
              <p className="px-2 py-4 text-sm font-bold text-white/55">
                Nenhuma competição encontrada com esse filtro.
              </p>
            )}
            {gruposCatalogo.map((grupo) => (
              <div key={grupo.confederacao} className="mt-3 first:mt-1">
                <p className="px-2 text-[11px] font-black uppercase tracking-widest text-sky-200">
                  {grupo.confederacao}
                </p>
                {grupo.paises.map(({ pais, bandeira, opcoes }) => (
                  <div key={pais} className="mt-2">
                    <p className="px-2 text-xs font-black text-white/60">
                      {bandeira} {pais}
                    </p>
                    <div className="mt-1 grid gap-1 sm:grid-cols-2">
                      {opcoes.map((opcao) => (
                        <button key={opcao.valor}
                          onClick={() => escolherCompeticao(opcao.valor)}
                          aria-pressed={selecaoCompeticaoAtual === opcao.valor}
                          className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-left text-sm font-bold ring-1 ${
                            selecaoCompeticaoAtual === opcao.valor
                              ? 'bg-emerald-400 text-black ring-emerald-300'
                              : 'bg-white/5 ring-white/10 hover:bg-white/10'}`}>
                          <span aria-hidden>{opcao.icone}</span>
                          <span className="min-w-0 truncate">{opcao.rotulo}</span>
                          <span className="ml-auto shrink-0 text-[11px] font-black opacity-60">
                            {opcao.pais || opcao.confederacao}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {filtroCompeticaoTabela === estadualFiltro && divisoesEstaduaisFiltro.length > 1 && (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group"
          aria-label={`Filtrar ${estadualFiltro} por divisão`}>
          <span className="text-xs font-black uppercase tracking-widest text-emerald-300">
            {estadualFiltro === 'Paulistão' ? 'Paulista' : estadualFiltro}:
          </span>
          {divisoesEstaduaisFiltro.map((nomeComp) => (
            <button key={nomeComp} onClick={() => setDivisaoEstadualFiltro(nomeComp)}
              aria-pressed={divisaoEstadualAtual === nomeComp}
              className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${
                divisaoEstadualAtual === nomeComp
                  ? 'bg-white text-black ring-white'
                  : 'bg-white/10 ring-white/20'}`}>
              {rotuloDivisaoEstadual(nomeComp)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
  // Exibição por fase (Bruno, 2026-12-29): cada competição no formato
  // real dela — pré-fases, grupos, fase de liga e mata-mata com
  // confrontos. Pontos corridos só onde o formato é pontos corridos.
  const renderTabelaDaCompeticao = (
    competicao: string,
    destaqueClubeId?: string,
    opcoes: {
      legado?: string
      participantesBase?: ClubeManagerRow[]
      estadual?: { uf: string; nivel: number }
    } = {}
  ) => {
    // Competição exata, nunca consolidado de divisões (Bruno,
    // 2026-12-29): Paulistão A1 não mistura A2/A3. `legado` cobre jogo
    // antigo gravado só com o nome base do estadual na 1ª divisão.
    const jogosComp = jogos.filter((j) =>
      j.competicao === competicao || (opcoes.legado && j.competicao === opcoes.legado))
    const inscritos = clubeCompeticoes.filter((cc) => cc.competicao === competicao)
    const ids = new Set<string>()
    for (const j of jogosComp) { ids.add(j.mandante_id); ids.add(j.visitante_id) }
    for (const cc of inscritos) ids.add(cc.clube_id)
    for (const c of opcoes.participantesBase || []) ids.add(c.id)
    const participantes = [...ids]
      .map((id) => clubesPorId.get(id))
      .filter((c): c is ClubeManagerRow => !!c)
    const campeao = inscritos.find((cc) => cc.status === 'campeao')
    const statusDe = (clubeId: string) =>
      inscritos.find((cc) => cc.clube_id === clubeId)?.status

    const formatoEst = opcoes.estadual
      ? formatoEstadual(opcoes.estadual.uf, opcoes.estadual.nivel,
          (opcoes.participantesBase || participantes).length)
      : null
    const secoes = secoesDaCompeticao(competicao, jogosComp, formatoEst
      ? { estadual: {
          rodadasClassificatoria: formatoEst.rodadasClassificatoria,
          etapasMataMata: etapasEstadual(formatoEst),
          grupos: formatoEst.grupos, grupos3: formatoEst.grupos3,
        } }
      : {})

    const botaoClube = (clubeId: string, nome: string) => {
      const c = clubesPorId.get(clubeId)
      return (
        <button onClick={() => c && abrirClube(c, 'inicio')}
          className="flex min-w-0 items-center gap-2 font-black hover:text-emerald-300">
          <EscudoClube clube={nome} className="h-6 w-6 shrink-0" />
          <span className="truncate">{nome}</span>
          {c?.dono_manager_id ? <span title="Técnico humano">🧠</span> : null}
        </button>
      )
    }

    const renderTabelaSimples = (
      clubesTab: ClubeManagerRow[], jogosTab: { mandante_id: string; visitante_id: string; gols_mandante: number | null; gols_visitante: number | null }[], zonas?: (i: number, total: number) => string
    ) => {
      const tab = tabelaManager(clubesTab, jogosTab)
      if (!tab.length) return null
      return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-sm font-bold tabular-nums">
            <thead>
              <tr className="border-b border-white/20 text-left text-[11px] uppercase tracking-wider text-white/50">
                <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Clube</th>
                <th className="py-2 pr-2 text-center">P</th><th className="py-2 pr-2 text-center">J</th>
                <th className="py-2 pr-2 text-center">V</th><th className="py-2 pr-2 text-center">E</th>
                <th className="py-2 pr-2 text-center">D</th><th className="py-2 pr-2 text-center">SG</th>
                <th className="py-2 text-center">Situação</th>
              </tr>
            </thead>
            <tbody>
              {tab.map((l, i) => {
                const status = statusDe(l.clube_id)
                return (
                  <tr key={l.clube_id}
                    className={`border-b border-white/5 ${zonas ? zonas(i, tab.length) : ''} ${l.clube_id === destaqueClubeId ? 'bg-emerald-400/15 text-emerald-100' : ''}`}>
                    <td className="py-1.5 pr-2 font-black">{i + 1}</td>
                    <td className="py-1.5 pr-2">{botaoClube(l.clube_id, l.nome)}</td>
                    <td className="py-1.5 pr-2 text-center font-black">{l.pontos}</td>
                    <td className="py-1.5 pr-2 text-center">{l.jogos}</td>
                    <td className="py-1.5 pr-2 text-center">{l.vitorias}</td>
                    <td className="py-1.5 pr-2 text-center">{l.empates}</td>
                    <td className="py-1.5 pr-2 text-center">{l.derrotas}</td>
                    <td className="py-1.5 pr-2 text-center">{l.saldo}</td>
                    <td className="py-1.5 text-center text-xs">
                      {status === 'campeao' ? '🏆 Campeão'
                        : status === 'eliminado' ? 'Eliminado'
                        : status === 'classificado' ? '✅ Na disputa' : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )
    }

    // Grupos da seção no sorteio determinístico do motor.
    const gruposDaSecao = (secao: SecaoExibicao): ClubeManagerRow[][] => {
      const qtd = secao.qtdGrupos || 8
      if (competicao === 'Libertadores' || competicao === 'Sul-Americana') {
        const parts = participantesGrupos(competicao, clubes, clubeCompeticoes, jogos)
        if (parts.length >= 8) {
          return sortearGruposContinental(parts)
            .map((g) => g.map((c) => clubesPorId.get(c.id)!).filter(Boolean))
        }
      }
      let parts = inscritos.length
        ? inscritos.map((cc) => clubesPorId.get(cc.clube_id)).filter((c): c is ClubeManagerRow => !!c)
        : participantes
      // CAF: grupos só com quem passou das preliminares (ou 16 melhores).
      if (competicao.startsWith('CAF')) {
        const vencedores = new Set(
          agruparConfrontos(jogosComp.filter((j) => (j.divisao || '').startsWith('pre2')))
            .map((c) => c.vencedorId).filter(Boolean))
        parts = vencedores.size
          ? parts.filter((c) => vencedores.has(c.id))
          : [...parts].sort((a, b) => b.forca - a.forca).slice(0, 16)
      }
      if (parts.length < qtd) return []
      return sortearGruposMundo(parts, qtd)
        .map((g) => g.map((c) => clubesPorId.get(c.id)!).filter(Boolean))
    }

    const renderSecao = (secao: SecaoExibicao) => {
      const jogosSecao = jogosDaSecao(secao, jogosComp)
      const daFase = inscritosDaSecao(secao, inscritos)
      const cabecalho = (
        <div className="flex flex-wrap items-baseline gap-x-3">
          <h4 className="text-base font-black uppercase italic tracking-wide text-emerald-200">
            {secao.titulo}
          </h4>
          <span className="text-xs font-bold text-white/50">
            {jogosSecao.length ? `${jogosSecao.length} jogos` : 'ainda não começou'}
          </span>
        </div>
      )
      const nota = secao.nota
        ? <p className="mt-1 text-xs font-bold leading-relaxed text-white/55">{secao.nota}</p>
        : null
      // Quem disputa a fase (inscritos pela fase de entrada), antes e
      // depois dos jogos — Bruno pediu ver quem está em cada pré-fase.
      const quemDisputa = daFase.length ? (
        <p className="mt-2 text-xs font-bold leading-relaxed text-white/65">
          <span className="text-emerald-300">Quem disputa ({daFase.length}):</span>{' '}
          {daFase.map((cc) => nomeClube(cc.clube_id)).sort().join(' · ')}
        </p>
      ) : null

      if (secao.tipo === 'mata-mata') {
        const pernasEsperadas = secao.rodadas
          ? secao.rodadas[1] - secao.rodadas[0] + 1
          : secao.etapas.length
        const confrontos = agruparConfrontos(jogosSecao, { pernasEsperadas })
        // Fase anterior já fechou e esta ainda não jogou: confrontos
        // estão definidos, é a próxima data — não "não definidos".
        const indiceSecao = secoes.indexOf(secao)
        const anteriorJogou = indiceSecao > 0 &&
          jogosDaSecao(secoes[indiceSecao - 1], jogosComp).length > 0
        return (
          <div key={secao.id} className="mt-5">
            {cabecalho}{nota}{quemDisputa}
            {confrontos.length === 0
              ? <p className="mt-2 text-sm font-bold text-white/50">
                  {anteriorJogou
                    ? 'Confrontos definidos pelos vencedores da fase anterior — joga na próxima data do calendário.'
                    : 'Confrontos ainda não definidos — saem da fase anterior no calendário da competição.'}
                </p>
              : (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {confrontos.map((conf) => (
                    <div key={`${conf.aId}-${conf.bId}`}
                      className={`rounded-2xl bg-white/5 px-4 py-3 ring-1 ${conf.aId === destaqueClubeId || conf.bId === destaqueClubeId ? 'ring-emerald-300/60' : 'ring-white/10'}`}>
                      {[conf.aId, conf.bId].map((clubeId) => (
                        <div key={clubeId} className="flex items-center gap-2 py-0.5 text-sm">
                          <span className={conf.vencedorId === clubeId ? 'text-emerald-300' : 'text-white/85'}>
                            {botaoClube(clubeId, nomeClube(clubeId))}
                          </span>
                          {conf.vencedorId === clubeId && <span title="Avançou">✅</span>}
                          <span className="ml-auto font-black tabular-nums">
                            {conf.jogos.length > 1
                              ? (clubeId === conf.aId ? conf.agregadoA : conf.agregadoB)
                              : ''}
                          </span>
                        </div>
                      ))}
                      <p className="mt-1.5 text-[11px] font-bold uppercase tracking-wide text-white/45">
                        {conf.jogos.map((j) =>
                          `${nomeEtapaExibicao(j.divisao || secao.id)}: ${nomeClube(j.mandante_id)} ${j.gols_mandante ?? '–'} × ${j.gols_visitante ?? '–'} ${nomeClube(j.visitante_id)}`
                        ).join(' · ')}
                        {conf.penaltis && conf.vencedorId
                          ? ` · ${nomeClube(conf.vencedorId)} venceu nos pênaltis` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
          </div>
        )
      }

      if (secao.tipo === 'grupos') {
        const grupos = gruposDaSecao(secao)
        return (
          <div key={secao.id} className="mt-5">
            {cabecalho}{nota}{quemDisputa}
            {grupos.length === 0
              ? <p className="mt-2 text-sm font-bold text-white/50">
                  Grupos ainda não formados — fecham quando as fases anteriores terminarem.
                </p>
              : (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {grupos.map((grupo, gi) => (
                    <div key={gi} className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                      <p className="mb-1 text-sm font-black uppercase tracking-wide text-sky-200">
                        Grupo {String.fromCharCode(65 + gi)}
                      </p>
                      {renderTabelaSimples(grupo, jogosSecao, (i) =>
                        i < 2 ? 'border-l-4 border-l-emerald-400'
                          : competicao === 'Libertadores' && i === 2
                            ? 'border-l-4 border-l-sky-400'
                            : 'border-l-4 border-l-transparent')}
                    </div>
                  ))}
                </div>
              )}
          </div>
        )
      }

      if (secao.tipo === 'classificatoria') {
        const base = opcoes.participantesBase || participantes
        const ordenados = [...base].sort((a, b) => b.forca - a.forca || a.nome.localeCompare(b.nome))
        const gruposEst = formatoEst?.grupos3
          ? [ordenados.slice(0, 4), ordenados.slice(4, 8), ordenados.slice(8, 12)]
          : formatoEst?.grupos ? gruposEstadual(ordenados) : null
        return (
          <div key={secao.id} className="mt-5">
            {cabecalho}
            {formatoEst && (
              <p className="mt-1 text-xs font-bold leading-relaxed text-white/55">{formatoEst.descricao}</p>
            )}
            {gruposEst
              ? (
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  {gruposEst.map((grupo, gi) => (
                    <div key={gi} className="rounded-2xl bg-white/5 p-3 ring-1 ring-white/10">
                      <p className="mb-1 text-sm font-black uppercase tracking-wide text-sky-200">
                        Grupo {String.fromCharCode(65 + gi)}
                      </p>
                      {renderTabelaSimples(grupo, jogosSecao)}
                    </div>
                  ))}
                </div>
              )
              : <div className="mt-3">{renderTabelaSimples(base, jogosSecao)}</div>}
          </div>
        )
      }

      // Fase de liga (UEFA/AFC Elite/OFC Pro) e pontos corridos:
      // tabela única é o formato real dessas fases.
      const zonasFaseLiga = (i: number) =>
        competicao === 'AFC Champions League Elite'
          ? (i < 16 ? 'border-l-4 border-l-emerald-400' : 'border-l-4 border-l-transparent')
          : competicao === 'OFC Pro League'
            ? (i < 4 ? 'border-l-4 border-l-emerald-400' : 'border-l-4 border-l-transparent')
            : i < 8 ? 'border-l-4 border-l-emerald-400'
              : i < 24 ? 'border-l-4 border-l-sky-400' : 'border-l-4 border-l-red-400'
      return (
        <div key={secao.id} className="mt-5">
          {cabecalho}{nota}{quemDisputa}
          <div className="mt-3">
            {renderTabelaSimples(participantes, jogosSecao,
              secao.tipo === 'fase-liga' ? zonasFaseLiga : undefined)}
          </div>
        </div>
      )
    }

    const ultimoJogoComp = jogosComp.length
      ? [...jogosComp].sort((a, b) => b.rodada - a.rodada)[0] : null
    return (
      <div>
        <p className="mt-1 text-sm font-bold text-white/60">
          {participantes.length} clubes · {jogosComp.length} jogos
          {ultimoJogoComp ? ` · agora: ${rotuloDoJogo(ultimoJogoComp)}` : ''}
          {campeao ? ` · 🏆 Campeão: ${nomeClube(campeao.clube_id)}` : ''}
          {jogosComp.length === 0 && inscritos.length === 0
            ? ' · ainda sem inscritos nesta temporada — a vaga sai do critério da competição'
            : jogosComp.length === 0 ? ' · inscritos definidos, jogos ainda não começaram' : ''}
        </p>
        {secoes.map(renderSecao)}
      </div>
    )
  }

  // Filtro atual resolvido: estadual vira a divisão escolhida
  // (Série A1/A2/A3), nunca o consolidado das divisões.
  const competicaoFiltroAtual = filtroCompeticaoTabela === estadualFiltro
    ? divisaoEstadualAtual
    : filtroCompeticaoTabela
  const renderTabelaFiltroAtual = (destaqueClubeId?: string) =>
    renderTabelaDaCompeticao(competicaoFiltroAtual, destaqueClubeId,
      filtroCompeticaoTabela === estadualFiltro
        ? {
            legado: nivelEstadualAtual === 1 ? estadualFiltro : undefined,
            participantesBase: participantesEstadualAtual,
            estadual: { uf: ufEstadualFiltro, nivel: nivelEstadualAtual },
          }
        : {})

  const renderTabelaDoClube = (clube: ClubeManagerRow) => {
    const estadual = clube.divisao === 'SEM'
    const uf = ufDoClube(clube)
    const nivelClube = divisaoRegionalDoClube(clube, clubes)
    const participantes = estadual
      ? clubes.filter((c) => ufDoClube(c) === uf && divisaoRegionalDoClube(c, clubes) === nivelClube)
      : clubes.filter((c) => c.divisao === clube.divisao)
    const tab = tabelaManager(participantes, estadual
      ? jogos.filter((j) => j.competicao === competicaoRegionalDoClube(clube, clubes) ||
          (nivelClube === 1 && j.competicao === ESTADUAL_POR_UF[uf]))
      : jogos.filter((j) => j.competicao === 'liga' && j.divisao === clube.divisao))
    // Clube sem divisão nacional: a tabela dele é o estadual por fase
    // (classificatória + mata-mata), não pontos corridos consolidado.
    if (estadual && filtroCompeticaoTabela === 'liga') {
      return (
        <div className="border border-white/15 bg-black/50 p-4 sm:p-5">
          <h3 className="text-lg font-black uppercase italic tracking-wide">
            🏆 {competicaoRegionalDoClube(clube, clubes)}
          </h3>
          <div className="mt-3">{renderFiltroCompeticoes()}</div>
          <p className="mt-1 text-sm font-bold text-white/60">
            {posicaoDoClube(clube)} · clube sem divisão nacional: a vaga na Série D sai da campanha no estadual
          </p>
          {renderTabelaDaCompeticao(competicaoRegionalDoClube(clube, clubes), clube.id, {
            legado: nivelClube === 1 ? ESTADUAL_POR_UF[uf] : undefined,
            participantesBase: participantes,
            estadual: { uf, nivel: nivelClube },
          })}
        </div>
      )
    }
    if (filtroCompeticaoTabela !== 'liga') {
      return (
        <div className="border border-white/15 bg-black/50 p-4 sm:p-5">
          <h3 className="text-lg font-black uppercase italic tracking-wide">
            🏆 {competicaoFiltroAtual}
          </h3>
          <div className="mt-3">{renderFiltroCompeticoes()}</div>
          {renderTabelaFiltroAtual(clube.id)}
        </div>
      )
    }
    return (
      <div className="border border-white/15 bg-black/50 p-4 sm:p-5">
        <h3 className="text-lg font-black uppercase italic tracking-wide">
          🏆 {estadual ? competicaoRegionalDoClube(clube, clubes) : NOME_DIVISAO[clube.divisao]}
        </h3>
        <div className="mt-3">{renderFiltroCompeticoes()}</div>
        <p className="mt-1 text-sm font-bold text-white/60">
          {posicaoDoClube(clube)}{estadual
            ? ' · clube sem divisão nacional: a vaga na Série D sai da campanha no estadual'
            : ' · 4 sobem, 4 caem'}
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm font-bold tabular-nums">
            <thead>
              <tr className="border-b border-white/20 text-left text-[11px] uppercase tracking-wider text-white/50">
                <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Clube</th>
                <th className="py-2 pr-2 text-center">P</th><th className="py-2 pr-2 text-center">J</th>
                <th className="py-2 pr-2 text-center">V</th><th className="py-2 pr-2 text-center">E</th>
                <th className="py-2 pr-2 text-center">D</th><th className="py-2 pr-2 text-center">GP</th>
                <th className="py-2 pr-2 text-center">GC</th><th className="py-2 text-center">SG</th>
              </tr>
            </thead>
            <tbody>
              {tab.map((l, i) => {
                const c = clubes.find((x) => x.id === l.clube_id)
                const eu = l.clube_id === clube.id
                const zona = !estadual && (i < 4 ? 'border-l-4 border-l-emerald-400' : i >= tab.length - 4 ? 'border-l-4 border-l-red-400' : 'border-l-4 border-l-transparent')
                return (
                  <tr key={l.clube_id} className={`border-b border-white/5 ${eu ? 'bg-emerald-400/15 text-emerald-100' : ''} ${zona}`}>
                    <td className="py-1.5 pl-2 pr-2 font-black">{i + 1}</td>
                    <td className="py-1.5 pr-2">
                      <button onClick={() => c && abrirClube(c, 'inicio')}
                        className="flex items-center gap-2 font-black hover:text-emerald-300">
                        <EscudoClube clube={l.nome} className="h-6 w-6 shrink-0" />
                        <span className="truncate">{l.nome}</span>
                        {c?.dono_manager_id ? <span title="Técnico humano">🧠</span> : null}
                      </button>
                    </td>
                    <td className="py-1.5 pr-2 text-center font-black">{l.pontos}</td>
                    <td className="py-1.5 pr-2 text-center">{l.jogos}</td>
                    <td className="py-1.5 pr-2 text-center">{l.vitorias}</td>
                    <td className="py-1.5 pr-2 text-center">{l.empates}</td>
                    <td className="py-1.5 pr-2 text-center">{l.derrotas}</td>
                    <td className="py-1.5 pr-2 text-center">{l.gols_pro}</td>
                    <td className="py-1.5 pr-2 text-center">{l.gols_contra}</td>
                    <td className="py-1.5 text-center">{l.saldo}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  const renderPaginaClube = (clube: ClubeManagerRow) => {
    const elenco = elencoDoClube(clube.id)
    const identidade = identidadeDoClube(clube.nome)
    const ultimos = jogos
      .filter((j) => j.mandante_id === clube.id || j.visitante_id === clube.id)
      .slice(-5).reverse()
    const artilheiros = [...elenco].filter((j) => j.gols_temporada > 0)
      .sort((a, b) => b.gols_temporada - a.gols_temporada).slice(0, 5)
    const noticias = eventos.filter((ev) => ev.clube_id === clube.id).slice(0, 6)
    const souTecnico = meuClube?.id === clube.id
    const menu: [typeof secaoClube, string, string][] = [
      ['inicio', '🏠', 'Início'], ['elenco', '👥', 'Elenco'], ['escalacao', '📋', 'Escalação'],
      ['financas', '💵', 'Finanças'], ['estadio', '🏟️', 'Estádio'],
      ['transferencias', '💸', 'Transferências'], ['tabela', '🏆', 'Tabela'], ['calendario', '📅', 'Calendário'],
    ]
    const irPara = (v: typeof secaoClube) => {
      setSecaoClube(v)
      window.history.replaceState(null, '', `/manager?clube=${clube.id}&secao=${v}`)
    }
    return (
      <section className="mt-4 overflow-hidden border border-white/20 bg-[#062015] shadow-2xl">
        {/* Cabeçalho Brasfoot: escudo, divisão, caixa, morais */}
        <header className="relative border-b-4 px-4 py-4 sm:px-5"
          style={{ borderColor: identidade.primaria, background: `linear-gradient(100deg, ${identidade.primaria}59, rgba(0,0,0,0.72) 62%)` }}>
          <div aria-hidden className="absolute inset-x-0 top-0 flex h-1.5">
            <span className="flex-1" style={{ background: identidade.primaria }} />
            <span className="w-1/4 bg-white/85" />
            <span className="w-1/5" style={{ background: identidade.secundaria }} />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <EscudoClube clube={clube.nome} className="h-20 w-20 shrink-0 sm:h-24 sm:w-24" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-black uppercase tracking-[0.25em] text-white/60">
                {NOME_DIVISAO[clube.divisao]} · Temporada {universo?.temporada} · {faseInfo.nome}
              </p>
              <h2 className="truncate text-3xl font-black uppercase italic leading-none tracking-tight sm:text-4xl">{clube.nome}</h2>
              {identidade.lema && <p className="mt-1 truncate text-sm font-bold italic text-white/70">“{identidade.lema}”</p>}
              <p className="mt-1 text-sm font-black">
                {posicaoDoClube(clube)} · Força <span className="tabular-nums">{clube.forca}</span> · {clube.formacao} · {TATICAS.find(([v]) => v === clube.tatica)?.[1] || clube.tatica}
              </p>
              <p className="text-xs font-bold text-white/60">
                Técnico: {clube.dono_manager_id ? clube.dono_usuario || 'humano' : '🤖 Simulação'}
                {souTecnico ? ' · é você, professor' : ''}
              </p>
            </div>
            <div className="grid w-full grid-cols-2 gap-x-5 gap-y-2 sm:w-64">
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-white/60">💰 Caixa</p>
                <p className="text-xl font-black tabular-nums">R$ {Number(clube.caixa).toFixed(1)} mi</p>
              </div>
              <div>
                <p className="text-[11px] font-black uppercase tracking-wider text-white/60">👥 Elenco</p>
                <p className="text-xl font-black tabular-nums">{elenco.length} jog.</p>
              </div>
              {barraMoral('❤️ Torcida', clube.moral_torcida)}
              {barraMoral('🧠 Moral elenco', clube.moral_elenco)}
            </div>
          </div>
          {/* Próximo jogo em destaque: escudos dos dois clubes */}
          <div className="mt-4 flex flex-wrap items-center gap-3 border border-white/20 bg-black/60 px-4 py-3">
            <span className="bg-yellow-300 px-2.5 py-1 text-[11px] font-black uppercase tracking-wider text-black">Próximo jogo</span>
            {(() => {
              const confronto = proximoConfrontoDoClube(clube)
              if (!confronto) {
                return <p className="min-w-0 flex-1 font-black leading-snug">{proximoJogoDoClube(clube)}</p>
              }
              return (
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-black uppercase tracking-wider text-yellow-200">
                    {confronto.competicao} · {confronto.fase || `rodada ${confronto.rodada}`} · {confronto.emCasa ? '🏠 em casa' : '✈️ fora'}
                  </p>
                  <p className="mt-1 flex items-center gap-2.5 font-black leading-snug">
                    <EscudoClube clube={confronto.mandante.nome} className="h-10 w-10 shrink-0" />
                    <span className="min-w-0 truncate">{confronto.mandante.nome}</span>
                    <span className="shrink-0 text-white/50">×</span>
                    <span className="min-w-0 truncate">{confronto.visitante.nome}</span>
                    <EscudoClube clube={confronto.visitante.nome} className="h-10 w-10 shrink-0" />
                  </p>
                </div>
              )
            })()}
            {souTecnico && rodadaSimultanea && estadoDaRodada === 'aguardando' && (
              <span className="text-xs font-black text-yellow-200">
                ⏱️ Rodada aberta · faltam {formatarTempoRestante(tempoRestanteMs(rodadaSimultanea.prazo_em, agoraTick))}
                {euConfirmei ? ' · ✅ pronto confirmado' : ' · confirma o pronto na Escalação'}
              </span>
            )}
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { setAba('clubes'); window.history.replaceState(null, '', '/manager') }}
                className="border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-black">
                ← Clubes
              </button>
              {souTecnico && (
                <button onClick={sairDoClube} disabled={ocupado}
                  className="border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-black">
                  Deixar o clube
                </button>
              )}
              {!clube.dono_manager_id && clube.aberto_humano && !meuClube && (
                <button onClick={() => assumir(clube)} disabled={ocupado}
                  className="bg-emerald-400 px-3 py-1.5 text-xs font-black text-black disabled:opacity-50">
                  Assumir clube
                </button>
              )}
            </div>
          </div>
        </header>

        <div className="grid sm:grid-cols-[172px_minmax(0,1fr)]">
          {/* Menu lateral de ícones (rolável no celular) */}
          <nav aria-label="Menu do clube"
            className="flex gap-1 overflow-x-auto border-b border-white/15 bg-black/60 p-2 sm:sticky sm:top-0 sm:flex-col sm:overflow-visible sm:border-b-0 sm:border-r sm:p-3">
            {menu.map(([v, icone, rotulo]) => (
              <button key={v} onClick={() => irPara(v)} aria-current={secaoClube === v ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 border px-3 py-2.5 text-left text-sm font-black uppercase tracking-wide sm:w-full ${
                  secaoClube === v
                    ? 'border-emerald-300 bg-emerald-400 text-black'
                    : 'border-white/10 bg-white/[0.04] text-white/75 hover:bg-white/10 hover:text-white'}`}>
                <span aria-hidden className="text-base leading-none">{icone}</span>
                <span>{rotulo}</span>
              </button>
            ))}
            <div className="mt-1 hidden border border-white/10 bg-white/[0.03] p-3 text-xs font-bold leading-relaxed text-white/55 sm:block">
              {tituloDataDoClube(faseAtual, Math.max(1, faseAtual === 'estadual' ? rodadaFase : ultimaRodada))} · {faseInfo.periodo}
              <span className="mt-1 block">Janela de transferências: {janelaAberta ? '🟢 aberta' : '🔴 fechada'}</span>
            </div>
          </nav>

          <div className="min-w-0 space-y-3 p-3 sm:p-4">
            {secaoClube === 'inicio' && (
              <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
                {/* Elenco em lista estilo Brasfoot/Excel, ao lado do cabeçalho */}
                <div className="border border-white/15 bg-black/50">
                  <div className="flex flex-wrap items-center gap-2 border-b border-white/15 px-4 py-3">
                    <h3 className="text-lg font-black uppercase italic tracking-wide">👥 Elenco</h3>
                    <span className="text-xs font-bold text-white/55">
                      {elenco.length} jogadores · {elenco.filter((j) => j.titular).length} titulares ·{' '}
                      {elenco.filter((j) => j.reserva && !j.titular).length} no banco
                      <span className="block">⚡ energia pelo calendário: 🌱~ jovem recupera rápido · ⏳~ veterano cansa muito · goleiro cansa pouco (~ faixa estimada: idade real não existe nas bases EA FC/eFootball)</span>
                    </span>
                    <button onClick={() => irPara('escalacao')}
                      className="ml-auto bg-emerald-400 px-3 py-1.5 text-xs font-black text-black">
                      📋 {souTecnico ? 'Montar escalação' : 'Ver escalação'}
                    </button>
                  </div>
                  {elenco.length === 0
                    ? <p className="px-4 py-3 text-sm font-bold text-white/55">
                        Elenco ainda não pesquisado pra este clube (pendência dos clubes pequenos).
                      </p>
                    : <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr className="bg-white/[0.06] text-left text-[11px] font-black uppercase tracking-wider text-white/55">
                              <th className="px-3 py-2">Pos</th>
                              <th className="px-2 py-2">Jogador</th>
                              <th className="px-2 py-2 text-center">OVR</th>
                              <th className="px-2 py-2 text-center">⚡</th>
                              <th className="px-2 py-2 text-center">⚽</th>
                              <th className="px-2 py-2 text-right">Valor</th>
                              <th className="px-3 py-2 text-right">Situação</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ordenarElencoBrasfoot(elenco).map((j, i) => (
                              <tr key={j.id}
                                className={`border-t border-white/[0.07] ${i % 2 ? 'bg-white/[0.03]' : ''} ${j.titular ? '' : 'text-white/65'}`}>
                                <td className="whitespace-nowrap px-3 py-1.5 font-black text-emerald-300">{j.posicao}</td>
                                <td className="max-w-44 truncate px-2 py-1.5 font-bold">
                                  {ehCraque(j.overall, mediaOverallElenco(elenco)) ? '⭐ ' : ''}{j.nome}
                                  {(() => { const f = faixaEtariaJogador(j); return f.faixa !== 'media'
                                    ? <span className="ml-1 text-[10px] font-black text-white/50"
                                        title={`${f.rotulo}${f.estimada ? ' (faixa estimada: idade real não existe nas bases EA FC/eFootball)' : ''} — ${f.faixa === 'jovem' ? 'recupera rápido, aguenta 3 em 3 dias' : 'cansa muito no 3 em 3 dias'}`}>
                                        {f.faixa === 'jovem' ? '🌱~' : '⏳~'}
                                      </span> : null })()}
                                </td>
                                <td className="px-2 py-1.5 text-center font-black tabular-nums">{j.overall}</td>
                                <td className={`px-2 py-1.5 text-center font-black tabular-nums ${(j.energia ?? 100) < 50 ? 'text-red-300' : (j.energia ?? 100) < 75 ? 'text-yellow-300' : 'text-emerald-300'}`}>
                                  {Math.round(j.energia ?? 100)}
                                </td>
                                <td className="px-2 py-1.5 text-center tabular-nums">{j.gols_temporada || '—'}</td>
                                <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">
                                  {formatarValorMi(j.valor ?? valorMercadoManager(j.overall))}
                                </td>
                                <td className="whitespace-nowrap px-3 py-1.5 text-right text-xs font-black">
                                  {rotuloSituacao(j)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>}
                </div>

                <div className="space-y-3">
                  {/* Central de notícias / resumo da rodada */}
                  <div className="border border-white/15 bg-black/50 p-4">
                    <h3 className="text-lg font-black uppercase italic tracking-wide">📰 Notícias do {clube.nome}</h3>
                    {ultimaRodadaSimulada?.jornal && (
                      <p className="mt-2 border-l-4 border-yellow-300 bg-white/[0.04] px-3 py-2 text-sm font-bold leading-relaxed text-white/85">
                        {ultimaRodadaSimulada.jornal}
                      </p>
                    )}
                    {noticias.length === 0 && !ultimaRodadaSimulada?.jornal
                      ? <p className="mt-2 text-sm font-bold text-white/55">
                          Pré-temporada: a bola rola primeiro pelos estaduais. Escala o time, confere a tabela
                          e fica de olho na janela de transferências.
                        </p>
                      : <div className="mt-2 divide-y divide-white/10">
                          {noticias.map((ev) => (
                            <p key={ev.id} className="py-2 text-sm font-bold leading-relaxed text-white/80">
                              {ev.descricao}
                              <span className="block text-xs font-bold text-white/40">
                                {new Date(ev.created_at).toLocaleString('pt-BR')}
                              </span>
                            </p>
                          ))}
                        </div>}
                  </div>
                  <div className="border border-white/15 bg-black/50 p-4">
                    <h3 className="text-lg font-black uppercase italic tracking-wide">⚽ Últimos jogos</h3>
                    {ultimos.length === 0
                      ? <p className="mt-2 text-sm font-bold text-white/55">Nenhum jogo ainda — a temporada abre pelos estaduais.</p>
                      : <div className="mt-2 divide-y divide-white/10">
                          {ultimos.map((j) => (
                            <p key={j.id} className="py-2 text-sm font-bold">
                              <span className="text-xs uppercase tracking-wide text-white/45">
                                {rotuloDoJogo(j)}
                              </span>
                              <span className="flex items-center gap-2 font-black">
                                <EscudoClube clube={nomeClube(j.mandante_id)} className="h-6 w-6 shrink-0" />
                                <span className="min-w-0 truncate">{nomeClube(j.mandante_id)}</span>
                                <span className="shrink-0 tabular-nums">{j.gols_mandante} × {j.gols_visitante}</span>
                                <span className="min-w-0 truncate">{nomeClube(j.visitante_id)}</span>
                                <EscudoClube clube={nomeClube(j.visitante_id)} className="h-6 w-6 shrink-0" />
                              </span>
                            </p>
                          ))}
                        </div>}
                  </div>
                  <div className="border border-white/15 bg-black/50 p-4">
                    <h3 className="text-lg font-black uppercase italic tracking-wide">👟 Artilheiros do clube</h3>
                    {artilheiros.length === 0
                      ? <p className="mt-2 text-sm font-bold text-white/55">Nenhum gol na temporada ainda.</p>
                      : <div className="mt-2 divide-y divide-white/10">
                          {artilheiros.map((j, i) => (
                            <p key={j.id} className="flex items-center gap-2 py-2 text-sm font-bold">
                              <span className="font-black tabular-nums text-emerald-300">{i + 1}º</span>
                              <span className="min-w-0 truncate font-black">{j.nome} <span className="text-white/50">· {j.posicao} {j.overall}</span></span>
                              <span className="ml-auto shrink-0 bg-emerald-400 px-2.5 py-0.5 font-black tabular-nums text-black">⚽ {j.gols_temporada}</span>
                            </p>
                          ))}
                        </div>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button onClick={() => irPara('tabela')}
                        className="border border-white/25 bg-white/10 px-4 py-2 text-sm font-black">
                        🏆 Tabela
                      </button>
                      <button onClick={() => irPara('calendario')}
                        className="border border-white/25 bg-white/10 px-4 py-2 text-sm font-black">
                        📅 Calendário
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {secaoClube === 'escalacao' && renderEscalacaoDoClube(clube)}
            {secaoClube === 'elenco' && renderElencoClube(clube, true)}
            {secaoClube === 'financas' && renderFinancasDoClube(clube)}
            {secaoClube === 'estadio' && renderEstadioDoClube(clube)}
            {secaoClube === 'transferencias' && renderTransferenciasDoClube(clube)}
            {secaoClube === 'tabela' && renderTabelaDoClube(clube)}
            {secaoClube === 'calendario' && renderCalendarioDoClube(clube)}
          </div>
        </div>
      </section>
    )
  }

  const nomeBoasVindas = nomeExibicao || sessao?.nome?.trim().split(' ')[0] || sessao?.usuario || ''

  // ---- Porta de entrada: sem sessão Manager, só login/cadastro ----
  // Nada de tabela, clubes ou universo antes de logar. O ?clube= da URL
  // já está guardado no estado e abre direto depois do login.
  if (!sessaoCarregada || !sessao) {
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#03120b] text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(ellipse 90% 55% at 50% -10%, rgba(52,211,153,0.28), transparent 60%), radial-gradient(ellipse 70% 50% at 50% 115%, rgba(16,185,129,0.16), transparent 60%), linear-gradient(180deg,#04140d 0%,#03120b 55%,#020c07 100%)' }} />
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.06]" />
        <div aria-hidden className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-white/[0.06]" />
        <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col px-5 pb-8 pt-6">
          <div className="flex items-center justify-between">
            <Link href="/inicio" className="text-sm font-black text-white/60 transition hover:text-white">← Início</Link>
            <span className="text-[10px] font-black uppercase tracking-[0.35em] text-emerald-300/80">Modo simulação</span>
          </div>

          <div className="mt-14 text-center sm:mt-20">
            <div aria-hidden className="mx-auto grid h-20 w-20 place-items-center rounded-[1.75rem] bg-gradient-to-br from-emerald-300 to-emerald-600 text-4xl shadow-2xl shadow-emerald-500/40 ring-1 ring-emerald-200/60">⚽</div>
            <h1 className="mt-3 text-5xl font-black italic leading-none tracking-tight">
              ProLiga <span className="text-emerald-300">Manager</span>
            </h1>
            <p className="mx-auto mt-3 max-w-xs text-sm font-bold leading-relaxed text-white/60">
              O Brasfoot da ProLiga: assuma um clube, monte os 11 e decida a rodada na tática.
            </p>
          </div>

          {!sessaoCarregada ? (
            <p className="mt-12 text-center text-sm font-black uppercase tracking-[0.25em] text-white/45">Carregando…</p>
          ) : (
            <form
              onSubmit={(e) => { e.preventDefault(); entrarManager() }}
              className="mt-10 rounded-3xl bg-black/55 p-6 shadow-2xl shadow-black/60 ring-1 ring-white/12 backdrop-blur"
            >
              <div className="grid grid-cols-2 gap-1 rounded-full bg-white/[0.07] p-1 ring-1 ring-white/10">
                {([[false, 'Entrar'], [true, 'Criar conta']] as const).map(([v, rotulo]) => (
                  <button key={rotulo} type="button" onClick={() => { setAuthCadastro(v); setMsg('') }}
                    className={`rounded-full py-2.5 text-sm font-black transition ${authCadastro === v ? 'bg-emerald-400 text-black' : 'text-white/60 hover:text-white'}`}>
                    {rotulo}
                  </button>
                ))}
              </div>

              {!authCadastro && (
                <button type="button"
                  onClick={() => { setModoAdmCriador(!modoAdmCriador); setAuthUsuario(modoAdmCriador ? '' : 'adm'); setMsg('') }}
                  className={`mt-4 w-full rounded-xl px-4 py-3 text-sm font-black ring-1 transition ${modoAdmCriador ? 'bg-yellow-300 text-black ring-yellow-200' : 'bg-yellow-300/10 text-yellow-200 ring-yellow-300/40 hover:bg-yellow-300/20'}`}>
                  👑 {modoAdmCriador ? 'Entrando como ADM criador (login universal adm)' : 'Sou o ADM criador — entrar com o login universal'}
                </button>
              )}
              <div className="mt-5 grid gap-3">
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/50">Usuário Manager</span>
                  <input value={authUsuario} onChange={(e) => setAuthUsuario(e.target.value)}
                    placeholder="teu usuário de técnico" autoComplete="username" autoCapitalize="none"
                    className="rounded-xl bg-white/[0.08] px-4 py-3 font-bold ring-1 ring-white/15 outline-none transition placeholder:text-white/35 focus:bg-white/[0.12] focus:ring-emerald-300/60" />
                </label>
                {authCadastro && (
                  <>
                    <label className="grid gap-1.5">
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/50">Teu nome de técnico</span>
                      <input value={authNome} onChange={(e) => setAuthNome(e.target.value)}
                        placeholder="nome completo" autoComplete="name"
                        className="rounded-xl bg-white/[0.08] px-4 py-3 font-bold ring-1 ring-white/15 outline-none transition placeholder:text-white/35 focus:bg-white/[0.12] focus:ring-emerald-300/60" />
                    </label>
                    <label className="grid gap-1.5">
                      <span className="text-[11px] font-black uppercase tracking-[0.2em] text-emerald-300/90">Como quer ser chamado?</span>
                      <input value={authNomeExibicao} onChange={(e) => setAuthNomeExibicao(e.target.value)}
                        placeholder="ex.: Professor, Brunão, Mister…"
                        className="rounded-xl bg-emerald-400/[0.08] px-4 py-3 font-bold ring-1 ring-emerald-300/30 outline-none transition placeholder:text-white/35 focus:bg-emerald-400/[0.14] focus:ring-emerald-300/70" />
                      <span className="text-xs font-bold text-white/45">É assim que o Manager vai te receber: “Bem-vindo, {authNomeExibicao.trim() || '…'}!”</span>
                    </label>
                  </>
                )}
                {authCadastro && (
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-yellow-300/[0.08] px-4 py-3 ring-1 ring-yellow-300/30">
                    <input type="checkbox" checked={authQuerAdm}
                      onChange={(e) => setAuthQuerAdm(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-yellow-300" />
                    <span className="text-sm font-bold leading-snug">
                      👑 Já quero criar minha liga ao entrar
                      <span className="block text-xs font-bold text-white/50">Todo usuário pode criar liga depois, com amigos ou sozinho contra a máquina. Marcando aqui, você já cai direto na criação.</span>
                    </span>
                  </label>
                )}
                <label className="grid gap-1.5">
                  <span className="text-[11px] font-black uppercase tracking-[0.2em] text-white/50">Senha Manager</span>
                  <input type="password" value={authSenha} onChange={(e) => setAuthSenha(e.target.value)}
                    placeholder="••••••••" autoComplete={authCadastro ? 'new-password' : 'current-password'}
                    className="rounded-xl bg-white/[0.08] px-4 py-3 font-bold ring-1 ring-white/15 outline-none transition placeholder:text-white/35 focus:bg-white/[0.12] focus:ring-emerald-300/60" />
                </label>
              </div>

              {msg && (
                <p className="mt-4 rounded-xl bg-emerald-400/15 px-4 py-3 text-sm font-bold leading-relaxed ring-1 ring-emerald-300/35">{msg}</p>
              )}

              <button type="submit" disabled={ocupado}
                className="mt-5 w-full rounded-full bg-emerald-400 py-3.5 text-base font-black text-black shadow-lg shadow-emerald-400/25 transition hover:bg-emerald-300 disabled:opacity-50">
                {ocupado ? 'Um instante…' : authCadastro ? 'Criar conta e escolher a liga' : modoAdmCriador ? '👑 Entrar como ADM criador' : 'Entrar no Manager'}
              </button>
              <p className="mt-4 text-center text-xs font-bold leading-relaxed text-white/45">
                Universo separado: esta conta não é a da Master Liga nem a dos Torneios.
              </p>
            </form>
          )}

          <footer className="mt-auto pt-10 text-center">
            <Link href="/administrador"
              className="inline-block rounded-full px-4 py-2 text-xs font-black text-white/45 ring-1 ring-white/12 transition hover:text-white hover:ring-white/30">
              Quero virar ADM e criar minhas ligas →
            </Link>
          </footer>
        </div>
      </main>
    )
  }

  // ---- Criar liga: escolher o time que vai representar ----
  // Confirmar cria o universo, assume o clube e starta o calendário
  // em 01/01/2026 com as competições daquele clube (Bruno, 2026-12-28).
  if (telaEscolherClube) {
    const paises = paisesDosClubes(clubesModelo)
    const resultados = filtrarClubesEscolha(clubesModelo, buscaClubeNovaLiga, paisClubeNovaLiga)
    const calendarioEscolhido = clubeEscolhido
      ? calendarioDoClube(clubeEscolhido, clubesModelo, { temporada: 2026 })
      : []
    const rotuloDivisao = (c: ClubeEscolha) =>
      c.liga_pais || NOME_DIVISAO[c.divisao] || c.divisao
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#03120b] text-white"><div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 50% at 50% -10%, rgba(250,204,21,0.18), transparent 60%), linear-gradient(180deg,#04140d,#020c07)' }} /><div className="relative mx-auto w-full max-w-4xl px-4 pb-40 pt-5 sm:px-6">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <button onClick={() => { setTelaEscolherClube(false); setFeedbackCriarLiga('') }} disabled={ocupado}
            className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20 disabled:opacity-50">← Voltar</button>
          <div className="min-w-0">
            <h1 className="text-2xl font-black italic leading-none tracking-tight sm:text-3xl">
              Escolhe teu <span className="text-yellow-300">time</span>
            </h1>
            <p className="mt-1 text-xs font-bold text-white/55">
              Você vai representar esse clube e o calendário starta em <b className="text-white">{DATA_INICIO_MANAGER_BR}</b>, com as competições dele nas datas reais.
            </p>
          </div>
        </header>

        <section className="mt-6 rounded-[1.75rem] bg-black/50 p-5 ring-1 ring-yellow-300/40">
          <label className="text-xs font-black uppercase tracking-wide text-white/60" htmlFor="nome-nova-liga">Nome da tua liga</label>
          <input id="nome-nova-liga" value={nomeNovaLiga} onChange={(e) => setNomeNovaLiga(e.target.value)}
            placeholder="Ex.: Liga dos Amigos" disabled={ocupado}
            className="mt-2 w-full rounded-xl bg-white/10 px-4 py-3 text-base font-bold ring-1 ring-white/20 placeholder:text-white/40 disabled:opacity-50" />
          {feedbackCriarLiga && (
            <div role="status" className="mt-3 rounded-2xl bg-yellow-300/15 p-4 text-sm font-bold ring-1 ring-yellow-300/50">{feedbackCriarLiga}</div>
          )}
        </section>

        <section className="mt-6">
          <div className="flex flex-wrap gap-2">
            <input value={buscaClubeNovaLiga} onChange={(e) => setBuscaClubeNovaLiga(e.target.value)}
              placeholder="🔎 Buscar por time, país ou liga — ex.: Palmeiras, premier, argentina"
              className="min-w-56 flex-1 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold ring-1 ring-white/20 placeholder:text-white/40" />
            <select value={paisClubeNovaLiga} onChange={(e) => setPaisClubeNovaLiga(e.target.value)}
              aria-label="Filtrar por país"
              className="rounded-xl bg-[#0a2417] px-4 py-3 text-sm font-black ring-1 ring-white/20">
              <option value="">🌎 Todos os países</option>
              {paises.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <p className="mt-2 text-xs font-bold text-white/50">
            {carregandoClubesModelo
              ? 'Carregando os clubes do universo…'
              : `${clubesModelo.length.toLocaleString('pt-BR')} clubes no universo · mostrando ${resultados.length} mais fortes do filtro`}
          </p>
          {!carregandoClubesModelo && resultados.length === 0 && (
            <p className="mt-3 rounded-2xl bg-black/40 p-4 text-sm font-bold text-white/60 ring-1 ring-white/10">
              Nenhum clube com esse filtro. Apaga a busca ou troca o país.
            </p>
          )}
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {resultados.map((c) => {
              const id = identidadeDoClube(c.nome)
              const escolhido = clubeEscolhido?.id === c.id
              return (
                <button key={c.id} onClick={() => { setClubeEscolhido(c); setFeedbackCriarLiga('') }}
                  aria-pressed={escolhido} disabled={ocupado}
                  className={`flex items-center gap-3 rounded-2xl p-3 text-left ring-2 transition disabled:opacity-50 ${escolhido ? 'bg-yellow-300/20 ring-yellow-300' : 'bg-black/45 ring-white/10 hover:ring-emerald-300/50'}`}
                  style={{ borderLeft: `6px solid ${id.primaria}` }}>
                  <EscudoClube clube={c.nome} className="h-12 w-12 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-black italic">{c.nome}</span>
                    <span className="block truncate text-xs font-bold text-white/60">
                      {paisDoClubeEscolha(c)} · {rotuloDivisao(c)}{c.uf ? ` · ${c.uf}` : ''}
                    </span>
                    <span className="block text-xs font-bold text-white/50">
                      Força {Math.round(Number(c.forca))} · caixa R$ {Math.round(Number(c.caixa || 0)).toLocaleString('pt-BR')} mi
                    </span>
                  </span>
                  {escolhido && <span className="shrink-0 rounded-full bg-yellow-300 px-2.5 py-1 text-[11px] font-black text-black">MEU TIME ✓</span>}
                </button>
              )
            })}
          </div>
        </section>

        {clubeEscolhido && (
          <section className="mt-6 rounded-[1.75rem] bg-gradient-to-br from-emerald-400/15 to-black/55 p-5 ring-1 ring-emerald-300/40">
            <div className="flex items-center gap-3">
              <EscudoClube clube={clubeEscolhido.nome} className="h-14 w-14 shrink-0" />
              <div>
                <h2 className="text-xl font-black italic">{clubeEscolhido.nome}</h2>
                <p className="text-xs font-bold text-white/60">
                  {paisDoClubeEscolha(clubeEscolhido)} · {rotuloDivisao(clubeEscolhido)} · força {Math.round(Number(clubeEscolhido.forca))}
                </p>
              </div>
            </div>
            <h3 className="mt-4 text-sm font-black uppercase italic tracking-wide">📅 Calendário a partir de {DATA_INICIO_MANAGER_BR}</h3>
            <ul className="mt-2 grid gap-2">
              {calendarioEscolhido.map((e) => (
                <li key={e.competicao} className="rounded-xl bg-black/40 p-3 ring-1 ring-white/10">
                  <span className="text-sm font-black">{e.competicao}</span>
                  <span className="ml-2 text-xs font-bold text-emerald-300">{e.periodo}</span>
                  <span className="block text-xs font-bold leading-relaxed text-white/55">{e.criterio}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="fixed inset-x-0 bottom-0 z-10 bg-[#020c07]/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-3">
            <p className="min-w-40 flex-1 text-sm font-black">
              {feedbackCriarLiga
                ? <span role="status" className="text-yellow-200">{feedbackCriarLiga}</span>
                : clubeEscolhido
                ? <>Teu time: <span className="text-yellow-300">{clubeEscolhido.nome}</span> · start {DATA_INICIO_MANAGER_BR}</>
                : 'Escolhe um time na lista pra liberar o start.'}
            </p>
            <button onClick={criarLigaComClube} disabled={ocupado || !clubeEscolhido}
              className="rounded-full bg-yellow-300 px-6 py-3.5 text-base font-black text-black transition hover:bg-yellow-200 disabled:opacity-40">
              {ocupado ? 'Criando teu universo…' : clubeEscolhido ? `▶ Startar em ${DATA_INICIO_MANAGER_BR} com o ${clubeEscolhido.nome}` : '▶ Startar temporada'}
            </button>
          </div>
        </div>
      </div></main>
    )
  }

  // ---- Pós-login: escolher a liga (Minhas ligas + outras existentes) ----
  if (telaLigas) {
    const cardLiga = (liga: (typeof minhasLigas)[number]) => (
      <article key={liga.id} className="rounded-[1.75rem] bg-gradient-to-br from-white/[0.09] to-black/55 p-5 shadow-xl shadow-black/40 ring-1 ring-white/15 transition hover:ring-emerald-300/50">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h3 className="text-xl font-black italic">{liga.nome}</h3>
            <p className="mt-1 text-sm font-bold text-white/55">
              Temporada {liga.temporada} · {liga.fase_atual === 'nacional'
                ? `Brasileirão · rodada ${liga.rodada_atual || 0}`
                : (liga.rodada_fase || 0) <= 6
                  ? `Estaduais · fase classificatória · rodada ${liga.rodada_fase || 0}`
                  : 'Estaduais · mata-mata'} ·
              {' '}{liga.tecnicos} técnico{liga.tecnicos === 1 ? '' : 's'} · {liga.vagas} clube{liga.vagas === 1 ? '' : 's'} livre{liga.vagas === 1 ? '' : 's'}
            </p>
            {liga.meuClube
              ? <p className="mt-2 text-sm font-black text-emerald-300">🏠 Teu clube: {liga.meuClube.nome} ({NOME_DIVISAO[liga.meuClube.divisao] || liga.meuClube.divisao})</p>
              : <p className="mt-2 text-sm font-bold text-white/50">Você ainda não tem clube nesta liga — entra e assume um time no meio da temporada.</p>}
            {liga.criado_por_manager === sessao.manager_usuario_id && (
              <p className="mt-1 text-xs font-black text-yellow-200">👑 Você é o ADM desta liga</p>
            )}
          </div>
          <button onClick={() => selecionarLiga(liga.id)}
            className="ml-auto rounded-full bg-emerald-400 px-5 py-2.5 text-sm font-black text-black transition hover:bg-emerald-300">
            {liga.meuClube ? 'Continuar nesta liga →' : 'Entrar nesta liga →'}
          </button>
        </div>
      </article>
    )
    return (
      <main className="relative min-h-screen overflow-hidden bg-[#03120b] text-white"><div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse 90% 50% at 50% -10%, rgba(52,211,153,0.25), transparent 60%), linear-gradient(180deg,#04140d,#020c07)' }} /><div className="relative mx-auto w-full max-w-4xl px-4 pb-16 pt-5 sm:px-6">
          <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <Link href="/inicio" className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20">← Início</Link>
            <div className="min-w-0">
              <h1 className="text-2xl font-black italic leading-none tracking-tight sm:text-3xl">
                ProLiga <span className="text-emerald-300">Manager</span>
              </h1>
              <p className="mt-1 text-xs font-bold text-white/55">Escolhe a liga pra jogar — pode participar de várias, um clube em cada uma.</p>
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <span className="text-sm font-black">
                Bem-vindo, <span className="text-emerald-300">{nomeBoasVindas}</span>!
                <span className="ml-2 text-xs font-bold text-white/50">@{sessao.usuario}</span>
                <span className={`ml-2 rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${ehAdmin ? 'bg-yellow-300 text-black ring-yellow-200' : 'bg-white/10 text-white/70 ring-white/25'}`}>
                  {rotuloPapelManager(sessao.papel_manager)}{!ehAdmin && sessao.quer_adm_liga ? ' · ADM da própria liga' : ''}
                </span>
              </span>
              <button onClick={sairManager}
                className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-black ring-1 ring-white/25 transition hover:bg-white/20">
                Sair
              </button>
            </div>
          </header>

          {msg && <div className="mt-4 rounded-2xl bg-emerald-400/15 p-4 text-sm font-bold ring-1 ring-emerald-300/40">{msg}</div>}

          <section className="mt-8">
            <h2 className="text-lg font-black uppercase italic tracking-wide">🏠 Minhas ligas</h2>
            {minhasLigas.length === 0
              ? <p className="mt-3 rounded-2xl bg-black/40 p-4 text-sm font-bold text-white/55 ring-1 ring-white/10">Você ainda não comanda clube em nenhuma liga. Entra numa liga abaixo e assume um time.</p>
              : <div className="mt-3 grid gap-3">{minhasLigas.map(cardLiga)}</div>}
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-black uppercase italic tracking-wide">🌎 Outras ligas existentes</h2>
            {outrasLigas.length === 0
              ? <p className="mt-3 rounded-2xl bg-black/40 p-4 text-sm font-bold text-white/55 ring-1 ring-white/10">Nenhuma outra liga por enquanto.</p>
              : <div className="mt-3 grid gap-3">{outrasLigas.map(cardLiga)}</div>}
          </section>

          {podeCriarLiga && (
            <section className="mt-8 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-yellow-300/20 via-black/55 to-emerald-400/10 p-5 shadow-2xl shadow-black/50 ring-1 ring-yellow-300/45">
              <h2 className="text-xl font-black italic">👑 Criar minha liga</h2>
              <p className="mt-1 text-sm font-bold leading-relaxed text-white/70">Todo usuário pode criar a própria liga — pra jogar <b className="text-white">com amigos</b> ou <b className="text-white">sozinho contra a máquina</b>. Você escolhe o time que vai representar e o calendário starta em <b className="text-white">{DATA_INICIO_MANAGER_BR}</b>, com o universo mundial inteiro e as competições do teu clube nas datas reais. Você é o ADM dela.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <input value={nomeNovaLiga} onChange={(e) => setNomeNovaLiga(e.target.value)}
                  placeholder="Nome da liga — ex.: Liga dos Amigos"
                  className="min-w-56 flex-1 rounded-xl bg-white/10 px-4 py-3 text-sm font-bold ring-1 ring-white/20 placeholder:text-white/40" />
                <button onClick={abrirEscolhaClube} disabled={ocupado}
                  className="rounded-full bg-yellow-300 px-5 py-3 text-sm font-black text-black transition hover:bg-yellow-200 disabled:opacity-50">
                  Criar liga → escolher meu time
                </button>
              </div>
              {feedbackCriarLiga && (
                <div role="status" className="mt-3 rounded-2xl bg-yellow-300/15 p-4 text-sm font-bold ring-1 ring-yellow-300/50">{feedbackCriarLiga}</div>
              )}
            </section>
          )}
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#04140d] text-white">
      {partidaReal && meuClube && (
        <PartidaAoVivoManager
          competicao={partidaReal.competicao}
          fase={partidaReal.fase}
          mandante={partidaReal.mandante}
          visitante={partidaReal.visitante}
          elencoMandante={partidaReal.elencoMandante}
          elencoVisitante={partidaReal.elencoVisitante}
          meuClubeId={meuClube.id}
          tecnicosOnline={tecnicosOnline}
          clubesOnlineIds={clubesOnlineIds}
          listaJogos={partidaReal.listaJogos}
          nomeClube={nomeClube}
          penaltisDecisivo={partidaReal.penaltisDecisivo}
          onFim={partidaReal.resolver}
        />
      )}
      {simulandoAoVivo && !aoVivo && !partidaReal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/97 p-3 text-white sm:p-5" role="dialog" aria-label="Simulando rodada ao vivo">
          <div className="mx-auto max-w-3xl pt-16 text-center">
            <p className="text-xs font-black uppercase tracking-[0.25em] text-emerald-300">🔴 Rodada ao vivo</p>
            <h2 className="mt-2 text-3xl font-black italic">{simulandoAoVivo.titulo}</h2>
            {meuClube && (
              <p className="mt-2 font-bold text-white/70">
                ⭐ {meuClube.nome} em campo — a exibição minuto a minuto abre aqui, com 1x, 2x e 4x.
              </p>
            )}
            {simulandoAoVivo.erro ? (
              <>
                <p className="mx-auto mt-6 max-w-md rounded-2xl bg-red-400/15 px-5 py-4 font-bold text-red-100 ring-1 ring-red-300/40">
                  {simulandoAoVivo.erro}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  <button
                    onClick={() => {
                      setSimulandoAoVivo((s) => s ? { ...s, erro: null } : s)
                      tentarSimularSimultanea(true)
                    }}
                    className="rounded-full bg-emerald-400 px-6 py-3 font-black text-black">
                    ▶ Tentar de novo
                  </button>
                  <button onClick={() => { setSimulandoAoVivo(null); carregar() }}
                    className="rounded-full bg-white/10 px-5 py-3 font-black ring-1 ring-white/25">
                    ✕ Fechar
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-8 text-6xl font-black tabular-nums text-emerald-300">0&apos;</p>
                <p className="mt-3 animate-pulse font-black text-white/80">
                  {simulandoAoVivo.etapa || 'Simulando a rodada do universo inteiro e gravando os jogos…'}
                </p>
                <div className="mx-auto mt-4 h-2 w-64 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-400" />
                </div>
                <p className="mt-2 text-sm font-bold text-white/50">
                  Não fecha esta tela: o relógio começa assim que gravar.
                </p>
                {simulandoAoVivo.desde && agoraTick.getTime() - simulandoAoVivo.desde > 15000 && (
                  <>
                    <p className="mx-auto mt-6 max-w-md rounded-2xl bg-yellow-300/15 px-5 py-4 font-bold text-yellow-100 ring-1 ring-yellow-300/40">
                      Tá demorando mais que o normal — a conexão ou o carregamento do universo travou.
                      A rodada não se perde: tenta de novo ou fecha e dá o start outra vez.
                    </p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      <button
                        onClick={() => {
                          setSimulandoAoVivo((s) => s ? { ...s, erro: null, desde: Date.now(), etapa: 'Recarregando o universo…' } : s)
                          simulandoRef.current = false
                          carregar().then(() => tentarSimularSimultanea(true))
                        }}
                        className="rounded-full bg-emerald-400 px-6 py-3 font-black text-black">
                        ▶ Tentar de novo
                      </button>
                      <button onClick={() => { setSimulandoAoVivo(null); carregar() }}
                        className="rounded-full bg-white/10 px-5 py-3 font-black ring-1 ring-white/25">
                        ✕ Fechar
                      </button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {aoVivo && gruposExibicaoAoVivo.length === 0 && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#04120b]/97 p-3 text-white sm:p-5" role="dialog" aria-label="Rodada ao vivo">
          <div className="mx-auto max-w-3xl pt-16 text-center">
            <p className="text-xs font-black uppercase tracking-[0.25em] text-emerald-300">🔴 Rodada ao vivo</p>
            <h2 className="mt-2 text-3xl font-black italic">{aoVivo.titulo}</h2>
            <p className="mx-auto mt-6 max-w-md rounded-2xl bg-white/10 px-5 py-4 font-bold ring-1 ring-white/25">
              A rodada foi simulada, mas nenhum jogo veio pra exibição.
              Fecha aqui e usa “▶️ Assistir rodada minuto a minuto” na aba Última rodada.
            </p>
            <button onClick={() => { setAoVivo(null); setAba('rodada'); carregar() }}
              className="mt-5 rounded-full bg-emerald-400 px-6 py-3 font-black text-black">
              Ver última rodada
            </button>
          </div>
        </div>
      )}
      {aoVivo && gruposExibicaoAoVivo.length > 0 && (
        <RodadaAoVivoManager
          key={`${aoVivo.titulo}-${aoVivo.inicio || aoVivo.modo}`}
          titulo={aoVivo.titulo}
          grupos={gruposExibicaoAoVivo}
          meuClubeId={meuClube?.id || null}
          nomeClube={nomeClube}
          jornal={aoVivo.jornal}
          modo={aoVivo.modo}
          inicioCompartilhadoEm={aoVivo.inicio}
          tecnicosOnline={tecnicosOnline}
          clubesOnlineIds={clubesOnlineIds}
          onFechar={() => { setAoVivo(null); setAba('rodada'); carregar() }}
        />
      )}
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Link href="/inicio" className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/20">← Início</Link>
          <div className="min-w-0">
            <h1 className="text-2xl font-black italic leading-none tracking-tight sm:text-3xl">
              ProLiga <span className="text-emerald-300">Manager</span>
            </h1>
            <p className="mt-1 text-xs font-bold text-white/55">
              Liga {universo?.nome || '—'} · Temporada {universo?.temporada || 2026} · 📅 {(universo?.data_atual || '2026-01-01').split('-').reverse().join('/')} · {tituloDataDoClube(faseAtual, Math.max(1, faseAtual === 'estadual' ? rodadaFase : ultimaRodada))}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <span className="text-sm font-black">
              Bem-vindo, <span className="text-emerald-300">{nomeBoasVindas}</span>!
              <span className="ml-2 text-xs font-bold text-white/50">@{sessao.usuario}</span>
              <span className={`ml-2 rounded-full px-2.5 py-1 text-[11px] font-black ring-1 ${ehAdmin ? 'bg-yellow-300 text-black ring-yellow-200' : ehAdminLiga ? 'bg-yellow-300/20 text-yellow-200 ring-yellow-300/50' : 'bg-white/10 text-white/70 ring-white/25'}`}>
                {ehAdmin ? '👑 ADM do Manager' : ehAdminLiga ? '👑 ADM desta liga' : '🎩 Técnico'}
              </span>
            </span>
            <button onClick={() => { setTelaLigas(true); carregarLigas() }}
              className="rounded-full bg-emerald-400 px-3.5 py-1.5 text-xs font-black text-black transition hover:bg-emerald-300">
              🔀 Minhas ligas
            </button>
            <button onClick={sairManager}
              className="rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-black ring-1 ring-white/25 transition hover:bg-white/20">
              Sair
            </button>
          </div>
        </header>

        {msg && <div className="mt-4 rounded-2xl bg-emerald-400/15 p-4 text-sm font-bold ring-1 ring-emerald-300/40">{msg}</div>}

        {sessao.precisa_trocar_senha && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-yellow-300/45">
            <h2 className="text-lg font-black italic">🔑 Troca a senha temporária</h2>
            <div className="mt-3 grid max-w-md gap-3">
              <input type="password" value={authSenha} onChange={(e) => setAuthSenha(e.target.value)} placeholder="Senha temporária"
                className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold ring-1 ring-white/20 placeholder:text-white/40" />
              <input type="password" value={authNovaSenha} onChange={(e) => setAuthNovaSenha(e.target.value)} placeholder="Nova senha Manager (mín. 6)"
                className="rounded-xl bg-white/10 px-3 py-2.5 text-sm font-bold ring-1 ring-white/20 placeholder:text-white/40" />
              <button onClick={trocarSenhaManager} disabled={ocupado}
                className="rounded-full bg-yellow-300 py-3 text-sm font-black text-black disabled:opacity-50">
                Trocar senha temporária
              </button>
            </div>
          </section>
        )}

        {meuClube && (
          <section className="mt-6">
            <CabecalhoClube pagina="Meu clube" clubeNome={meuClube.nome}
              tecnico={meuClube.dono_usuario} identidadeLocal
              subtitulo={`${NOME_DIVISAO[meuClube.divisao]} · Força ${meuClube.forca} · Caixa R$ ${Number(meuClube.caixa).toFixed(0)} mi · Torcida ${meuClube.moral_torcida} · Elenco ${meuClube.moral_elenco}`}>
              <div className="flex flex-wrap gap-2">
              <button onClick={() => abrirClube(meuClube, 'inicio')}
                className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black">
                🏠 Página do meu clube
              </button>
              <button onClick={() => abrirClube(meuClube, 'escalacao')}
                className="rounded-full bg-yellow-300 px-4 py-2 text-sm font-black text-black">
                📋 Montar escalação
              </button>
              <button onClick={sairDoClube} disabled={ocupado}
                className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                Deixar o clube
              </button>
              </div>
            </CabecalhoClube>
          </section>
        )}

        {ehAdminLiga && (
          <section className="mt-6 flex flex-wrap gap-3 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-yellow-300/45">
            <div className="w-full">
              <h2 className="text-xl font-black italic">👑 Administração do universo</h2>
              <p className="text-sm font-bold text-white/60">Calendário do ano inteiro pronto desde 01/01, com todas as competições nas suas datas. Não ativa fase: é só ir dando o start, rodada a rodada, na ordem.</p>
            </div>
            <div className="w-full rounded-2xl bg-emerald-400/10 p-4 ring-1 ring-emerald-300/40">
              <p className="text-sm font-bold leading-relaxed text-white/75">
                📅 Calendário de {universo?.temporada} pronto desde 01/01: 59 datas com todas as competições.
                {proximaData
                  ? <> Próxima: <strong className="text-emerald-300">{tituloProximoStart}</strong> — {proximaData.competicoes.slice(0, 3).join(' · ')}. Data no calendário: {formatarDataCalendario(proximaData.data)} (referência do universo, não trava o start).</>
                  : ' Ano completo — encerra a temporada pra gerar o calendário seguinte.'}
              </p>
              {proximaData && (
                <button onClick={startRodada} disabled={ocupado}
                  className="mt-3 rounded-full bg-emerald-400 px-8 py-3.5 text-lg font-black text-black transition hover:bg-emerald-300 disabled:opacity-50">
                  ▶ START AGORA — {tituloProximoStart}
                </button>
              )}
              <p className="mt-2 text-xs font-bold text-white/50">
                Único técnico online? O start simula na hora, ignorando a data do calendário.
                Com mais técnicos online, gira quando todos confirmarem ou no limite que você definir abaixo.
              </p>
            </div>
            {(
              <div className="w-full">
                <p className="text-xs font-black uppercase tracking-widest text-white/45">
                  ⏱️ Limite pra rodada ir — você, ADM, decide (salvo: {universo?.prazo_rodada_horas || 24}h)
                </p>
                <span className="mt-2 flex flex-wrap items-end gap-2">
                  <label className="text-xs font-black uppercase tracking-widest text-white/55">
                    Prazo (horas)
                    <input value={prazoHoras} onChange={(e) => setPrazoHoras(e.target.value)} inputMode="decimal"
                      className="mt-1 block w-24 rounded-xl bg-white/10 px-3 py-2.5 text-sm font-black ring-1 ring-white/20" />
                  </label>
                  <label className="text-xs font-black uppercase tracking-widest text-white/55">
                    Ou data/hora fixa
                    <input type="datetime-local" value={prazoDataHora} onChange={(e) => setPrazoDataHora(e.target.value)}
                      className="mt-1 block rounded-xl bg-white/10 px-3 py-2.5 text-sm font-black ring-1 ring-white/20 [color-scheme:dark]" />
                  </label>
                  <label className="flex items-center gap-2 pb-3 text-sm font-bold text-white/70">
                    <input type="checkbox" checked={autoAbrirProxima} onChange={(e) => setAutoAbrirProxima(e.target.checked)} />
                    Avanço automático
                  </label>
                  <button onClick={salvarPrazoRodada} disabled={ocupado}
                    className="rounded-full bg-white/10 px-6 py-3 font-black ring-1 ring-white/25 disabled:opacity-50">
                    Salvar prazo do ADM
                  </button>
                  {!rodadaSimultanea && (
                    <button onClick={abrirRodadaSimultanea} disabled={ocupado}
                      className="rounded-full bg-white/10 px-6 py-3 font-black ring-1 ring-white/25 disabled:opacity-50">
                      Abrir rodada com esse prazo
                    </button>
                  )}
                </span>
              </div>
            )}
            <button onClick={() => definirJanela(!janelaAberta)} disabled={ocupado}
              className="rounded-full bg-fuchsia-300 px-6 py-3 font-black text-black disabled:opacity-50">
              {janelaAberta ? '🪟 Fechar janela de transferências' : '🪟 Abrir janela de transferências'}
            </button>
            <button onClick={rodarMercadoMaquina} disabled={ocupado || !janelaAberta}
              className="rounded-full bg-white px-6 py-3 font-black text-black disabled:opacity-50">
              🤖 Rodar mercado da máquina
            </button>
            <button onClick={encerrarTemporada} disabled={ocupado}
              className="rounded-full bg-yellow-300 px-6 py-3 font-black text-black disabled:opacity-50">
              🏁 Encerrar temporada (acesso/rebaixamento)
            </button>
          </section>
        )}


        <section className="mt-6 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-emerald-300/35">
          <h2 className="text-xl font-black italic">⏱️ Rodada simultânea</h2>
          {!rodadaSimultanea ? (
            <p className="mt-2 text-sm font-bold leading-relaxed text-white/65">
              {proximaData
                ? <>Próxima data do calendário: <strong className="text-emerald-300">{tituloProximoStart} · {formatarDataCalendario(proximaData.data)}</strong>. {ehAdminLiga
                    ? 'É só dar o start acima — sozinho simula na hora; com mais técnicos, cada um confirma "pronto" e gira junto.'
                    : 'Quando o ADM der o start, você confirma "pronto" aqui e o resultado sai junto pra todo mundo.'}</>
                : 'Calendário do ano completo.'}
              {ultimaRodadaSimulada?.jornal && (
                <span className="mt-3 block rounded-2xl bg-white/5 p-4 ring-1 ring-white/10">{ultimaRodadaSimulada.jornal}</span>
              )}
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-sm font-bold leading-relaxed text-white/75">
                {tituloDataDoClube(rodadaSimultanea.fase, rodadaSimultanea.rodada)} ·{' '}
                {estadoDaRodada === 'aguardando' && <>aguardando confirmações — faltam <strong className="text-emerald-300">{formatarTempoRestante(tempoRestanteMs(rodadaSimultanea.prazo_em, agoraTick))}</strong> pro prazo ({new Date(rodadaSimultanea.prazo_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })})</>}
                {estadoDaRodada === 'pronta' && <strong className="text-emerald-300">todos prontos — simulando de uma vez pra todo mundo…</strong>}
                {estadoDaRodada === 'vencida' && <strong className="text-yellow-300">prazo vencido — simulando com a última escalação de quem não confirmou…</strong>}
                {estadoDaRodada === 'simulando' && <strong className="text-emerald-300">simulando agora — resultado sai junto pra todo mundo…</strong>}
                {' '}· {confirmacoes.length} de {clubesHumanos.length} técnicos confirmaram
                {rodadaSimultanea.auto_abrir_proxima ? ' · avanço automático ligado' : ''}
              </p>
              {clubesHumanos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {clubesHumanos.map((c) => (
                    <span key={c.id}
                      className={`rounded-full px-3 py-1.5 text-xs font-black ring-1 ${confirmadosIds.has(c.id) ? 'bg-emerald-400/20 text-emerald-200 ring-emerald-300/50' : 'bg-white/5 text-white/55 ring-white/15'}`}>
                      {confirmadosIds.has(c.id) ? '✅' : '⏳'} {c.nome} ({c.dono_usuario || 'técnico'})
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {meuClube && estadoDaRodada === 'aguardando' && (
                  <button onClick={() => abrirClube(meuClube, 'escalacao')}
                    className="rounded-full bg-yellow-300 px-6 py-3 font-black text-black">
                    📋 Montar escalação (11 + reservas)
                  </button>
                )}
                {meuClube && estadoDaRodada === 'aguardando' && (
                  <button onClick={() => confirmarPronto()} disabled={ocupado}
                    className="rounded-full bg-emerald-400 px-6 py-3 font-black text-black disabled:opacity-50">
                    {euConfirmei ? `✅ Pronto confirmado — atualizar escalação (${meuClube.formacao} · ${meuClube.tatica})` : `✅ Estou pronto (${meuClube.formacao} · ${meuClube.tatica})`}
                  </button>
                )}
                {ehAdminLiga && estadoDaRodada === 'aguardando' && (
                  <button onClick={cancelarRodadaSimultanea} disabled={ocupado}
                    className="rounded-full bg-white/10 px-5 py-3 text-sm font-black ring-1 ring-white/25 disabled:opacity-50">
                    Cancelar rodada
                  </button>
                )}
              </div>
              <p className="text-xs font-bold text-white/50">
                Quem não confirmar joga com a última formação/tática salva. Clube sem dono, a máquina escala sozinha.
                Ninguém vê resultado antes: tabela, artilharia e jornal saem juntos.
              </p>
            </div>
          )}
        </section>

        <nav className="mt-6 flex flex-wrap gap-2">
          {meuClube && (
            <button onClick={() => abrirClube(meuClube, 'inicio')}
              className={`rounded-full px-5 py-2.5 font-black ring-1 ${aba === 'clube' && clubePaginaId === meuClube.id ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-yellow-300 text-black ring-yellow-200'}`}>
              🏠 Meu clube: {meuClube.nome}
            </button>
          )}
          {([['calendario', '📅 Calendário'], ['tabela', '📊 Tabela'], ['rodada', '⚽ Última rodada'], ['clubes', '🏟️ Clubes'], ['elenco', '👥 Elenco real'], ['artilharia', '👟 Artilharia'], ['transferencias', '💸 Transferências'], ['universo', '🌎 Universo']] as const).map(([v, rotulo]) => (
            <button key={v} onClick={() => setAba(v)}
              className={`rounded-full px-5 py-2.5 font-black ring-1 ${aba === v ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/20'}`}>
              {rotulo}
            </button>
          ))}
        </nav>

        {aba === 'clube' && clubePagina && renderPaginaClube(clubePagina)}
        {aba === 'clube' && !clubePagina && (
          <p className="mt-4 rounded-[1.75rem] bg-black/45 p-5 text-sm font-bold ring-1 ring-white/15">
            Carregando a página do clube…
          </p>
        )}

        {aba === 'tabela' && (
          <div className="mt-4">{renderFiltroCompeticoes()}</div>
        )}
        {filtroCompeticaoTabela === 'liga' &&
          (aba === 'rodada' ||
            (aba === 'tabela' && (DIVISOES as readonly string[]).includes(divisao))) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {DIVISOES.map((d) => (
              <button key={d} onClick={() => setDivisao(d)}
                className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${divisao === d ? 'bg-white text-black ring-white' : 'bg-white/10 ring-white/20'}`}>
                {d === 'SEM' ? 'Sem divisão' : `Série ${d}`}
              </button>
            ))}
            {aba === 'rodada' && LIGAS_SUL_AMERICA.map((l) => (
              <button key={l.pais} onClick={() => setDivisao(l.competicao)}
                className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${divisao === l.competicao ? 'bg-amber-300 text-black ring-amber-300' : 'bg-amber-300/10 ring-amber-300/40'}`}>
                {bandeiraDoPais(l.pais)} {l.pais}
              </button>
            ))}
            {aba === 'rodada' && (
              <select value={ligaMundo ? divisao : ''}
                onChange={(e) => { if (e.target.value) setDivisao(e.target.value) }}
                className="rounded-full bg-sky-300/10 px-4 py-2 text-sm font-black ring-1 ring-sky-300/40">
                <option value="">🌍 Ligas do mundo (UEFA/AFC/CAF/Concacaf/OFC)…</option>
                {CONFEDERACOES_MUNDO.map((confed) => (
                  <optgroup key={confed} label={confed}>
                    {LIGAS_MUNDO.filter((l) => l.confederacao === confed).map((l) => (
                      <option key={l.nome} value={l.nome}>
                        {bandeiraDoPais(l.pais)} {l.pais} — {l.nome}{l.nivel > 1 ? ` (divisão ${l.nivel})` : ''}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
          </div>
        )}


        {aba === 'calendario' && (
          <section className="mt-4 space-y-4">
            <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-emerald-300/35">
              <h2 className="text-2xl font-black italic">📅 Calendário de {universo?.temporada} — ano inteiro pronto</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {FASES_CALENDARIO.map((f) => (
                  <div key={f.id} className={`rounded-2xl px-4 py-3 ring-1 ${faseAtual === f.id ? 'bg-emerald-400/20 ring-emerald-300/60' : 'bg-white/5 ring-white/10'}`}>
                    <p className="font-black">{faseAtual === f.id ? '▶️ ' : ''}{f.nome}</p>
                    <p className="text-xs font-bold text-white/60">{f.periodo} · {f.rodadas} rodadas{faseAtual === f.id ? ` · estamos em ${tituloDataDoClube(faseAtual, Math.max(1, faseAtual === 'estadual' ? rodadaFase : ultimaRodada))}` : ''}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm font-bold leading-relaxed text-white/65">
                O ano inteiro já vem agendado desde 01/01: estaduais em jan–mar, Brasileiro, Copa do Brasil,
                Libertadores, Sul-Americana, ligas do mundo, continentais e Intercontinental nas suas datas.
                Mata-mata entra com vaga a definir e preenche conforme os resultados. Não ativa nada:
                o ADM só dá o start na próxima data, na ordem.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button onClick={() => setFiltroAgenda('clube')}
                  className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${filtroAgenda === 'clube' ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/20'}`}>
                  🏟️ Datas do {clubeCalendario?.nome || 'meu clube'}
                </button>
                <button onClick={() => setFiltroAgenda('ano')}
                  className={`rounded-full px-4 py-2 text-sm font-black ring-1 ${filtroAgenda === 'ano' ? 'bg-emerald-400 text-black ring-emerald-300' : 'bg-white/10 ring-white/20'}`}>
                  🌎 Ano inteiro (59 datas)
                </button>
                {ehAdminLiga && proximaData && (
                  <button onClick={startRodada} disabled={ocupado}
                    className="ml-auto rounded-full bg-emerald-400 px-6 py-2.5 font-black text-black disabled:opacity-50">
                    ▶ START AGORA — {tituloProximoStart}
                  </button>
                )}
              </div>
              <div className="mt-3 grid max-h-[32rem] gap-2 overflow-y-auto pr-1">
                {(filtroAgenda === 'clube' && agendaDoMeuClube.length
                  ? agendaDoMeuClube.map((item) => ({ ...item, rotulos: item.doClube }))
                  : agendaAno.map((item) => ({ ...item, rotulos: item.competicoes }))
                ).map((item) => (
                  <div key={item.ordem}
                    className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 ring-1 ${item.status === 'atual' ? 'bg-emerald-400/20 ring-emerald-300/60' : item.status === 'concluido' ? 'bg-white/[0.03] opacity-60 ring-white/10' : 'bg-white/5 ring-white/10'}`}>
                    <span className="w-24 shrink-0 text-sm font-black text-emerald-300">
                      {formatarDataCalendario(item.data)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-black">{filtroAgenda === 'clube' && clubeCalendario
                        ? tituloDataDoClube(item.fase, item.rodada, clubeCalendario)
                        : tituloDataGenerica(item.fase, item.rodada)}</p>
                      <p className="text-xs font-bold leading-relaxed text-white/55">{item.rotulos.join(' · ')}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-black ${item.status === 'atual' ? 'bg-emerald-400 text-black' : item.status === 'concluido' ? 'bg-white/10 text-white/60' : 'bg-white/10 text-white/70'}`}>
                      {item.status === 'atual' ? '▶ Próxima — dar start' : item.status === 'concluido' ? '✅ Jogada' : '📅 Agendada'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {clubeCalendario && (
              <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
                <div className="flex flex-wrap items-center gap-3">
                  <EscudoClube clube={clubeCalendario.nome} className="h-12 w-12" />
                  <div>
                    <h3 className="text-xl font-black italic">
                      {meuClube ? 'Calendário do meu clube' : 'Exemplo de calendário'}: {clubeCalendario.nome}
                    </h3>
                    <p className="text-xs font-bold text-white/55">
                      {clubeCalendario.divisao === 'SEM' ? 'Sem divisão nacional — só o regional' : NOME_DIVISAO[clubeCalendario.divisao]} · {ufDoClube(clubeCalendario)}
                    </p>
                  </div>
                  <select value={clubeCalendario.id}
                    onChange={(e) => { setClubeElencoId(e.target.value) }}
                    className="ml-auto rounded-xl bg-[#0a2418] p-3 font-black ring-1 ring-white/20">
                    {[...clubes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </div>
                <div className="mt-4 grid gap-2">
                  {calendarioMeuClube.map((e, i) => {
                    const registro = clubeCompeticoes.find(
                      (cc) => cc.clube_id === clubeCalendario.id && cc.competicao === e.competicao)
                    const status = registro?.status || e.status
                    return (
                      <div key={e.competicao} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                        <span className="text-lg font-black text-emerald-300">{i + 1}</span>
                        <div className="min-w-0">
                          <p className="font-black">{e.competicao}</p>
                          <p className="text-xs font-bold text-white/55">{e.periodo} · {e.criterio}</p>
                        </div>
                        <span className={`ml-auto rounded-full px-3 py-1 text-xs font-black ${status === 'classificado' ? 'bg-emerald-400/25 text-emerald-100' : status === 'campeao' ? 'bg-yellow-300 text-black' : status === 'eliminado' ? 'bg-red-400/25 text-red-100' : 'bg-white/10 text-white/70'}`}>
                          {status === 'classificado' ? '✅ Classificado' : status === 'campeao' ? '🏆 Campeão' : status === 'eliminado' ? 'Eliminado' : '⏳ A definir no estadual'}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {!meuClube && (
                  <p className="mt-3 text-xs font-bold text-white/50">
                    Assume um clube na aba Clubes e esse calendário vira o do teu time. Troca o clube no seletor pra ver qualquer um dos 100.
                  </p>
                )}
              </div>
            )}

            <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-sky-300/35">
              <h3 className="text-xl font-black italic">🌍 Mundo todo: UEFA · AFC · CAF · Concacaf · OFC · FIFA</h3>
              <p className="mt-2 text-sm font-bold leading-relaxed text-white/65">
                {LIGAS_MUNDO.length} ligas nacionais com clubes e regulamento fiéis
                ({CONFEDERACOES_MUNDO.map((confed) => `${confed} ${LIGAS_MUNDO.filter((l) => l.confederacao === confed).length}`).join(' · ')}),
                divisões de acesso dos países grandes e vaga continental por posição/copa.
                Campeões continentais se encontram no Intercontinental FIFA e os 32 do
                Mundial de Clubes saem das vagas por confederação.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {COMPETICOES_MUNDO.map((comp) => {
                  const inscritos = clubeCompeticoes.filter((cc) => cc.competicao === comp.nome)
                  const campeao = inscritos.find((cc) => cc.status === 'campeao')
                  return (
                    <div key={comp.nome} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      <p className="font-black">{comp.nome} <span className="text-xs text-sky-200">({comp.confederacao})</span></p>
                      <p className="text-xs font-bold leading-relaxed text-white/55">{comp.formato}</p>
                      <p className="mt-1 text-xs font-black text-emerald-200">
                        {campeao ? `🏆 Campeão: ${nomeClube(campeao.clube_id)}`
                          : inscritos.length ? `${inscritos.length} clubes inscritos`
                          : comp.nome === 'Copa do Mundo de Clubes FIFA'
                            ? `Próximo Mundial: ${proximoMundialClubes(universo?.temporada || 2026)}`
                            : 'Inscrição pelos campeões/classificados da temporada'}
                      </p>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-xl font-black italic">🏆 {ESTADUAL_POR_UF[ufCalendario]} · divisões de acesso</h3>
                <select value={ufCalendario} onChange={(e) => setUfCalendario(e.target.value)}
                  className="ml-auto rounded-xl bg-[#0a2418] p-3 font-black ring-1 ring-white/20">
                  {Object.entries(ESTADUAL_POR_UF).map(([uf, nome]) => (
                    <option key={uf} value={uf}>{nome} ({uf})</option>
                  ))}
                </select>
              </div>
              <p className="mt-2 text-xs font-bold leading-relaxed text-white/55">{regulamentoRegional(ufCalendario, clubesUf.length)}</p>
              {clubesUf.length < 2
                ? <p className="mt-3 text-sm font-bold text-white/55">Só {clubesUf[0]?.nome || 'um clube'} deste estado está no universo — sem adversário regional, ele espera a vaga nacional pelo critério federativo.</p>
                : <div className="mt-4 grid gap-4">
                    {tabelasRegionaisUf.map(({ nome, nivel, tabela: tab }) => (
                      <div key={nome}>
                        <h4 className="text-sm font-black uppercase tracking-wide text-emerald-300">{nome}</h4>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {tab.map((l, i) => {
                            const clube = clubes.find((c) => c.id === l.clube_id)
                            const vagaD = classificadosSerieD.includes(l.clube_id)
                            const mov = movimentoRegional(nivel, divisoesRegionaisUf.length, i + 1, tab.length)
                            return (
                              <div key={l.clube_id} className={`flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5 ring-1 ${mov === 'acesso' ? 'ring-emerald-300/60' : mov === 'rebaixamento' ? 'ring-red-400/60' : 'ring-white/10'}`}>
                                <span className="font-black text-emerald-300">{i + 1}º</span>
                                <EscudoClube clube={l.nome} className="h-8 w-8 shrink-0" />
                                <span className="min-w-0 truncate font-black">{l.nome}
                                  <span className="block text-[11px] font-bold text-white/50">
                                    {clube?.divisao === 'SEM' ? 'Sem divisão nacional' : NOME_DIVISAO[clube?.divisao || '']}
                                    {mov === 'acesso' ? ' · ⬆️ zona de acesso' : mov === 'rebaixamento' ? ' · ⬇️ zona de rebaixamento' : ''}
                                    {vagaD ? ' · ⬆️ vaga pra Série D' : ''}
                                  </span>
                                </span>
                                <span className="ml-auto font-black">{l.pontos} pts</span>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ))}
                  </div>}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <p className="font-black">🏆 Copa do Brasil</p>
                  <p className="mt-1 text-xs font-bold leading-relaxed text-white/55">{regulamentoCopaBrasil()}</p>
                </div>
                <div className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <p className="font-black">🇧🇷 Brasileirão</p>
                  <p className="mt-1 text-xs font-bold leading-relaxed text-white/55">{regulamentoBrasileirao()}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(['Libertadores', 'Sul-Americana'] as const).map((comp) => {
                  const inscritos = clubeCompeticoes.filter((cc) => cc.competicao === comp)
                  const porFase = new Map<string, string[]>()
                  for (const cc of inscritos) {
                    const fase = NOME_FASE_ENTRADA[(cc.fase_entrada || 'grupos') as keyof typeof NOME_FASE_ENTRADA] || cc.fase_entrada || 'grupos'
                    porFase.set(fase, [...(porFase.get(fase) || []), nomeClube(cc.clube_id)])
                  }
                  return (
                    <div key={comp} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      <p className="font-black">🌎 {comp} · {inscritos.length} clubes</p>
                      <p className="mt-1 text-xs font-bold leading-relaxed text-white/55">{regulamentoContinental(comp)}</p>
                      {[...porFase.entries()].map(([fase, nomes]) => (
                        <p key={fase} className="mt-2 text-xs font-bold leading-relaxed text-white/70">
                          <span className="text-emerald-300">Entra na {fase} ({nomes.length}):</span> {nomes.sort().join(', ')}
                        </p>
                      ))}
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 text-xs font-bold leading-relaxed text-white/50">
                Acesso à Série D pelo critério da vida real: as 4 vagas vão pros clubes sem divisão com melhor
                campanha no estadual, 1 vaga por estado antes de abrir a segunda do mesmo estado. Depois é
                D→C→B→A em campo, 4 sobem e 4 caem. Vaga continental vem da posição no Brasileirão.
              </p>
            </div>
          </section>
        )}

        {aba === 'tabela' && filtroCompeticaoTabela !== 'liga' && (
          <section className="mt-4 overflow-x-auto rounded-[1.75rem] bg-black/45 p-4 ring-1 ring-white/15">
            <h2 className="mb-3 text-2xl font-black italic">🏆 {competicaoFiltroAtual}</h2>
            {renderTabelaFiltroAtual(meuClube?.id)}
          </section>
        )}
        {aba === 'tabela' && filtroCompeticaoTabela === 'liga' && (
          <section className="mt-4 overflow-x-auto rounded-[1.75rem] bg-black/45 p-4 ring-1 ring-white/15">
            <h2 className="mb-3 text-2xl font-black italic">{ligaMundo ? `${bandeiraDoPais(ligaMundo.pais)} ${ligaMundo.nome} · ${ligaMundo.pais} (${ligaMundo.confederacao})` : ligaEstrangeira ? `${bandeiraDoPais(ligaEstrangeira.pais)} ${ligaEstrangeira.competicao}` : `🇧🇷 ${NOME_DIVISAO[divisao]}`}</h2>
            <table className="w-full min-w-[560px] text-sm font-bold">
              <thead className="text-left text-white/50">
                <tr><th className="p-2">#</th><th className="p-2">Clube</th><th className="p-2">P</th><th className="p-2">J</th><th className="p-2">V</th><th className="p-2">E</th><th className="p-2">D</th><th className="p-2">SG</th><th className="p-2">Técnico</th></tr>
              </thead>
              <tbody>
                {tabela.map((l, i) => {
                  const clube = clubes.find((c) => c.id === l.clube_id)
                  const zonaNome = ligaMundo ? zonaLigaMundo(ligaMundo, i + 1, tabela.length)
                    : ligaEstrangeira ? zonaLigaSulAmerica(ligaEstrangeira, i + 1, tabela.length)
                    : zonaBrasileirao(i + 1, tabela.length, divisao)
                  const zona = zonaNome === 'libertadores' || zonaNome === 'continental-1' ? 'text-emerald-300'
                    : zonaNome === 'pre-libertadores' || zonaNome === 'continental-2' ? 'text-teal-300'
                    : zonaNome === 'sul-americana' || zonaNome === 'sulamericana' || zonaNome === 'continental-3' ? 'text-sky-300'
                    : zonaNome === 'acesso' ? 'text-emerald-300'
                    : zonaNome === 'rebaixamento' ? 'text-red-300' : ''
                  return (
                    <tr key={l.clube_id} className="border-t border-white/10">
                      <td className={`p-2 font-black ${zona}`}>{i + 1}</td>
                      <td className="p-2 font-black">
                        <button onClick={() => { const c = clubes.find((x) => x.id === l.clube_id); if (c) abrirClube(c, 'inicio') }}
                          className="flex items-center gap-2 text-left hover:underline">
                          <EscudoClube clube={l.nome} className="h-8 w-8 shrink-0" />
                          <span>{l.nome}</span>
                          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/30"
                            style={{ background: identidadeDoClube(l.nome).primaria }} />
                        </button>
                      </td>
                      <td className="p-2">{l.pontos}</td><td className="p-2">{l.jogos}</td>
                      <td className="p-2">{l.vitorias}</td><td className="p-2">{l.empates}</td>
                      <td className="p-2">{l.derrotas}</td><td className="p-2">{l.saldo}</td>
                      <td className="p-2 text-white/60">{clube?.dono_manager_id ? `🧠 ${clube.dono_usuario}` : '🤖 Simulação'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {divisao === 'A' && <p className="mt-3 text-xs font-bold leading-relaxed text-white/55">Zonas pelo regulamento: <span className="text-emerald-300">G4 Libertadores</span> · <span className="text-teal-300">5º–6º pré-Libertadores (G6)</span> · <span className="text-sky-300">7º–12º Sul-Americana</span> · <span className="text-red-300">4 últimos caem pra Série B</span>. Campeão da Copa do Brasil também garante vaga na Libertadores. Desempate: vitórias, saldo, gols, confronto direto.</p>}
            {ligaEstrangeira && <p className="mt-3 text-xs font-bold leading-relaxed text-white/55">{ligaEstrangeira.formato} {ligaEstrangeira.criterioContinental} Zonas: <span className="text-emerald-300">Libertadores</span> · <span className="text-sky-300">Sul-Americana</span> · <span className="text-red-300">rebaixamento ({ligaEstrangeira.rebaixados})</span>.</p>}
            {ligaMundo && <p className="mt-3 text-xs font-bold leading-relaxed text-white/55">{ligaMundo.formato} Acesso: {ligaMundo.acesso || '—'} Rebaixamento: {ligaMundo.rebaixamento || '—'} {ligaMundo.criterioContinental} Zonas: <span className="text-emerald-300">continental principal</span> · <span className="text-teal-300">segunda continental</span> · <span className="text-sky-300">terceira continental</span> · <span className="text-red-300">rebaixamento</span>.</p>}
            {divisao === 'SEM' && <p className="mt-3 text-sm font-bold text-white/55">Clube sem divisão nacional não joga liga: só o estadual do seu estado. Confere a tabela do regional e a zona da vaga pra Série D na aba Calendário.</p>}
            {ultimaRodada === 0 && divisao !== 'SEM' && <p className="mt-3 text-sm font-bold text-white/55">Brasileiro ainda não começou — primeiro os estaduais, de janeiro a março. O ADM simula na aba Calendário.</p>}
          </section>
        )}

        {aba === 'rodada' && ultimaRodadaSimulada?.jornal && (
          <p className="mt-4 rounded-[1.75rem] bg-black/45 p-5 text-sm font-bold leading-relaxed ring-1 ring-emerald-300/35">
            {ultimaRodadaSimulada.jornal}
          </p>
        )}

        {aba === 'rodada' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-black italic">{jogosUltima[0] ? rotuloDoJogo(jogosUltima[0]) : ligaMundo ? `${ligaMundo.nome} · ${ligaMundo.pais}` : ligaEstrangeira ? ligaEstrangeira.competicao : `${NOME_DIVISAO[divisao]} · rodada ${ultimaRodada}`}</h2>
              {jogosUltima.length > 0 && (
                <button
                  onClick={() => { desbloquearSomGol(); setAoVivo({
                    titulo: tituloDataDoClube(faseAtual, Math.max(1, faseAtual === 'estadual' ? rodadaFase : ultimaRodada)),
                    jogos: jogos.filter((j) => j.rodada === (faseAtual === 'estadual' ? rodadaFase : ultimaRodada) &&
                      (faseAtual !== 'estadual' || ehCompeticaoEstadual(j.competicao))) as unknown as JogoAoVivo[],
                    jornal: ultimaRodadaSimulada?.jornal || null, modo: 'replay', inicio: null,
                  }) }}
                  className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black">
                  ▶️ Assistir rodada minuto a minuto
                </button>
              )}
            </div>
            {jogosUltima.length === 0
              ? <p className="mt-3 text-sm font-bold text-white/55">Nenhum jogo simulado ainda nesta divisão.</p>
              : <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {jogosUltima.map((j) => (
                    <div key={j.id} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      {/* Eventos embaixo de cada escudo, igual ao ao vivo. */}
                      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 font-black">
                        <div className="min-w-0">
                          <span className="flex items-center gap-2"><EscudoClube clube={nomeClube(j.mandante_id)} className="h-9 w-9 shrink-0" /><span className="truncate">{nomeClube(j.mandante_id)}</span></span>
                          <ul className="mt-1.5 grid gap-0.5 text-xs font-bold leading-relaxed text-white/65">
                            {notificacoesDoLado(j as unknown as JogoAoVivo, j.mandante_id, 90).map((n, k) => (
                              <li key={k} className={n.tipo === 'cartao_vermelho' ? 'text-red-300' : n.tipo === 'gol' ? 'text-emerald-200' : ''}>{n.texto}</li>
                            ))}
                          </ul>
                        </div>
                        <span className="rounded-full bg-emerald-400 px-3 py-1 text-black">{j.gols_mandante} × {j.gols_visitante}</span>
                        <div className="min-w-0 text-right">
                          <span className="flex items-center justify-end gap-2"><span className="truncate">{nomeClube(j.visitante_id)}</span><EscudoClube clube={nomeClube(j.visitante_id)} className="h-9 w-9 shrink-0" /></span>
                          <ul className="mt-1.5 grid gap-0.5 text-xs font-bold leading-relaxed text-white/65">
                            {notificacoesDoLado(j as unknown as JogoAoVivo, j.visitante_id, 90).map((n, k) => (
                              <li key={k} className={n.tipo === 'cartao_vermelho' ? 'text-red-300' : n.tipo === 'gol' ? 'text-emerald-200' : ''}>{n.texto}</li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>}
          </section>
        )}

        {aba === 'clubes' && (
          <section className="mt-4">
            <input value={busca} onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar clube (sem acento funciona)…"
              className="w-full rounded-2xl bg-black/45 p-4 font-bold ring-1 ring-white/20 placeholder:text-white/40" />
            <p className="mt-2 text-xs font-bold text-white/55">
              {clubesFiltrados.length} clubes no universo mundial
              {clubesFiltrados.length > 120 ? ' — mostrando os 120 mais fortes, busca pelo nome pra achar qualquer um' : ''}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {clubesFiltrados.slice(0, 120).map((c) => { const idc = identidadeDoClube(c.nome); return (
                <article key={c.id} className="relative overflow-hidden rounded-[1.5rem] bg-black/45 p-4 ring-1 ring-white/15">
                  <div aria-hidden className="absolute inset-0 opacity-[0.12]"
                    style={{ background: `linear-gradient(115deg, ${idc.primaria} 0%, ${idc.primaria} 38%, ${idc.secundaria} 38%, ${idc.secundaria} 62%, ${idc.primaria} 62%, ${idc.primaria} 100%)` }} />
                  <div aria-hidden className="pointer-events-none absolute -right-5 -top-4 rotate-6 opacity-[0.14]">
                    <EscudoClube clube={c.nome} marcaDagua className="h-28 w-24" />
                  </div>
                  <div className="relative">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <EscudoClube clube={c.nome} className="h-12 w-12 shrink-0" />
                      <div>
                        <h3 className="text-lg font-black italic leading-tight">{c.nome}</h3>
                        <p className="text-xs font-bold italic text-white/60">{idc.lema}</p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-400/20 px-2.5 py-1 text-xs font-black text-emerald-200 ring-1 ring-emerald-300/40">
                      {c.divisao === 'EXT' ? `🌎 ${c.pais}` : c.divisao === 'SEM' ? 'Sem divisão' : `Série ${c.divisao}`}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-white/60">
                    Força {c.forca} · Caixa R$ {Number(c.caixa).toFixed(0)} mi · Torcida {c.moral_torcida}
                  </p>
                  <p className="mt-1 text-sm font-bold text-white/60">
                    {c.dono_manager_id ? `🧠 Técnico: ${c.dono_usuario}` : '🤖 Comandado pela simulação'}
                  </p>
                  <p className="mt-1 text-xs font-bold text-emerald-200/80">
                    👥 {elencoDoClube(c.id).length} jogadores · {elencoDoClube(c.id).filter((j) => j.origem_tipo === 'clube_real').length} do clube real
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button onClick={() => abrirClube(c, 'inicio')}
                      className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black">
                      🏠 Página do clube
                    </button>
                    <button onClick={() => abrirClube(c, 'escalacao')}
                      className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                      📋 Escalação
                    </button>
                    <button onClick={() => abrirClube(c, 'elenco')}
                      className="rounded-full bg-white/10 px-4 py-2 text-sm font-black ring-1 ring-white/25">
                      Ver elenco
                    </button>
                    {!c.dono_manager_id && c.aberto_humano && !meuClube && (
                      <button onClick={() => assumir(c)} disabled={ocupado}
                        className="rounded-full bg-emerald-400 px-4 py-2 text-sm font-black text-black disabled:opacity-50">
                        Assumir clube
                      </button>
                    )}
                    {!c.aberto_humano && <span className="rounded-full bg-white/10 px-3 py-2 text-xs font-black text-white/60">Fechado pelo ADM</span>}
                    {ehAdminLiga && (
                      <button onClick={() => alternarAberto(c)}
                        className="rounded-full bg-white/10 px-3 py-2 text-xs font-black ring-1 ring-white/20">
                        {c.aberto_humano ? 'Fechar pra humanos' : 'Abrir pra humanos'}
                      </button>
                    )}
                  </div>
                  </div>
                </article>
              ) })}
            </div>
          </section>
        )}

        {aba === 'elenco' && clubeElenco && renderElencoClube(clubeElenco)}


        {aba === 'artilharia' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h2 className="text-2xl font-black italic">👟 Artilharia da temporada</h2>
            {artilharia.length === 0
              ? <p className="mt-3 text-sm font-bold text-white/55">Nenhum gol ainda — o ADM simula a rodada 1 e os artilheiros saem dos elencos reais.</p>
              : <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  {artilharia.map((j, i) => (
                    <div key={j.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                      <span className="text-xl font-black text-emerald-300">{i + 1}º</span>
                      <EscudoClube clube={nomeClube(j.clube_id)} className="h-10 w-10 shrink-0" />
                      <div className="min-w-0">
                        <p className="truncate font-black">{j.nome} <span className="text-white/50">· {j.posicao} {j.overall}</span></p>
                        <p className="text-xs font-bold text-white/55">{nomeClube(j.clube_id)}</p>
                      </div>
                      <span className="ml-auto rounded-full bg-emerald-400 px-3 py-1 font-black text-black">⚽ {j.gols_temporada}</span>
                    </div>
                  ))}
                </div>}
          </section>
        )}

        {aba === 'transferencias' && (
          <section className="mt-4 space-y-4">
            <div className={`rounded-[1.75rem] p-5 ring-1 ${janelaAberta ? 'bg-fuchsia-400/15 ring-fuchsia-300/50' : 'bg-black/45 ring-white/15'}`}>
              <h2 className="text-2xl font-black italic">💸 Janela de transferências {janelaAberta ? '· 🟢 aberta' : '· 🔴 fechada'}</h2>
              <p className="mt-2 text-sm font-bold leading-relaxed text-white/70">
                {janelaAberta
                  ? 'Clube máquina negocia entre si e contigo: aceita proposta justa, recusa baixa e contrapropõe a que está perto. Dá pra comprar percentual dos direitos — máximo 2 donos, nunca 3.'
                  : 'Fora da janela ninguém negocia. O ADM do Manager abre a janela (com prazo, se quiser) na Administração do universo.'}
                {universo?.janela_fecha_em && janelaAberta
                  ? ` Fecha em ${new Date(universo.janela_fecha_em).toLocaleString('pt-BR')}.` : ''}
              </p>
              {ehAdminLiga && (
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-black uppercase tracking-widest text-white/55">
                    Abre em (opcional)
                    <input type="datetime-local" value={janelaAbre} onChange={(e) => setJanelaAbre(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 font-black text-white ring-1 ring-white/20" />
                  </label>
                  <label className="text-xs font-black uppercase tracking-widest text-white/55">
                    Fecha em (opcional)
                    <input type="datetime-local" value={janelaFecha} onChange={(e) => setJanelaFecha(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 font-black text-white ring-1 ring-white/20" />
                  </label>
                </div>
              )}
            </div>

            {meuClube ? (
              <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
                <h3 className="text-xl font-black italic">📨 Propor por um jogador</h3>
                <p className="mt-1 text-sm font-bold text-white/60">
                  Teu caixa: R$ {Number(meuClube.caixa).toFixed(1)} mi. Busca por nome ou clube, escolhe valor e percentual dos direitos.
                </p>
                <input value={buscaJogador} onChange={(e) => setBuscaJogador(e.target.value)}
                  placeholder="Buscar jogador ou clube (ex.: Pedro, Flamengo)…"
                  className="mt-3 w-full rounded-2xl bg-white/10 p-4 font-bold ring-1 ring-white/20 placeholder:text-white/40" />
                <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
                  <label className="text-[11px] font-black uppercase tracking-widest text-white/55">
                    Posição
                    <select value={filtroPosicaoTransf} onChange={(e) => setFiltroPosicaoTransf(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-2.5 text-sm font-black normal-case tracking-normal text-white ring-1 ring-white/20">
                      <option value="">Todas</option>
                      {['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PE', 'PD', 'ATA'].map((pos) =>
                        <option key={pos} value={pos}>{pos}</option>)}
                    </select>
                  </label>
                  <label className="text-[11px] font-black uppercase tracking-widest text-white/55">
                    Nacionalidade
                    <select value={filtroNacionalidadeTransf} onChange={(e) => setFiltroNacionalidadeTransf(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-2.5 text-sm font-black normal-case tracking-normal text-white ring-1 ring-white/20">
                      <option value="">Todas</option>
                      {nacionalidadesTransf.map((nac) =>
                        <option key={nac} value={nac}>{nac}</option>)}
                    </select>
                  </label>
                  <label className="text-[11px] font-black uppercase tracking-widest text-white/55">
                    Liga
                    <select value={filtroLigaTransf} onChange={(e) => setFiltroLigaTransf(e.target.value)}
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-2.5 text-sm font-black normal-case tracking-normal text-white ring-1 ring-white/20">
                      <option value="">Todas</option>
                      {ligasTransf.map((liga) =>
                        <option key={liga.valor} value={liga.valor}>{liga.rotulo}</option>)}
                    </select>
                  </label>
                  <label className="text-[11px] font-black uppercase tracking-widest text-white/55">
                    Time
                    <input value={filtroClubeTransf} onChange={(e) => setFiltroClubeTransf(e.target.value)}
                      placeholder="Nome exato do clube"
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-2.5 text-sm font-black normal-case tracking-normal text-white ring-1 ring-white/20 placeholder:text-white/35" />
                  </label>
                  <label className="text-[11px] font-black uppercase tracking-widest text-white/55">
                    Overall mínimo
                    <input value={filtroOverallTransf} onChange={(e) => setFiltroOverallTransf(e.target.value)}
                      inputMode="numeric" placeholder="Ex.: 75"
                      className="mt-1 w-full rounded-xl bg-[#0a2418] p-2.5 text-sm font-black normal-case tracking-normal text-white ring-1 ring-white/20 placeholder:text-white/35" />
                  </label>
                </div>
                {temFiltroTransf && (
                  <p className="mt-2 text-xs font-bold text-white/55">
                    {alvos.length} jogador(es) com esses filtros (melhores primeiro).
                    <button onClick={() => {
                        setFiltroPosicaoTransf(''); setFiltroNacionalidadeTransf('')
                        setFiltroLigaTransf(''); setFiltroClubeTransf(''); setFiltroOverallTransf('')
                      }} className="ml-2 font-black text-fuchsia-300 underline">
                      Limpar filtros
                    </button>
                  </p>
                )}
                {alvos.length > 0 && (
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {alvos.map((j) => (
                      <button key={j.id} onClick={() => {
                          setJogadorAlvoId(j.id)
                          const vendedor = clubes.find((c) => c.id === j.clube_id)
                          if (vendedor) setValorProposta(String(precoJustoVendedor(j, vendedor, elencoDoClube(vendedor.id))))
                        }}
                        className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 ${jogadorAlvoId === j.id ? 'bg-fuchsia-400/25 ring-fuchsia-300' : 'bg-white/5 ring-white/10'}`}>
                        <EscudoClube clube={nomeClube(j.clube_id)} className="h-10 w-10 shrink-0" />
                        <span className="min-w-0">
                          <span className="block truncate font-black">{ehCraque(j.overall, mediaOverallElenco(elencoDoClube(j.clube_id))) ? '⭐ ' : ''}{j.nome} · {j.posicao} {j.overall} · ⚡{Math.round(j.energia ?? 100)}</span>
                          <span className="block text-xs font-bold text-white/55">
                            {nomeClube(j.clube_id)} · mercado R$ {valorMercadoManager(j.overall)} mi · direitos {direitosDoJogador(j.id).map((d) => `${nomeClube(d.clube_id)} ${d.percentual}%`).join(' · ')}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {jogadorAlvo && (
                  <div className="mt-4 grid gap-3 rounded-2xl bg-white/5 p-4 ring-1 ring-white/10 sm:grid-cols-3">
                    <p className="font-black sm:col-span-3">
                      {jogadorAlvo.nome} ({jogadorAlvo.posicao} {jogadorAlvo.overall}) do {nomeClube(jogadorAlvo.clube_id)}
                      <span className="block text-xs font-bold text-white/55">
                        Preço justo estimado: R$ {precoJustoVendedor(jogadorAlvo, clubes.find((c) => c.id === jogadorAlvo.clube_id)!, elencoDoClube(jogadorAlvo.clube_id))} mi por 100%.
                        Abaixo de 80% do justo a máquina recusa; perto, ela contrapropõe.
                      </span>
                    </p>
                    <label className="text-xs font-black uppercase tracking-widest text-white/55">
                      Valor (R$ mi)
                      <input value={valorProposta} onChange={(e) => setValorProposta(e.target.value)} inputMode="decimal"
                        className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 text-base font-black text-white ring-1 ring-white/20" />
                    </label>
                    <label className="text-xs font-black uppercase tracking-widest text-white/55">
                      Percentual dos direitos
                      <select value={percentualProposta} onChange={(e) => setPercentualProposta(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl bg-[#0a2418] p-3 text-base font-black text-white ring-1 ring-white/20">
                        {[50, 60, 70, 80, 90, 100].map((pct) => <option key={pct} value={pct}>{pct}%</option>)}
                      </select>
                    </label>
                    <button onClick={propor} disabled={ocupado || !janelaAberta}
                      className="self-end rounded-full bg-fuchsia-300 px-6 py-3 font-black text-black disabled:opacity-50">
                      Enviar proposta
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
                <p className="text-sm font-bold text-white/70">
                  Assume um clube na aba Clubes (com tua conta Manager) pra propor, receber proposta da máquina e contrapropor.
                </p>
              </div>
            )}

            {meuClube && (
              <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
                <h3 className="text-xl font-black italic">🤝 Tuas propostas</h3>
                {propostasDoMeuClube.length === 0
                  ? <p className="mt-2 text-sm font-bold text-white/55">Nenhuma proposta ainda. Com a janela aberta, a máquina também te manda proposta pelo teu jogador.</p>
                  : <div className="mt-3 grid gap-2">
                      {propostasDoMeuClube.map((pr) => {
                        const jog = elencos.find((j) => j.id === pr.jogador_id)
                        const minhaVez = pr.status === 'pendente' && pr.aguardando_clube_id === meuClube.id
                        return (
                          <div key={pr.id} className="rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                            <p className="font-black">
                              {nomeClube(pr.clube_comprador_id)} → {jog?.nome || 'Jogador'} ({jog?.posicao} {jog?.overall}) do {nomeClube(pr.clube_vendedor_id)}
                              <span className="ml-2 rounded-full bg-fuchsia-400/25 px-2.5 py-1 text-xs font-black text-fuchsia-100">
                                R$ {Number(pr.valor).toFixed(1)} mi · {pr.percentual}%
                              </span>
                              <span className="ml-2 rounded-full bg-white/10 px-2.5 py-1 text-xs font-black text-white/70">
                                {pr.status === 'pendente' ? (minhaVez ? '⏳ Tua vez de responder' : '⏳ Aguardando outro clube')
                                  : pr.status === 'aceita' ? '✅ Aceita' : pr.status === 'recusada' ? '🚫 Recusada'
                                  : pr.status === 'contraproposta' ? '↩️ Contraproposta feita' : pr.status}
                              </span>
                            </p>
                            {pr.motivo && <p className="mt-1 text-xs font-bold text-white/55">{pr.motivo}</p>}
                            {minhaVez && (
                              <div className="mt-3 flex flex-wrap items-end gap-2">
                                <button onClick={() => responder(pr, 'aceitar')} disabled={ocupado || !janelaAberta}
                                  className="rounded-full bg-emerald-400 px-5 py-2.5 font-black text-black disabled:opacity-50">✅ Aceitar</button>
                                <button onClick={() => responder(pr, 'recusar')} disabled={ocupado || !janelaAberta}
                                  className="rounded-full bg-white/10 px-5 py-2.5 font-black ring-1 ring-white/25 disabled:opacity-50">🚫 Recusar</button>
                                <label className="text-xs font-black uppercase tracking-widest text-white/55">
                                  Contraproposta (R$ mi)
                                  <input value={contraValores[pr.id] || ''} inputMode="decimal"
                                    onChange={(e) => setContraValores({ ...contraValores, [pr.id]: e.target.value })}
                                    className="mt-1 block w-32 rounded-xl bg-[#0a2418] p-2.5 font-black text-white ring-1 ring-white/20" />
                                </label>
                                <label className="text-xs font-black uppercase tracking-widest text-white/55">
                                  Percentual
                                  <select value={contraPercentuais[pr.id] ?? pr.percentual}
                                    onChange={(e) => setContraPercentuais({ ...contraPercentuais, [pr.id]: Number(e.target.value) })}
                                    className="mt-1 block rounded-xl bg-[#0a2418] p-2.5 font-black text-white ring-1 ring-white/20">
                                    {[50, 60, 70, 80, 90, 100].map((pct) => <option key={pct} value={pct}>{pct}%</option>)}
                                  </select>
                                </label>
                                <button onClick={() => responder(pr, 'contraproposta')} disabled={ocupado || !janelaAberta}
                                  className="rounded-full bg-fuchsia-300 px-5 py-2.5 font-black text-black disabled:opacity-50">↩️ Contrapropor</button>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>}
              </div>
            )}

            <div className="rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
              <h3 className="text-xl font-black italic">📋 BID do Manager</h3>
              {eventos.length === 0
                ? <p className="mt-2 text-sm font-bold text-white/55">Nenhuma movimentação registrada ainda.</p>
                : <div className="mt-3 grid gap-2">
                    {eventos.map((ev) => (
                      <p key={ev.id} className="rounded-2xl bg-white/5 px-4 py-3 text-sm font-bold ring-1 ring-white/10">
                        {ev.descricao}
                        <span className="block text-xs font-bold text-white/45">{new Date(ev.created_at).toLocaleString('pt-BR')}</span>
                      </p>
                    ))}
                  </div>}
            </div>
          </section>
        )}

        {aba === 'universo' && (
          <section className="mt-4 rounded-[1.75rem] bg-black/45 p-5 ring-1 ring-white/15">
            <h2 className="text-2xl font-black italic">🌎 Universo em camadas</h2>
            <p className="mt-2 text-sm font-bold text-white/60">
              Brasil completo ativo agora. América do Sul, Europa e seleções já estão no banco,
              prontos pro ADM ligar quando a camada entrar.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {competicoes.map((comp) => (
                <div key={comp.id} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-3 ring-1 ring-white/10">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${comp.ativa ? 'bg-emerald-400' : 'bg-white/25'}`} />
                  <div className="min-w-0">
                    <p className="truncate font-black">{comp.nome}</p>
                    <p className="text-xs font-bold text-white/50">{comp.pais} · {comp.tipo}</p>
                  </div>
                  {ehAdminLiga && (
                    <button onClick={() => alternarCompeticao(comp)}
                      className="ml-auto shrink-0 rounded-full bg-white/10 px-3 py-1.5 text-xs font-black ring-1 ring-white/20">
                      {comp.ativa ? 'Desligar' : 'Ligar'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        {!ehAdminLiga && !podeCriarLiga && (
          <footer className="mt-14 border-t border-white/10 pt-5 text-center">
            <Link href="/administrador" className="text-xs font-black text-white/40 transition hover:text-white">
              Quero virar ADM e criar minhas ligas →
            </Link>
          </footer>
        )}
      </div>
    </main>
  )
}
