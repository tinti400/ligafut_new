// ProLiga Manager — cache persistente do pacote do universo.
//
// Problema (Bruno, 2026-12-29): a página demorava muito no 4G porque
// todo carregamento baixava o pacote inteiro do universo (medido na
// Liga Tinti: 9,65 MB de JSON, ~2,5 MB gzip, 4–7s). Agora o pacote
// fica guardado no IndexedDB do celular com a versão do universo
// (contador mantido por triggers no banco): ao abrir, a tela pinta
// do cache na hora e só baixa o pacote de novo se a versão mudou.
// Sem mudança, a revalidação é uma consulta de ~50 bytes.

export type PacoteCacheado = {
  universoId: string
  /** Versão do universo quando o pacote foi baixado. */
  versao: number
  salvoEm: number
  /** Pacote bruto da RPC manager_pacote_universo (JSON). */
  pacote: unknown
}

const DB_NOME = 'proliga-manager'
const STORE = 'pacotes-universo'

function abrirDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') { resolve(null); return }
      const req = indexedDB.open(DB_NOME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'universoId' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch { resolve(null) }
  })
}

export async function lerPacoteCacheado(
  universoId: string
): Promise<PacoteCacheado | null> {
  const db = await abrirDb()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly')
        .objectStore(STORE).get(universoId)
      req.onsuccess = () => {
        const valor = req.result as PacoteCacheado | undefined
        resolve(valor && valor.pacote ? valor : null)
        db.close()
      }
      req.onerror = () => { resolve(null); db.close() }
    } catch { resolve(null); db.close() }
  })
}

export async function salvarPacoteCacheado(
  universoId: string, versao: number, pacote: unknown
): Promise<void> {
  const db = await abrirDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put({
        universoId, versao, salvoEm: Date.now(), pacote,
      } satisfies PacoteCacheado)
      tx.oncomplete = () => { resolve(); db.close() }
      tx.onerror = () => { resolve(); db.close() }
      tx.onabort = () => { resolve(); db.close() }
    } catch { resolve(); db.close() }
  })
}

/**
 * Decide se o cache serve: só serve se a versão guardada é a versão
 * atual do universo no banco. Versão desconhecida (consulta falhou)
 * não invalida o cache — melhor tela velha que tela travada; a
 * próxima abertura revalida.
 */
export function cacheServe(
  cache: PacoteCacheado | null, versaoAtual: number | null
): boolean {
  if (!cache) return false
  if (versaoAtual == null) return true
  return cache.versao === versaoAtual
}
