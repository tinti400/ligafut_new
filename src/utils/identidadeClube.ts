// Identidade do clube compartilhada entre Master Liga e ProLiga Manager:
// cores reais, lema conhecido e escudo já cadastrado na plataforma.
// Sem escudo cadastrado, a tela usa brasão neutro com sigla nas cores do
// clube — nunca um escudo oficial inventado.

export const LEMAS_CLUBE: Record<string, string> = {
  'palmeiras': 'Avanti, Palestra!',
  'flamengo': 'Uma vez Flamengo, sempre Flamengo!',
  'corinthians': 'Vai, Corinthians!',
  'são paulo': 'Vamos, São Paulo!',
  'santos': 'O Peixe é o time da virada!',
  'grêmio': 'Imortal Tricolor!',
  'internacional': 'Clube do Povo!',
  'fortaleza': 'Leão do Pici!',
  'fluminense': 'Time de Guerreiros!',
  'botafogo': 'Fogão, estrela solitária!',
  'vasco': 'O sentimento não para!',
  'cruzeiro': 'La Bestia Negra!',
  'atlético-mg': 'Galo forte e vingador!',
  'bahia': 'Esquadrão de Aço!',
  'bragantino': 'Massa Bruta!',
  'mirassol': 'Leão da Alta Araraquarense!',
  'vitória': 'Leão da Barra!',
  'ceará': 'Vozão!',
  'sport': 'Leão da Ilha!',
  'juventude': 'Papo da Serra!',
  'athletico-pr': 'Furacão!',
  'chapecoense': 'Verdão do Oeste!',
  'coritiba': 'Coxa Branca!',
  'goiás': 'Verdão!',
  'paysandu': 'Papão da Curuzu!',
  'remo': 'Leão Azul!',
  'avaí': 'Leão da Ilha!',
  'guarani': 'Bugre!',
  'ponte preta': 'Macaca!',
  'náutico': 'Timbu!',
  'figueirense': 'Furacão do Estreito!',
  'santa cruz': 'Cobra Coral!',
  'portuguesa': 'Lusa!',
  'bangu': 'Alvirrubro de Moça Bonita!',
  'campinense': 'Raposa!',
  'treze': 'Galo da Borborema!',
  'sampaio corrêa': 'Bolívia Querida!',
  'joinville': 'JEC!',
  'londrina': 'Tubarão!',
  'operário-pr': 'Fantasma!',
  'criciúma': 'Tigre!',
  'cuiabá': 'Dourado!',
  'américa-mg': 'Coelho!',
  'atlético-go': 'Dragão!',
  'vila nova': 'Tigre!',
  'boca jrs': 'La Mitad Más Uno!',
  'river plate': 'El Más Grande!',
}

