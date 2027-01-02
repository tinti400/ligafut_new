// Arte compartilhável do Jornal da Rodada (1080x1350, formato feed/status).
// Gerada 100% no cliente com canvas — sem dependência nova, sem rota de
// imagem e sem buscar logo de clube externo (CORS quebraria o canvas):
// cada clube entra com badge de iniciais nas cores da casa. Só recebe dado
// real já carregado da liga do usuário; quem chama decide o escopo.
export type JogoArte = {
  mandante: string
  visitante: string
  golsMandante: number
  golsVisitante: number
}
export type JogadorArte = { nome: string; clube: string; nota: number }
export type LinhaSelecaoArte = { titulo: string; jogadores: JogadorArte[] }
export type DadosArteJornal = {
  numeroRodada: number
  nomeLiga?: string | null
  manchete: string
  jogos: JogoArte[]
  /** null quando a seleção ainda não existe — a arte sai sem a seção */
  selecao: LinhaSelecaoArte[] | null
  host: string
}

const W = 1080
const H = 1350
const OURO = '#f5c542'
const OURO_CLARO = '#ffe9a8'
const NEON = '#4ade80'
const NAVY = '#020617'

function iniciais(nome: string): string {
  const palavras = nome
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(/\s+/)
    .filter((p) => p && !/^(de|do|da|dos|das|e|fc|ec|sc|ac)$/i.test(p))
  const base = palavras.length ? palavras : [nome]
  return base.slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

function truncar(ctx: CanvasRenderingContext2D, texto: string, maxLargura: number): string {
  if (ctx.measureText(texto).width <= maxLargura) return texto
  let t = texto
  while (t.length > 1 && ctx.measureText(t + '…').width > maxLargura) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

function quebrarLinhas(
  ctx: CanvasRenderingContext2D,
  texto: string,
  maxLargura: number,
  maxLinhas: number
): string[] {
  const palavras = texto.split(/\s+/).filter(Boolean)
  const linhas: string[] = []
  let atual = ''
  for (const palavra of palavras) {
    const tentativa = atual ? `${atual} ${palavra}` : palavra
    if (ctx.measureText(tentativa).width <= maxLargura || !atual) {
      atual = tentativa
    } else {
      linhas.push(atual)
      atual = palavra
      if (linhas.length === maxLinhas) break
    }
  }
  if (linhas.length < maxLinhas && atual) linhas.push(atual)
  if (linhas.length === maxLinhas) {
    linhas[maxLinhas - 1] = truncar(ctx, linhas[maxLinhas - 1], maxLargura)
  }
  return linhas
}

function retanguloArredondado(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = setTimeout(() => resolve(null), 2500)
    img.onload = () => { clearTimeout(timer); resolve(img) }
    img.onerror = () => { clearTimeout(timer); resolve(null) }
    img.src = src
  })
}

