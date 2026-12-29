// Seletor de competições da aba Tabela (Bruno, 2026-12-29): nada de
// parede de chips com todas as ligas do mundo. Competições do clube
// do técnico em destaque primeiro; o resto agrupado por confederação
// e país, com busca e bandeira do país em cada campeonato.

// País (nome em português usado nos dados) -> código ISO 3166-1 alfa-2.
const CODIGO_PAIS: Record<string, string> = {
  'Afeganistão': 'AF', 'África do Sul': 'ZA', 'Albânia': 'AL', 'Alemanha': 'DE',
  'Andorra': 'AD', 'Angola': 'AO', 'Anguilla': 'AI', 'Antígua e Barbuda': 'AG',
  'Arábia Saudita': 'SA', 'Argélia': 'DZ', 'Argentina': 'AR', 'Armênia': 'AM',
  'Aruba': 'AW', 'Austrália': 'AU', 'Áustria': 'AT', 'Azerbaijão': 'AZ',
  'Bahamas': 'BS', 'Bahrein': 'BH', 'Bangladesh': 'BD', 'Barbados': 'BB',
  'Bélgica': 'BE', 'Belize': 'BZ', 'Benim': 'BJ', 'Bermudas': 'BM',
  'Bielorrússia': 'BY', 'Bolívia': 'BO', 'Bonaire': 'BQ', 'Bósnia': 'BA',
  'Botswana': 'BW', 'Brasil': 'BR', 'Brunei': 'BN', 'Bulgária': 'BG',
  'Burkina Faso': 'BF', 'Burundi': 'BI', 'Butão': 'BT', 'Cabo Verde': 'CV',
  'Camarões': 'CM', 'Camboja': 'KH', 'Canadá': 'CA', 'Catar': 'QA',
  'Cazaquistão': 'KZ', 'Chade': 'TD', 'Chile': 'CL', 'China': 'CN',
  'Chipre': 'CY', 'Colômbia': 'CO', 'Comores': 'KM', 'Congo': 'CG',
  'Coreia do Sul': 'KR', 'Costa Rica': 'CR', 'Costa do Marfim': 'CI',
  'Croácia': 'HR', 'Cuba': 'CU', 'Curaçao': 'CW', 'Dinamarca': 'DK',
  'Djibuti': 'DJ', 'Dominica': 'DM', 'Egito': 'EG', 'El Salvador': 'SV',
  'Emirados Árabes Unidos': 'AE', 'Equador': 'EC', 'Eritreia': 'ER',
  'Eslováquia': 'SK', 'Eslovênia': 'SI', 'Espanha': 'ES', 'Essuatíni': 'SZ',
  'Estados Unidos': 'US', 'Estônia': 'EE', 'Etiópia': 'ET', 'Fiji': 'FJ',
  'Filipinas': 'PH', 'Finlândia': 'FI', 'França': 'FR', 'Gabão': 'GA',
  'Gâmbia': 'GM', 'Gana': 'GH', 'Geórgia': 'GE', 'Gibraltar': 'GI', 'Granada': 'GD',
  'Grécia': 'GR', 'Guadalupe': 'GP', 'Guam': 'GU', 'Guatemala': 'GT',
  'Guiana': 'GY', 'Guiana Francesa': 'GF', 'Guiné': 'GN',
  'Guiné Equatorial': 'GQ', 'Guiné-Bissau': 'GW', 'Haiti': 'HT',
  'Holanda': 'NL', 'Honduras': 'HN', 'Hong Kong': 'HK', 'Hungria': 'HU',
  'Ilhas Cayman': 'KY', 'Ilhas Cook': 'CK', 'Ilhas Faroe': 'FO',
  'Ilhas Salomão': 'SB', 'Ilhas Virgens Americanas': 'VI',
  'Ilhas Virgens Britânicas': 'VG', 'Índia': 'IN', 'Indonésia': 'ID',
  'Iraque': 'IQ', 'Irlanda': 'IE', 'Irã': 'IR', 'Islândia': 'IS',
  'Israel': 'IL', 'Itália': 'IT', 'Jamaica': 'JM', 'Japão': 'JP',
  'Jordânia': 'JO', 'Kiribati': 'KI', 'Kosovo': 'XK', 'Kuwait': 'KW',
  'Laos': 'LA', 'Lesoto': 'LS', 'Letônia': 'LV', 'Líbano': 'LB',
  'Libéria': 'LR', 'Líbia': 'LY', 'Liechtenstein': 'LI', 'Lituânia': 'LT',
  'Luxemburgo': 'LU', 'Macau': 'MO', 'Macedônia do Norte': 'MK',
  'Madagascar': 'MG', 'Malawi': 'MW', 'Maldivas': 'MV', 'Mali': 'ML',
  'Malta': 'MT', 'Malásia': 'MY', 'Marrocos': 'MA', 'Martinica': 'MQ',
  'Maurício': 'MU', 'Mauritânia': 'MR', 'México': 'MX', 'Mianmar': 'MM',
  'Moçambique': 'MZ', 'Moldávia': 'MD', 'Mônaco': 'MC', 'Mongólia': 'MN',
  'Montenegro': 'ME', 'Montserrat': 'MS', 'Namíbia': 'NA', 'Nepal': 'NP',
  'Nicarágua': 'NI', 'Níger': 'NE', 'Nigéria': 'NG', 'Noruega': 'NO',
  'Nova Caledônia': 'NC', 'Nova Zelândia': 'NZ', 'Omã': 'OM',
  'País de Gales': 'GB-WLS', 'Palestina': 'PS', 'Panamá': 'PA',
  'Papua-Nova Guiné': 'PG', 'Paquistão': 'PK', 'Paraguai': 'PY',
  'Peru': 'PE', 'Polônia': 'PL', 'Porto Rico': 'PR', 'Portugal': 'PT',
  'Quênia': 'KE', 'Quirguistão': 'KG', 'RD Congo': 'CD',
  'República Centro-Africana': 'CF', 'República Dominicana': 'DO',
  'República Tcheca': 'CZ', 'Romênia': 'RO', 'Ruanda': 'RW', 'Rússia': 'RU',
  'Samoa': 'WS', 'Samoa Americana': 'AS', 'San Marino': 'SM',
  'Santa Lúcia': 'LC', 'São Cristóvão e Nevis': 'KN',
  'São Tomé e Príncipe': 'ST', 'São Vicente e Granadinas': 'VC',
  'Seicheles': 'SC', 'Senegal': 'SN', 'Serra Leoa': 'SL', 'Sérvia': 'RS',
  'Singapura': 'SG', 'Sint Maarten': 'SX', 'Síria': 'SY', 'Somália': 'SO',
  'Sri Lanka': 'LK', 'Sudão': 'SD', 'Sudão do Sul': 'SS', 'Suécia': 'SE',
  'Suíça': 'CH', 'Suriname': 'SR', 'Tailândia': 'TH', 'Taipé Chinês': 'TW',
  'Taiti (Polinésia Francesa)': 'PF', 'Tajiquistão': 'TJ', 'Tanzânia': 'TZ',
  'Timor-Leste': 'TL', 'Togo': 'TG', 'Tonga': 'TO',
  'Trinidad e Tobago': 'TT', 'Tunísia': 'TN', 'Turcomenistão': 'TM',
  'Turks e Caicos': 'TC', 'Turquia': 'TR', 'Tuvalu': 'TV', 'Ucrânia': 'UA',
  'Uganda': 'UG', 'Uruguai': 'UY', 'Uzbequistão': 'UZ', 'Vanuatu': 'VU',
  'Venezuela': 'VE', 'Vietnã': 'VN', 'Zâmbia': 'ZM', 'Zimbábue': 'ZW',
}

