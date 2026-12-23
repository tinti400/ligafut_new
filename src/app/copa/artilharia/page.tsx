"use client";

import { useEffect, useMemo, useState } from "react";
import RankingJogadores, { LinhaRanking } from '@/components/RankingJogadores'
import { createClient } from "@supabase/supabase-js";
import toast from "react-hot-toast";
import {
  FiAward,
  FiRefreshCw,
  FiTrendingUp,
  FiTarget,
  FiSearch,
  FiStar,
} from "react-icons/fi";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const TEMPORADA = process.env.NEXT_PUBLIC_TEMPORADA || "2025-26";

type GolArtilharia = {
  id: string;
  copa_id: string | null;
  jogo_id: string | null;
  id_time: string | null;
  id_jogador: string | null;
  nome_jogador: string | null;
  nome_time: string | null;
  gols: number | null;
  minuto: number | null;
  created_at: string | null;
};

type CopaJogoHistorico = {
  id: string;
  copa_id: string;
  id_time1: string | null;
  id_time2: string | null;
  eventos_simulacao: any[] | null;
};

type Time = {
  id: string;
  nome: string;
  logo?: string | null;
  logo_url?: string | null;
};

type JogadorElenco = {
  id: string;
  nome: string;
  id_time: string;
  posicao?: string | null;
  overall?: number | null;
  valor?: number | null;
  imagem_url?: string | null;
  foto?: string | null;
  image_url?: string | null;
  foto_url?: string | null;
  url_foto?: string | null;
  imagem?: string | null;
  avatar_url?: string | null;
  link_foto?: string | null;
  player_image?: string | null;
};

type RankingArtilheiro = {
  id_jogador: string;
  nome_jogador: string;
  id_time: string;
  nome_time: string;
  gols: number;
  minutos: number[];
  ultimo_gol?: string | null;
  posicao?: string | null;
  overall?: number | null;
  valor?: number | null;
  imagem_url?: string | null;
  logo_time?: string | null;
};

function dinheiro(valor?: number | null) {
  return `R$ ${Number(valor || 0).toLocaleString("pt-BR")}`;
}

