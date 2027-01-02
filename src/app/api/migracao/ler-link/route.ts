import { NextResponse } from 'next/server'
import {
  parseMigracaoHtml,
  validarUrlMigracao,
  type FonteMigracao,
} from '@/utils/migracaoLink'
import { rateLimitMemoria, ipDoRequest } from '@/lib/sessaoServidor'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Migração em 1 clique — leitura do link público da liga (Arena Virtual /
// Arena17) autorizada pelo ADM. Só lê página pública: sem login, sem
// cookies, sem contornar bloqueio (401/403 volta como erro claro).
// Nada é gravado no banco aqui; a resposta é só o rascunho do que veio.

const USER_AGENT =
  'ProLigaFC-Migracao/1.0 (+https://proliga-fc.vercel.app/migracao; leitura de link publico autorizada pelo ADM da liga)'
const TIMEOUT_MS = 10_000
const MAX_REDIRECTS = 5
const MAX_BYTES = 2_000_000

type BuscaPublica =
  | { ok: true; html: string; urlFinal: URL; truncado: boolean }
  | { ok: false; tipo: 'bloqueado' | 'http' | 'rede' | 'conteudo'; statusOrigem: number | null; erro: string }

async function lerCorpoLimitado(res: Response): Promise<{ texto: string; truncado: boolean }> {
  const charset = res.headers.get('content-type')?.match(/charset=([\w-]+)/i)?.[1] ?? 'utf-8'
  let decodificador: TextDecoder
  try {
    decodificador = new TextDecoder(charset)
  } catch {
    decodificador = new TextDecoder('utf-8')
  }

  if (!res.body) {
    const texto = await res.text()
    return { texto: texto.slice(0, MAX_BYTES), truncado: texto.length > MAX_BYTES }
  }

  const leitor = res.body.getReader()
  const partes: string[] = []
  let lidos = 0
  let truncado = false
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    lidos += value.byteLength
    if (lidos > MAX_BYTES) {
      truncado = true
      partes.push(decodificador.decode(value.slice(0, value.byteLength - (lidos - MAX_BYTES)), { stream: true }))
      await leitor.cancel().catch(() => undefined)
      break
    }
    partes.push(decodificador.decode(value, { stream: true }))
  }
  partes.push(decodificador.decode())
  return { texto: partes.join(''), truncado }
}

/**
 * Fetch server-side preso à allowlist: redirect é manual e cada destino é
 * revalidado antes de seguir — redirect para fora da lista é recusado,
 * nunca seguido. Sem cookies e sem credencial nenhuma.
 */
async function buscarPaginaPublica(urlInicial: URL): Promise<BuscaPublica> {
  let atual = urlInicial

  for (let salto = 0; salto <= MAX_REDIRECTS; salto++) {
    let res: Response
    try {
      res = await fetch(atual, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        },
        cache: 'no-store',
      })
    } catch (e) {
      const nome = e instanceof Error ? e.name : ''
      return {
        ok: false,
        tipo: 'rede',
        statusOrigem: null,
        erro: nome === 'TimeoutError' || nome === 'AbortError'
          ? 'A página demorou demais para responder. Confira o link e tente de novo.'
          : 'Não consegui alcançar essa página. Confira o link e tente de novo.',
      }
    }

    if (res.status >= 300 && res.status < 400) {
      const destino = res.headers.get('location')
      await res.body?.cancel().catch(() => undefined)
      if (!destino) {
        return { ok: false, tipo: 'http', statusOrigem: res.status, erro: 'A página redirecionou sem dizer para onde. Cole o link final, já aberto no navegador.' }
      }
      let proxima: URL
      try {
        proxima = new URL(destino, atual)
      } catch {
        return { ok: false, tipo: 'http', statusOrigem: res.status, erro: 'A página redirecionou para um endereço inválido. Cole o link final, já aberto no navegador.' }
      }
      const validacao = validarUrlMigracao(proxima.toString())
      if (!validacao.ok) {
        return {
          ok: false,
          tipo: 'http',
          statusOrigem: res.status,
          erro: 'A página tentou redirecionar para fora da Arena Virtual/Arena17, então parei a leitura. Cole o link público final da sua liga.',
        }
      }
      if (salto === MAX_REDIRECTS) {
        return { ok: false, tipo: 'http', statusOrigem: res.status, erro: 'Redirecionamentos demais nessa página. Cole o link final, já aberto no navegador.' }
      }
      atual = validacao.url
      continue
    }

    if (res.status === 401 || res.status === 403) {
      await res.body?.cancel().catch(() => undefined)
      return {
        ok: false,
        tipo: 'bloqueado',
        statusOrigem: res.status,
        erro: `A página respondeu ${res.status} (acesso bloqueado para leitura automática). Não contornamos bloqueio nem pedimos sua senha: confira se o link é o público correto da liga (o que abre sem login) ou use o envio assistido (print/planilha) que a gente monta o rascunho com você.`,
      }
    }

    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined)
      return {
        ok: false,
        tipo: 'http',
        statusOrigem: res.status,
        erro: `A página respondeu ${res.status}. Confira se o link público está certo e tente de novo, ou use o envio assistido (print/planilha).`,
      }
    }

    const tipoConteudo = res.headers.get('content-type') ?? ''
    if (tipoConteudo && !/text\/html|application\/xhtml/i.test(tipoConteudo)) {
      await res.body?.cancel().catch(() => undefined)
      return {
        ok: false,
        tipo: 'conteudo',
        statusOrigem: res.status,
        erro: 'Esse link não abriu uma página HTML pública. Cole o endereço da página da liga, não de arquivo ou imagem.',
      }
    }

    const { texto, truncado } = await lerCorpoLimitado(res)
    return { ok: true, html: texto, urlFinal: atual, truncado }
  }

  return { ok: false, tipo: 'http', statusOrigem: null, erro: 'Redirecionamentos demais nessa página.' }
}

