// ProLiga Manager — som de gol e apitos gerados no cliente
// (Bruno, 2026-12-29): narrador gritando gol pro time do técnico e
// pra outro técnico online; gol do rival com grito de zoeira; apito
// inicial, fim do 1º tempo, começo do 2º tempo e apito final.
// Sem arquivo de áudio: voz do navegador (pt-BR) + torcida/apito
// sintetizados. Botão de mudo na tela; preferência guardada.
//
// Por que não saía som no celular (correção 2026-12-29): o gol
// acontece dentro de um setInterval, longe de qualquer toque. O
// Chrome Android nasce com o AudioContext suspenso e só libera
// áudio depois de um gesto do usuário — criar o contexto na hora
// do gol e chamar resume() sem esperar fazia os nós serem
// agendados num relógio parado, e a voz (speechSynthesis) também
// não tinha sido "apresentada" num gesto. Correção: desbloquear
// no clique do START e no primeiro toque em qualquer tela ao
// vivo (desbloquearSomGol / instalarDesbloqueioSomGol), esperar o
// resume() antes de agendar o som, e cair pra um WAV gerado na
// hora tocado num <audio> já liberado no gesto se o WebAudio
// continuar suspenso.

export type TipoSomGol = 'meu' | 'online' | 'rival'
export type TipoApito = 'inicial' | 'intervalo' | 'segundo_tempo' | 'final'

const CHAVE_MUDO = 'proliga-manager-mudo'

export function somEstaMudo(): boolean {
  try { return localStorage.getItem(CHAVE_MUDO) === '1' } catch { return false }
}

export function definirMudo(mudo: boolean) {
  try { localStorage.setItem(CHAVE_MUDO, mudo ? '1' : '0') } catch { /* sem storage */ }
  if (mudo) {
    try { window.speechSynthesis?.cancel() } catch { /* ignore */ }
    try { audioFallback?.pause() } catch { /* ignore */ }
  }
}

/** Texto do narrador por tipo de gol (puro, testável). */
export function textoGol(tipo: TipoSomGol, nomeClube: string): string {
  if (tipo === 'meu') return `GOOOOL! GOOOL do ${nomeClube}! É gol!`
  if (tipo === 'online') return `Gol! Gol do ${nomeClube}!`
  return `Ih, gol do ${nomeClube}... que fase, hein!`
}

/** Padrão de apitadas por momento do jogo (puro, testável). */
export function padraoApito(tipo: TipoApito): { inicio: number; duracao: number }[] {
  switch (tipo) {
    case 'inicial': return [{ inicio: 0, duracao: 0.55 }]
    case 'intervalo': return [
      { inicio: 0, duracao: 0.35 }, { inicio: 0.5, duracao: 0.7 },
    ]
    case 'segundo_tempo': return [{ inicio: 0, duracao: 0.55 }]
    case 'final': return [
      { inicio: 0, duracao: 0.3 }, { inicio: 0.45, duracao: 0.3 },
      { inicio: 0.9, duracao: 1.0 },
    ]
  }
}

// ----------------------------------------------------------------
// Desbloqueio: precisa rodar dentro de um gesto (toque/clique).
// ----------------------------------------------------------------

let contexto: AudioContext | null = null
let vozApresentada = false
let audioFallback: HTMLAudioElement | null = null
const urlsFallback = new Map<string, string>()

function obterContexto(): AudioContext | null {
  try {
    if (contexto) return contexto
    const Ctx = window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return null
    contexto = new Ctx()
    return contexto
  } catch { return null }
}

/**
 * Libera o áudio do navegador. Chamar SINCRONAMENTE num gesto do
 * usuário (clique do START, primeiro toque na tela ao vivo, ligar
 * o som no botão). Idempotente e barato depois da primeira vez.
 */
