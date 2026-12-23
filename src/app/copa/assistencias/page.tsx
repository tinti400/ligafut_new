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
};

type AssistenciaEvento = {
  id: string;
  copa_id: string | null;
  jogo_id: string | null;
  id_time: string | null;
  id_jogador: string | null;
  nome_jogador: string | null;
  nome_time: string | null;
  minuto: number | null;
  created_at: string | null;
};

type RankingAssistencia = {
  id_jogador: string;
  nome_jogador: string;
  id_time: string;
  nome_time: string;
  assistencias: number;
  minutos: number[];
  ultima_assistencia?: string | null;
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

function fotoJogador(j?: RankingAssistencia) {
  return j?.imagem_url || "/player-placeholder.png";
}

function medalha(posicao: number) {
  if (posicao === 1) return "🥇";
  if (posicao === 2) return "🥈";
  if (posicao === 3) return "🥉";
  return `#${posicao}`;
}

function extrairIdAssistencia(evento: any) {
  return (
    evento?.id_assistencia ||
    evento?.assistencia_id ||
    evento?.assistenciaId ||
    evento?.id_garcom ||
    evento?.garcom_id ||
    evento?.garcomId ||
    null
  );
}

function extrairNomeAssistencia(evento: any) {
  return (
    evento?.assistencia ||
    evento?.nome_assistencia ||
    evento?.nomeAssistencia ||
    evento?.garcom ||
    evento?.nome_garcom ||
    evento?.nomeGarcom ||
    null
  );
}

function extrairIdTime(evento: any) {
  return (
    evento?.id_time ||
    evento?.time_id ||
    evento?.timeId ||
    evento?.time_id_assistencia ||
    evento?.id_time_assistencia ||
    null
  );
}

export default function AssistenciasCopaPage() {
  const [loading, setLoading] = useState(true);
  const [assistencias, setAssistencias] = useState<AssistenciaEvento[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [elenco, setElenco] = useState<JogadorElenco[]>([]);
  const [busca, setBusca] = useState("");
  const [extras, setExtras] = useState<Record<string, { gols: number; jogos: Set<string> }>>({});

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
        { data: jogosHistorico, error: jogosError },
        { data: timesData, error: timesError },
        { data: elencoData, error: elencoError },
      ] = await Promise.all([
        copaId
          ? supabase
              .from("copa_jogos")
              .select("id, copa_id, id_time1, id_time2, eventos_simulacao")
              .eq("copa_id", copaId)
          : supabase
              .from("copa_jogos")
              .select("id, copa_id, id_time1, id_time2, eventos_simulacao"),

        supabase.from("times").select("id, nome, logo, logo_url"),

        supabase
          .from("elenco")
          .select("id, nome, id_time, posicao, overall, valor, imagem_url, foto"),
      ]);

      if (jogosError) toast.error("Erro ao carregar histórico dos jogos.");
      if (timesError) toast.error("Erro ao carregar times.");
      if (elencoError) toast.error("Erro ao carregar elenco.");

      const assistenciasHistorico: AssistenciaEvento[] = [];

      ((jogosHistorico || []) as CopaJogoHistorico[]).forEach((jogo) => {
        const eventos = Array.isArray(jogo.eventos_simulacao)
          ? jogo.eventos_simulacao
          : [];

        eventos
          .filter((evento) => evento?.tipo === "gol")
          .forEach((evento, index) => {
            const idAssistencia = extrairIdAssistencia(evento);
            const nomeAssistencia = extrairNomeAssistencia(evento);

            if (!idAssistencia && !nomeAssistencia) return;

            const idTime = extrairIdTime(evento);
            const nomeTimeEvento = evento?.nome_time || evento?.time_nome || evento?.time || null;

            assistenciasHistorico.push({
              id: `assistencia_${jogo.id}_${index}`,
              copa_id: jogo.copa_id,
              jogo_id: jogo.id,
              id_time: idTime,
              id_jogador: idAssistencia,
              nome_jogador: nomeAssistencia || "Jogador",
              nome_time: nomeTimeEvento,
              minuto: Number(evento?.minuto || 0),
              created_at: null,
            });
          });
      });

      const extrasMap: Record<string, { gols: number; jogos: Set<string> }> = {};
      ((jogosHistorico || []) as CopaJogoHistorico[]).forEach((jogo) => {
        const eventos = Array.isArray(jogo.eventos_simulacao) ? jogo.eventos_simulacao : [];
        eventos.filter((e) => e?.tipo === "gol").forEach((e) => {
          const autorId = e.id_jogador || e.jogador_id || e.jogadorId || null;
          const assId = extrairIdAssistencia(e);
          if (autorId) {
            extrasMap[autorId] = extrasMap[autorId] || { gols: 0, jogos: new Set<string>() };
            extrasMap[autorId].gols += 1;
            extrasMap[autorId].jogos.add(jogo.id);
          }
          if (assId && assId !== autorId) {
            extrasMap[assId] = extrasMap[assId] || { gols: 0, jogos: new Set<string>() };
            extrasMap[assId].jogos.add(jogo.id);
          }
        });
      });
      setExtras(extrasMap);
      setAssistencias(assistenciasHistorico);
      setTimes((timesData || []) as Time[]);
      setElenco((elencoData || []) as JogadorElenco[]);
    } catch (err) {
      console.error(err);
      toast.error("Erro inesperado ao carregar assistências.");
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
      map[t.id] = t;
    });
    return map;
  }, [times]);

  const elencoMap = useMemo(() => {
    const map: Record<string, JogadorElenco> = {};
    elenco.forEach((j) => {
      map[j.id] = j;
    });
    return map;
  }, [elenco]);

  const ranking = useMemo(() => {
    const map: Record<string, RankingAssistencia> = {};

    assistencias.forEach((a) => {
      const jogadorId = a.id_jogador || `${a.nome_jogador}_${a.id_time}`;
      const timeId = a.id_time || "";

      const jogadorElenco =
        (a.id_jogador ? elencoMap[a.id_jogador] : undefined) ||
        elenco.find((j) => {
          const mesmoNome =
            normalizarTexto(j.nome) === normalizarTexto(a.nome_jogador);

          const mesmoTime = !a.id_time || j.id_time === a.id_time;

          return mesmoNome && mesmoTime;
        });

      const timeFinalId = jogadorElenco?.id_time || timeId;
      const time = timeFinalId ? timesMap[timeFinalId] : undefined;

      if (!map[jogadorId]) {
        map[jogadorId] = {
          id_jogador: jogadorId,
          nome_jogador: a.nome_jogador || jogadorElenco?.nome || "Jogador",
          id_time: timeFinalId,
          nome_time: a.nome_time || time?.nome || "Time",
          assistencias: 0,
          minutos: [],
          ultima_assistencia: a.created_at,
          posicao: jogadorElenco?.posicao || null,
          overall: jogadorElenco?.overall || null,
          valor: jogadorElenco?.valor || null,
          imagem_url: jogadorElenco?.imagem_url || jogadorElenco?.foto || null,
          logo_time: time?.logo_url || time?.logo || null,
        };
      }

      map[jogadorId].assistencias += 1;

      if (a.minuto !== null && a.minuto !== undefined) {
        map[jogadorId].minutos.push(Number(a.minuto));
      }

      if (
        a.created_at &&
        (!map[jogadorId].ultima_assistencia ||
          a.created_at > map[jogadorId].ultima_assistencia!)
      ) {
        map[jogadorId].ultima_assistencia = a.created_at;
      }
    });

    return Object.values(map).sort((a, b) => {
      return (
        b.assistencias - a.assistencias ||
        Number(b.overall || 0) - Number(a.overall || 0) ||
        String(a.nome_jogador).localeCompare(String(b.nome_jogador), "pt-BR")
      );
    });
  }, [assistencias, elencoMap, timesMap, elenco]);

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
    jogadorId: elencoMap[r.id_jogador] ? r.id_jogador : null,
    nome: r.nome_jogador,
    foto: r.imagem_url,
    posicao: r.posicao,
    overall: r.overall,
    valor: r.valor,
    timeNome: r.nome_time,
    timeLogo: r.logo_time,
    gols: extras[r.id_jogador]?.gols || 0,
    assistencias: r.assistencias,
    jogos: extras[r.id_jogador]?.jogos.size || null,
  }));

  return (
    <RankingJogadores
      titulo="Assistências da Copa"
      subtitulo={"Garçons da Copa ProLiga FC — temporada " + TEMPORADA + ". Assistência valoriza +0,5% (goleiro +1,5%). Toque num jogador pra abrir a ficha técnica."}
      rotuloPrincipal="assistências"
      linhas={linhas}
      busca={busca}
      setBusca={setBusca}
      loading={loading}
      vazioTexto="Nenhuma assistência registrada na copa ainda. Salve ou simule jogos da copa para alimentar o ranking."
      links={[
        { href: "/copa", rotulo: "Voltar para Copa" },
        { href: "/copa/artilharia", rotulo: "Artilharia" },
        { href: "/liga/assistencias", rotulo: "Assistências da Liga" },
      ]}
      onAtualizar={carregarDados}
    />
  );
}