export const CORES_CLUBE: Record<string, [string, string]> = {
  'flamengo': ['#e30613', '#000000'],
  'palmeiras': ['#006437', '#ffffff'],
  'são paulo': ['#e30613', '#000000'],
  'corinthians': ['#000000', '#ffffff'],
  'atlético-mg': ['#000000', '#ffffff'],
  'grêmio': ['#0093dd', '#000000'],
  'internacional': ['#e30613', '#ffffff'],
  'fluminense': ['#7a1226', '#006437'],
  'botafogo': ['#000000', '#ffffff'],
  'santos': ['#000000', '#ffffff'],
  'bahia': ['#0057a8', '#e30613'],
  'fortaleza': ['#035aa4', '#ee2e24'],
  'vasco': ['#000000', '#ffffff'],
  'cruzeiro': ['#0057a8', '#ffffff'],
  'bragantino': ['#e30613', '#ffffff'],
  'vitória': ['#e30613', '#000000'],
  'juventude': ['#009444', '#ffffff'],
  'ceará': ['#000000', '#ffffff'],
  'sport': ['#e30613', '#000000'],
  'mirassol': ['#ffcc00', '#009444'],
  'américa-mg': ['#009444', '#000000'],
  'athletico-pr': ['#e30613', '#000000'],
  'atlético-go': ['#e30613', '#000000'],
  'avaí': ['#0057a8', '#ffffff'],
  'botafogo-sp': ['#e30613', '#000000'],
  'chapecoense': ['#009444', '#ffffff'],
  'coritiba': ['#009444', '#ffffff'],
  'crb': ['#e30613', '#ffffff'],
  'criciúma': ['#ffcc00', '#000000'],
  'cuiabá': ['#009444', '#ffcc00'],
  'ferroviária': ['#7a1226', '#ffffff'],
  'goiás': ['#009444', '#ffffff'],
  'grêmio novorizontino': ['#ffcc00', '#000000'],
  'operário-pr': ['#000000', '#ffffff'],
  'paysandu': ['#5db9e8', '#ffffff'],
  'remo': ['#003da5', '#ffffff'],
  'vila nova': ['#e30613', '#ffffff'],
  'volta redonda': ['#ffcc00', '#000000'],
  'athletic club': ['#000000', '#ffffff'],
  'amazonas': ['#ffcc00', '#000000'],
  'abc': ['#000000', '#ffffff'],
  'anápolis': ['#e30613', '#ffffff'],
  'botafogo-pb': ['#000000', '#e30613'],
  'brusque': ['#ffcc00', '#e30613'],
  'caxias': ['#7a1226', '#0057a8'],
  'confiança': ['#0057a8', '#ffffff'],
  'csa': ['#0057a8', '#ffffff'],
  'figueirense': ['#000000', '#ffffff'],
  'floresta': ['#009444', '#ffffff'],
  'guarani': ['#009444', '#ffffff'],
  'itabaiana': ['#e30613', '#0057a8'],
  'ituano': ['#e30613', '#000000'],
  'londrina': ['#5db9e8', '#ffffff'],
  'maringá': ['#000000', '#009444'],
  'náutico': ['#e30613', '#ffffff'],
  'ponte preta': ['#000000', '#ffffff'],
  'retrô': ['#0057a8', '#ffcc00'],
  'são bernardo': ['#ffcc00', '#000000'],
  'tombense': ['#e30613', '#ffffff'],
  'ypiranga': ['#ffcc00', '#009444'],
  'água santa': ['#0057a8', '#ffffff'],
  'aparecidense': ['#0057a8', '#ffffff'],
  'asa': ['#000000', '#ffffff'],
  'barra-sc': ['#0057a8', '#ffffff'],
  'brasil de pelotas': ['#e30613', '#000000'],
  'capital-df': ['#0057a8', '#ffffff'],
  'ceilândia': ['#000000', '#ffffff'],
  'central': ['#000000', '#ffffff'],
  'goianésia': ['#0057a8', '#ffffff'],
  'hercílio luz': ['#e30613', '#ffffff'],
  'imperatriz': ['#e30613', '#ffffff'],
  'joinville': ['#000000', '#e30613'],
  'lagarto': ['#009444', '#ffffff'],
  'luverdense': ['#009444', '#ffffff'],
  'manauara': ['#009444', '#000000'],
  'maranhão': ['#0057a8', '#e30613'],
  'mixto': ['#000000', '#ffffff'],
  'monte azul': ['#0057a8', '#ffffff'],
  'parnahyba': ['#0057a8', '#ffffff'],
  'sampaio corrêa': ['#e30613', '#ffcc00'],
  'bangu': ['#e30613', '#ffffff'],
  'boavista': ['#009444', '#ffffff'],
  'campinense': ['#e30613', '#000000'],
  'cianorte': ['#e30613', '#0057a8'],
  'ferroviário': ['#e30613', '#000000'],
  'gama': ['#009444', '#ffffff'],
  'inter de limeira': ['#ffffff', '#000000'],
  'juventus-sp': ['#7a1226', '#ffffff'],
  'madureira': ['#0057a8', '#ffcc00'],
  'moto club': ['#e30613', '#000000'],
  'nacional-am': ['#0057a8', '#ffffff'],
  'pouso alegre': ['#e30613', '#000000'],
  'portuguesa': ['#e30613', '#009444'],
  'rio branco-ac': ['#e30613', '#ffffff'],
  'santa cruz': ['#e30613', '#000000'],
  'são josé-rs': ['#0057a8', '#ffffff'],
  'sergipe': ['#e30613', '#ffffff'],
  'treze': ['#000000', '#ffffff'],
  'uberlândia': ['#009444', '#ffffff'],
  'xv de piracicaba': ['#000000', '#ffffff'],
}

