"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabaseLiga";
import toast from "react-hot-toast";
import { aplicarFator, ehDefensorOuGoleiro, ehGoleiro, fatorDefensivo, fatorGolsAssistencias } from "@/utils/valorizacao";
import { formatarMinuto, placarPermiteGolGoleiro, validarGolGoleiro } from "@/utils/golGoleiro";
import { useAdmin } from "@/hooks/useAdmin";
import {
  PRECO_PADRAO,
  calcularFaseClube,
  capacidadeDoNivel,
  simularEstadio,
} from "@/utils/estadioRegras";
import { bonusPatrocinioJogo, beneficiosPatrocinio } from "@/utils/patrocinioRegras";
import { calcularSalario } from "@/utils/salario";
import {
  dividirRendaBilheteria,
  resumoDinheiroJogo,
  estornoDinheiroJogo,
} from "@/utils/rodadaLigaRegras";
import IncluirClubesCampeonato from "@/components/IncluirClubesCampeonato";
import {
  FiAward,
  FiRefreshCw,
  FiSave,
  FiTrash2,
  FiUsers,
  FiCalendar,
  FiCheckCircle,
  FiPlay,
} from "react-icons/fi";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const TEMPORADA = process.env.NEXT_PUBLIC_TEMPORADA || "2025-26";

/**
 * Premiação da Liga — ajuste livre.
 * Mantive parecido com o que você já vinha usando na ProLiga FC.
 */
const LIGA_PARTICIPACAO_POR_JOGO = 1_000_000;
const LIGA_VITORIA = 9_000_000;
const LIGA_EMPATE = 6_000_000;
const LIGA_DERROTA = 2_500_000;
const LIGA_GOL_MARCADO = 150_000;
const LIGA_GOL_SOFRIDO = 30_000;

type Time = {
  id: string;
  nome: string;
  logo?: string | null;
  logo_url?: string | null;
  escudo?: string | null;
  overall?: number | null;
  valor?: number | null;
  saldo?: number | null;
  divisao?: string | number | null;
};

type Liga = {
  id: string;
  nome: string;
  temporada: string;
  status: string;
  campeao_id?: string | null;
  criado_em?: string | null;
};

type ParticipanteLiga = {
  id: string;
  liga_id: string;
  id_time: string;
};

type JogadorElenco = {
  id?: string;
  nome: string;
  posicao?: string | null;
  overall?: number | null;
  valor?: number | null;
};

type EventoSimulacao = {
  minuto: number;
  tipo:
    | "gol"
    | "chance"
    | "cartao"
    | "vermelho"
    | "penalti"
    | "defesa"
    | "fim"
    | "info";
  time_id?: string | null;
  time_nome?: string | null;
  jogador_id?: string | null;
  id_jogador?: string | null;
  jogador?: string | null;
  assistencia_id?: string | null;
  id_assistencia?: string | null;
  assistencia?: string | null;
  logo?: string | null;
  texto: string;
};

type FichaTecnica = {
  posse_time1: number;
  posse_time2: number;
  finalizacoes_time1: number;
  finalizacoes_time2: number;
  finalizacoes_certas_time1: number;
  finalizacoes_certas_time2: number;
  escanteios_time1: number;
  escanteios_time2: number;
  faltas_time1: number;
  faltas_time2: number;
  amarelos_time1: number;
  amarelos_time2: number;
  vermelhos_time1: number;
  vermelhos_time2: number;
  defesas_time1: number;
  defesas_time2: number;
};

type NotaJogador = {
  jogador_id?: string | null;
  id_time: string;
  time_nome: string;
  nome: string;
  posicao?: string | null;
  overall?: number | null;
  nota: number;
  gols: number;
  assistencias: number;
  destaque?: string | null;
};

type JogoLiga = {
  id: string;
  liga_id: string;
  rodada: number | null;
  ordem: number | null;

  id_time1: string | null;
  id_time2: string | null;

  gols_time1: number | null;
  gols_time2: number | null;

  vencedor_id: string | null;
  status: string | null;
  bonus_pago: boolean | null;

  publico?: number | null;
  renda?: number | null;
  receita_time1?: number | null;
  receita_time2?: number | null;
  premiacao_time1?: number | null;
  premiacao_time2?: number | null;
  participacao_time1?: number | null;
  participacao_time2?: number | null;
  salarios_time1?: number | null;
  salarios_time2?: number | null;
  premiacao_patrocinios_time1?: number | null;
  premiacao_patrocinios_time2?: number | null;

  simulado?: boolean | null;
  simulando?: boolean | null;
  eventos_simulacao?: EventoSimulacao[] | null;
  ficha_tecnica?: FichaTecnica | null;
  notas_jogadores?: NotaJogador[] | null;
  metodo_resultado?: "manual" | "manual_com_historia" | "simulado" | null;
  play_time1?: boolean | null;
  play_time2?: boolean | null;
  play_solicitado_por?: string | null;
};

type Classificacao = {
  id: string;
  pts: number;
  j: number;
  v: number;
  e: number;
  d: number;
  gp: number;
  gc: number;
  sg: number;
  aproveitamento: number;
};

type Aba = "participantes" | "classificacao" | "rodadas" | "artilharia";

function dinheiro(valor: number) {
  return `R$ ${Number(valor || 0).toLocaleString("pt-BR")}`;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shuffle<T>(arr: T[]) {
  const a = [...arr];

  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }

  return a;
}

function clampGol(v: unknown) {
  const n = Number(v);

  if (!Number.isFinite(n) || n < 0) return 0;
  if (n > 99) return 99;

  return Math.floor(n);
}

function normalizarPosicao(pos?: string | null) {
  return String(pos || "").toUpperCase().trim();
}

function pesoArtilheiro(j: JogadorElenco) {
  const pos = normalizarPosicao(j.posicao);
  const overall = Number(j.overall || 60);

  let pesoPosicao = 1;

  if (
    ["CA", "SA", "PD", "PE", "ATA", "ATACANTE", "PONTA"].some((p) =>
      pos.includes(p),
    )
  ) {
    pesoPosicao = 5;
  } else if (["MEI", "MC", "MD", "ME", "VOL"].some((p) => pos.includes(p))) {
    pesoPosicao = 3;
  } else if (["LD", "LE", "ZAG"].some((p) => pos.includes(p))) {
    pesoPosicao = 1.3;
  } else if (["GL", "GOL"].some((p) => pos.includes(p))) {
    pesoPosicao = 0.25;
  }

  return Math.max(1, pesoPosicao * Math.max(40, overall));
}

function escolherJogadorPonderado(jogadores: JogadorElenco[]) {
  if (!jogadores.length) return null;

  const total = jogadores.reduce((acc, j) => acc + pesoArtilheiro(j), 0);
  let sorteio = Math.random() * total;

  for (const j of jogadores) {
    sorteio -= pesoArtilheiro(j);
    if (sorteio <= 0) return j;
  }

  return jogadores[jogadores.length - 1];
}

function escolherAssistenteDoGol(
  jogadores: JogadorElenco[],
  artilheiro?: JogadorElenco | null,
) {
  const candidatos = jogadores.filter((j) => j.id && j.id !== artilheiro?.id);

  if (!candidatos.length) return null;

  if (Math.random() < 0.15) return null;

  return escolherJogadorPonderado(candidatos);
}

function gerarMinutosGols(total: number) {
  const minutos = new Set<number>();

  while (minutos.size < total) {
    minutos.add(Math.floor(Math.random() * 88) + 2);
  }

  return Array.from(minutos).sort((a, b) => a - b);
}

function limitarPlacar(gols: number) {
  return Math.max(0, Math.min(6, Math.floor(gols)));
}

/**
 * Algoritmo estilo Campeonato Brasileiro.
 * - todos contra todos
 * - ida e volta
 * - cada time joga uma vez por rodada
 * - se quantidade ímpar, cria folga
 */
function gerarRodadasBrasileirao(idsOriginais: string[]) {
  const ids = shuffle(Array.from(new Set(idsOriginais)));

  if (ids.length < 2) return [];

  const temFolga = ids.length % 2 !== 0;
  const times = temFolga ? [...ids, "__FOLGA__"] : [...ids];

  const totalTimes = times.length;
  const rodadasIda = totalTimes - 1;
  const jogosPorRodada = totalTimes / 2;

  let lista = [...times];
  const jogos: Array<{
    rodada: number;
    ordem: number;
    id_time1: string;
    id_time2: string;
    jogo_tipo: "ida" | "volta";
  }> = [];

  for (let rodada = 1; rodada <= rodadasIda; rodada++) {
    let ordem = 1;

    for (let i = 0; i < jogosPorRodada; i++) {
      const mandanteBase = lista[i];
      const visitanteBase = lista[totalTimes - 1 - i];

      if (mandanteBase !== "__FOLGA__" && visitanteBase !== "__FOLGA__") {
        const inverterMando = rodada % 2 === 0;

        const id_time1 = inverterMando ? visitanteBase : mandanteBase;
        const id_time2 = inverterMando ? mandanteBase : visitanteBase;

        jogos.push({
          rodada,
          ordem,
          id_time1,
          id_time2,
          jogo_tipo: "ida",
        });

        ordem++;
      }
    }

    const fixo = lista[0];
    const resto = lista.slice(1);
    resto.unshift(resto.pop()!);
    lista = [fixo, ...resto];
  }

  const jogosVolta = jogos.map((j) => ({
    rodada: j.rodada + rodadasIda,
    ordem: j.ordem,
    id_time1: j.id_time2,
    id_time2: j.id_time1,
    jogo_tipo: "volta" as const,
  }));

  return [...jogos, ...jogosVolta];
}