export function desbloquearSomGol() {
  if (typeof window === 'undefined') return
  try {
    const ctx = obterContexto()
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume().catch(() => { /* tenta no gol */ })
      // Buffer silencioso tocado no gesto: é o que o Chrome Android
      // reconhece como "usuário liberou o áudio desta página".
      const fonte = ctx.createBufferSource()
      fonte.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
      fonte.connect(ctx.destination)
      fonte.start(0)
    }
  } catch { /* sem WebAudio: fallback <audio> abaixo */ }
  try {
    // Apresenta a voz num gesto: sem isso o Chrome Android pode
    // engolir o primeiro speak() vindo de um timer (o gol).
    const synth = window.speechSynthesis
    if (synth) {
      synth.getVoices()
      if (!vozApresentada) {
        vozApresentada = true
        const aquecimento = new SpeechSynthesisUtterance('gol')
        aquecimento.lang = 'pt-BR'
        aquecimento.volume = 0
        synth.speak(aquecimento)
      }
      synth.resume()
    }
  } catch { /* sem voz: torcida/apito seguem */ }
  try {
    // Libera o <audio> do fallback no mesmo gesto (play mudo e
    // pausa), pra ele poder tocar depois sem novo toque.
    if (!audioFallback) {
      audioFallback = new Audio()
      audioFallback.preload = 'auto'
    }
    if (audioFallback.paused && !audioFallback.src) {
      audioFallback.muted = true
      audioFallback.src = wavSilencioso()
      void audioFallback.play()
        .then(() => {
          audioFallback?.pause()
          if (audioFallback) audioFallback.muted = false
        })
        .catch(() => { if (audioFallback) audioFallback.muted = false })
    }
  } catch { /* fallback indisponível */ }
}

/**
 * Instala o desbloqueio no primeiro toque/clique/tecla da tela.
 * Devolve a função de limpeza pro useEffect.
 */
export function instalarDesbloqueioSomGol(): () => void {
  if (typeof window === 'undefined') return () => { /* nada */ }
  const liberar = () => desbloquearSomGol()
  const eventos = ['pointerdown', 'touchstart', 'click', 'keydown'] as const
  for (const evento of eventos) {
    window.addEventListener(evento, liberar, { capture: true, passive: true })
  }
  return () => {
    for (const evento of eventos) {
      window.removeEventListener(evento, liberar, { capture: true })
    }
  }
}

/** Espera o contexto rodar (com teto) antes de agendar qualquer nó. */
async function contextoRodando(): Promise<AudioContext | null> {
  const ctx = obterContexto()
  if (!ctx) return null
  if (ctx.state === 'running') return ctx
  try {
    await Promise.race([
      ctx.resume(),
      new Promise((resolve) => setTimeout(resolve, 350)),
    ])
  } catch { /* segue pro fallback */ }
  return (ctx.state as AudioContextState) === 'running' ? ctx : null
}

// ----------------------------------------------------------------
// Síntese WebAudio: torcida (ruído filtrado) e apito (trinado).
// ----------------------------------------------------------------

function torcida(ctx: AudioContext, tipo: TipoSomGol, quando: number) {
  const duracao = tipo === 'rival' ? 1.2 : 2.2
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duracao), ctx.sampleRate)
  const dados = buffer.getChannelData(0)
  let ultimo = 0
  for (let i = 0; i < dados.length; i++) {
    // Ruído suavizado soa mais como torcida e menos como chiado.
    ultimo = ultimo * 0.72 + (Math.random() * 2 - 1) * 0.28
    dados[i] = ultimo * 1.6
  }
  const fonte = ctx.createBufferSource()
  fonte.buffer = buffer
  const filtro = ctx.createBiquadFilter()
  filtro.type = 'bandpass'
  filtro.frequency.value = tipo === 'rival' ? 500 : 900
  filtro.Q.value = 0.6
  const ganho = ctx.createGain()
  ganho.gain.setValueAtTime(0.0001, quando)
  ganho.gain.exponentialRampToValueAtTime(tipo === 'rival' ? 0.22 : 0.55, quando + 0.15)
  ganho.gain.exponentialRampToValueAtTime(0.0001, quando + duracao)
  fonte.connect(filtro).connect(ganho).connect(ctx.destination)
  fonte.start(quando)
}