export const ESCUDOS_CLUBE: Record<string, string> = {
  'atlético-mg': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Atletico-MG-escudo-onde-assistir.webp',
  'bahia': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-bahia-4096.png',
  'botafogo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-do-botafogo.png',
  'bragantino': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-red-bull-bragantino-4096.png',
  'corinthians': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-corinthians-4096.png',
  'cruzeiro': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Cruzeiro-PNG-Pic.png',
  'flamengo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-flamengo-1.png',
  'fluminense': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo_fluminense.png',
  'fortaleza': 'https://upload.wikimedia.org/wikipedia/commons/thumb/3/3d/Fortaleza_Esporte_Clube_logo.svg/500px-Fortaleza_Esporte_Clube_logo.svg.png',
  'grêmio': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-gremio-4096.png',
  'internacional': 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Sport_Club_Internacional_logo.svg/500px-Sport_Club_Internacional_logo.svg.png',
  'mirassol': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Mirassol-escudo-onde-assistir.webp',
  'palmeiras': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/escudo-palmeiras.png',
  'santos': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/Santos-FC-Transparent-Background.png',
  'são paulo': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-sao-paulo-4096.png',
  'vasco': 'https://hceqyuvryhtihhbvacyo.supabase.co/storage/v1/object/public/logos/logo-vasco-da-gama-4096.png',
}

// Nomes como vêm nas bases dos jogos (catálogo de torneios) → chave cadastrada.
const APELIDOS_CLUBE: Record<string, string> = {
  'cr flamengo': 'flamengo', 'sc internacional': 'internacional',
  'fluminense fc': 'fluminense', 'grêmio fbpa': 'grêmio',
  'mirassol fc': 'mirassol', 'são paulo f.c.': 'são paulo',
  'ec bahia': 'bahia', 'santos fc': 'santos',
  'cr vasco da gama': 'vasco', 'vasco da gama': 'vasco',
  'ec vitória': 'vitória', 'red bull bragantino': 'bragantino',
  'botafogo fr': 'botafogo', 'coritiba fbc': 'coritiba',
  'chapecoense af': 'chapecoense', 'athletico paranaense': 'athletico-pr',
  'atlético mineiro': 'atlético-mg', 'américa mineiro': 'américa-mg',
  'atlético goianiense': 'atlético-go', 'operário ferroviário': 'operário-pr',
}

const chave = (nome?: string | null) => {
  const bruto = (nome || '').trim().toLowerCase()
  if (CORES_CLUBE[bruto] || ESCUDOS_CLUBE[bruto] || LEMAS_CLUBE[bruto]) return bruto
  if (APELIDOS_CLUBE[bruto]) return APELIDOS_CLUBE[bruto]
  // Remove siglas societárias comuns (FC, EC, SC, CR, FR, AF, FBC, FBPA).
  const limpo = bruto.replace(/\b(fc|ec|sc|cr|fr|af|fbc|fbpa|f\.c\.)\b\.?/g, ' ')
    .replace(/\s+/g, ' ').trim()
  return APELIDOS_CLUBE[limpo] || limpo
}

export const lemaDoClube = (nome?: string | null) =>
  LEMAS_CLUBE[chave(nome)] || 'Sua casa, sua torcida, sua história.'

export function siglaDoClube(nome?: string | null): string {
  const palavras = (nome || 'Clube').replace(/[-/]/g, ' ').split(/\s+/).filter(Boolean)
  if (palavras.length === 1) return palavras[0].slice(0, 3).toUpperCase()
  return palavras.map((p) => p[0]).join('').slice(0, 3).toUpperCase()
}

export type IdentidadeClube = {
  primaria: string
  secundaria: string
  lema: string
  escudo: string | null
  sigla: string
  temTema: boolean
}

export function identidadeDoClube(nome?: string | null): IdentidadeClube {
  const cores = CORES_CLUBE[chave(nome)]
  return {
    primaria: cores?.[0] || '#065f46',
    secundaria: cores?.[1] || '#facc15',
    lema: lemaDoClube(nome),
    escudo: ESCUDOS_CLUBE[chave(nome)] || null,
    sigla: siglaDoClube(chave(nome)),
    temTema: !!cores,
  }
}
