// Regra do Bruno (2026-12-24): gol de goleiro é raríssimo e só pode
// acontecer nos acréscimos do 2º tempo, em jogo de empate ou vitória
// apertada (diferença de 1 gol) do time do goleiro. Fora disso, impossível.

export const MENSAGEM_GOL_GOLEIRO =
  'Gol de goleiro só nos acréscimos, em empate ou vitória apertada'

/** Minuto de acréscimo do 2º tempo: 91 a 99 (exibido como 90+1, 90+2...). */
export function ehMinutoAcrescimo(minuto: number): boolean {
  return Number.isFinite(minuto) && minuto > 90 && minuto <= 99
}

/**
 * O placar final permite gol de goleiro pro time dele?
 * Empate ou vitória por 1 gol. Derrota ou vitória larga: não.
 */
export function placarPermiteGolGoleiro(golsTime: number, golsAdversario: number): boolean {
  const diff = golsTime - golsAdversario
  return diff === 0 || diff === 1
}

/** Validação completa de um gol de goleiro lançado/gerado. */
export function validarGolGoleiro(params: {
  minuto: number
  golsTime: number
  golsAdversario: number
}): { ok: boolean; erro?: string } {
  if (!ehMinutoAcrescimo(params.minuto)) return { ok: false, erro: MENSAGEM_GOL_GOLEIRO }
  if (!placarPermiteGolGoleiro(params.golsTime, params.golsAdversario)) {
    return { ok: false, erro: MENSAGEM_GOL_GOLEIRO }
  }
  return { ok: true }
}

/** Formata minuto de acréscimo: 93 -> "90+3". Fora dos acréscimos, "93" mesmo. */
export function formatarMinuto(minuto: number): string {
  return ehMinutoAcrescimo(minuto) ? `90+${minuto - 90}` : String(minuto)
}