function apitada(ctx: AudioContext, quando: number, duracao: number, volume = 0.16) {
  const osc = ctx.createOscillator()
  osc.type = 'square'
  osc.frequency.value = 2350
  // Trinado do apito de árbitro: amplitude tremendo ~28x/s.
  const tremor = ctx.createOscillator()
  tremor.type = 'sine'
  tremor.frequency.value = 28
  const profundidade = ctx.createGain()
  profundidade.gain.value = volume * 0.55
  const ganho = ctx.createGain()
  ganho.gain.setValueAtTime(0.0001, quando)
  ganho.gain.exponentialRampToValueAtTime(volume, quando + 0.03)
  ganho.gain.setValueAtTime(volume, quando + Math.max(0.04, duracao - 0.05))
  ganho.gain.exponentialRampToValueAtTime(0.0001, quando + duracao)
  tremor.connect(profundidade).connect(ganho.gain)
  osc.connect(ganho).connect(ctx.destination)
  osc.start(quando)
  tremor.start(quando)
  osc.stop(quando + duracao + 0.05)
  tremor.stop(quando + duracao + 0.05)
}

function gritar(texto: string, tom: number, ritmo: number) {
  try {
    const synth = window.speechSynthesis
    if (!synth) return
    // Chrome Android às vezes deixa a fila pausada/travada; cancela
    // o que ficou e retoma antes de falar o gol de agora.
    synth.cancel()
    synth.resume()
    const fala = new SpeechSynthesisUtterance(texto)
    fala.lang = 'pt-BR'
    fala.pitch = tom
    fala.rate = ritmo
    fala.volume = 1
    const vozes = synth.getVoices()
    const voz = vozes.find((v) => v.lang?.toLowerCase().replace('_', '-') === 'pt-br') ||
      vozes.find((v) => v.lang?.toLowerCase().startsWith('pt'))
    if (voz) fala.voice = voz
    synth.speak(fala)
    // Bug conhecido do Chrome: fala longa pausa sozinha; retoma.
    window.setTimeout(() => { try { synth.resume() } catch { /* ignore */ } }, 250)
  } catch { /* sem voz: só a torcida sintetizada */ }
}

// ----------------------------------------------------------------
// Fallback <audio>: WAV gerado na hora (torcida + apito) num
// elemento já liberado no gesto, pro caso de o WebAudio continuar
// suspenso no aparelho.
// ----------------------------------------------------------------

function wavDataUri(amostras: Float32Array, taxa: number): string {
  const bytes = 44 + amostras.length * 2
  const buffer = new ArrayBuffer(bytes)
  const vista = new DataView(buffer)
  const texto = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i++) vista.setUint8(pos + i, s.charCodeAt(i))
  }
  texto(0, 'RIFF'); vista.setUint32(4, bytes - 8, true); texto(8, 'WAVE')
  texto(12, 'fmt '); vista.setUint32(16, 16, true); vista.setUint16(20, 1, true)
  vista.setUint16(22, 1, true); vista.setUint32(24, taxa, true)
  vista.setUint32(28, taxa * 2, true); vista.setUint16(32, 2, true)
  vista.setUint16(34, 16, true); texto(36, 'data')
  vista.setUint32(40, amostras.length * 2, true)
  for (let i = 0; i < amostras.length; i++) {
    const v = Math.max(-1, Math.min(1, amostras[i]))
    vista.setInt16(44 + i * 2, v * 32767, true)
  }
  let binario = ''
  const u8 = new Uint8Array(buffer)
  for (let i = 0; i < u8.length; i += 8192) {
    binario += String.fromCharCode(...u8.subarray(i, i + 8192))
  }
  return `data:audio/wav;base64,${btoa(binario)}`
}

function wavSilencioso(): string {
  return wavDataUri(new Float32Array(2205), 22050)
}

function urlFallback(chave: string, gerar: () => string): string {
  let url = urlsFallback.get(chave)
  if (!url) { url = gerar(); urlsFallback.set(chave, url) }
  return url
}