/**
 * A página pública do campeonato na Arena17 carrega o detalhe (grupos,
 * classificação, partidas) de um fragmento público do mesmo host, via
 * `$('#campeonato-container').load('https://www.arena17.com/campeonato/detalhe/<id>')`.
 * Seguimos só esse fragmento, só se o id for o mesmo do link colado, pela
 * mesma busca validada. Se ele bloquear/falhar, seguimos só com a página
 * principal e avisamos — sem contornar nada.
 */
async function buscarDetalheArena17(
  htmlPrincipal: string,
  urlPagina: URL,
): Promise<{ html: string; aviso: string } | null> {
  const idPagina = urlPagina.pathname.match(/^\/campeonato\/(\d+)/)?.[1]
  if (!idPagina) return null
  const m = htmlPrincipal.match(
    /\.load\(\s*['"](https:\/\/www\.arena17\.com\/campeonato\/detalhe\/(\d+))['"]\s*\)/,
  )
  if (!m || m[2] !== idPagina) return null

  const validacao = validarUrlMigracao(m[1])
  if (!validacao.ok) return null
  const detalhe = await buscarPaginaPublica(validacao.url)
  if (!detalhe.ok) {
    return {
      html: '',
      aviso: `O detalhe público do campeonato não abriu para leitura automática (${detalhe.statusOrigem ?? 'sem resposta'}), então li só a página principal. Clubes e placares podem vir pela importação assistida.`,
    }
  }
  return {
    html: detalhe.html,
    aviso: 'Li também o detalhe público que a própria página do campeonato carrega (grupos, classificação e partidas).',
  }
}

export async function POST(req: Request) {
  // Pública por desenho (ADM sem conta), mas com freio anti-abuso por IP.
  if (!rateLimitMemoria(`migracao:${ipDoRequest(req)}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json(
      { ok: false, fonte: null, erro: 'Muitas leituras seguidas. Aguarde alguns minutos e tente de novo.', avisos: [] },
      { status: 429 },
    )
  }
  const body = await req.json().catch(() => null)
  const validacao = validarUrlMigracao(body?.url)
  if (!validacao.ok) {
    return NextResponse.json(
      { ok: false, fonte: null, erro: validacao.erro, avisos: [] },
      { status: 400 },
    )
  }

  const { url, fonte } = validacao
  const busca = await buscarPaginaPublica(url)
  if (!busca.ok) {
    const status = busca.tipo === 'bloqueado' ? 422 : busca.tipo === 'rede' ? 502 : 422
    return NextResponse.json(
      { ok: false, fonte, erro: busca.erro, statusOrigem: busca.statusOrigem, avisos: [] },
      { status },
    )
  }

  const avisosExtras: string[] = []
  let html = busca.html
  if (busca.truncado) {
    avisosExtras.push('A página é muito grande e li só o começo dela; parte das competições/clubes pode ter ficado de fora.')
  }
  if (fonte === 'arena17') {
    const detalhe = await buscarDetalheArena17(html, busca.urlFinal)
    if (detalhe) {
      if (detalhe.html) html = `${html}\n${detalhe.html}`
      avisosExtras.push(detalhe.aviso)
    }
  }

  const rascunho = parseMigracaoHtml(html, fonte as FonteMigracao, busca.urlFinal.pathname)

  return NextResponse.json({
    ok: true,
    fonte,
    nome: rascunho.nome,
    competicoes: rascunho.competicoes,
    clubes: rascunho.clubes,
    resultados: rascunho.resultados,
    avisos: [...avisosExtras, ...rascunho.avisos],
  })
}