function badgeClube(
  ctx: CanvasRenderingContext2D,
  nome: string,
  cx: number, cy: number, raio: number,
  dourado: boolean
) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, raio, 0, Math.PI * 2)
  ctx.fillStyle = dourado ? 'rgba(245,197,66,0.16)' : 'rgba(74,222,128,0.14)'
  ctx.fill()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = dourado ? OURO : NEON
  ctx.stroke()
  ctx.fillStyle = dourado ? OURO_CLARO : '#bbf7d0'
  ctx.font = `900 ${Math.round(raio * 0.92)}px Arial, Helvetica, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(iniciais(nome), cx, cy + 1)
  ctx.restore()
}

export async function gerarArteJornalRodada(dados: DadosArteJornal): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas indisponível')

  // Fundo azul-marinho com brilhos dourado/verde neon
  const fundo = ctx.createLinearGradient(0, 0, 0, H)
  fundo.addColorStop(0, '#0a1c33')
  fundo.addColorStop(0.55, NAVY)
  fundo.addColorStop(1, '#04140d')
  ctx.fillStyle = fundo
  ctx.fillRect(0, 0, W, H)

  const brilho = (x: number, y: number, r: number, cor: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, cor)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  brilho(120, 60, 560, 'rgba(245,197,66,0.20)')
  brilho(1010, 1300, 620, 'rgba(34,197,94,0.20)')

  // Moldura
  ctx.strokeStyle = 'rgba(245,197,66,0.45)'
  ctx.lineWidth = 3
  retanguloArredondado(ctx, 26, 26, W - 52, H - 52, 36)
  ctx.stroke()

  const margem = 72
  const larguraUtil = W - margem * 2
  let y = 64

  // Cabeçalho: escudo PL + identificação
  const escudo = await carregarImagem('/escudo-proliga-fc.png')
  const escudoTam = 132
  if (escudo) {
    ctx.save()
    retanguloArredondado(ctx, margem, y, escudoTam, escudoTam, 28)
    ctx.clip()
    // cover: escudo é 1344x1120, recorta o centro
    const escala = Math.max(escudoTam / escudo.width, escudoTam / escudo.height)
    const dw = escudo.width * escala
    const dh = escudo.height * escala
    ctx.drawImage(escudo, margem + (escudoTam - dw) / 2, y + (escudoTam - dh) / 2, dw, dh)
    ctx.restore()
    ctx.strokeStyle = 'rgba(245,197,66,0.55)'
    ctx.lineWidth = 2.5
    retanguloArredondado(ctx, margem, y, escudoTam, escudoTam, 28)
    ctx.stroke()
  }
  const textoX = margem + (escudo ? escudoTam + 34 : 0)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = NEON
  ctx.font = '900 30px Arial, Helvetica, sans-serif'
  const eyebrow = dados.nomeLiga
    ? `PROLIGA FC · ${dados.nomeLiga.toUpperCase()}`
    : 'PROLIGA FC · MASTER LIGA'
  ctx.fillText(truncar(ctx, eyebrow, W - margem - textoX), textoX, y + 44)

  const tituloGrad = ctx.createLinearGradient(textoX, 0, W - margem, 0)
  tituloGrad.addColorStop(0, OURO_CLARO)
  tituloGrad.addColorStop(0.55, OURO)
  tituloGrad.addColorStop(1, NEON)
  ctx.fillStyle = tituloGrad
  const titulo = `JORNAL DA RODADA ${dados.numeroRodada}`
  let fonteTitulo = 72
  ctx.font = `900 ${fonteTitulo}px Arial, Helvetica, sans-serif`
  while (ctx.measureText(titulo).width > W - margem - textoX && fonteTitulo > 40) {
    fonteTitulo -= 4
    ctx.font = `900 ${fonteTitulo}px Arial, Helvetica, sans-serif`
  }
  ctx.fillText(titulo, textoX, y + 118)
  y += escudoTam + 34

  // Manchete
  ctx.fillStyle = '#ffffff'
  ctx.font = '900 44px Arial, Helvetica, sans-serif'
  ctx.textAlign = 'center'
  const linhasManchete = quebrarLinhas(ctx, dados.manchete, larguraUtil, 3)
  for (const linha of linhasManchete) {
    y += 52
    ctx.fillText(linha, W / 2, y)
  }
  y += 32

  const rotuloSecao = (texto: string, cor: string) => {
    ctx.font = '900 30px Arial, Helvetica, sans-serif'
    ctx.fillStyle = cor
    ctx.textAlign = 'left'
    ctx.fillText(texto, margem, y + 30)
    const larguraTexto = ctx.measureText(texto).width
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(margem + larguraTexto + 22, y + 20)
    ctx.lineTo(W - margem, y + 20)
    ctx.stroke()
    y += 56
  }

  // Resultados
  rotuloSecao('RESULTADOS', NEON)
  const temSelecao = !!dados.selecao?.some((l) => l.jogadores.length)
  const fimResultados = temSelecao ? 828 : 1170
  const jogos = dados.jogos
  const duasColunas = jogos.length > 8
  const linhasJogos = duasColunas ? Math.ceil(jogos.length / 2) : jogos.length
  // alturaLinha é o passo entre jogos; o cartão em si tem teto próprio
  const alturaLinha = Math.min(
    temSelecao ? 64 : 150,
    Math.max(40, (fimResultados - y) / Math.max(linhasJogos, 1))
  )
  if (!temSelecao) {
    // Sem seleção, distribui os resultados no espaço e marca o fundo com o
    // escudo bem discreto, pra arte não ficar vazia embaixo.
    if (escudo) {
      ctx.save()
      ctx.globalAlpha = 0.07
      const tam = 560
      ctx.drawImage(escudo, W / 2 - tam / 2, 760, tam, tam * (escudo.height / escudo.width))
      ctx.restore()
    }
    y += Math.min(90, Math.max(0, (fimResultados - y - alturaLinha * linhasJogos) / 2))
  }

  const desenharJogo = (jogo: JogoArte, x: number, topo: number, largura: number, compacto: boolean) => {
    const cy = topo + alturaLinha / 2
    const fonteNome = compacto ? 26 : alturaLinha > 70 ? 40 : 36
    const fontePlacar = compacto ? 32 : alturaLinha > 70 ? 46 : 42
    const raioBadge = compacto ? 17 : 23
    const placarLargura = compacto ? 96 : 132
    const placarAltura = Math.min(compacto ? 42 : 54, alturaLinha - 10)

    const cartaoAltura = Math.min(88, alturaLinha - 6)
    ctx.fillStyle = 'rgba(255,255,255,0.045)'
    retanguloArredondado(ctx, x, cy - cartaoAltura / 2, largura, cartaoAltura, 16)
    ctx.fill()

    const centro = x + largura / 2
    // pílula do placar
    ctx.fillStyle = 'rgba(245,197,66,0.15)'
    retanguloArredondado(ctx, centro - placarLargura / 2, cy - placarAltura / 2, placarLargura, placarAltura, 14)
    ctx.fill()
    ctx.strokeStyle = 'rgba(245,197,66,0.5)'
    ctx.lineWidth = 2
    retanguloArredondado(ctx, centro - placarLargura / 2, cy - placarAltura / 2, placarLargura, placarAltura, 14)
    ctx.stroke()
    ctx.fillStyle = OURO_CLARO
    ctx.font = `900 ${fontePlacar}px Arial, Helvetica, sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(`${jogo.golsMandante} x ${jogo.golsVisitante}`, centro, cy + 2)

    const espacoNome = largura / 2 - placarLargura / 2 - raioBadge * 2 - (compacto ? 20 : 30)
    ctx.font = `800 ${fonteNome}px Arial, Helvetica, sans-serif`
    const vencedorM = jogo.golsMandante > jogo.golsVisitante
    const vencedorV = jogo.golsVisitante > jogo.golsMandante

    badgeClube(ctx, jogo.mandante, x + 14 + raioBadge, cy, raioBadge, true)
    ctx.fillStyle = vencedorM ? '#ffffff' : 'rgba(255,255,255,0.72)'
    ctx.textAlign = 'right'
    ctx.fillText(
      truncar(ctx, jogo.mandante, espacoNome),
      centro - placarLargura / 2 - 16,
      cy + 1
    )

    badgeClube(ctx, jogo.visitante, x + largura - 14 - raioBadge, cy, raioBadge, false)
    ctx.fillStyle = vencedorV ? '#ffffff' : 'rgba(255,255,255,0.72)'
    ctx.textAlign = 'left'
    ctx.fillText(
      truncar(ctx, jogo.visitante, espacoNome),
      centro + placarLargura / 2 + 16,
      cy + 1
    )
    ctx.textBaseline = 'alphabetic'
  }

  if (duasColunas) {
    const larguraColuna = (larguraUtil - 20) / 2
    jogos.forEach((jogo, i) => {
      const coluna = i < linhasJogos ? 0 : 1
      const linha = i % linhasJogos
      desenharJogo(jogo, margem + coluna * (larguraColuna + 20), y + linha * alturaLinha, larguraColuna, true)
    })
  } else {
    jogos.forEach((jogo, i) => {
      desenharJogo(jogo, margem, y + i * alturaLinha, larguraUtil, false)
    })
  }
  y = fimResultados + 34

  // Seleção da rodada
  if (temSelecao && dados.selecao) {
    rotuloSecao('SELEÇÃO DA RODADA', OURO)
    const painelTopo = y
    const painelAltura = 1200 - painelTopo
    const campo = ctx.createLinearGradient(0, painelTopo, 0, painelTopo + painelAltura)
    campo.addColorStop(0, 'rgba(20,83,45,0.85)')
    campo.addColorStop(0.5, 'rgba(22,101,52,0.75)')
    campo.addColorStop(1, 'rgba(20,83,45,0.85)')
    ctx.fillStyle = campo
    retanguloArredondado(ctx, margem, painelTopo, larguraUtil, painelAltura, 26)
    ctx.fill()
    ctx.strokeStyle = 'rgba(74,222,128,0.35)'
    ctx.lineWidth = 2
    retanguloArredondado(ctx, margem, painelTopo, larguraUtil, painelAltura, 26)
    ctx.stroke()
    // linha do meio e círculo central, discretos
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.beginPath()
    ctx.moveTo(margem + 26, painelTopo + painelAltura / 2)
    ctx.lineTo(W - margem - 26, painelTopo + painelAltura / 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(W / 2, painelTopo + painelAltura / 2, 52, 0, Math.PI * 2)
    ctx.stroke()

    const linhas = dados.selecao.filter((l) => l.jogadores.length)
    const alturaFaixa = painelAltura / linhas.length
    linhas.forEach((linha, li) => {
      const cy = painelTopo + alturaFaixa * li + alturaFaixa / 2
      ctx.font = '900 24px Arial, Helvetica, sans-serif'
      ctx.fillStyle = 'rgba(255,255,255,0.55)'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(linha.titulo, margem + 24, cy)

      const areaX = margem + 108
      const areaLargura = larguraUtil - 108 - 20
      const larguraChip = areaLargura / linha.jogadores.length
      linha.jogadores.forEach((jogador, ji) => {
        const cx = areaX + larguraChip * ji + larguraChip / 2
        ctx.fillStyle = 'rgba(2,6,23,0.62)'
        retanguloArredondado(ctx, cx - larguraChip / 2 + 7, cy - 31, larguraChip - 14, 62, 18)
        ctx.fill()
        ctx.strokeStyle = 'rgba(245,197,66,0.4)'
        ctx.lineWidth = 1.8
        retanguloArredondado(ctx, cx - larguraChip / 2 + 7, cy - 31, larguraChip - 14, 62, 18)
        ctx.stroke()

        ctx.font = `900 ${linha.jogadores.length >= 4 ? 23 : 27}px Arial, Helvetica, sans-serif`
        ctx.fillStyle = '#ffffff'
        const chipX = cx - larguraChip / 2 + 7
        const larguraNome = larguraChip - 14 - 76
        const partes = jogador.nome.split(/\s+/).filter(Boolean)
        let nomeCurto = partes.slice(-2).join(' ')
        if (ctx.measureText(nomeCurto).width > larguraNome && partes.length > 1) {
          nomeCurto = `${partes[0][0]}. ${partes[partes.length - 1]}`
        }
        nomeCurto = truncar(ctx, nomeCurto, larguraNome)
        if (linha.jogadores.length === 1) {
          ctx.textAlign = 'center'
          ctx.fillText(nomeCurto, cx - 30, cy + 1)
        } else {
          ctx.textAlign = 'left'
          ctx.fillText(nomeCurto, chipX + 18, cy + 1)
        }
        ctx.textAlign = 'center'

        // nota dourada
        ctx.fillStyle = OURO
        retanguloArredondado(ctx, cx + larguraChip / 2 - 76, cy - 19, 56, 38, 12)
        ctx.fill()
        ctx.fillStyle = '#1a1205'
        ctx.font = '900 25px Arial, Helvetica, sans-serif'
        ctx.fillText(jogador.nota.toFixed(1).replace('.', ','), cx + larguraChip / 2 - 48, cy + 1)
      })
    })
    ctx.textBaseline = 'alphabetic'
  }

  // Rodapé
  ctx.textAlign = 'center'
  ctx.font = '800 30px Arial, Helvetica, sans-serif'
  ctx.fillStyle = 'rgba(255,255,255,0.78)'
  ctx.fillText('Gestão no site, resenha no grupo', W / 2, 1246)
  ctx.font = '700 27px Arial, Helvetica, sans-serif'
  ctx.fillStyle = NEON
  ctx.fillText(dados.host, W / 2, 1290)

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('falha ao gerar PNG'))),
      'image/png'
    )
  })
}
