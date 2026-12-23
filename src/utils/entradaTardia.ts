// Entrada tardia de clubes no campeonato — sempre em dupla.
//
// O administrador deu start com poucos clubes e quer incluir mais depois.
// Regra do Bruno: inclusão sempre em dupla (2, 4, 6...), pra fechar os
// confrontos sem folga. Os jogos novos vão em rodadas extras após a última
// rodada existente, sem apagar nem alterar jogo já criado/disputado:
// cada clube novo enfrenta todos os que já estavam no campeonato e os
// novos se enfrentam entre si (ida e volta se a temporada for turno/returno).

export type ConfrontoEntrada = { mandante: string; visitante: string }

export const ERRO_DUPLA =
  'Inclua sempre em dupla, pra fechar os confrontos sem folga.'

/**
 * Gera as rodadas extras da entrada tardia.
 *
 * Estratégia: round-robin completo com todos os clubes (antigos + novos) e
 * mantém só os jogos que envolvem pelo menos um clube novo. Como o total é
 * par (antigos em quantidade par + novos em dupla), nenhum clube joga duas
 * vezes na mesma rodada e nenhum clube novo fica de folga.
 *
 * Retorna uma lista de rodadas (cada rodada = lista de confrontos), na ordem
 * em que devem ser acrescentadas depois da última rodada existente. No
 * turno/returno, a volta espelha a ida com os mandos invertidos.
 */
export function gerarRodadasEntradaTardia(
  clubesExistentes: string[],
  clubesNovos: string[],
  duploTurno: boolean,
): ConfrontoEntrada[][] {
  const existentes = Array.from(new Set(clubesExistentes.filter(Boolean)))
  const novos = Array.from(new Set(clubesNovos.filter(Boolean)))

  if (novos.length < 2 || novos.length % 2 !== 0) {
    throw new Error(ERRO_DUPLA)
  }
  if (existentes.length < 2) {
    throw new Error('O campeonato ainda não começou: dê start com os clubes atuais antes de incluir novos.')
  }
  const jaEstao = novos.filter((id) => existentes.includes(id))
  if (jaEstao.length > 0) {
    throw new Error('Clube já incluído no campeonato não entra de novo.')
  }

  const todos = [...existentes, ...novos]
  // Total ímpar só aconteceria com existentes ímpares (start fora do padrão):
  // entra uma folga fantasma e os jogos dela são descartados no filtro.
  const lista = todos.length % 2 === 1 ? [...todos, '__FOLGA__'] : [...todos]
  const n = lista.length
  const conjuntoNovos = new Set(novos)

  const ida: ConfrontoEntrada[][] = []
  let arranjo = [...lista]
  for (let r = 0; r < n - 1; r++) {
    const rodada: ConfrontoEntrada[] = []
    for (let i = 0; i < n / 2; i++) {
      const a = arranjo[i]
      const b = arranjo[n - 1 - i]
      if (a === '__FOLGA__' || b === '__FOLGA__') continue
      // Só jogo novo: pelo menos um dos lados é clube que está entrando.
      if (!conjuntoNovos.has(a) && !conjuntoNovos.has(b)) continue
      // Alterna o mando por rodada pra equilibrar casa/fora.
      if (r % 2 === 0) rodada.push({ mandante: a, visitante: b })
      else rodada.push({ mandante: b, visitante: a })
    }
    if (rodada.length > 0) ida.push(rodada)
    // Rotação clássica do round-robin (primeiro fixo).
    arranjo = [arranjo[0], arranjo[n - 1], ...arranjo.slice(1, n - 1)]
  }

  if (!duploTurno) return ida

  const volta = ida.map((rodada) =>
    rodada.map((j) => ({ mandante: j.visitante, visitante: j.mandante })),
  )
  return [...ida, ...volta]
}

/** Detecta turno/returno olhando os confrontos já existentes. */
export function ehDuploTurno(confrontos: ConfrontoEntrada[]): boolean {
  const vistos = new Set<string>()
  for (const j of confrontos) {
    if (vistos.has(`${j.visitante}>${j.mandante}`)) return true
    vistos.add(`${j.mandante}>${j.visitante}`)
  }
  return false
}