function tocarFallback(url: string) {
  try {
    if (!audioFallback) audioFallback = new Audio()
    audioFallback.muted = false
    audioFallback.volume = 1
    audioFallback.src = url
    void audioFallback.play().catch(() => { /* autoplay barrado */ })
  } catch { /* sem fallback */ }
}

function wavGol(tipo: TipoSomGol): string {
  const taxa = 22050
  const duracao = tipo === 'rival' ? 1.3 : 2.3
  const amostras = new Float32Array(Math.floor(taxa * duracao))
  let ultimo = 0
  for (let i = 0; i < amostras.length; i++) {
    const t = i / taxa
    ultimo = ultimo * 0.72 + (Math.random() * 2 - 1) * 0.28
    const envelope = Math.min(1, t / 0.15) * Math.max(0, 1 - t / duracao)
    let v = ultimo * envelope * (tipo === 'rival' ? 0.5 : 0.95)
    if (t < 0.28) { // apitadinha junto
      v += Math.sign(Math.sin(2 * Math.PI * 2350 * t)) *
        (0.16 + 0.1 * Math.sin(2 * Math.PI * 28 * t)) * (1 - t / 0.28)
    }
    amostras[i] = v
  }
  return wavDataUri(amostras, taxa)
}

function wavApito(tipo: TipoApito): string {
  const taxa = 22050
  const padrao = padraoApito(tipo)
  const duracao = Math.max(...padrao.map((p) => p.inicio + p.duracao)) + 0.1
  const amostras = new Float32Array(Math.floor(taxa * duracao))
  for (const { inicio, duracao: dur } of padrao) {
    const comeco = Math.floor(inicio * taxa)
    const fim = Math.min(amostras.length, Math.floor((inicio + dur) * taxa))
    for (let i = comeco; i < fim; i++) {
      const t = i / taxa
      const dentro = t - inicio
      const envelope = Math.min(1, dentro / 0.03, Math.max(0, (dur - dentro) / 0.05))
      amostras[i] += Math.sign(Math.sin(2 * Math.PI * 2350 * t)) *
        (0.22 + 0.13 * Math.sin(2 * Math.PI * 28 * t)) * envelope
    }
  }
  return wavDataUri(amostras, taxa)
}

// ----------------------------------------------------------------
// API pública
// ----------------------------------------------------------------

/** Toca a comemoração sonora do gol conforme de quem foi. */
export function tocarSomGol(tipo: TipoSomGol, nomeClube: string, mudo: boolean) {
  if (mudo || typeof window === 'undefined') return
  const tom = tipo === 'meu' ? 1.6 : tipo === 'online' ? 1.3 : 0.8
  const ritmo = tipo === 'meu' ? 0.95 : tipo === 'online' ? 1.05 : 1.1
  gritar(textoGol(tipo, nomeClube), tom, ritmo)
  void (async () => {
    const ctx = await contextoRodando()
    if (ctx) {
      const agora = ctx.currentTime + 0.02
      torcida(ctx, tipo, agora)
      apitada(ctx, agora, 0.28, 0.07)
    } else {
      tocarFallback(urlFallback(`gol-${tipo}`, () => wavGol(tipo)))
    }
  })().catch(() => { /* comemoração visual segue */ })
}

/** Apito do árbitro: inicial, intervalo, 2º tempo ou final. */
export function tocarApito(tipo: TipoApito, mudo: boolean) {
  if (mudo || typeof window === 'undefined') return
  void (async () => {
    const ctx = await contextoRodando()
    if (ctx) {
      const agora = ctx.currentTime + 0.02
      for (const { inicio, duracao } of padraoApito(tipo)) {
        apitada(ctx, agora + inicio, duracao)
      }
    } else {
      tocarFallback(urlFallback(`apito-${tipo}`, () => wavApito(tipo)))
    }
  })().catch(() => { /* sem apito: jogo segue */ })
}

/**
 * Teste audível ao ligar o som no botão: desbloqueia no gesto e
 * apita curto, pra pessoa confirmar na hora que o som voltou.
 */
export function tocarTesteSomGol() {
  if (typeof window === 'undefined') return
  desbloquearSomGol()
  tocarApito('inicial', false)
}
