// Identidade do clube compartilhada entre a home oficial e as páginas
// específicas do clube (finanças, elenco, estádio, patrocínios...).
// Cores vêm de coresDoClube (CamisaClube); aqui ficam os lemas.

export const LEMAS_CLUBE: Record<string, string> = {
  palmeiras: 'Avanti, Palestra!',
  flamengo: 'Uma vez Flamengo, sempre Flamengo!',
  corinthians: 'Vai, Corinthians!',
  'são paulo': 'Vamos, São Paulo!',
  santos: 'O Peixe é o time da virada!',
  grêmio: 'Imortal Tricolor!',
  internacional: 'Clube do Povo!',
  fortaleza: 'Leão do Pici!',
  fluminense: 'Time de Guerreiros!',
  botafogo: 'Fogão, estrela solitária!',
  vasco: 'O sentimento não para!',
  cruzeiro: 'La Bestia Negra!',
  'atlético-mg': 'Galo forte e vingador!',
  bahia: 'Esquadrão de Aço!',
  bragantino: 'Massa Bruta!',
  mirassol: 'Leão da Alta Araraquarense!',
  'boca jrs': 'La Mitad Más Uno!',
  'river plate': 'El Más Grande!',
}

export const lemaDoClube = (nome?: string | null) =>
  LEMAS_CLUBE[(nome || '').trim().toLowerCase()] || 'Sua casa, sua torcida, sua história.'