function normalizarTexto(texto?: string | null) {
  return String(texto || "")
    .toLowerCase()
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function mesmoId(a?: string | null, b?: string | null) {
  return String(a || "").trim() === String(b || "").trim();
}

function corrigirFoto(url?: string | null) {
  if (!url) return "/player-placeholder.png";

  let foto = String(url).trim();

  if (foto.includes("cdn.sofifa.net/players") && !foto.endsWith(".png")) {
    foto = `${foto}_120.png`;
  }

  return foto;
}

function pegarFotoElenco(j?: JogadorElenco | null) {
  const foto =
    j?.foto ||
    j?.imagem_url ||
    j?.image_url ||
    j?.foto_url ||
    j?.url_foto ||
    j?.imagem ||
    j?.avatar_url ||
    j?.link_foto ||
    j?.player_image ||
    null;

  return corrigirFoto(foto);
}

function fotoJogador(j?: RankingArtilheiro) {
  return corrigirFoto(j?.imagem_url);
}

function medalha(posicao: number) {
  if (posicao === 1) return "🥇";
  if (posicao === 2) return "🥈";
  if (posicao === 3) return "🥉";
  return `#${posicao}`;
}

function chaveGol(g: GolArtilharia) {
  return [
    g.jogo_id || "",
    normalizarTexto(g.nome_jogador),
    String(g.id_time || normalizarTexto(g.nome_time)),
    String(g.minuto ?? ""),
  ].join("_");
}

export default function ArtilhariaCopaPage() {
  const [loading, setLoading] = useState(true);
  const [gols, setGols] = useState<GolArtilharia[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [elenco, setElenco] = useState<JogadorElenco[]>([]);
  const [busca, setBusca] = useState("");
  const [extras, setExtras] = useState<Record<string, { assistencias: number; jogos: Set<string> }>>({});

  async function carregarDados() {
    setLoading(true);

    try {
      const { data: copaAtual, error: copaError } = await supabase
        .from("copa")
        .select("id, temporada")
        .eq("temporada", TEMPORADA)
        .maybeSingle();

      if (copaError) {
        console.error(copaError);
        toast.error("Erro ao buscar Copa atual.");
      }

      const copaId = copaAtual?.id;

      const [
        { data: golsData, error: golsError },
        { data: jogosHistorico, error: jogosError },
        { data: timesData, error: timesError },
        { data: elencoData, error: elencoError },
      ] = await Promise.all([
        copaId
          ? supabase
              .from("artilharia_copa")
              .select("*")
              .eq("copa_id", copaId)
              .order("created_at", { ascending: false })
          : supabase
              .from("artilharia_copa")
              .select("*")
              .order("created_at", { ascending: false }),

        copaId
          ? supabase
              .from("copa_jogos")
              .select("id, copa_id, id_time1, id_time2, eventos_simulacao")
              .eq("copa_id", copaId)
          : supabase
              .from("copa_jogos")
              .select("id, copa_id, id_time1, id_time2, eventos_simulacao"),

        supabase.from("times").select("id, nome, logo, logo_url"),

        supabase.from("elenco").select("*"),
      ]);

      if (golsError) toast.error("Erro ao carregar artilharia.");
      if (jogosError) toast.error("Erro ao carregar histórico dos jogos.");
      if (timesError) toast.error("Erro ao carregar times.");
      if (elencoError) toast.error("Erro ao carregar elenco.");

      const golsTabela = (golsData || []) as GolArtilharia[];
      const golsDoHistorico: GolArtilharia[] = [];

      ((jogosHistorico || []) as CopaJogoHistorico[]).forEach((jogo) => {
        const eventos = Array.isArray(jogo.eventos_simulacao)
          ? jogo.eventos_simulacao
          : [];

        eventos
          .filter((evento) => evento?.tipo === "gol")
          .forEach((evento, index) => {
            const idTime =
              evento.id_time || evento.time_id || evento.timeId || null;

            const idJogador =
              evento.id_jogador ||
              evento.jogador_id ||
              evento.jogadorId ||
              null;

            const nomeJogador =
              evento.jogador ||
              evento.nome_jogador ||
              evento.nomeJogador ||
              "Jogador";

            const nomeTimeEvento =
              evento.nome_time || evento.time_nome || evento.time || null;

            golsDoHistorico.push({
              id: `historico_${jogo.id}_${index}`,
              copa_id: jogo.copa_id,
              jogo_id: jogo.id,
              id_time: idTime,
              id_jogador: idJogador,
              nome_jogador: nomeJogador,
              nome_time: nomeTimeEvento,
              gols: 1,
              minuto: Number(evento.minuto || 0),
              created_at: null,
            });
          });
      });

      const golsUnificados = new Map<string, GolArtilharia>();

      [...golsTabela, ...golsDoHistorico].forEach((g) => {
        const chave = chaveGol(g);
        const existente = golsUnificados.get(chave);

        if (!existente) {
          golsUnificados.set(chave, g);
          return;
        }

        if (!existente.id_jogador && g.id_jogador) {
          golsUnificados.set(chave, g);
          return;
        }

        if (!existente.created_at && g.created_at) {
          golsUnificados.set(chave, g);
        }
      });

      const extrasMap: Record<string, { assistencias: number; jogos: Set<string> }> = {};
      ((jogosHistorico || []) as CopaJogoHistorico[]).forEach((jogo) => {
        const eventos = Array.isArray(jogo.eventos_simulacao) ? jogo.eventos_simulacao : [];
        eventos.filter((e) => e?.tipo === "gol").forEach((e) => {
          const autorId = e.id_jogador || e.jogador_id || e.jogadorId || null;
          const assId = e.assistencia_id || e.id_assistencia || e.assistenciaId || e.id_assistente || e.assistente_id || null;
          if (autorId) {
            extrasMap[autorId] = extrasMap[autorId] || { assistencias: 0, jogos: new Set<string>() };
            extrasMap[autorId].jogos.add(jogo.id);
          }
          if (assId && assId !== autorId) {
            extrasMap[assId] = extrasMap[assId] || { assistencias: 0, jogos: new Set<string>() };
            extrasMap[assId].assistencias += 1;
            extrasMap[assId].jogos.add(jogo.id);
          }
        });
      });
      setExtras(extrasMap);
      setGols(Array.from(golsUnificados.values()));
      setTimes((timesData || []) as Time[]);
      setElenco((elencoData || []) as JogadorElenco[]);
    } catch (err) {
      console.error(err);
      toast.error("Erro inesperado ao carregar artilharia.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    carregarDados();
  }, []);

  const timesMap = useMemo(() => {
    const map: Record<string, Time> = {};
    times.forEach((t) => {
      map[String(t.id)] = t;
    });
    return map;
  }, [times]);

  const elencoMap = useMemo(() => {
    const map: Record<string, JogadorElenco> = {};
    elenco.forEach((j) => {
      map[String(j.id)] = j;
    });
    return map;
  }, [elenco]);

  function resolverTimePorNome(nomeTime?: string | null) {
    if (!nomeTime) return undefined;

    return times.find(
      (t) => normalizarTexto(t.nome) === normalizarTexto(nomeTime),
    );
  }

  function resolverJogadorElenco(g: GolArtilharia) {
    const timeResolvido =
      g.id_time || resolverTimePorNome(g.nome_time)?.id || "";

    const porId = g.id_jogador ? elencoMap[String(g.id_jogador)] : undefined;

    if (porId) return porId;

    const porNomeETime = elenco.find((j) => {
      const mesmoNome =
        normalizarTexto(j.nome) === normalizarTexto(g.nome_jogador);

      const mesmoTime = !timeResolvido || mesmoId(j.id_time, timeResolvido);

      return mesmoNome && mesmoTime;
    });

    if (porNomeETime) return porNomeETime;

    return elenco.find(
      (j) => normalizarTexto(j.nome) === normalizarTexto(g.nome_jogador),
    );
  }

  const ranking = useMemo(() => {
    const map: Record<string, RankingArtilheiro> = {};

    gols.forEach((g) => {
      const jogadorElenco = resolverJogadorElenco(g);

      const timeId =
        g.id_time ||
        jogadorElenco?.id_time ||
        resolverTimePorNome(g.nome_time)?.id ||
        "";

      const time =
        timeId ? timesMap[String(timeId)] : resolverTimePorNome(g.nome_time);

      const jogadorId =
        jogadorElenco?.id ||
        g.id_jogador ||
        `${normalizarTexto(g.nome_jogador)}_${timeId || normalizarTexto(g.nome_time)}`;

      const foto = pegarFotoElenco(jogadorElenco);

      if (!map[jogadorId]) {
        map[jogadorId] = {
          id_jogador: jogadorId,
          nome_jogador: jogadorElenco?.nome || g.nome_jogador || "Jogador",
          id_time: timeId,
          nome_time: time?.nome || g.nome_time || "Time",
          gols: 0,
          minutos: [],
          ultimo_gol: g.created_at,
          posicao: jogadorElenco?.posicao || null,
          overall: jogadorElenco?.overall || null,
          valor: jogadorElenco?.valor || null,
          imagem_url: foto,
          logo_time: time?.logo_url || time?.logo || null,
        };
      }

      map[jogadorId].gols += Number(g.gols || 1);

      if (g.minuto !== null && g.minuto !== undefined) {
        const minuto = Number(g.minuto);

        if (!map[jogadorId].minutos.includes(minuto)) {
          map[jogadorId].minutos.push(minuto);
        }
      }

      if (
        g.created_at &&
        (!map[jogadorId].ultimo_gol ||
          g.created_at > map[jogadorId].ultimo_gol!)
      ) {
        map[jogadorId].ultimo_gol = g.created_at;
      }

      if (!map[jogadorId].imagem_url && foto) {
        map[jogadorId].imagem_url = foto;
      }
    });

    return Object.values(map).sort((a, b) => {
      return (
        b.gols - a.gols ||
        Number(b.overall || 0) - Number(a.overall || 0) ||
        String(a.nome_jogador).localeCompare(String(b.nome_jogador), "pt-BR")
      );
    });
  }, [gols, elencoMap, timesMap, elenco, times]);

  const rankingFiltrado = useMemo(() => {
    const q = normalizarTexto(busca);
    if (!q) return ranking;

    return ranking.filter(
      (r) =>
        normalizarTexto(r.nome_jogador).includes(q) ||
        normalizarTexto(r.nome_time).includes(q) ||
        normalizarTexto(r.posicao).includes(q),
    );
  }, [ranking, busca]);

  const linhas: LinhaRanking[] = rankingFiltrado.map((r) => ({
    key: r.id_jogador,
    jogadorId: elencoMap[String(r.id_jogador)] ? r.id_jogador : null,
    nome: r.nome_jogador,
    foto: r.imagem_url,
    posicao: r.posicao,
    overall: r.overall,
    valor: r.valor,
    timeNome: r.nome_time,
    timeLogo: r.logo_time,
    gols: r.gols,
    assistencias: extras[r.id_jogador]?.assistencias || 0,
    jogos: extras[r.id_jogador]?.jogos.size || null,
  }));

  return (
    <RankingJogadores
      titulo="Artilharia da Copa"
      subtitulo={"Gols da Copa ProLiga FC — temporada " + TEMPORADA + ". Gol valoriza +1% (goleiro +3%). Toque num jogador pra abrir a ficha técnica."}
      rotuloPrincipal="gols"
      linhas={linhas}
      busca={busca}
      setBusca={setBusca}
      loading={loading}
      vazioTexto="Nenhum gol registrado na copa ainda. Salve ou simule jogos da copa para alimentar a artilharia."
      links={[
        { href: "/copa", rotulo: "Voltar para Copa" },
        { href: "/copa/assistencias", rotulo: "Assistências" },
        { href: "/liga/artilharia", rotulo: "Artilharia da Liga" },
      ]}
      onAtualizar={carregarDados}
    />
  );
}
