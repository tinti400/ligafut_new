// Testes do som de gol/apitos com mocks do Chrome Android:
// AudioContext nasce suspenso, só roda depois do desbloqueio num
// gesto; sem desbloqueio o gol cai pro <audio> fallback.
// Roda com: node scripts/teste-manager-som-gol.mjs
import assert from 'node:assert'
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'

const dir = mkdtempSync(join(tmpdir(), 'som-gol-'))
const src = readFileSync(new URL('../src/utils/managerSomGol.ts', import.meta.url), 'utf8')
const { outputText } = ts.transpileModule(src, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
})
writeFileSync(join(dir, 'managerSomGol.mjs'), outputText)

// ---- Mocks do navegador ----
const registro = {
  contextos: [], falas: [], audios: [], ouvintes: {},
}
class AudioContextMock {
  constructor() {
    this.state = 'suspended' // Chrome Android sem gesto
    this.currentTime = 0
    this.sampleRate = 44100
    this.destination = {}
    this.fontesIniciadas = 0
    this.osciladoresIniciados = 0
    registro.contextos.push(this)
  }
  async resume() { this.state = 'running' }
  createBuffer(_canais, tamanho) {
    return { getChannelData: () => new Float32Array(tamanho) }
  }
  createBufferSource() {
    const ctx = this
    return { buffer: null, connect: (d) => d, start() { ctx.fontesIniciadas++ } }
  }
  createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect: (d) => d } }
  createGain() {
    return {
      gain: {
        value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {},
      },
      connect: (d) => d,
    }
  }
  createOscillator() {
    const ctx = this
    return {
      type: '', frequency: { value: 0 }, connect: (d) => d,
      start() { ctx.osciladoresIniciados++ }, stop() {},
    }
  }
}
class AudioMock {
  constructor() {
    this.paused = true; this.muted = false; this.volume = 1; this.src = ''
    this.tocou = 0
    registro.audios.push(this)
  }
  async play() { this.paused = false; this.tocou++ }
  pause() { this.paused = true }
}
class UtteranceMock {
  constructor(texto) { this.texto = texto }
}
const storage = new Map()
globalThis.window = {
  AudioContext: AudioContextMock,
  speechSynthesis: {
    getVoices: () => [{ lang: 'pt-BR', name: 'Voz BR' }],
    speak: (fala) => registro.falas.push(fala),
    cancel() {}, resume() {},
  },
  setTimeout,
  addEventListener: (evento, fn) => { registro.ouvintes[evento] = fn },
  removeEventListener: (evento) => { delete registro.ouvintes[evento] },
}
globalThis.localStorage = {
  getItem: (k) => storage.get(k) ?? null,
  setItem: (k, v) => storage.set(k, v),
}
globalThis.Audio = AudioMock
globalThis.SpeechSynthesisUtterance = UtteranceMock

const som = await import(pathToFileURL(join(dir, 'managerSomGol.mjs')).href)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms))

let ok = 0
const t = async (nome, fn) => { await fn(); ok++; console.log(`ok - ${nome}`) }

await t('texto do narrador por tipo', () => {
  assert.match(som.textoGol('meu', 'Palmeiras'), /GOOOOL.*Palmeiras/)
  assert.match(som.textoGol('online', 'Grêmio'), /Gol do Grêmio/)
  assert.match(som.textoGol('rival', 'Capivariano'), /que fase/)
})

await t('padrões de apito: inicial 1, intervalo 2, 2º tempo 1, final 3', () => {
  assert.equal(som.padraoApito('inicial').length, 1)
  assert.equal(som.padraoApito('intervalo').length, 2)
  assert.equal(som.padraoApito('segundo_tempo').length, 1)
  assert.equal(som.padraoApito('final').length, 3)
})