export default function LigaPage() {
  const { isAdmin } = useAdmin();

  const [times, setTimes] = useState<Time[]>([]);
  const [liga, setLiga] = useState<Liga | null>(null);
  const [participantes, setParticipantes] = useState<ParticipanteLiga[]>([]);
  const [jogos, setJogos] = useState<JogoLiga[]>([]);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [salvando, setSalvando] = useState<string | null>(null);
  const [aba, setAba] = useState<Aba>("classificacao");

  const [jogoAoVivo, setJogoAoVivo] = useState<string | null>(null);
  const [eventosAoVivo, setEventosAoVivo] = useState<
    Record<string, EventoSimulacao[]>
  >({});
  const [placarAoVivo, setPlacarAoVivo] = useState<
    Record<string, { g1: number; g2: number }>
  >({});
  const [minutoAoVivo, setMinutoAoVivo] = useState<Record<string, number>>({});
  const [idTimeLogado, setIdTimeLogado] = useState<string | null>(null);

  const timesMap = useMemo(() => {
    const map: Record<string, Time> = {};

    times.forEach((t) => {
      map[t.id] = t;
    });

    return map;
  }, [times]);

  const timesComDivisao = useMemo(() => {
    return times.filter(
      (t) =>
        t.divisao !== null &&
        t.divisao !== undefined &&
        String(t.divisao).trim() !== "",
    );
  }, [times]);

  const jogosFinalizados = useMemo(() => {
    return jogos.filter((j) => j.gols_time1 !== null && j.gols_time2 !== null)
      .length;
  }, [jogos]);

  const totalRodadas = useMemo(() => {
    return Math.max(0, ...jogos.map((j) => Number(j.rodada || 0)));
  }, [jogos]);

  const rodadaAtual = useMemo(() => {
    const pendente = jogos
      .filter((j) => j.gols_time1 === null || j.gols_time2 === null)
      .sort((a, b) => Number(a.rodada || 0) - Number(b.rodada || 0))[0];

    return pendente?.rodada || totalRodadas || 1;
  }, [jogos, totalRodadas]);

  const jogosPorRodada = useMemo(() => {
    const map: Record<number, JogoLiga[]> = {};

    jogos.forEach((j) => {
      const r = Number(j.rodada || 0);
      map[r] ||= [];
      map[r].push(j);
    });

    Object.keys(map).forEach((r) => {
      map[Number(r)].sort(
        (a, b) => Number(a.ordem || 0) - Number(b.ordem || 0),
      );
    });

    return map;
  }, [jogos]);

  const classificacao = useMemo(() => {
    const map: Record<string, Classificacao> = {};

    const ensure = (id: string) => {
      map[id] ||= {
        id,
        pts: 0,
        j: 0,
        v: 0,
        e: 0,
        d: 0,
        gp: 0,
        gc: 0,
        sg: 0,
        aproveitamento: 0,
      };

      return map[id];
    };

    participantes.forEach((p) => {
      if (p.id_time) ensure(p.id_time);
    });

    jogos.forEach((j) => {
      if (!j.id_time1 || !j.id_time2) return;
      if (j.gols_time1 === null || j.gols_time2 === null) return;

      const a = ensure(j.id_time1);
      const b = ensure(j.id_time2);

      const g1 = Number(j.gols_time1 || 0);
      const g2 = Number(j.gols_time2 || 0);

      a.j++;
      b.j++;

      a.gp += g1;
      a.gc += g2;
      b.gp += g2;
      b.gc += g1;

      if (g1 > g2) {
        a.v++;
        b.d++;
        a.pts += 3;
      } else if (g2 > g1) {
        b.v++;
        a.d++;
        b.pts += 3;
      } else {
        a.e++;
        b.e++;
        a.pts++;
        b.pts++;
      }

      a.sg = a.gp - a.gc;
      b.sg = b.gp - b.gc;

      a.aproveitamento = a.j ? Math.round((a.pts / (a.j * 3)) * 100) : 0;
      b.aproveitamento = b.j ? Math.round((b.pts / (b.j * 3)) * 100) : 0;
    });

    return Object.values(map).sort(
      (a, b) =>
        b.pts - a.pts ||
        b.v - a.v ||
        b.sg - a.sg ||
        b.gp - a.gp ||
        nomeTime(a.id).localeCompare(nomeTime(b.id), "pt-BR"),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jogos, participantes, timesMap]);

  const lider = classificacao[0];
  const zonaLibertadores = 4;
  const zonaRebaixamento = 4;

  useEffect(() => {
    carregarTudo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  useEffect(() => {
    if (!isAdmin && aba === "participantes") {
      setAba("classificacao");
    }
  }, [isAdmin, aba]);

  useEffect(() => {
    try {
      const direto =
        localStorage.getItem("id_time") ||
        localStorage.getItem("time_id") ||
        localStorage.getItem("idTime") ||
        localStorage.getItem("timeLogadoId");

      if (direto) {
        setIdTimeLogado(direto);
        return;
      }

      const possiveisUsuarios = [
        localStorage.getItem("usuario"),
        localStorage.getItem("user"),
        localStorage.getItem("ligafut_user"),
      ].filter(Boolean) as string[];

      for (const raw of possiveisUsuarios) {
        try {
          const obj = JSON.parse(raw);
          const id =
            obj?.id_time || obj?.time_id || obj?.idTime || obj?.time?.id;

          if (id) {
            setIdTimeLogado(String(id));
            return;
          }
        } catch {
          // ignora
        }
      }
    } catch {
      setIdTimeLogado(null);
    }
  }, []);

  async function carregarTudo() {
    setLoading(true);

    const { data: timesData, error: timesErr } = await supabase
      .from("times")
      .select("*");

    if (timesErr) toast.error("Erro ao carregar times.");

    const timesNormalizados = ((timesData || []) as any[])
      .filter(
        (t) =>
          t.divisao !== null &&
          t.divisao !== undefined &&
          String(t.divisao).trim() !== "",
      )
      .map((t) => ({
        id: String(t.id),
        nome: t.nome || t.name || t.time || "Sem nome",
        logo: t.logo || null,
        logo_url: t.logo_url || t.logo || t.escudo || "/escudo-proliga-fc.png",
        escudo: t.escudo || null,
        overall: Number(t.overall || t.ovr || 0),
        valor: Number(t.valor || t.value || t.saldo || 0),
        saldo: Number(t.saldo || 0),
        divisao: t.divisao,
        tecnico: t.tecnico || null,
      }))
      .sort(
        (a, b) =>
          String(a.divisao).localeCompare(String(b.divisao), "pt-BR", {
            numeric: true,
          }) || String(a.nome).localeCompare(String(b.nome), "pt-BR"),
      );

    setTimes(timesNormalizados as Time[]);

    let ligaAtual: Liga | null = null;

    const { data: ligaData, error: ligaErr } = await supabase
      .from("liga")
      .select("*")
      .eq("temporada", TEMPORADA)
      .maybeSingle();

    if (ligaErr) {
      toast.error("Erro ao carregar Liga.");
    }

    ligaAtual = (ligaData as Liga | null) || null;

    if (!ligaAtual && isAdmin) {
      const { data: nova, error } = await supabase
        .from("liga")
        .insert({
          temporada: TEMPORADA,
          nome: "ProLiga FC Brasileirão",
          status: "preparacao",
          campeao_id: null,
        })
        .select("*")
        .single();

      if (error) toast.error("Erro ao criar Liga da temporada.");

      ligaAtual = (nova as Liga | null) || null;
    }

    setLiga(ligaAtual);

    if (ligaAtual?.id) {
      const [
        { data: parts, error: partsErr },
        { data: jogosData, error: jogosErr },
      ] = await Promise.all([
        supabase
          .from("liga_participantes")
          .select("*")
          .eq("liga_id", ligaAtual.id),
        supabase
          .from("liga_jogos")
          .select("*")
          .eq("liga_id", ligaAtual.id)
          .order("rodada", { ascending: true })
          .order("ordem", { ascending: true }),
      ]);

      if (partsErr) toast.error("Erro ao carregar participantes da Liga.");
      if (jogosErr) toast.error("Erro ao carregar jogos da Liga.");

      setParticipantes((parts || []) as ParticipanteLiga[]);
      setSelecionados((parts || []).map((p: any) => p.id_time));
      setJogos((jogosData || []) as JogoLiga[]);
    } else {
      setParticipantes([]);
      setSelecionados([]);
      setJogos([]);
    }

    setLoading(false);
  }

  function nomeTime(id?: string | null) {
    if (!id) return "A definir";
    return timesMap[id]?.nome || "Time não encontrado";
  }

  function tecnicoTime(id?: string | null) {
    if (!id) return null;
    return (timesMap[id] as any)?.tecnico || null;
  }

  function logoTime(id?: string | null) {
    if (!id) return "/escudo-proliga-fc.png";
    return timesMap[id]?.logo_url || timesMap[id]?.logo || timesMap[id]?.escudo || "/escudo-proliga-fc.png";
  }

  async function garantirLigaAtual() {
    if (!isAdmin) {
      toast.error("Apenas admin pode alterar a Liga.");
      return null;
    }

    if (liga?.id) return liga;

    const { data: existente, error: erroBusca } = await supabase
      .from("liga")
      .select("*")
      .eq("temporada", TEMPORADA)
      .maybeSingle();

    if (erroBusca) {
      toast.error("Erro ao buscar Liga da temporada.");
      return null;
    }

    if (existente?.id) {
      setLiga(existente as Liga);
      return existente as Liga;
    }

    const { data: nova, error: erroCriar } = await supabase
      .from("liga")
      .insert({
        temporada: TEMPORADA,
        nome: "ProLiga FC Brasileirão",
        status: "preparacao",
        campeao_id: null,
      })
      .select("*")
      .single();

    if (erroCriar || !nova) {
      toast.error("Erro ao criar Liga da temporada.");
      return null;
    }

    setLiga(nova as Liga);
    return nova as Liga;
  }

  async function salvarParticipantes() {
    const ligaBase = await garantirLigaAtual();
    if (!ligaBase) return;

    if (selecionados.length < 4) {
      toast.error("Selecione pelo menos 4 times.");
      return;
    }

    if (selecionados.length % 2 !== 0) {
      toast.error("Para formato Brasileirão, selecione uma quantidade par de times.");
      return;
    }

    if (
      jogos.length > 0 &&
      !confirm(
        "Isso vai apagar participantes e jogos atuais da Liga. Continuar?",
      )
    ) {
      return;
    }

    await supabase.from("liga_jogos").delete().eq("liga_id", ligaBase.id);
    await supabase.from("liga_participantes").delete().eq("liga_id", ligaBase.id);

    const rows = selecionados.map((id) => ({
      liga_id: ligaBase.id,
      id_time: id,
    }));

    const { error } = await supabase.from("liga_participantes").insert(rows);

    if (error) {
      console.error("Erro ao salvar participantes:", error);
      toast.error(error.message || "Erro ao salvar participantes.");
      return;
    }

    await supabase
      .from("liga")
      .update({ status: "participantes", campeao_id: null })
      .eq("id", ligaBase.id);

    toast.success("Participantes da Liga salvos!");
    await carregarTudo();
  }

  async function gerarRodadas() {
    const ligaBase = await garantirLigaAtual();
    if (!ligaBase) return;

    const participantesIds =
      participantes.length > 0 ? participantes.map((p) => p.id_time) : selecionados;

    const ids = Array.from(new Set(participantesIds.filter(Boolean)));

    if (ids.length < 4) {
      toast.error("Salve pelo menos 4 participantes antes de gerar a Liga.");
      return;
    }

    if (ids.length % 2 !== 0) {
      toast.error("A Liga precisa de quantidade par de times.");
      return;
    }

    if (
      jogos.length > 0 &&
      !confirm(
        "Gerar novamente vai apagar todos os jogos e placares da Liga atual. Continuar?",
      )
    ) {
      return;
    }

    const rodadas = gerarRodadasBrasileirao(ids);

    const rows = rodadas.map((j) => ({
      liga_id: ligaBase.id,
      rodada: j.rodada,
      ordem: j.ordem,
      id_time1: j.id_time1,
      id_time2: j.id_time2,
      gols_time1: null,
      gols_time2: null,
      vencedor_id: null,
      status: "pendente",
      bonus_pago: false,
      jogo_tipo: j.jogo_tipo,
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
      premiacao_patrocinios_time1: 0,
      premiacao_patrocinios_time2: 0,
      simulado: false,
      simulando: false,
      eventos_simulacao: [],
      ficha_tecnica: null,
      notas_jogadores: [],
      metodo_resultado: null,
      play_time1: false,
      play_time2: false,
      play_solicitado_por: null,
    }));

    await supabase.from("liga_jogos").delete().eq("liga_id", ligaBase.id);

    const { error } = await supabase.from("liga_jogos").insert(rows);

    if (error) {
      console.error("Erro ao gerar rodadas:", error);
      toast.error(error.message || "Erro ao gerar rodadas.");
      return;
    }

    await supabase
      .from("liga")
      .update({ status: "em_andamento", campeao_id: null })
      .eq("id", ligaBase.id);

    // id_time1 e NOT NULL no bid: sem ele o evento Sistema das fixtures
    // nunca gravava (23502 ignorado). Ancora no primeiro participante.
    const { error: erroBidSistema } = await supabase.from("bid").insert({
      tipo_evento: "Sistema",
      descricao: `ProLiga FC gerada em pontos corridos: ${ids.length} times, ida e volta, ${rows.length} jogos.`,
      id_time1: ids[0],
      valor: null,
      data_evento: new Date().toISOString(),
    });
    if (erroBidSistema) {
      console.error("Erro ao registrar geração da liga no BID:", erroBidSistema);
      toast.error("⚠️ Liga gerada, mas falhou o registro no BID.");
    }

    toast.success(
      `Liga gerada! ${ids.length} times, ${rows.length} jogos e ${Math.max(
        0,
        ...rows.map((r) => Number(r.rodada || 0)),
      )} rodadas.`,
    );

    setAba("rodadas");
    await carregarTudo();
  }

  async function buscarJogadoresDoTime(timeId: string): Promise<JogadorElenco[]> {
    const { data, error } = await supabase
      .from("elenco")
      .select("id,nome,posicao,overall,valor")
      .eq("id_time", timeId);

    if (error) {
      console.error("Erro ao buscar elenco:", error);
      return [];
    }

    return ((data || []) as any[]).map((j) => ({
      id: String(j.id || ""),
      nome: j.nome || "Jogador",
      posicao: j.posicao || null,
      overall: Number(j.overall || 60),
      valor: Number(j.valor || 0),
    }));
  }

  async function calcularForcaTime(timeId: string, mandante = false) {
    const jogadores = await buscarJogadoresDoTime(timeId);

    if (!jogadores.length) return mandante ? 58 : 54;

    const mediaOverall =
      jogadores.reduce((acc, j) => acc + Number(j.overall || 0), 0) /
      jogadores.length;

    const bonusCasa = mandante ? 4 : 0;
    const penalidadeElencoCurto = jogadores.length < 16 ? -6 : 0;
    const fatorAleatorio = Math.random() * 8 - 4;

    return mediaOverall + bonusCasa + penalidadeElencoCurto + fatorAleatorio;
  }

  function gerarPlacarSimulado(forca1: number, forca2: number) {
    const diff = forca1 - forca2;

    const chanceGol1 = Math.max(0.65, Math.min(3.6, 1.55 + diff / 22));
    const chanceGol2 = Math.max(0.45, Math.min(3.3, 1.35 - diff / 24));

    let g1 = 0;
    let g2 = 0;

    for (let minuto = 1; minuto <= 90; minuto++) {
      if (Math.random() < chanceGol1 / 90) g1++;
      if (Math.random() < chanceGol2 / 90) g2++;
    }

    if (g1 === 0 && g2 === 0 && Math.random() < 0.45) {
      if (Math.random() * (forca1 + forca2) < forca1) g1 = 1;
      else g2 = 1;
    }

    return {
      g1: limitarPlacar(g1),
      g2: limitarPlacar(g2),
    };
  }

  function numeroAleatorio(min: number, max: number) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function clampNota(nota: number) {
    return Math.max(4, Math.min(10, Number(nota.toFixed(1))));
  }

  function gerarFichaTecnicaIlustrativa(
    jogo: JogoLiga,
    g1: number,
    g2: number,
    eventos: EventoSimulacao[],
  ): FichaTecnica {
    const golsTime1 = eventos.filter((e) => e.tipo === "gol" && e.time_id === jogo.id_time1).length || g1;
    const golsTime2 = eventos.filter((e) => e.tipo === "gol" && e.time_id === jogo.id_time2).length || g2;
    const amarelos = eventos.filter((e) => e.tipo === "cartao").length;
    const vermelhos = eventos.filter((e) => e.tipo === "vermelho").length;
    const defesas = eventos.filter((e) => e.tipo === "defesa").length;

    const diff = g1 - g2;
    const posseTime1 = Math.max(38, Math.min(62, 50 + diff * 3 + numeroAleatorio(-6, 6)));
    const posseTime2 = 100 - posseTime1;

    const finalizacoesTime1 = Math.max(g1 + 3, g1 * 3 + numeroAleatorio(6, 14));
    const finalizacoesTime2 = Math.max(g2 + 3, g2 * 3 + numeroAleatorio(6, 14));
    const certasTime1 = Math.min(finalizacoesTime1, Math.max(g1, g1 + numeroAleatorio(2, 6)));
    const certasTime2 = Math.min(finalizacoesTime2, Math.max(g2, g2 + numeroAleatorio(2, 6)));

    return {
      posse_time1: posseTime1,
      posse_time2: posseTime2,
      finalizacoes_time1: finalizacoesTime1,
      finalizacoes_time2: finalizacoesTime2,
      finalizacoes_certas_time1: certasTime1,
      finalizacoes_certas_time2: certasTime2,
      escanteios_time1: numeroAleatorio(2, 9),
      escanteios_time2: numeroAleatorio(2, 9),
      faltas_time1: numeroAleatorio(6, 18),
      faltas_time2: numeroAleatorio(6, 18),
      amarelos_time1: Math.floor(amarelos / 2) + numeroAleatorio(0, 2),
      amarelos_time2: Math.ceil(amarelos / 2) + numeroAleatorio(0, 2),
      vermelhos_time1: vermelhos > 0 && Math.random() < 0.5 ? 1 : 0,
      vermelhos_time2: vermelhos > 0 && Math.random() >= 0.5 ? 1 : 0,
      defesas_time1: Math.max(0, defesas + certasTime2 - g2 - numeroAleatorio(0, 2)),
      defesas_time2: Math.max(0, defesas + certasTime1 - g1 - numeroAleatorio(0, 2)),
    };
  }

  async function gerarNotasJogadoresIlustrativas(
    jogo: JogoLiga,
    g1: number,
    g2: number,
    eventos: EventoSimulacao[],
  ): Promise<NotaJogador[]> {
    if (!jogo.id_time1 || !jogo.id_time2) return [];

    const [jogadores1, jogadores2] = await Promise.all([
      buscarJogadoresDoTime(jogo.id_time1),
      buscarJogadoresDoTime(jogo.id_time2),
    ]);

    const golsPorJogador: Record<string, number> = {};
    const assistenciasPorJogador: Record<string, number> = {};

    eventos
      .filter((e) => e.tipo === "gol")
      .forEach((evento) => {
        const jogadorId =
          evento.jogador_id || evento.id_jogador || (evento as any).jogadorId || null;
        const assistenciaId =
          evento.assistencia_id ||
          evento.id_assistencia ||
          (evento as any).assistenciaId ||
          (evento as any).id_assistente ||
          (evento as any).assistente_id ||
          null;

        if (jogadorId) golsPorJogador[jogadorId] = (golsPorJogador[jogadorId] || 0) + 1;
        if (assistenciaId && assistenciaId !== jogadorId) {
          assistenciasPorJogador[assistenciaId] = (assistenciasPorJogador[assistenciaId] || 0) + 1;
        }
      });

    const montarNotas = (
      jogadores: JogadorElenco[],
      timeId: string,
      timeNome: string,
      golsPro: number,
      golsContra: number,
    ) => {
      return jogadores.map((jogador) => {
        const id = jogador.id || "";
        const gols = id ? golsPorJogador[id] || 0 : 0;
        const assistencias = id ? assistenciasPorJogador[id] || 0 : 0;
        const pos = normalizarPosicao(jogador.posicao);

        let nota = 6 + Math.random() * 1.2;
        nota += gols * 1.4;
        nota += assistencias * 0.8;
        if (golsPro > golsContra) nota += 0.45;
        if (golsPro === golsContra) nota += 0.15;
        if (golsPro < golsContra) nota -= 0.35;

        const defensorOuGoleiro =
          pos.includes("GL") ||
          pos.includes("GOL") ||
          pos.includes("ZAG") ||
          pos.includes("LD") ||
          pos.includes("LE") ||
          pos.includes("LATERAL");

        if (defensorOuGoleiro && golsContra === 0) nota += 0.9;
        if (defensorOuGoleiro && golsContra <= 2) nota += 0.25;
        if (defensorOuGoleiro && golsContra > 4) nota -= 0.8;

        let destaque: string | null = null;
        if (gols >= 2) destaque = "Decisivo";
        else if (gols === 1) destaque = "Fez gol";
        else if (assistencias >= 2) destaque = "Garçom";
        else if (assistencias === 1) destaque = "Assistência";
        else if (defensorOuGoleiro && golsContra === 0) destaque = "Defesa segura";

        return {
          jogador_id: id || null,
          id_time: timeId,
          time_nome: timeNome,
          nome: jogador.nome,
          posicao: jogador.posicao || null,
          overall: jogador.overall || null,
          nota: clampNota(nota),
          gols,
          assistencias,
          destaque,
        } as NotaJogador;
      });
    };

    const notas = [
      ...montarNotas(jogadores1, jogo.id_time1, nomeTime(jogo.id_time1), g1, g2),
      ...montarNotas(jogadores2, jogo.id_time2, nomeTime(jogo.id_time2), g2, g1),
    ];

    return notas.sort((a, b) => b.nota - a.nota || b.gols - a.gols || b.assistencias - a.assistencias);
  }

  async function gerarHistoriaDoPlacar(
    jogo: JogoLiga,
    g1: number,
    g2: number,
    metodo: "manual_com_historia" | "simulado" = "manual_com_historia",
  ): Promise<EventoSimulacao[]> {
    if (!jogo.id_time1 || !jogo.id_time2) return [];

    const [jogadores1, jogadores2] = await Promise.all([
      buscarJogadoresDoTime(jogo.id_time1),
      buscarJogadoresDoTime(jogo.id_time2),
    ]);

    const eventos: EventoSimulacao[] = [];
    const totalGols = Math.max(0, g1 + g2);
    const minutos = gerarMinutosGols(totalGols);

    const filaGols: Array<{
      timeId: string;
      timeNome: string;
      jogadores: JogadorElenco[];
    }> = [];

    for (let i = 0; i < g1; i++) {
      filaGols.push({
        timeId: jogo.id_time1,
        timeNome: nomeTime(jogo.id_time1),
        jogadores: jogadores1,
      });
    }

    for (let i = 0; i < g2; i++) {
      filaGols.push({
        timeId: jogo.id_time2,
        timeNome: nomeTime(jogo.id_time2),
        jogadores: jogadores2,
      });
    }

    // Gol de goleiro: raríssimo e só nos acréscimos, em empate ou vitória
    // apertada do time dele (regra em utils/golGoleiro). Fora disso o
    // goleiro nem entra no sorteio de artilheiro.
    const filaOrdenada = shuffle(filaGols);
    const ultimoGolElegivel = (() => {
      for (let i = filaOrdenada.length - 1; i >= 0; i--) {
        const ehTime1 = filaOrdenada[i].timeId === jogo.id_time1;
        const golsPro = ehTime1 ? g1 : g2;
        const golsContra = ehTime1 ? g2 : g1;
        if (placarPermiteGolGoleiro(golsPro, golsContra)) return i;
      }
      return -1;
    })();
    const goleiroMarca =
      ultimoGolElegivel >= 0 && Math.random() < 0.03;

    filaOrdenada.forEach((gol, idx) => {
      const semGoleiro = gol.jogadores.filter((j) => !ehGoleiro(j.posicao));
      const goleiros = gol.jogadores.filter((j) => ehGoleiro(j.posicao));
      const ehGolDoGoleiro = goleiroMarca && idx === ultimoGolElegivel && goleiros.length > 0;
      const jogador = ehGolDoGoleiro
        ? goleiros[Math.floor(Math.random() * goleiros.length)]
        : escolherJogadorPonderado(semGoleiro.length ? semGoleiro : gol.jogadores);
      const assistente = escolherAssistenteDoGol(gol.jogadores, jogador);
      const minuto = ehGolDoGoleiro
        ? 91 + Math.floor(Math.random() * 5)
        : minutos[idx] || Math.floor(Math.random() * 88) + 2;
      if (ehGolDoGoleiro) {
        const ehTime1 = gol.timeId === jogo.id_time1;
        const validacao = validarGolGoleiro({
          minuto,
          golsTime: ehTime1 ? g1 : g2,
          golsAdversario: ehTime1 ? g2 : g1,
        });
        if (!validacao.ok) return;
      }
      const nomeJogador = jogador?.nome || "Jogador";
      const nomeAssistente = assistente?.nome || null;
      const textoAssistencia = nomeAssistente
        ? ` Assistência de ${nomeAssistente}.`
        : "";

      const frases = ehGolDoGoleiro
        ? [
            `🧤⚽ ${formatarMinuto(minuto)}' GOL DO GOLEIRO! ${nomeJogador} sobe pra área nos acréscimos e marca para ${gol.timeNome}! Inacreditável!`,
          ]
        : [
        `${minuto}' GOL! ${nomeJogador} aparece na área e marca para ${gol.timeNome}.${textoAssistencia}`,
        `${minuto}' GOL DO ${gol.timeNome.toUpperCase()}! ${nomeJogador} finaliza com categoria.${textoAssistencia}`,
        `${minuto}' Rede balançando! ${nomeJogador} deixa o dele para ${gol.timeNome}.${textoAssistencia}`,
        `${minuto}' É gol! ${nomeJogador} aproveita a chance e muda o placar.${textoAssistencia}`,
      ];

      eventos.push({
        minuto,
        tipo: "gol",
        time_id: gol.timeId,
        time_nome: gol.timeNome,
        jogador_id: jogador?.id || null,
        id_jogador: jogador?.id || null,
        jogador: nomeJogador,
        assistencia_id: assistente?.id || null,
        id_assistencia: assistente?.id || null,
        assistencia: nomeAssistente,
        logo: logoTime(gol.timeId),
        texto: frases[Math.floor(Math.random() * frases.length)],
      });
    });

    const extrasBase: EventoSimulacao[] = [
      {
        minuto: Math.floor(Math.random() * 20) + 5,
        tipo: "chance",
        texto: `🔥 Começo intenso, os dois times tentam acelerar o jogo.`,
      },
      {
        minuto: Math.floor(Math.random() * 25) + 25,
        tipo: "defesa",
        texto: `🧤 Grande defesa! O goleiro evita um gol quase certo.`,
      },
      {
        minuto: Math.floor(Math.random() * 25) + 50,
        tipo: "cartao",
        texto: `🟨 Cartão amarelo após falta dura no meio-campo.`,
      },
      {
        minuto: Math.floor(Math.random() * 15) + 75,
        tipo: "chance",
        texto: `🚨 Pressão nos minutos finais, a torcida sente que pode sair mais um gol.`,
      },
    ];

    const quantidadeExtras = metodo === "simulado" ? 4 : 3;
    eventos.push(...shuffle(extrasBase).slice(0, quantidadeExtras));

    eventos.sort((a, b) => a.minuto - b.minuto);

    eventos.push({
      minuto: 90,
      tipo: "fim",
      time_id: null,
      time_nome: null,
      jogador: null,
      texto: `🏁 Fim de jogo! ${nomeTime(jogo.id_time1)} ${g1} x ${g2} ${nomeTime(jogo.id_time2)}.`,
    });

    return eventos;
  }

  async function exibirNarracaoAoVivo(
    jogo: JogoLiga,
    eventos: EventoSimulacao[],
    delayPorEvento = 900,
  ) {
    if (!jogo.id_time1 || !jogo.id_time2 || !eventos.length) return;

    const ordenados = [...eventos].sort((a, b) => a.minuto - b.minuto);
    let placar1 = 0;
    let placar2 = 0;

    setJogoAoVivo(jogo.id);
    setEventosAoVivo((prev) => ({ ...prev, [jogo.id]: [] }));
    setPlacarAoVivo((prev) => ({ ...prev, [jogo.id]: { g1: 0, g2: 0 } }));
    setMinutoAoVivo((prev) => ({ ...prev, [jogo.id]: 0 }));

    for (const evento of ordenados) {
      if (evento.tipo === "gol") {
        if (evento.time_id === jogo.id_time1) placar1++;
        if (evento.time_id === jogo.id_time2) placar2++;
      }

      setMinutoAoVivo((prev) => ({ ...prev, [jogo.id]: evento.minuto }));
      setPlacarAoVivo((prev) => ({
        ...prev,
        [jogo.id]: { g1: placar1, g2: placar2 },
      }));
      setEventosAoVivo((prev) => ({
        ...prev,
        [jogo.id]: [...(prev[jogo.id] || []), evento],
      }));

      await sleep(delayPorEvento);
    }

    setPlacarAoVivo((prev) => ({
      ...prev,
      [jogo.id]: {
        g1: Number(jogo.gols_time1 ?? placar1),
        g2: Number(jogo.gols_time2 ?? placar2),
      },
    }));

    await sleep(900);
    setJogoAoVivo(null);
  }

  async function simularPartida(jogo: JogoLiga, origem: "admin" | "consenso" = "admin") {
    if (!jogo.id_time1 || !jogo.id_time2) return;
    if (origem === "admin" && !isAdmin) return;

    if (origem === "consenso" && !(jogo.play_time1 && jogo.play_time2)) {
      toast.error("A simulação só começa quando os dois times apertarem play.");
      return;
    }

    const temPlacar = jogo.gols_time1 !== null || jogo.gols_time2 !== null;

    if (temPlacar) {
      toast.error("Esse jogo já tem placar.");
      return;
    }

    setSalvando(jogo.id);
    toast.loading("🎮 Simulando partida da Liga...", { id: `sim-${jogo.id}` });

    try {
      await supabase
        .from("liga_jogos")
        .update({
          liga_id: jogo.liga_id,
          simulando: true,
          metodo_resultado: "simulado",
          play_time1: true,
          play_time2: true,
        })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id);

      const [forca1, forca2] = await Promise.all([
        calcularForcaTime(jogo.id_time1, true),
        calcularForcaTime(jogo.id_time2, false),
      ]);

      const { g1, g2 } = gerarPlacarSimulado(forca1, forca2);
      const eventosHistoria = await gerarHistoriaDoPlacar(jogo, g1, g2, "simulado");

      const delay = Math.max(
        650,
        Math.min(1100, Math.floor(16000 / Math.max(1, eventosHistoria.length))),
      );

      await exibirNarracaoAoVivo(jogo, eventosHistoria, delay);

      await salvarPlacar(jogo, g1, g2, "simulado", eventosHistoria, origem === "consenso");

      toast.success(
        `🎮 Simulação concluída! ${nomeTime(jogo.id_time1)} ${g1} x ${g2} ${nomeTime(jogo.id_time2)}`,
        { id: `sim-${jogo.id}`, duration: 6000 },
      );
    } catch (error: any) {
      console.error("Erro ao simular:", error);
      await supabase
        .from("liga_jogos")
        .update({ liga_id: jogo.liga_id, simulando: false })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id);
      toast.error(error?.message || "Erro ao simular partida.", {
        id: `sim-${jogo.id}`,
      });
    } finally {
      setSalvando(null);
    }
  }

  async function solicitarPlaySimulacao(jogo: JogoLiga) {
    if (!jogo.id_time1 || !jogo.id_time2) return;

    const temPlacar = jogo.gols_time1 !== null || jogo.gols_time2 !== null;

    if (temPlacar) {
      toast.error("Esse jogo já tem placar salvo.");
      return;
    }

    if (jogo.simulando || salvando === jogo.id || jogoAoVivo === jogo.id) {
      toast.error("Esse jogo já está em simulação.");
      return;
    }

    if (!idTimeLogado) {
      toast.error("Não encontrei o time logado no localStorage.");
      return;
    }

    const ehTime1 = idTimeLogado === jogo.id_time1;
    const ehTime2 = idTimeLogado === jogo.id_time2;

    if (!ehTime1 && !ehTime2) {
      toast.error("Você só pode apertar play nos jogos do seu próprio time.");
      return;
    }

    const updatePayload: Partial<JogoLiga> = {
      liga_id: jogo.liga_id,
      ...(ehTime1 ? { play_time1: true } : { play_time2: true }),
      play_solicitado_por: idTimeLogado,
      metodo_resultado: "simulado",
    };

    setSalvando(jogo.id);

    try {
      const { data: jogoAtualizado, error } = await supabase
        .from("liga_jogos")
        .update(updatePayload)
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id)
        .select("*")
        .single();

      if (error || !jogoAtualizado) {
        toast.error(error?.message || "Erro ao registrar play.");
        return;
      }

      const atualizado = jogoAtualizado as JogoLiga;

      setJogos((prev) => prev.map((j) => (j.id === jogo.id ? atualizado : j)));

      if (atualizado.play_time1 && atualizado.play_time2) {
        toast.success("▶️ Os dois times deram play. Iniciando simulação!");
        await simularPartida(atualizado, "consenso");
      } else {
        const outroTime = ehTime1 ? nomeTime(jogo.id_time2) : nomeTime(jogo.id_time1);
        toast.success(`▶️ Play confirmado. Aguardando ${outroTime}.`);
      }
    } catch (error: any) {
      toast.error(error?.message || "Erro inesperado ao confirmar play.");
    } finally {
      setSalvando(null);
    }
  }

  async function somarSalarios(timeId: string) {
    const { data } = await supabase
      .from("elenco")
      .select("salario")
      .eq("id_time", timeId);

    const folhaBruta = (data || []).reduce(
      (acc: number, j: any) => acc + Number(j.salario || 0),
      0,
    );
    // Patrocínio secundário pode dar desconto na folha (ex.: EcoFoods −10%),
    // igual ao fluxo de Rodadas.
    const pats = await obterPatrociniosDoTime(timeId);
    const { descontoSalarioPct } = beneficiosPatrocinio(
      pats.map((x: any) => x.regra),
    );
    return Math.round(folhaBruta * (1 - descontoSalarioPct));
  }

  /** Patrocínios escolhidos do clube (mesma fonte do fluxo de Rodadas). */
  async function obterPatrociniosDoTime(timeId: string) {
    const { data: esc } = await supabase
      .from("patrocinios_escolhidos")
      .select("id_patrocinio_master, id_patrocinio_fornecedor, id_patrocinio_secundario")
      .eq("id_time", timeId)
      .maybeSingle();

    let ids = esc
      ? [
          esc.id_patrocinio_master,
          esc.id_patrocinio_fornecedor,
          esc.id_patrocinio_secundario,
        ].filter(Boolean)
      : [];

    if (!ids.length) {
      // Fallback: escolha gravada direto na linha do clube.
      const { data: time } = await supabase
        .from("times")
        .select("patrocinio_master_id, patrocinio_fornecedor_id, patrocinio_secundario_id")
        .eq("id", timeId)
        .maybeSingle();
      ids = time
        ? [
            time.patrocinio_master_id,
            time.patrocinio_fornecedor_id,
            time.patrocinio_secundario_id,
          ].filter(Boolean)
        : [];
    }

    if (!ids.length) return [];
    const { data: pats } = await supabase
      .from("patrocinios")
      .select("id, nome, categoria, regra")
      .in("id", ids as string[]);
    return pats || [];
  }

  /** Posição e forma recente a partir dos jogos DESTA liga (liga_jogos). */
  async function posicaoEFormaNaLiga(ligaRowId: string, timeId: string) {
    const { data: jogosLiga } = await supabase
      .from("liga_jogos")
      .select("id_time1, id_time2, gols_time1, gols_time2, rodada, ordem")
      .eq("liga_id", ligaRowId)
      .order("rodada", { ascending: false })
      .order("ordem", { ascending: false });

    const pontos: Record<string, number> = {};
    const recentes: Array<"V" | "E" | "D"> = [];
    let totalClubes = 0;
    const clubes = new Set<string>();

    for (const j of jogosLiga || []) {
      if (j.id_time1) clubes.add(j.id_time1);
      if (j.id_time2) clubes.add(j.id_time2);
      if (j.gols_time1 == null || j.gols_time2 == null) continue;
      const g1 = Number(j.gols_time1);
      const g2 = Number(j.gols_time2);
      pontos[j.id_time1] = (pontos[j.id_time1] || 0) + (g1 > g2 ? 3 : g1 === g2 ? 1 : 0);
      pontos[j.id_time2] = (pontos[j.id_time2] || 0) + (g2 > g1 ? 3 : g1 === g2 ? 1 : 0);
      if (recentes.length < 5 && (j.id_time1 === timeId || j.id_time2 === timeId)) {
        const gp = j.id_time1 === timeId ? g1 : g2;
        const gc = j.id_time1 === timeId ? g2 : g1;
        recentes.push(gp > gc ? "V" : gp === gc ? "E" : "D");
      }
    }
    totalClubes = clubes.size;

    const jaJogou = Object.keys(pontos).length > 0;
    let posicao: number | null = null;
    if (jaJogou && clubes.has(timeId)) {
      const ordenados = Array.from(clubes).sort(
        (a, b) => (pontos[b] || 0) - (pontos[a] || 0),
      );
      posicao = ordenados.indexOf(timeId) + 1;
    }
    return { posicao, totalClubes: totalClubes || 8, recentes };
  }

  /**
   * Bilheteria do mandante: mesma conta do fluxo de Rodadas
   * (estádio + fase do clube + % de patrocínio), mas posição/forma
   * vêm dos jogos desta liga, não das tabelas legadas.
   */
  async function calcularPublicoERendaLiga(ligaRowId: string, mandanteId: string) {
    const [{ data: est }, { data: time }, forma] = await Promise.all([
      supabase
        .from("estadios")
        .select("nivel, capacidade, preco_ingresso")
        .eq("id_time", mandanteId)
        .maybeSingle(),
      supabase.from("times").select("moral_torcida").eq("id", mandanteId).maybeSingle(),
      posicaoEFormaNaLiga(ligaRowId, mandanteId),
    ]);

    const nivel = Number(est?.nivel || 1);
    const capacidade = Number(est?.capacidade || 0) || capacidadeDoNivel(nivel);
    const preco =
      Number(est?.preco_ingresso) > 0 ? Number(est?.preco_ingresso) : PRECO_PADRAO;

    const fase = calcularFaseClube({
      moralTorcida: time?.moral_torcida,
      posicao: forma.posicao,
      totalClubes: forma.totalClubes,
      resultadosRecentes: forma.recentes,
    });
    const sim = simularEstadio({ nivel, capacidade, preco, fase: fase.fase });
    const pats = await obterPatrociniosDoTime(mandanteId);
    const { bilheteriaPct } = beneficiosPatrocinio(pats.map((x: any) => x.regra));
    return {
      publico: sim.publico,
      renda: Math.round(sim.renda * (1 + bilheteriaPct)),
    };
  }

  /**
   * Frente 5: liquidação do jogo é RPC idempotente no servidor
   * (liquidar_saldo_jogo / ajustar_elenco_jogo) — técnico do consenso não
   * escreve mais direto no saldo/elenco do rival; repetir não paga de novo.
   */
  async function liquidarJogoLiga(
    jogo: JogoLiga,
    idTime: string,
    chave: string,
    valor: number,
    movs: any[] = [],
    bids: any[] = [],
  ) {
    const { data, error } = await supabase.rpc("liquidar_saldo_jogo", {
      p_fonte: "liga",
      p_jogo_id: jogo.id,
      p_id_time: idTime,
      p_chave: chave,
      p_valor: Math.round(valor),
      p_movs: movs,
      p_bids: bids,
    });
    if (error) throw new Error(`Liquidação ${chave} falhou: ${error.message}`);
    if (!data?.ok) throw new Error(`Liquidação ${chave} recusada: ${data?.erro || "sem permissão"}`);
    return data;
  }

  async function ajustarElencoJogoLiga(jogo: JogoLiga, chave: string, itens: any[]) {
    if (!itens.length) return;
    const { data, error } = await supabase.rpc("ajustar_elenco_jogo", {
      p_fonte: "liga",
      p_jogo_id: jogo.id,
      p_chave: chave,
      p_ajustes: itens,
    });
    if (error) throw new Error(`Ajuste de elenco ${chave} falhou: ${error.message}`);
    if (!data?.ok) throw new Error(`Ajuste de elenco ${chave} recusado: ${data?.erro || "sem permissão"}`);
  }

  /** Bônus de patrocinadores por jogo: só calcula (credita a liquidação). */
  async function calcularBonusPatrociniosLiga(
    ligaRowId: string,
    timeId: string,
    golsPro: number,
    golsContra: number,
  ): Promise<{ total: number; detalhes: string[] }> {
    const pats = await obterPatrociniosDoTime(timeId);
    if (!pats.length) return { total: 0, detalhes: [] };
    const [{ data: timeRow }, forma] = await Promise.all([
      supabase.from("times").select("moral_torcida").eq("id", timeId).maybeSingle(),
      posicaoEFormaNaLiga(ligaRowId, timeId),
    ]);

    let total = 0;
    const detalhes: string[] = [];
    for (const pat of pats as any[]) {
      const { total: credito, partes } = bonusPatrocinioJogo(pat.regra, {
        golsPro,
        golsContra,
        posicao: forma.posicao,
        moralTorcida: timeRow?.moral_torcida ?? null,
      });
      if (credito > 0) {
        total += credito;
        detalhes.push(`${pat.nome}: ${partes.join(" + ")} = ${dinheiro(credito)}`);
      }
    }
    return { total, detalhes };
  }

  async function ajustarJogosElenco(jogo: JogoLiga | null, timeId: string, delta: number) {
    const { data } = await supabase
      .from("elenco")
      .select("id,jogos")
      .eq("id_time", timeId);

    if (delta > 0 && jogo) {
      await ajustarElencoJogoLiga(
        jogo,
        "jogos",
        (data || []).map((j: any) => ({ id: j.id, jogos_delta: delta })),
      );
      return;
    }
    // Estorno do ADM ao excluir placar: escrita direta de ADM (dono_liga).
    await Promise.all(
      (data || []).map((j: any) =>
        supabase
          .from("elenco")
          .update({ jogos: Math.max(0, Number(j.jogos || 0) + delta) })
          .eq("id", j.id),
      ),
    );
  }

  async function ajustarValorizacaoGolsEAssistencias(
    jogo: JogoLiga | null,
    eventos: EventoSimulacao[] | null | undefined,
    direcao: "valorizar" | "estornar" = "valorizar",
  ) {
    const golsEventos = (Array.isArray(eventos) ? eventos : []).filter(
      (evento) => evento?.tipo === "gol",
    );

    if (!golsEventos.length) return;

    const golsPorJogador: Record<string, number> = {};
    const assistenciasPorJogador: Record<string, number> = {};

    async function resolverJogadorPorNome(timeId?: string | null, nome?: string | null) {
      if (!timeId || !nome) return null;

      const { data: encontrado } = await supabase
        .from("elenco")
        .select("id")
        .eq("id_time", timeId)
        .ilike("nome", nome)
        .maybeSingle();

      return encontrado?.id || null;
    }

    for (const evento of golsEventos) {
      let jogadorId =
        evento.jogador_id ||
        evento.id_jogador ||
        (evento as any).jogadorId ||
        null;

      let assistenciaId =
        evento.assistencia_id ||
        evento.id_assistencia ||
        (evento as any).assistenciaId ||
        (evento as any).id_assistente ||
        (evento as any).assistente_id ||
        null;

      if (!jogadorId && evento.jogador && evento.time_id) {
        jogadorId = await resolverJogadorPorNome(evento.time_id, evento.jogador);
      }

      if (!assistenciaId && evento.assistencia && evento.time_id) {
        assistenciaId = await resolverJogadorPorNome(evento.time_id, evento.assistencia);
      }

      if (jogadorId) {
        golsPorJogador[jogadorId] = (golsPorJogador[jogadorId] || 0) + 1;
      }

      if (assistenciaId && assistenciaId !== jogadorId) {
        assistenciasPorJogador[assistenciaId] =
          (assistenciasPorJogador[assistenciaId] || 0) + 1;
      }
    }

    const idsJogadores = Array.from(
      new Set([
        ...Object.keys(golsPorJogador),
        ...Object.keys(assistenciasPorJogador),
      ]),
    );

    if (!idsJogadores.length) return;

    const itens: any[] = [];
    await Promise.all(
      idsJogadores.map(async (jogadorId) => {
        const quantidadeGols = golsPorJogador[jogadorId] || 0;
        const quantidadeAssistencias = assistenciasPorJogador[jogadorId] || 0;

        const { data: jogador, error } = await supabase
          .from("elenco")
          .select("id,nome,posicao,valor")
          .eq("id", jogadorId)
          .maybeSingle();

        if (error || !jogador) return;

        const valorAtual = Number(jogador.valor || 0);

        if (!valorAtual || valorAtual <= 0) return;

        const fatorTotal = fatorGolsAssistencias(jogador.posicao, quantidadeGols, quantidadeAssistencias);

        const novoValor = Math.max(0, aplicarFator(valorAtual, fatorTotal, direcao));

        if (direcao === "valorizar" && jogo) {
          itens.push({ id: jogadorId, valor: novoValor, salario: calcularSalario(novoValor) });
          return;
        }
        // Estorno do ADM ao excluir placar: escrita direta de ADM.
        await supabase
          .from("elenco")
          .update({
            valor: novoValor,
            salario: calcularSalario(novoValor),
          })
          .eq("id", jogadorId);
      }),
    );
    if (jogo && direcao === "valorizar") {
      await ajustarElencoJogoLiga(jogo, "valorizacao", itens);
    }
  }



  async function ajustarValorizacaoDefensiva(
    jogo: JogoLiga | null,
    timeId: string,
    golsSofridos: number,
    direcao: "valorizar" | "estornar" = "valorizar",
    chaveSufixo: 1 | 2 = 1,
  ) {
    const fator = fatorDefensivo(golsSofridos);

    if (fator === 1) return;

    const { data: jogadores, error } = await supabase
      .from("elenco")
      .select("id,nome,posicao,valor")
      .eq("id_time", timeId);

    if (error || !jogadores) return;

    const defensores = ((jogadores || []) as any[]).filter((jogador) =>
      ehDefensorOuGoleiro(jogador.posicao),
    );

    const itens: any[] = [];
    await Promise.all(
      defensores.map(async (jogador) => {
        const valorAtual = Number(jogador.valor || 0);

        if (!valorAtual || valorAtual <= 0) return;

        const novoValor = Math.max(0, aplicarFator(valorAtual, fator, direcao));

        if (direcao === "valorizar" && jogo) {
          itens.push({ id: jogador.id, valor: novoValor, salario: calcularSalario(novoValor) });
          return;
        }
        await supabase
          .from("elenco")
          .update({
            valor: novoValor,
            salario: calcularSalario(novoValor),
          })
          .eq("id", jogador.id);
      }),
    );
    if (jogo && direcao === "valorizar") {
      await ajustarElencoJogoLiga(jogo, `valorizacao_defensiva_${chaveSufixo}`, itens);
    }
  }

  /** Premiação por desempenho: só calcula (credita a liquidação). */
  function calcularPremiacaoLiga(golsPro: number, golsContra: number) {
    const base =
      golsPro > golsContra
        ? LIGA_VITORIA
        : golsPro < golsContra
          ? LIGA_DERROTA
          : LIGA_EMPATE;

    return Math.round(
      base + golsPro * LIGA_GOL_MARCADO - golsContra * LIGA_GOL_SOFRIDO,
    );
  }

  async function salvarPlacar(
    jogo: JogoLiga,
    g1: number,
    g2: number,
    metodoResultado: "manual_com_historia" | "simulado" = "manual_com_historia",
    eventosProntos?: EventoSimulacao[],
    autorizadoPorConsenso = false,
  ) {
    if (!jogo.id_time1 || !jogo.id_time2) return;
    if (!isAdmin && !autorizadoPorConsenso) return;

    setSalvando(jogo.id);

    try {
      let vencedor_id: string | null = null;

      if (g1 > g2) vencedor_id = jogo.id_time1;
      if (g2 > g1) vencedor_id = jogo.id_time2;

      const eventosHistoria =
        eventosProntos ||
        (await gerarHistoriaDoPlacar(jogo, g1, g2, metodoResultado));

      const fichaTecnica = gerarFichaTecnicaIlustrativa(jogo, g1, g2, eventosHistoria);
      const notasJogadores = await gerarNotasJogadoresIlustrativas(
        jogo,
        g1,
        g2,
        eventosHistoria,
      );

      /**
       * Primeiro salva o placar.
       * Só depois paga. Isso evita o problema antigo: pagar e não salvar resultado.
       */
      const { data: jogoAtualizado, error: erroPlacar } = await supabase
        .from("liga_jogos")
        .update({
          liga_id: jogo.liga_id,
          gols_time1: g1,
          gols_time2: g2,
          vencedor_id,
          status: "finalizado",
          simulando: false,
          simulado: metodoResultado === "simulado",
          metodo_resultado: metodoResultado,
          eventos_simulacao: eventosHistoria,
          ficha_tecnica: fichaTecnica,
          notas_jogadores: notasJogadores,
        })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id)
        .select("*")
        .single();

      if (erroPlacar || !jogoAtualizado) {
        console.error("Erro real ao salvar placar:", erroPlacar);
        toast.error(erroPlacar?.message || "Erro ao salvar placar no banco.");
        return;
      }

      setJogos((prev) =>
        prev.map((j) =>
          j.id === jogo.id
            ? {
                ...j,
                gols_time1: g1,
                gols_time2: g2,
                vencedor_id,
                status: "finalizado",
                simulando: false,
                simulado: metodoResultado === "simulado",
                metodo_resultado: metodoResultado,
                eventos_simulacao: eventosHistoria,
                ficha_tecnica: fichaTecnica,
                notas_jogadores: notasJogadores,
              }
            : j,
        ),
      );

      if (jogo.bonus_pago) {
        toast.success("Placar atualizado. Premiação não foi paga novamente.");
        fetch('/api/atualizar-moral').catch(() => null); // moral jogador/torcida/diretoria

        if (metodoResultado === "manual_com_historia") {
          void exibirNarracaoAoVivo(
            { ...jogo, gols_time1: g1, gols_time2: g2 },
            eventosHistoria,
            Math.max(
              650,
              Math.min(1100, Math.floor(14000 / Math.max(1, eventosHistoria.length))),
            ),
          );
        }

        await carregarTudo();
        return;
      }

      // Trava anti-duplicidade: reivindica a premiação no banco antes de pagar.
      // Se outro clique/admin já reivindicou, nenhuma linha volta e nada é pago de novo.
      const { data: travaBonus } = await supabase
        .from("liga_jogos")
        .update({ liga_id: jogo.liga_id, bonus_pago: true })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id)
        .eq("bonus_pago", false)
        .select("id");
      if (!travaBonus || travaBonus.length === 0) {
        toast.error("Premiação deste jogo já foi paga (ou está sendo paga). Nada foi pago de novo.");
        await carregarTudo();
        return;
      }

      const participacaoTime1 = LIGA_PARTICIPACAO_POR_JOGO;
      const participacaoTime2 = LIGA_PARTICIPACAO_POR_JOGO;

      const premiacaoTime1 = calcularPremiacaoLiga(g1, g2);
      const premiacaoTime2 = calcularPremiacaoLiga(g2, g1);

      const { publico, renda } = await calcularPublicoERendaLiga(
        jogo.liga_id,
        jogo.id_time1,
      );
      const { receitaMandante: receitaTime1, receitaVisitante: receitaTime2 } =
        dividirRendaBilheteria(renda);

      const bonus1 = await calcularBonusPatrociniosLiga(jogo.liga_id, jogo.id_time1, g1, g2);
      const bonus2 = await calcularBonusPatrociniosLiga(jogo.liga_id, jogo.id_time2, g2, g1);
      const bonusPatrocinioTime1 = bonus1.total;
      const bonusPatrocinioTime2 = bonus2.total;

      const salariosTime1 = await somarSalarios(jogo.id_time1);
      const salariosTime2 = await somarSalarios(jogo.id_time2);

      // Frente 5: cada parcela é liquidação idempotente no servidor, com
      // extrato/BID anexados — consenso não escreve no caixa do rival e
      // repetir a liquidação não paga de novo.
      const agora = new Date().toISOString();
      const lados = [
        {
          idTime: jogo.id_time1, participacao: participacaoTime1,
          premiacao: premiacaoTime1, receita: receitaTime1,
          bonus: bonus1, salarios: salariosTime1,
          descricaoBilheteria: `Bilheteria da Liga (mandante, público ${publico.toLocaleString("pt-BR")})`,
        },
        {
          idTime: jogo.id_time2, participacao: participacaoTime2,
          premiacao: premiacaoTime2, receita: receitaTime2,
          bonus: bonus2, salarios: salariosTime2,
          descricaoBilheteria: "Bilheteria da Liga (visitante, 5% da renda)",
        },
      ];
      for (const lado of lados) {
        await liquidarJogoLiga(jogo, lado.idTime, "participacao", lado.participacao, [
          { tipo: "participacao_liga", valor: lado.participacao, descricao: "Participação fixa por jogo da Liga", data: agora },
        ]);
        await liquidarJogoLiga(jogo, lado.idTime, "premiacao", lado.premiacao, [
          { tipo: "premiacao_liga", valor: lado.premiacao, descricao: "Premiação por desempenho na Liga", data: agora },
        ], [
          { tipo_evento: "bonus", descricao: "Premiação por desempenho na Liga", valor: lado.premiacao, data_evento: agora },
        ]);
        if (lado.receita > 0) {
          await liquidarJogoLiga(jogo, lado.idTime, "bilheteria", lado.receita, [
            { tipo: "bilheteria", valor: lado.receita, descricao: lado.descricaoBilheteria, data: agora },
          ]);
        }
        if (lado.bonus.total > 0) {
          await liquidarJogoLiga(jogo, lado.idTime, "bonus_patrocinio", lado.bonus.total, [
            { tipo: "bonus_patrocinio", valor: lado.bonus.total, descricao: `Bônus de patrocinadores por jogo: ${lado.bonus.detalhes.join(" | ")}`, data: agora },
          ], [
            { tipo_evento: "bonus_patrocinio", descricao: `Bônus de patrocinadores: ${lado.bonus.detalhes.join(" | ")}`, valor: lado.bonus.total, data_evento: agora },
          ]);
        }
        if (lado.salarios > 0) {
          await liquidarJogoLiga(jogo, lado.idTime, "salarios", -lado.salarios, [
            { tipo: "salario_liga", valor: lado.salarios, descricao: "Desconto de salários após jogo da Liga", data: agora },
          ]);
        }
        // BID-resumo do jogo (valor 0: só jornal, idempotente pela chave).
        await liquidarJogoLiga(jogo, lado.idTime, "delta", 0, [], [
          {
            tipo_evento: "bonus",
            descricao: `Premiação da Liga: ${nomeTime(lado.idTime)}`,
            valor: resumoDinheiroJogo({
              participacao: lado.participacao,
              premiacao: lado.premiacao,
              receita: lado.receita,
              bonusPatrocinio: lado.bonus.total,
              salarios: lado.salarios,
            }),
            data_evento: agora,
          },
        ]);
      }

      await ajustarJogosElenco(jogo, jogo.id_time1, 1);
      await ajustarJogosElenco(jogo, jogo.id_time2, 1);

      await ajustarValorizacaoGolsEAssistencias(jogo, eventosHistoria, "valorizar");
      await ajustarValorizacaoDefensiva(jogo, jogo.id_time1, g2, "valorizar", 1);
      await ajustarValorizacaoDefensiva(jogo, jogo.id_time2, g1, "valorizar", 2);

      const { data: jogoPago, error: erroBonus } = await supabase
        .from("liga_jogos")
        .update({
          liga_id: jogo.liga_id,
          gols_time1: g1,
          gols_time2: g2,
          vencedor_id,
          status: "finalizado",
          bonus_pago: true,
          participacao_time1: participacaoTime1,
          participacao_time2: participacaoTime2,
          premiacao_time1: premiacaoTime1,
          premiacao_time2: premiacaoTime2,
          salarios_time1: salariosTime1,
          salarios_time2: salariosTime2,
          simulando: false,
          simulado: metodoResultado === "simulado",
          metodo_resultado: metodoResultado,
          eventos_simulacao: eventosHistoria,
          ficha_tecnica: fichaTecnica,
          notas_jogadores: notasJogadores,
          publico,
          renda,
          receita_time1: receitaTime1,
          receita_time2: receitaTime2,
          premiacao_patrocinios_time1: bonusPatrocinioTime1,
          premiacao_patrocinios_time2: bonusPatrocinioTime2,
        })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id)
        .select("*")
        .single();

      if (erroBonus || !jogoPago) {
        toast.error("Placar salvo, mas houve erro ao marcar premiação paga.");
        await carregarTudo();
        return;
      }

      setJogos((prev) =>
        prev.map((j) => (j.id === jogo.id ? (jogoPago as JogoLiga) : j)),
      );

      if (metodoResultado === "manual_com_historia") {
        toast.success("Placar salvo! Narração ao vivo iniciada.");
        fetch('/api/atualizar-moral').catch(() => null); // moral jogador/torcida/diretoria

        void exibirNarracaoAoVivo(
          { ...jogo, gols_time1: g1, gols_time2: g2 },
          eventosHistoria,
          Math.max(
            650,
            Math.min(1100, Math.floor(14000 / Math.max(1, eventosHistoria.length))),
          ),
        );
      } else {
        toast.success("Placar simulado salvo e premiação paga!");
        fetch('/api/atualizar-moral').catch(() => null); // moral jogador/torcida/diretoria
      }

      await carregarTudo();
    } catch (err) {
      console.error("Erro inesperado ao salvar placar:", err);
      toast.error("Erro inesperado ao salvar placar.");
    } finally {
      setSalvando(null);
    }
  }

  async function excluirPlacar(jogo: JogoLiga) {
    if (!isAdmin || !jogo.id_time1 || !jogo.id_time2) return;

    const temPlacar = jogo.gols_time1 !== null || jogo.gols_time2 !== null;

    if (!temPlacar) {
      toast("Esse jogo ainda não tem placar salvo.");
      return;
    }

    if (
      !confirm(
        "Apagar o placar? Premiação e participação voltam, salários são devolvidos, a valorização é revertida e os lançamentos somem do BID e do extrato.",
      )
    ) {
      return;
    }

    setSalvando(jogo.id);

    try {
      if (jogo.bonus_pago) {
        const participacaoTime1 = Number(jogo.participacao_time1 || 0);
        const participacaoTime2 = Number(jogo.participacao_time2 || 0);
        const premiacaoTime1 = Number(jogo.premiacao_time1 || 0);
        const premiacaoTime2 = Number(jogo.premiacao_time2 || 0);
        const salariosTime1 = Number(jogo.salarios_time1 || 0);
        const salariosTime2 = Number(jogo.salarios_time2 || 0);
        const receitaTime1 = Number(jogo.receita_time1 || 0);
        const receitaTime2 = Number(jogo.receita_time2 || 0);
        const bonusPatrocinioTime1 = Number(
          jogo.premiacao_patrocinios_time1 || 0,
        );
        const bonusPatrocinioTime2 = Number(
          jogo.premiacao_patrocinios_time2 || 0,
        );

        const dinheiroTime1 = {
          participacao: participacaoTime1,
          premiacao: premiacaoTime1,
          receita: receitaTime1,
          bonusPatrocinio: bonusPatrocinioTime1,
          salarios: salariosTime1,
        };
        const dinheiroTime2 = {
          participacao: participacaoTime2,
          premiacao: premiacaoTime2,
          receita: receitaTime2,
          bonusPatrocinio: bonusPatrocinioTime2,
          salarios: salariosTime2,
        };
        // Desfaz TUDO que o jogo pagou: participação, premiação,
        // bilheteria e bônus de patrocínio voltam; salário é devolvido.
        const estornoTime1 = estornoDinheiroJogo(dinheiroTime1);
        const estornoTime2 = estornoDinheiroJogo(dinheiroTime2);

        await supabase.rpc("atualizar_saldo", {
          id_time: jogo.id_time1,
          valor: estornoTime1,
        });

        await supabase.rpc("atualizar_saldo", {
          id_time: jogo.id_time2,
          valor: estornoTime2,
        });

        await ajustarJogosElenco(null, jogo.id_time1, -1);
        await ajustarJogosElenco(null, jogo.id_time2, -1);

        await ajustarValorizacaoGolsEAssistencias(
          null,
          jogo.eventos_simulacao,
          "estornar",
        );

        await ajustarValorizacaoDefensiva(
          null,
          jogo.id_time1,
          Number(jogo.gols_time2 || 0),
          "estornar",
        );

        await ajustarValorizacaoDefensiva(
          null,
          jogo.id_time2,
          Number(jogo.gols_time1 || 0),
          "estornar",
        );

        // Apaga os lançamentos ORIGINAIS do jogo no BID e no extrato,
        // sem deixar estorno visível.
        const apagarOriginal = async (
          tabela: "bid" | "movimentacoes",
          timeId: string,
          tipo: string,
          valor: number,
        ) => {
          if (!valor) return;
          const colTime = tabela === "bid" ? "id_time1" : "id_time";
          const colTipo = tabela === "bid" ? "tipo_evento" : "tipo";
          const colData = tabela === "bid" ? "data_evento" : "data";
          const { data } = await supabase
            .from(tabela)
            .select("id")
            .eq(colTime, timeId)
            .eq(colTipo, tipo)
            .eq("valor", valor)
            .order(colData, { ascending: false })
            .limit(1);
          const id = data?.[0]?.id;
          if (id) await supabase.from(tabela).delete().eq("id", id);
        };

        await Promise.all([
          apagarOriginal("movimentacoes", jogo.id_time1, "participacao_liga", participacaoTime1),
          apagarOriginal("movimentacoes", jogo.id_time2, "participacao_liga", participacaoTime2),
          apagarOriginal("movimentacoes", jogo.id_time1, "premiacao_liga", premiacaoTime1),
          apagarOriginal("movimentacoes", jogo.id_time2, "premiacao_liga", premiacaoTime2),
          apagarOriginal("movimentacoes", jogo.id_time1, "bilheteria", receitaTime1),
          apagarOriginal("movimentacoes", jogo.id_time2, "bilheteria", receitaTime2),
          apagarOriginal("movimentacoes", jogo.id_time1, "bonus_patrocinio", bonusPatrocinioTime1),
          apagarOriginal("movimentacoes", jogo.id_time2, "bonus_patrocinio", bonusPatrocinioTime2),
          apagarOriginal("movimentacoes", jogo.id_time1, "salario_liga", salariosTime1),
          apagarOriginal("movimentacoes", jogo.id_time2, "salario_liga", salariosTime2),
          // BID da premiação (premiarTime) e BID-resumo do jogo
          apagarOriginal("bid", jogo.id_time1, "bonus", premiacaoTime1),
          apagarOriginal("bid", jogo.id_time2, "bonus", premiacaoTime2),
          apagarOriginal("bid", jogo.id_time1, "bonus_patrocinio", bonusPatrocinioTime1),
          apagarOriginal("bid", jogo.id_time2, "bonus_patrocinio", bonusPatrocinioTime2),
          apagarOriginal("bid", jogo.id_time1, "bonus", resumoDinheiroJogo(dinheiroTime1)),
          apagarOriginal("bid", jogo.id_time2, "bonus", resumoDinheiroJogo(dinheiroTime2)),
        ]);

        // Frente 5: libera o ledger da liquidação para o relançamento
        // poder liquidar uma vez de novo (sem isso, idempotência bloquearia).
        await supabase.rpc("reabrir_liquidacao_jogo", {
          p_fonte: "liga",
          p_jogo_id: jogo.id,
        });
      }

      const { data: jogoLimpo, error } = await supabase
        .from("liga_jogos")
        .update({
          liga_id: jogo.liga_id,
          gols_time1: null,
          gols_time2: null,
          bonus_pago: false,
          vencedor_id: null,
          status: "pendente",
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
          premiacao_patrocinios_time1: 0,
          premiacao_patrocinios_time2: 0,
          simulado: false,
          simulando: false,
          eventos_simulacao: [],
          ficha_tecnica: null,
          notas_jogadores: [],
          metodo_resultado: null,
          play_time1: false,
          play_time2: false,
          play_solicitado_por: null,
        })
        .eq("id", jogo.id)
        .eq("liga_id", jogo.liga_id)
        .select("*")
        .single();

      if (error || !jogoLimpo) {
        toast.error(error?.message || "Erro ao apagar placar.");
        return;
      }

      setJogos((prev) =>
        prev.map((j) => (j.id === jogo.id ? (jogoLimpo as JogoLiga) : j)),
      );

      toast.success("Placar apagado: dinheiro revertido e lançamentos removidos do BID.");
      fetch('/api/atualizar-moral').catch(() => null); // moral jogador/torcida/diretoria
      await carregarTudo();
    } catch (err) {
      console.error("Erro ao apagar placar:", err);
      toast.error("Erro inesperado ao apagar placar.");
    } finally {
      setSalvando(null);
    }
  }

  async function finalizarLiga() {
    if (!isAdmin || !liga?.id) return;

    if (!jogos.length) {
      toast.error("Ainda não existem jogos.");
      return;
    }

    const todosFinalizados = jogos.every(
      (j) => j.gols_time1 !== null && j.gols_time2 !== null,
    );

    if (!todosFinalizados) {
      toast.error("Todos os jogos precisam estar finalizados.");
      return;
    }

    const campeao = classificacao[0];

    if (!campeao) {
      toast.error("Não foi possível identificar campeão.");
      return;
    }

    await supabase
      .from("liga")
      .update({ status: "finalizada", campeao_id: campeao.id })
      .eq("id", liga.id);

    await supabase.from("bid").insert({
      tipo_evento: "Sistema",
      descricao: `🏆 ${nomeTime(campeao.id)} campeão da ProLiga FC ${TEMPORADA}.`,
      id_time1: campeao.id,
      valor: null,
      data_evento: new Date().toISOString(),
    });

    toast.success(`🏆 Liga finalizada! Campeão: ${nomeTime(campeao.id)}`);
    await carregarTudo();
  }

  function toggleSelecionado(id: string) {
    if (!isAdmin) return;

    setSelecionados((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function renderLogo(id?: string | null, size = 36) {
    return (
      <img
        src={logoTime(id)}
        alt={nomeTime(id)}
        className="rounded-full object-cover bg-white/10"
        style={{ width: size, height: size }}
        onError={(e) => {
          e.currentTarget.src = "/escudo-proliga-fc.png";
        }}
      />
    );
  }

  function JogoCard({ jogo }: { jogo: JogoLiga }) {
    const [g1Local, setG1Local] = useState<number | string>(jogo.gols_time1 ?? 0);
    const [g2Local, setG2Local] = useState<number | string>(jogo.gols_time2 ?? 0);

    useEffect(() => {
      setG1Local(jogo.gols_time1 ?? 0);
      setG2Local(jogo.gols_time2 ?? 0);
    }, [jogo.gols_time1, jogo.gols_time2]);

    const temPlacar = jogo.gols_time1 !== null && jogo.gols_time2 !== null;
    const eventos = Array.isArray(jogo.eventos_simulacao)
      ? jogo.eventos_simulacao
      : [];
    const ficha = jogo.ficha_tecnica || null;
    const notas = Array.isArray(jogo.notas_jogadores) ? jogo.notas_jogadores : [];
    const notasTime1 = notas.filter((n) => n.id_time === jogo.id_time1).slice(0, 11);
    const notasTime2 = notas.filter((n) => n.id_time === jogo.id_time2).slice(0, 11);
    const aoVivo = jogoAoVivo === jogo.id;
    const placarLive = placarAoVivo[jogo.id];
    const eventosLive = eventosAoVivo[jogo.id] || [];
    const minutoLive = minutoAoVivo[jogo.id];

    const possoDarPlay =
      !!idTimeLogado &&
      (idTimeLogado === jogo.id_time1 || idTimeLogado === jogo.id_time2) &&
      !temPlacar;

    const meuPlayConfirmado =
      idTimeLogado === jogo.id_time1 ? jogo.play_time1 : jogo.play_time2;

    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3 shadow-xl">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {renderLogo(jogo.id_time1, 34)}
              <span className="min-w-0">
                <span className="block truncate font-black">{nomeTime(jogo.id_time1)}</span>
                {tecnicoTime(jogo.id_time1) && (
                  <span className="block truncate text-[11px] font-semibold text-white/50">👤 {tecnicoTime(jogo.id_time1)}</span>
                )}
              </span>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              {isAdmin ? (
                <>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={g1Local}
                    onChange={(e) => setG1Local(e.target.value)}
                    className="w-12 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-center font-black text-white outline-none"
                  />
                  <span className="font-black text-zinc-400">x</span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={g2Local}
                    onChange={(e) => setG2Local(e.target.value)}
                    className="w-12 rounded-lg border border-white/10 bg-black/40 px-2 py-1 text-center font-black text-white outline-none"
                  />
                </>
              ) : (
                <div className="text-lg font-black">
                  {aoVivo && placarLive
                    ? `${placarLive.g1} x ${placarLive.g2}`
                    : temPlacar
                      ? `${jogo.gols_time1} x ${jogo.gols_time2}`
                      : "x"}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 min-w-0">
              <span className="min-w-0 text-right">
                <span className="block truncate font-black">{nomeTime(jogo.id_time2)}</span>
                {tecnicoTime(jogo.id_time2) && (
                  <span className="block truncate text-[11px] font-semibold text-white/50">👤 {tecnicoTime(jogo.id_time2)}</span>
                )}
              </span>
              {renderLogo(jogo.id_time2, 34)}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            {isAdmin && (
              <>
                <button
                  onClick={() =>
                    salvarPlacar(jogo, clampGol(g1Local), clampGol(g2Local))
                  }
                  disabled={salvando === jogo.id}
                  className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-500/20 text-xl font-bold text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-50"
                  title="Salvar placar"
                >
                  <FiSave size={22} />
                </button>

                <button
                  onClick={() => simularPartida(jogo)}
                  disabled={salvando === jogo.id || temPlacar}
                  className="grid h-11 w-11 place-items-center rounded-xl bg-violet-500/20 text-xl font-bold text-violet-300 hover:bg-violet-500/30 disabled:opacity-50"
                  title="Simular partida"
                >
                  🎮
                </button>

                {eventos.length > 0 && (
                  <button
                    onClick={() =>
                      exibirNarracaoAoVivo(
                        jogo,
                        eventos,
                        Math.max(
                          500,
                          Math.min(950, Math.floor(12000 / Math.max(1, eventos.length))),
                        ),
                      )
                    }
                    disabled={salvando === jogo.id || jogoAoVivo === jogo.id}
                    className="grid h-11 w-11 place-items-center rounded-xl bg-sky-500/20 text-xl font-bold text-sky-300 hover:bg-sky-500/30 disabled:opacity-50"
                    title="Rever narração"
                  >
                    🎙️
                  </button>
                )}

                <button
                  onClick={() => excluirPlacar(jogo)}
                  disabled={salvando === jogo.id || !temPlacar}
                  className="grid h-11 w-11 place-items-center rounded-xl bg-rose-500/20 text-xl font-bold text-rose-300 hover:bg-rose-500/30 disabled:opacity-50"
                  title="Excluir placar e estornar"
                >
                  <FiTrash2 size={22} />
                </button>
              </>
            )}

            {possoDarPlay && (
              <button
                onClick={() => solicitarPlaySimulacao(jogo)}
                disabled={salvando === jogo.id || !!meuPlayConfirmado || aoVivo}
                className={`rounded-xl px-3 py-2 font-black disabled:opacity-50 ${
                  meuPlayConfirmado
                    ? "bg-emerald-500/20 text-emerald-300"
                    : "bg-violet-500/20 text-violet-300 hover:bg-violet-500/30"
                }`}
                title="Confirmar simulação"
              >
                {meuPlayConfirmado ? "✅ Play" : "▶️ Play"}
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-2 text-xs text-zinc-400">
          <span>Rodada {jogo.rodada || "-"}</span>
          <span>Jogo {jogo.ordem || "-"}</span>
          {(jogo as any).jogo_tipo && <span>{(jogo as any).jogo_tipo}</span>}
          {jogo.status && <span>Status: {jogo.status}</span>}
          {jogo.bonus_pago && <span className="text-emerald-300">Premiação paga</span>}
          {jogo.play_time1 && <span className="text-emerald-300">▶️ {nomeTime(jogo.id_time1)}</span>}
          {jogo.play_time2 && <span className="text-emerald-300">▶️ {nomeTime(jogo.id_time2)}</span>}
        </div>

        {temPlacar && ficha && (
          <details className="mt-3 rounded-xl border border-white/10 bg-black/20 p-3">
            <summary className="cursor-pointer text-sm font-black text-emerald-300">
              📋 Ficha técnica e notas dos jogadores
            </summary>

            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="mb-2 text-sm font-black text-white">Ficha técnica</div>
                <div className="space-y-2 text-xs text-zinc-300">
                  {[
                    ["Posse de bola", `${ficha.posse_time1}%`, `${ficha.posse_time2}%`],
                    ["Finalizações", ficha.finalizacoes_time1, ficha.finalizacoes_time2],
                    ["No alvo", ficha.finalizacoes_certas_time1, ficha.finalizacoes_certas_time2],
                    ["Escanteios", ficha.escanteios_time1, ficha.escanteios_time2],
                    ["Faltas", ficha.faltas_time1, ficha.faltas_time2],
                    ["Amarelos", ficha.amarelos_time1, ficha.amarelos_time2],
                    ["Vermelhos", ficha.vermelhos_time1, ficha.vermelhos_time2],
                    ["Defesas", ficha.defesas_time1, ficha.defesas_time2],
                  ].map(([label, a, b]) => (
                    <div key={String(label)} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-lg bg-black/25 px-3 py-2">
                      <span className="text-left font-black">{a}</span>
                      <span className="text-center text-zinc-500">{label}</span>
                      <span className="text-right font-black">{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <div className="mb-2 text-sm font-black text-white">Notas ilustrativas</div>
                <div className="grid gap-3 md:grid-cols-2">
                  {[
                    { titulo: nomeTime(jogo.id_time1), lista: notasTime1 },
                    { titulo: nomeTime(jogo.id_time2), lista: notasTime2 },
                  ].map((grupo) => (
                    <div key={grupo.titulo} className="space-y-1">
                      <div className="mb-1 text-xs font-black text-zinc-400">{grupo.titulo}</div>
                      {grupo.lista.map((n) => (
                        <div key={`${n.jogador_id || n.nome}-${n.id_time}`} className="grid grid-cols-[1fr_auto] gap-2 rounded-lg bg-black/25 px-2 py-1.5 text-xs">
                          <div className="min-w-0">
                            <div className="truncate font-bold text-zinc-100">{n.nome}</div>
                            <div className="truncate text-[10px] text-zinc-500">
                              {n.posicao || "POS"} {n.gols ? `• ${n.gols} gol` : ""} {n.assistencias ? `• ${n.assistencias} assist.` : ""} {n.destaque ? `• ${n.destaque}` : ""}
                            </div>
                          </div>
                          <div className={`rounded-lg px-2 py-1 font-black ${n.nota >= 8 ? "bg-emerald-500/20 text-emerald-300" : n.nota < 6 ? "bg-rose-500/20 text-rose-300" : "bg-white/10 text-zinc-200"}`}>
                            {n.nota.toFixed(1)}
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </details>
        )}

        {aoVivo && (
          <div className="mt-3 rounded-xl border border-sky-500/20 bg-sky-500/10 p-3">
            <div className="flex items-center justify-between text-sm font-black text-sky-200">
              <span>🎙️ Ao vivo — {minutoLive || 0}'</span>
              {placarLive && (
                <span>
                  {nomeTime(jogo.id_time1)} {placarLive.g1} x {placarLive.g2}{" "}
                  {nomeTime(jogo.id_time2)}
                </span>
              )}
            </div>

            <div className="mt-2 max-h-40 space-y-2 overflow-y-auto pr-1 text-sm text-zinc-200">
              {eventosLive.map((ev, idx) => (
                <div key={`${ev.minuto}-${idx}`} className="rounded-lg bg-black/25 p-2">
                  {ev.texto}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return <div className="p-6 text-white">Carregando Liga...</div>;
  }

  return (
    <div className="w-full max-w-full overflow-x-hidden px-3 py-4 text-zinc-100 space-y-6 sm:px-4 md:px-6">
      <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 via-white/[0.04] to-yellow-500/10 p-5 shadow-2xl">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-black">
              <FiAward className="text-yellow-300 drop-shadow" />
              ProLiga FC — Pontos Corridos • Ficha Técnica
            </h1>
            <p className="text-sm text-zinc-400">
              Formato Campeonato Brasileiro • ida e volta • ficha técnica salva • notas ilustrativas • temporada {TEMPORADA}
            </p>
          </div>

          <button
            onClick={carregarTudo}
            className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 font-bold hover:bg-white/20"
          >
            <FiRefreshCw /> Atualizar
          </button>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-zinc-400">Status</div>
            <div className="font-black">{liga?.status || "sem liga"}</div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-zinc-400">Participantes</div>
            <div className="font-black">{participantes.length}</div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-zinc-400">Jogos</div>
            <div className="font-black">
              {jogosFinalizados}/{jogos.length}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <div className="text-xs text-zinc-400">Líder</div>
            <div className="font-black text-yellow-300">
              {lider ? nomeTime(lider.id) : "-"}
            </div>
          </div>
        </div>

        {liga?.campeao_id && (
          <div className="mt-4 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4 font-black text-yellow-200">
            🏆 Campeão: {nomeTime(liga.campeao_id)}
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2">
        {(isAdmin
          ? [
              ["participantes", "Participantes"],
              ["classificacao", "Classificação"],
              ["rodadas", "Rodadas"],
              ["artilharia", "Artilharia"],
            ]
          : [
              ["classificacao", "Classificação"],
              ["rodadas", "Rodadas"],
              ["artilharia", "Artilharia"],
            ]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setAba(id as Aba)}
            className={`rounded-xl px-4 py-2 text-sm font-black transition ${
              aba === id
                ? "bg-emerald-500 text-black"
                : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {aba === "participantes" && isAdmin && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-xl font-black">
                  <FiUsers /> Selecionar times da Liga
                </h2>
                <p className="text-sm text-zinc-400">
                  Selecione quantidade par de times. Para Brasileirão clássico, use 20 times.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={salvarParticipantes}
                  className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 font-black text-black hover:bg-emerald-400"
                >
                  <FiSave size={22} /> Salvar participantes
                </button>

                <button
                  onClick={gerarRodadas}
                  className="flex items-center gap-2 rounded-xl bg-yellow-400 px-4 py-2 font-black text-black hover:bg-yellow-300"
                >
                  <FiCalendar /> Gerar rodadas
                </button>

                {/* Entrada tardia em dupla, ao lado do Gerar rodadas */}
                <IncluirClubesCampeonato onIncluiu={carregarTudo} />

                <button
                  onClick={finalizarLiga}
                  disabled={!jogos.length}
                  className="flex items-center gap-2 rounded-xl bg-violet-500 px-4 py-2 font-black text-white hover:bg-violet-400 disabled:opacity-50"
                >
                  <FiCheckCircle /> Finalizar Liga
                </button>
              </div>
            </div>

            <div className="mb-4 rounded-xl border border-white/10 bg-black/25 p-3 text-sm text-zinc-300">
              Selecionados: <b className="text-white">{selecionados.length}</b>{" "}
              {selecionados.length > 0 && selecionados.length % 2 !== 0 && (
                <span className="ml-2 text-rose-300">
                  A quantidade precisa ser par.
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {timesComDivisao.map((time) => {
                const ativo = selecionados.includes(time.id);

                return (
                  <button
                    key={time.id}
                    onClick={() => toggleSelecionado(time.id)}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                      ativo
                        ? "border-emerald-400 bg-emerald-500/15"
                        : "border-white/10 bg-black/20 hover:bg-white/10"
                    }`}
                  >
                    {renderLogo(time.id, 42)}
                    <div className="min-w-0">
                      <div className="truncate font-black">{time.nome}</div>
                      <div className="text-xs text-zinc-400">
                        Divisão {time.divisao || "-"} • OVR {time.overall || "-"}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {aba === "classificacao" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="mb-4 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-black">Tabela de Classificação</h2>
              <p className="text-sm text-zinc-400">
                Rodada atual: {rodadaAtual}/{totalRodadas || "-"}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-emerald-300">
                G4
              </span>
              <span className="rounded-full bg-rose-500/20 px-3 py-1 text-rose-300">
                Z{zonaRebaixamento}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full min-w-[760px] border-separate border-spacing-y-2 text-sm">
              <thead className="text-left text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-3">#</th>
                  <th className="px-3">Time</th>
                  <th className="px-3 text-center">PTS</th>
                  <th className="px-3 text-center">J</th>
                  <th className="px-3 text-center">V</th>
                  <th className="px-3 text-center">E</th>
                  <th className="px-3 text-center">D</th>
                  <th className="px-3 text-center">GP</th>
                  <th className="px-3 text-center">GC</th>
                  <th className="px-3 text-center">SG</th>
                  <th className="px-3 text-center">%</th>
                </tr>
              </thead>

              <tbody>
                {classificacao.map((c, idx) => {
                  const pos = idx + 1;
                  const isG4 = pos <= zonaLibertadores;
                  const isZ4 =
                    classificacao.length >= zonaRebaixamento &&
                    pos > classificacao.length - zonaRebaixamento;

                  return (
                    <tr
                      key={c.id}
                      className={`rounded-xl ${
                        isG4
                          ? "bg-emerald-500/10"
                          : isZ4
                            ? "bg-rose-500/10"
                            : "bg-black/25"
                      }`}
                    >
                      <td className="rounded-l-xl px-3 py-3 font-black">
                        {pos}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          {renderLogo(c.id, 32)}
                          <span className="font-black">{nomeTime(c.id)}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-black text-yellow-300">
                        {c.pts}
                      </td>
                      <td className="px-3 py-3 text-center">{c.j}</td>
                      <td className="px-3 py-3 text-center">{c.v}</td>
                      <td className="px-3 py-3 text-center">{c.e}</td>
                      <td className="px-3 py-3 text-center">{c.d}</td>
                      <td className="px-3 py-3 text-center">{c.gp}</td>
                      <td className="px-3 py-3 text-center">{c.gc}</td>
                      <td className="px-3 py-3 text-center">{c.sg}</td>
                      <td className="rounded-r-xl px-3 py-3 text-center">
                        {c.aproveitamento}%
                      </td>
                    </tr>
                  );
                })}

                {!classificacao.length && (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-zinc-400">
                      Nenhum participante encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {aba === "rodadas" && (
        <div className="space-y-4">
          {!jogos.length && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-zinc-400">
              Nenhuma rodada gerada ainda.
            </div>
          )}

          {Object.keys(jogosPorRodada)
            .map(Number)
            .sort((a, b) => a - b)
            .map((rodada) => {
              const lista = jogosPorRodada[rodada] || [];
              const finalizados = lista.filter(
                (j) => j.gols_time1 !== null && j.gols_time2 !== null,
              ).length;

              return (
                <div
                  key={rodada}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
                >
                  <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                    <div>
                      <h2 className="text-lg font-black">Rodada {rodada}</h2>
                      <p className="text-sm text-zinc-400">
                        {finalizados}/{lista.length} jogos finalizados
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {lista.map((jogo) => (
                      <JogoCard key={jogo.id} jogo={jogo} />
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {aba === "artilharia" && (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <h2 className="text-xl font-black">Artilharia e assistências da Liga</h2>
          <p className="mt-2 text-sm text-zinc-400">Rankings completos, atualizados a cada jogo finalizado.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <a href="/liga/artilharia" className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-black text-black hover:bg-emerald-400">⚽ Artilharia</a>
            <a href="/liga/assistencias" className="rounded-xl border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-black hover:bg-white/15">🎯 Assistências</a>
          </div>
        </div>
      )}
    </div>
  );
}
