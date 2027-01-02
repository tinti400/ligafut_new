// Migração em 1 clique — leitura de link público (Arena Virtual / Arena17).
//
// Este módulo é puro (sem rede, sem banco): valida a URL colada pelo ADM
// (allowlist de hosts, anti-SSRF) e extrai do HTML público só o que está
// literalmente na página — nome, competições, clubes e placares recentes.
// Nada é inventado: seção ausente volta vazia e gera aviso.
// Elenco e caixa NÃO vêm daqui: são importação assistida (print/planilha).

export type FonteMigracao = 'arenavirtual' | 'arena17'

export interface CompeticaoMigracao {
  nome: string
  caminho: string | null
}

export interface ResultadoMigracao {
  mandante: string
  golsMandante: number
  golsVisitante: number
  visitante: string
}

export interface RascunhoMigracao {
  nome: string | null
  competicoes: CompeticaoMigracao[]
  clubes: string[]
  resultados: ResultadoMigracao[]
  avisos: string[]
}

export type ValidacaoUrlMigracao =
  | { ok: true; url: URL; fonte: FonteMigracao }
  | { ok: false; erro: string }

const ROTULO_HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/

function fonteDoHost(host: string): FonteMigracao | null {
  if (host === 'arena17.com' || host === 'www.arena17.com') return 'arena17'
  if (host === 'arenavirtual.net') return 'arenavirtual'
  if (host.endsWith('.arenavirtual.net')) {
    const rotulos = host.slice(0, -'.arenavirtual.net'.length).split('.')
    if (rotulos.length >= 1 && rotulos.every((r) => ROTULO_HOST.test(r))) {
      return 'arenavirtual'
    }
  }
  return null
}

/**
 * Valida a URL antes de qualquer fetch (e de novo a cada redirect).
 * Só https, sem credencial embutida, sem porta fora do padrão, e o host
 * precisa estar na allowlist — IP, localhost e qualquer outro domínio
 * são recusados aqui, então o fetch nunca sai da lista.
 */
export function validarUrlMigracao(bruta: unknown): ValidacaoUrlMigracao {
  if (typeof bruta !== 'string' || !bruta.trim()) {
    return { ok: false, erro: 'Cole o link público da sua liga para continuar.' }
  }
  if (bruta.length > 2048) {
    return { ok: false, erro: 'Esse link é longo demais. Cole só o endereço da página pública da liga.' }
  }

  let url: URL
  try {
    url = new URL(bruta.trim())
  } catch {
    return { ok: false, erro: 'Não consegui entender esse link. Confira se ele começa com https:// e tente de novo.' }
  }

  if (url.protocol !== 'https:') {
    return { ok: false, erro: 'Só lemos link https. Copie o endereço completo da página pública, começando com https://.' }
  }
  if (url.username || url.password) {
    return { ok: false, erro: 'Link com usuário/senha embutido não é aceito. Use o link público da liga, sem login.' }
  }
  if (url.port && url.port !== '443') {
    return { ok: false, erro: 'Link com porta fora do padrão não é aceito. Use o endereço público normal da liga.' }
  }

  const host = url.hostname.toLowerCase()
  const fonte = fonteDoHost(host)
  if (!fonte) {
    return {
      ok: false,
      erro: 'Esse endereço não é da Arena Virtual nem da Arena17. Cole o link público da sua liga (ex.: sualiga.arenavirtual.net ou arena17.com/campeonato/...).',
    }
  }

  url.hash = ''
  return { ok: true, url, fonte }
}

// ---------------------------------------------------------------------------
// Parser do HTML público
// ---------------------------------------------------------------------------

const ENTIDADES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  aacute: 'á', agrave: 'à', acirc: 'â', atilde: 'ã', auml: 'ä',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë',
  iacute: 'í', igrave: 'ì', icirc: 'î', iuml: 'ï',
  oacute: 'ó', ograve: 'ò', ocirc: 'ô', otilde: 'õ', ouml: 'ö',
  uacute: 'ú', ugrave: 'ù', ucirc: 'û', uuml: 'ü',
  ccedil: 'ç', ntilde: 'ñ',
  Aacute: 'Á', Agrave: 'À', Acirc: 'Â', Atilde: 'Ã',
  Eacute: 'É', Ecirc: 'Ê', Iacute: 'Í',
  Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Uacute: 'Ú',
  Ccedil: 'Ç', Ntilde: 'Ñ',
}

