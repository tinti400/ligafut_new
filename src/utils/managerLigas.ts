// ProLiga Manager — várias ligas/universos por técnico.
// Regra do Bruno: pós-login escolhe a liga (não cai direto numa), pode
// participar de várias ao mesmo tempo, um clube por liga.

export type PapelManager = 'tecnico' | 'admin_manager'

export function rotuloPapelManager(papel: string | null | undefined): string {
  return papel === 'admin_manager' ? '👑 ADM do Manager' : '🎩 Técnico'
}

export function ehAdminManagerPapel(papel: string | null | undefined): boolean {
  return papel === 'admin_manager'
}

export type LigaResumo = {
  id: string
  nome: string
  temporada: number
  rodada_atual: number
  status: string
  fase_atual?: string | null
  rodada_fase?: number | null
  criado_por_manager?: string | null
}

export type ClubeLigaResumo = {
  id: string
  universo_id: string
  nome: string
  divisao: string
  dono_manager_id?: string | null
  aberto_humano: boolean
}

export type LigaComResumo = LigaResumo & {
  tecnicos: number
  vagas: number
  meuClube: ClubeLigaResumo | null
}

/** Junta ligas com clubes: quantos técnicos, vagas abertas e meu clube. */
export function resumirLigas(
  ligas: LigaResumo[],
  clubes: ClubeLigaResumo[],
  managerUsuarioId: string | null | undefined,
): LigaComResumo[] {
  return ligas.map((liga) => {
    const daLiga = clubes.filter((c) => c.universo_id === liga.id)
    return {
      ...liga,
      tecnicos: daLiga.filter((c) => c.dono_manager_id).length,
      vagas: daLiga.filter((c) => !c.dono_manager_id && c.aberto_humano).length,
      meuClube: managerUsuarioId
        ? daLiga.find((c) => c.dono_manager_id === managerUsuarioId) || null
        : null,
    }
  })
}

/** Minhas ligas primeiro (onde já tenho clube), depois as outras. */
export function separarLigas(ligas: LigaComResumo[]): { minhas: LigaComResumo[]; outras: LigaComResumo[] } {
  return {
    minhas: ligas.filter((l) => l.meuClube),
    outras: ligas.filter((l) => !l.meuClube),
  }
}

/** Um clube por liga: nesta liga já tenho clube? então não assumo outro nela. */
export function podeAssumirNestaLiga(liga: LigaComResumo | null | undefined): boolean {
  return !!liga && !liga.meuClube && liga.vagas > 0
}
