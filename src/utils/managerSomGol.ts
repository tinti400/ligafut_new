// ProLiga Manager — som de gol gerado no cliente (Bruno, 2026-12-29):
// narrador gritando gol pro time do técnico e pra outro técnico
// online; gol do rival com grito de zoeira. Sem arquivo de áudio:
// voz do navegador (pt-BR) + apito/torcida sintetizados. Botão de
// mudo na tela; preferência guardada no aparelho.

export type TipoSomGol = 'meu' | 'online' | 'rival'

const CHAVE_MUDO = 'proliga-manager-mudo'

export function somEstaMudo(): boolean {
  try { return localStorage.getItem(CHAVE_MUDO) === '1' } catch { return false }
}

export function definirMudo(mudo: boolean) {
  try { localStorage.setItem(CHAVE_MUDO, mudo ? '1' : '0') } catch { /* sem storage */ }
  if (mudo) {
    try { window.speechSynthesis?.cancel() } catch { /* ignore */ }
  }
}

let contexto: AudioContext | null = null

function apitoETorcida(tipo: TipoSomGol) {
  try {
    const Ctx = window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    contexto = contexto || new Ctx()
    if (contexto.state === 'suspended') void contexto.resume()
    const agora = contexto.currentTime
    // Torcida: ruído filtrado subindo e descendo.
    const duracao = tipo === 'rival' ? 1.2 : 2.2
    const buffer = contexto.createBuffer(1, contexto.sampleRate * duracao, contexto.sampleRate)
    const dados = buffer.getChannelData(0)
    for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * 0.5
    const fonte = contexto.createBufferSource()
    fonte.buffer = buffer
    const filtro = contexto.createBiquadFilter()
    filtro.type = 'bandpass'
    filtro.frequency.value = tipo === 'rival' ? 500 : 900
    const ganho = contexto.createGain()
    ganho.gain.setValueAtTime(0.0001, agora)
    ganho.gain.exponentialRampToValueAtTime(tipo === 'rival' ? 0.12 : 0.3, agora + 0.15)
    ganho.gain.exponentialRampToValueAtTime(0.0001, agora + duracao)
    fonte.connect(filtro).connect(ganho).connect(contexto.destination)
    fonte.start()
    // Apito curto no começo.
    const osc = contexto.createOscillator()
    osc.type = 'square'
    osc.frequency.value = 2200
    const ganhoApito = contexto.createGain()
    ganhoApito.gain.setValueAtTime(0.05, agora)
    ganhoApito.gain.exponentialRampToValueAtTime(0.0001, agora + 0.25)
    osc.connect(ganhoApito).connect(contexto.destination)
    osc.start()
    osc.stop(agora + 0.3)
  } catch { /* áudio bloqueado pelo navegador: comemoração visual segue */ }
}

function gritar(texto: string, tom: number, ritmo: number) {
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    const fala = new SpeechSynthesisUtterance(texto)
    fala.lang = 'pt-BR'
    fala.pitch = tom
    fala.rate = ritmo
    fala.volume = 1
    const voz = synth.getVoices().find((v) => v.lang?.toLowerCase().startsWith('pt'))
    if (voz) fala.voice = voz
    synth.speak(fala)
  } catch { /* sem voz: só a torcida sintetizada */ }
}

/** Toca a comemoração sonora do gol conforme de quem foi. */
export function tocarSomGol(tipo: TipoSomGol, nomeClube: string, mudo: boolean) {
  if (mudo || typeof window === 'undefined') return
  apitoETorcida(tipo)
  if (tipo === 'meu') gritar(`GOOOOL! GOOOL do ${nomeClube}! É gol!`, 1.6, 0.95)
  else if (tipo === 'online') gritar(`Gol! Gol do ${nomeClube}!`, 1.3, 1.05)
  else gritar(`Ih, gol do ${nomeClube}... que fase, hein!`, 0.8, 1.1)
}
