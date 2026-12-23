"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import RankingJogadores, { LinhaRanking } from "@/components/RankingJogadores";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
);

const TEMPORADA = process.env.NEXT_PUBLIC_TEMPORADA || "2025-26";

type Time = { id: string; nome: string; logo?: string | null; logo_url?: string | null; escudo?: string | null };
type Jogador = {
  id: string; id_time?: string | null; nome: string; posicao?: string | null;
  overall?: number | null; valor?: number | null; imagem_url?: string | null; foto?: string | null;
};
type EventoGol = {
  tipo?: string; time_id?: string | null; time_nome?: string | null;
  jogador_id?: string | null; id_jogador?: string | null; jogador?: string | null;
  assistencia_id?: string | null; id_assistencia?: string | null; assistencia?: string | null;
};
type JogoLiga = { id: string; eventos_simulacao?: EventoGol[] | null };

export default function LigaAssistenciasPage() {
  const [loading, setLoading] = useState(true);
  const [jogos, setJogos] = useState<JogoLiga[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [jogadores, setJogadores] = useState<Jogador[]>([]);
  const [busca, setBusca] = useState("");

  async function carregar() {
    setLoading(true);
    const { data: ligaAtual } = await supabase
      .from("liga").select("id,temporada").eq("temporada", TEMPORADA).maybeSingle();
    const [{ data: timesData }, { data: elencoData }] = await Promise.all([
      supabase.from("times").select("id,nome,logo,logo_url,escudo"),
      supabase.from("elenco").select("id,id_time,nome,posicao,overall,valor,imagem_url,foto"),
    ]);
    setTimes((timesData || []) as Time[]);
    setJogadores((elencoData || []) as Jogador[]);
    if (!ligaAtual?.id) { setJogos([]); setLoading(false); return; }
    const { data: jogosData, error } = await supabase
      .from("liga_jogos")
      .select("id,eventos_simulacao")
      .eq("liga_id", ligaAtual.id)
      .eq("status", "finalizado");
    if (error) console.error("Erro ao carregar assistências da Liga:", error);
    setJogos((jogosData || []) as JogoLiga[]);
    setLoading(false);
  }

  useEffect(() => { carregar(); }, []);

  const linhas = useMemo<LinhaRanking[]>(() => {
    const timesMap = new Map(times.map((t) => [t.id, t]));
    const jogadoresMap = new Map(jogadores.map((j) => [j.id, j]));
    const map = new Map<string, LinhaRanking & { jogosSet: Set<string> }>();

    const garantir = (id: string | null, nome: string | null, timeId: string | null, timeNome: string | null) => {
      const key = id || `${timeId || "sem_time"}:${nome || "Jogador"}`;
      if (!map.has(key)) {
        const jb = id ? jogadoresMap.get(id) : null;
        const tb = timeId ? timesMap.get(timeId) : null;
        map.set(key, {
          key,
          jogadorId: jb?.id || null,
          nome: jb?.nome || nome || "Jogador",
          foto: jb?.imagem_url || jb?.foto || null,
          posicao: jb?.posicao || null,
          overall: jb?.overall || null,
          valor: jb?.valor || null,
          timeNome: tb?.nome || timeNome || "Time não encontrado",
          timeLogo: tb?.logo_url || tb?.logo || tb?.escudo || null,
          gols: 0, assistencias: 0, jogos: 0, jogosSet: new Set<string>(),
        });
      }
      return map.get(key)!;
    };

    for (const jogo of jogos) {
      for (const ev of Array.isArray(jogo.eventos_simulacao) ? jogo.eventos_simulacao : []) {
        if (ev?.tipo !== "gol") continue;
        const autorId = ev.jogador_id || ev.id_jogador || (ev as any).jogadorId || null;
        const autor = garantir(autorId, ev.jogador || null, ev.time_id || null, ev.time_nome || null);
        autor.gols += 1;
        autor.jogosSet.add(jogo.id);
        const assId = ev.assistencia_id || ev.id_assistencia || (ev as any).assistenciaId || (ev as any).id_assistente || (ev as any).assistente_id || null;
        if ((assId || ev.assistencia) && assId !== autorId) {
          const ass = garantir(assId, ev.assistencia || null, ev.time_id || null, ev.time_nome || null);
          ass.assistencias += 1;
          ass.jogosSet.add(jogo.id);
        }
      }
    }

    const principal = (l: LinhaRanking) => l.assistencias;
    const secundario = (l: LinhaRanking) => l.gols;
    return Array.from(map.values())
      .map(({ jogosSet, ...l }) => ({ ...l, jogos: jogosSet.size }))
      .filter((l) => principal(l) > 0)
      // Desempate: principal, secundário, menos jogos (mais eficiente), nome.
      .sort((a, b) =>
        principal(b) - principal(a) ||
        secundario(b) - secundario(a) ||
        (a.jogos || 0) - (b.jogos || 0) ||
        a.nome.localeCompare(b.nome, "pt-BR"),
      )
      .filter((l) => {
        const q = busca.trim().toLowerCase();
        if (!q) return true;
        return l.nome.toLowerCase().includes(q) || l.timeNome.toLowerCase().includes(q) || String(l.posicao || "").toLowerCase().includes(q);
      });
  }, [jogos, times, jogadores, busca]);

  return (
    <RankingJogadores
      titulo="Assistências da Liga"
      subtitulo={`Assistências dos eventos oficiais da Liga. Assistência valoriza +0,5% (goleiro +1,5%) — temporada ${TEMPORADA}. Toque num jogador pra abrir a ficha técnica.`}
      rotuloPrincipal="assistências"
      linhas={linhas}
      busca={busca}
      setBusca={setBusca}
      loading={loading}
      vazioTexto="Nenhuma assistência registrada ainda. Simule ou salve jogos da Liga para alimentar o ranking."
      links={[
        { href: "/liga", rotulo: "Voltar para Liga" },
        { href: "/liga/artilharia", rotulo: "Artilharia" },
        { href: "/copa/assistencias", rotulo: "Artilharia da Copa" },
      ]}
      onAtualizar={carregar}
    />
  );
}