// Nações do Reino Unido têm bandeira própria (sequência de tags).
const BANDEIRA_ESPECIAL: Record<string, string> = {
  'Inglaterra': '\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}',
  'Escócia': '\u{1F3F4}\u{E0067}\u{E0062}\u{E0073}\u{E0063}\u{E0074}\u{E007F}',
  'País de Gales': '\u{1F3F4}\u{E0067}\u{E0062}\u{E0077}\u{E006C}\u{E0073}\u{E007F}',
  'Irlanda do Norte': '🇬🇧',
  'Estados Unidos/Canadá': '🇺🇸🇨🇦',
  // Competições continentais/mundiais: região no lugar do país.
  'América do Sul': '🌎', 'Europa': '🇪🇺', 'Ásia': '🌏', 'África': '🌍',
  'América do Norte e Central': '🌎', 'Oceania': '🌏', 'Mundo': '🌍',
}

/** Bandeira (emoji) do país; 🌍 quando o país não está mapeado. */
export function bandeiraDoPais(pais?: string | null): string {
  if (!pais) return '🌍'
  if (BANDEIRA_ESPECIAL[pais]) return BANDEIRA_ESPECIAL[pais]
  const codigo = CODIGO_PAIS[pais]
  if (!codigo || codigo.length !== 2) return '🌍'
  return [...codigo].map((letra) =>
    String.fromCodePoint(0x1f1e6 + letra.charCodeAt(0) - 65)).join('')
}