await t('desbloqueio no gesto cria e libera o AudioContext suspenso', () => {
  som.desbloquearSomGol()
  assert.equal(registro.contextos.length, 1)
  assert.equal(registro.contextos[0].state, 'running')
  assert.ok(registro.contextos[0].fontesIniciadas >= 1, 'buffer silencioso tocado no gesto')
})

await t('desbloqueio apresenta a voz (aquecimento mudo) uma vez', () => {
  const aquecimentos = registro.falas.filter((f) => f.volume === 0)
  assert.equal(aquecimentos.length, 1)
  som.desbloquearSomGol()
  assert.equal(registro.falas.filter((f) => f.volume === 0).length, 1)
})

await t('gol depois do desbloqueio fala e sintetiza torcida+apito', async () => {
  const antes = registro.falas.length
  som.tocarSomGol('meu', 'Palmeiras', false)
  await esperar(20)
  const fala = registro.falas[registro.falas.length - 1]
  assert.ok(registro.falas.length > antes)
  assert.match(fala.texto, /GOOOL do Palmeiras/)
  assert.equal(fala.lang, 'pt-BR')
  assert.equal(fala.voice?.name, 'Voz BR')
  assert.ok(registro.contextos[0].fontesIniciadas >= 2, 'torcida agendada')
  assert.ok(registro.contextos[0].osciladoresIniciados >= 2, 'apito junto do gol')
})

await t('apitos tocam no contexto liberado', async () => {
  const antes = registro.contextos[0].osciladoresIniciados
  som.tocarApito('final', false)
  await esperar(20)
  // 3 apitadas x (oscilador + tremor)
  assert.equal(registro.contextos[0].osciladoresIniciados - antes, 6)
})

await t('mudo guardado bloqueia gol e apito', async () => {
  som.definirMudo(true)
  assert.equal(som.somEstaMudo(), true)
  const falas = registro.falas.length
  const osc = registro.contextos[0].osciladoresIniciados
  som.tocarSomGol('meu', 'Palmeiras', som.somEstaMudo())
  som.tocarApito('inicial', som.somEstaMudo())
  await esperar(20)
  assert.equal(registro.falas.length, falas)
  assert.equal(registro.contextos[0].osciladoresIniciados, osc)
  som.definirMudo(false)
  assert.equal(som.somEstaMudo(), false)
})

await t('instalar desbloqueio registra toque/clique e limpa', () => {
  const limpar = som.instalarDesbloqueioSomGol()
  for (const evento of ['pointerdown', 'touchstart', 'click', 'keydown']) {
    assert.equal(typeof registro.ouvintes[evento], 'function', evento)
  }
  limpar()
  assert.deepEqual(Object.keys(registro.ouvintes), [])
})

// ---- Fallback: WebAudio continua suspenso (resume recusado) ----
writeFileSync(join(dir, 'managerSomGolFallback.mjs'), outputText)
class AudioContextTravado extends AudioContextMock {
  async resume() { throw new Error('autoplay barrado') }
}
registro.audios.length = 0
registro.falas.length = 0
globalThis.window = { ...globalThis.window, AudioContext: AudioContextTravado }
const somFallback = await import(pathToFileURL(join(dir, 'managerSomGolFallback.mjs')).href)

await t('sem WebAudio, gol e apito caem pro WAV no <audio>', async () => {
  somFallback.tocarSomGol('meu', 'Palmeiras', false)
  await esperar(30)
  const audio = registro.audios[registro.audios.length - 1]
  assert.ok(audio, 'elemento de áudio criado')
  assert.match(audio.src, /^data:audio\/wav;base64,/)
  assert.ok(audio.tocou >= 1, 'fallback tocou')
  assert.match(registro.falas[registro.falas.length - 1].texto, /GOOOL do Palmeiras/)
  somFallback.tocarApito('intervalo', false)
  await esperar(30)
  assert.match(audio.src, /^data:audio\/wav;base64,/)
  assert.ok(audio.tocou >= 2, 'apito fallback tocou')
})

console.log(`\n${ok} testes do som de gol/apitos passando`)