export function decodificarEntidades(texto: string): string {
  return texto
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const n = parseInt(hex, 16)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const n = parseInt(dec, 10)
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ''
    })
    .replace(/&([a-zA-Z]+);/g, (todo, nome: string) => ENTIDADES[nome] ?? todo)
}

function limparTexto(bruto: string): string {
  return decodificarEntidades(bruto.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

function atributo(tag: string, nome: string): string | null {
  const m = tag.match(new RegExp(`\\b${nome}\\s*=\\s*"([^"]*)"`, 'i'))
    ?? tag.match(new RegExp(`\\b${nome}\\s*=\\s*'([^']*)'`, 'i'))
  return m ? decodificarEntidades(m[1]).trim() : null
}

const GENERICOS = new Set([
  'início', 'inicio', 'home', 'login', 'entrar', 'sair', 'menu', 'voltar',
  'campeonatos', 'campeonato', 'competições', 'competicoes', 'clubes',
  'times', 'equipes', 'jogos', 'resultados', 'classificação', 'classificacao',
  'ranking', 'artilharia', 'sobre', 'ajuda', 'termos de uso', 'fale conosco',
  'previous', 'next', 'anterior', 'próximo', 'proximo',
])

function nomePlausivel(nome: string): boolean {
  if (nome.length < 2 || nome.length > 80) return false
  if (/^https?:\/\//i.test(nome)) return false
  if (GENERICOS.has(nome.toLowerCase())) return false
  if (!/[a-zà-ÿ]/i.test(nome)) return false
  // Ranking de técnicos linka pra /time/<id> com texto "1 Fulano 21310 pts":
  // isso é pessoa com pontuação, não nome de clube.
  if (/\b\d+\s*pts\b/i.test(nome)) return false
  return true
}

function semScripts(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
}

function extrairNome(html: string): string | null {
  const og = html.match(/<meta\b[^>]*property\s*=\s*"og:title"[^>]*>/i)?.[0]
  const candidatos = [
    og ? atributo(og, 'content') : null,
    limparTexto(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''),
    limparTexto(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? ''),
  ]
  for (const bruto of candidatos) {
    if (!bruto) continue
    // Tira a marca da plataforma das pontas ("Arena17 - X", "X | Arena Virtual").
    const nome = bruto
      .replace(/^(arena\s?17|arena virtual)\s*[-|–—:]\s*/i, '')
      .replace(/\s*[-|–—]\s*(arena\s?17|arena virtual)\s*$/i, '')
      .trim()
    if (nomePlausivel(nome)) return nome
  }
  return null
}

interface Ancora {
  href: string
  titulo: string | null
  texto: string
}

function extrairAncoras(html: string): Ancora[] {
  const ancoras: Ancora[] = []
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    const href = atributo(m[1], 'href')
    if (!href || href.startsWith('#') || /^javascript:/i.test(href)) continue
    ancoras.push({
      href,
      titulo: atributo(m[1], 'title'),
      texto: limparTexto(m[2]),
    })
  }
  return ancoras
}

function caminhoDaAncora(href: string): string | null {
  try {
    // Base fictícia só para resolver href relativo; o host real não importa aqui.
    return new URL(href, 'https://exemplo.invalid').pathname
  } catch {
    return null
  }
}

function extrairCompeticoes(
  ancoras: Ancora[],
  fonte: FonteMigracao,
  caminhoPagina: string,
  nomePagina: string | null,
): CompeticaoMigracao[] {
  const vistas = new Set<string>()
  const competicoes: CompeticaoMigracao[] = []
  for (const a of ancoras) {
    const caminho = caminhoDaAncora(a.href)
    if (!caminho || !/^\/(campeonato|competicao|competição|torneio)\/\d+/i.test(caminho)) continue
    const nome = nomePlausivel(a.texto) ? a.texto : (a.titulo && nomePlausivel(a.titulo) ? a.titulo : null)
    if (!nome) continue
    const chave = `${caminho}|${nome.toLowerCase()}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    competicoes.push({ nome, caminho })
    if (competicoes.length >= 60) break
  }
  // Na Arena17 o link já é o do campeonato (/campeonato/<id>) e o título da
  // página é o nome dele — isso é leitura do que está na página, não invenção.
  if (
    competicoes.length === 0 &&
    fonte === 'arena17' &&
    /^\/campeonato\/\d+/.test(caminhoPagina) &&
    nomePagina
  ) {
    competicoes.push({ nome: nomePagina, caminho: caminhoPagina })
  }
  return competicoes
}

function extrairClubes(html: string, ancoras: Ancora[]): string[] {
  const vistos = new Set<string>()
  const clubes: string[] = []
  const adicionar = (nome: string | null) => {
    if (!nome || !nomePlausivel(nome) || clubes.length >= 64) return
    const chave = nome.toLowerCase()
    if (vistos.has(chave)) return
    vistos.add(chave)
    clubes.push(nome)
  }

  // Arena Virtual: /time/<id>/<slug> (nome no title ou no texto do link).
  for (const a of ancoras) {
    const caminho = caminhoDaAncora(a.href)
    if (!caminho || !/^\/(time|clube|equipe)\/\d+/i.test(caminho)) continue
    adicionar(a.titulo && nomePlausivel(a.titulo) ? a.titulo : a.texto)
  }

  // Arena17: célula da classificação com o nome da equipe
  // (o nome do técnico vem num span.tabela-user e é descartado).
  const reCelula = /<td\b[^>]*class="[^"]*nome-equipe-inscricao[^"]*"[^>]*>([\s\S]*?)<\/td>/gi
  let m: RegExpExecArray | null
  while ((m = reCelula.exec(html)) !== null) {
    const semTecnico = m[1]
      .replace(/<span\b[^>]*class="[^"]*tabela-user[^"]*"[^>]*>[\s\S]*?<\/span>/gi, ' ')
      .replace(/<div\b[^>]*>[\s\S]*?<\/div>/gi, ' ')
    adicionar(limparTexto(semTecnico))
  }

  return clubes
}

function extrairResultadosArenaVirtual(html: string): ResultadoMigracao[] {
  // <div class="time1" title="Clube A">Clube A <span class="resultado">2</span></div>
  // <div class="time2" title="Clube B">Clube B <span class="resultado">1</span></div>
  const re = /<div\b[^>]*class="time([12])\b[^"]*"([^>]*)>([\s\S]*?)<\/div>/gi
  const lados: { lado: string; nome: string; gols: number }[] = []
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    const titulo = atributo(m[2], 'title')
    const gols = m[3].match(/<span\b[^>]*class="[^"]*resultado[^"]*"[^>]*>\s*(\d{1,2})\s*<\/span>/i)?.[1]
    const nome = titulo && nomePlausivel(titulo)
      ? titulo
      : limparTexto(m[3].replace(/<span\b[^>]*class="[^"]*resultado[^"]*"[^>]*>[\s\S]*?<\/span>/i, ' '))
    if (gols === undefined || !nomePlausivel(nome)) continue
    lados.push({ lado: m[1], nome, gols: parseInt(gols, 10) })
  }
  const resultados: ResultadoMigracao[] = []
  for (let i = 0; i + 1 < lados.length; i++) {
    if (lados[i].lado === '1' && lados[i + 1].lado === '2') {
      resultados.push({
        mandante: lados[i].nome,
        golsMandante: lados[i].gols,
        golsVisitante: lados[i + 1].gols,
        visitante: lados[i + 1].nome,
      })
      i++
    }
  }
  return resultados
}

function extrairResultadosArena17(html: string): ResultadoMigracao[] {
  // Blocos .equipe-casa / .placar (inputs .gols com value) / .equipe-fora.
  const re = /class="[^"]*\b(equipe-casa|equipe-fora|placar)\b[^"]*"/gi
  const resultados: ResultadoMigracao[] = []
  let casa: string | null = null
  let gols: [number, number] | null = null
  let m: RegExpExecArray | null
  while ((m = re.exec(html)) !== null) {
    const trecho = html.slice(m.index, m.index + 1500)
    if (m[1] === 'equipe-casa') {
      casa = nomeEquipeArena17(trecho)
      gols = null
    } else if (m[1] === 'placar' && casa) {
      const valores = [...trecho.matchAll(/<input\b[^>]*class="[^"]*\bgols\b[^"]*"[^>]*>/gi)]
        .map((input) => atributo(input[0], 'value'))
        .filter((v): v is string => v !== null && /^\d{1,2}$/.test(v.trim()))
      if (valores.length >= 2) gols = [parseInt(valores[0], 10), parseInt(valores[1], 10)]
    } else if (m[1] === 'equipe-fora' && casa && gols) {
      const fora = nomeEquipeArena17(trecho)
      if (fora) {
        resultados.push({ mandante: casa, golsMandante: gols[0], golsVisitante: gols[1], visitante: fora })
      }
      casa = null
      gols = null
    }
  }
  return resultados
}

function nomeEquipeArena17(trecho: string): string | null {
  // Primeiro span visível traz "NOME <img>" (casa) ou "<img> NOME" (fora).
  const span = trecho.match(/<span\b[^>]*class="[^"]*hidden-xs-down[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1]
  const nome = limparTexto(span ?? trecho.slice(0, 400))
  return nomePlausivel(nome) ? nome : null
}

function extrairResultadosGenericos(html: string): ResultadoMigracao[] {
  // Último recurso, conservador: "Clube A 2 x 1 Clube B" no texto visível.
  const texto = limparTexto(
    html.replace(/<\/(tr|li|div|p|article|section)>/gi, '\n'),
  )
  const resultados: ResultadoMigracao[] = []
  const re = /([A-ZÀ-Þ][\wÀ-ÿ.'-]*(?:\s+(?:de|do|da|dos|das|e|[A-ZÀ-Þ][\wÀ-ÿ.'-]*)){0,4})\s+(\d{1,2})\s*[x×]\s*(\d{1,2})\s+([A-ZÀ-Þ][\wÀ-ÿ.'-]*(?:\s+(?:de|do|da|dos|das|e|[A-ZÀ-Þ][\wÀ-ÿ.'-]*)){0,4})/g
  let m: RegExpExecArray | null
  while ((m = re.exec(texto)) !== null && resultados.length < 30) {
    const mandante = m[1].trim()
    const visitante = m[4].trim()
    if (!nomePlausivel(mandante) || !nomePlausivel(visitante)) continue
    resultados.push({
      mandante,
      golsMandante: parseInt(m[2], 10),
      golsVisitante: parseInt(m[3], 10),
      visitante,
    })
  }
  return resultados
}

export function parseMigracaoHtml(
  htmlBruto: string,
  fonte: FonteMigracao,
  caminhoPagina: string,
): RascunhoMigracao {
  const html = semScripts(htmlBruto)
  const nome = extrairNome(htmlBruto)
  const ancoras = extrairAncoras(html)
  const competicoes = extrairCompeticoes(ancoras, fonte, caminhoPagina, nome)
  const clubes = extrairClubes(html, ancoras)

  let resultados = fonte === 'arena17'
    ? extrairResultadosArena17(html)
    : extrairResultadosArenaVirtual(html)
  if (resultados.length === 0) resultados = extrairResultadosGenericos(html)

  // A página repete o mesmo jogo (carrossel mobile + desktop): dedup exata.
  const vistos = new Set<string>()
  resultados = resultados.filter((r) => {
    const chave = `${r.mandante.toLowerCase()}|${r.golsMandante}|${r.golsVisitante}|${r.visitante.toLowerCase()}`
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  }).slice(0, 30)

  // Clube que aparece num placar lido é clube real da página.
  const clubesVistos = new Set(clubes.map((c) => c.toLowerCase()))
  for (const r of resultados) {
    for (const clube of [r.mandante, r.visitante]) {
      if (clubes.length >= 64) break
      if (!clubesVistos.has(clube.toLowerCase())) {
        clubesVistos.add(clube.toLowerCase())
        clubes.push(clube)
      }
    }
  }

  const avisos: string[] = []
  if (!nome) avisos.push('Não encontrei o nome da liga/campeonato no título público desta página.')
  if (competicoes.length === 0) {
    avisos.push('Não encontrei competições no HTML público desta página. Cole o link da página de campeonatos ou envie por importação assistida.')
  }
  if (clubes.length === 0) {
    avisos.push('Não encontrei clubes no HTML público desta página. Os clubes entram pela importação assistida (print/planilha).')
  }
  if (resultados.length === 0) {
    avisos.push('Não encontrei placares recentes no HTML público desta página.')
  }
  if (competicoes.length >= 60) {
    avisos.push('Mostrei até 60 competições desta página; temporadas mais antigas ficam para a conferência do rascunho.')
  }
  if (clubes.length >= 64) {
    avisos.push('Mostrei até 64 clubes desta página; o restante entra na conferência do rascunho.')
  }

  return { nome, competicoes, clubes, resultados, avisos }
}