export function normalizarBusca(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export type OpcaoCompeticao = {
  /** Valor do filtro: 'liga', 'liga:<nome da liga>' ou nome da competição. */
  valor: string
  rotulo: string
  pais?: string
  confederacao: string
  /** Bandeira/ícone exibido antes do nome. */
  icone: string
}

export const ORDEM_CONFEDERACOES = [
  'CONMEBOL', 'UEFA', 'AFC', 'CAF', 'Concacaf', 'OFC', 'FIFA', 'Outras',
]

export type GrupoCompeticoes = {
  confederacao: string
  paises: { pais: string; bandeira: string; opcoes: OpcaoCompeticao[] }[]
}

/**
 * Filtra por confederação, país e busca (sem acento, no nome da
 * competição e no país) e agrupa confederação -> país -> competições.
 * Dentro do país, ordem alfabética; países em ordem alfabética.
 */
export function agruparCompeticoes(
  opcoes: OpcaoCompeticao[],
  filtro: { busca?: string; confederacao?: string; pais?: string } = {}
): GrupoCompeticoes[] {
  const busca = normalizarBusca(filtro.busca || '')
  const filtradas = opcoes.filter((o) => {
    if (filtro.confederacao && filtro.confederacao !== 'Todas' &&
        o.confederacao !== filtro.confederacao) return false
    if (filtro.pais && o.pais !== filtro.pais) return false
    if (busca && !normalizarBusca(`${o.rotulo} ${o.pais || ''} ${o.confederacao}`)
      .includes(busca)) return false
    return true
  })
  const porConfed = new Map<string, Map<string, OpcaoCompeticao[]>>()
  for (const o of filtradas) {
    const pais = o.pais || o.confederacao
    if (!porConfed.has(o.confederacao)) porConfed.set(o.confederacao, new Map())
    const porPais = porConfed.get(o.confederacao)!
    porPais.set(pais, [...(porPais.get(pais) || []), o])
  }
  return ORDEM_CONFEDERACOES
    .filter((confed) => porConfed.has(confed))
    .map((confederacao) => ({
      confederacao,
      paises: [...porConfed.get(confederacao)!.entries()]
        .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
        .map(([pais, ops]) => ({
          pais,
          bandeira: bandeiraDoPais(pais),
          opcoes: [...ops].sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR')),
        })),
    }))
}

/** Países presentes nas opções (pra o filtro por país), com bandeira. */
export function paisesDasCompeticoes(
  opcoes: OpcaoCompeticao[], confederacao?: string
): { pais: string; bandeira: string }[] {
  const paises = new Set<string>()
  for (const o of opcoes) {
    if (!o.pais) continue
    if (confederacao && confederacao !== 'Todas' && o.confederacao !== confederacao) continue
    paises.add(o.pais)
  }
  return [...paises]
    .sort((a, b) => a.localeCompare(b, 'pt-BR'))
    .map((pais) => ({ pais, bandeira: bandeiraDoPais(pais) }))
}
