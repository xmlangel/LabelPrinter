// 템플릿 없이 바로 만드는 라벨: 글자, 바코드, QR, 이미지
import { encode } from './barcode.js'
import { dithered, fillLetters, newCanvas, toBitmap } from './canvas.js'
import { fail } from './errors.js'
import { DPI } from './tape.js'

export const DEFAULT_STYLE = { font: '', isBold: true, scale: 1, align: 'center', marginMM: 2, artScale: 1 }
export const CLIP = '\uFFFC' // 글자 사이에 넣은 그림의 자리. 차례대로 inline 의 그림이 들어간다
const GAP = 0.12, SAMPLE = '힣꿇Ågj|' // 줄마다 크기가 달라지지 않도록 기준 글자로 높이를 잰다
export const dots = mm => Math.round((mm / 25.4) * DPI)

export function drawSimple(content, style, tape) {
  const margin = dots(style.marginMM)
  if (content.type === 'text') {
    const { arts = [] } = content, t = !arts.length || content.text.trim() ? textBlock(content.text, style, tape.dots, content.inline) : null
    const h = Math.round(tape.dots * style.artScale), y = Math.round((tape.dots - h) / 2), gap = Math.round(tape.dots * 0.1)
    const pieces = arts.map(a => { // 그림마다 { image, side, isPhoto }
      const w = Math.max(1, Math.round((a.image.width * h) / a.image.height))
      return { side: a.side, width: w, draw: (c, x) => drawArt(c, a, x, y, w, h) }
    })
    const on = side => pieces.filter(p => p.side === side || p.side === 'both')
    const row = t ? [...on('left'), t, ...on('right')] : pieces // 글자가 없으면 그림만 차례대로 놓는다
    const ctx = newCanvas(row.reduce((a, p) => a + p.width + gap, -gap) + 2 * margin, tape.dots)
    let x = margin
    for (const p of row) { p.draw(ctx, x); x += p.width + gap }
    return { ...toBitmap(ctx), isTiny: t?.isTiny }
  }
  if (content.type === 'barcode') return drawBarcode(content.text, style, tape, margin)
  if (content.type === 'qr') return drawQR(content.text, content.caption, style, tape, margin)
  if (!content.image) throw fail('empty')
  const w = Math.max(1, Math.round((content.image.width * tape.dots) / content.image.height)), ctx = newCanvas(w + 2 * margin, tape.dots)
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(content.image, margin, 0, w, tape.dots)
  return toBitmap(ctx)
}

function drawArt(ctx, { image, isPhoto }, x, y, w, h) {
  if (isPhoto) return dithered(ctx, c => { c.imageSmoothingQuality = 'high'; c.drawImage(image, x, y, w, h) })
  const [W, H] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))], c = newCanvas(W, H)
  c.imageSmoothingQuality = 'high'; c.drawImage(image, 0, 0, W, H)
  const dark = Math.min(205, 128 + Math.max(0, image.height / H - 2) * 30) // 많이 줄이면 가는 선이 옅어져 끊기므로 회색도 검게 본다
  const d = c.getImageData(0, 0, W, H)
  for (let i = 0; i < d.data.length; i += 4) d.data.set([0, 0, 0, d.data[i + 1] < dark ? 255 : 0], i)
  c.putImageData(d, 0, 0)
  ctx.drawImage(c.canvas, Math.round(x), Math.round(y))
}

function drawBarcode(raw, style, tape, margin) {
  const code = encode('CODE128', raw), m = 2 // 막대 하나 0.28mm
  const th = tape.dots >= 50 ? Math.floor(tape.dots / 4) : 0 // 좁은 테이프에는 막대만 넣는다
  const t = th ? textBlock(raw.trim(), { ...style, scale: 1, align: 'center' }, th) : null
  const bars = code.width * m, inner = Math.max(bars, t?.width ?? 0), side = Math.max(margin, 10 * m) // 규격의 좌우 여백 10모듈
  const ctx = newCanvas(inner + 2 * side, tape.dots)
  let x = side + Math.floor((inner - bars) / 2)
  code.bars.forEach((n, i) => { if (i % 2 === 0) ctx.fillRect(x, 0, n * m, tape.dots - th); x += n * m })
  t?.draw(ctx, side + Math.floor((inner - t.width) / 2), tape.dots - th)
  return toBitmap(ctx)
}

function drawQR(raw, caption, style, tape, margin) {
  const code = encode('QRCODE', raw), m = Math.floor(tape.dots / code.rows)
  if (m < 2) throw fail('barcode', `QR 내용이 길어 ${tape.name} 테이프에 넣을 수 없습니다. 줄이거나 넓은 테이프를 쓰세요.`)
  const size = m * code.cols, t = caption?.trim() ? textBlock(caption, style, tape.dots) : null, gap = t ? 3 * m : 0
  const ctx = newCanvas(margin + size + gap + (t?.width ?? 0) + margin, tape.dots), y0 = Math.floor((tape.dots - size) / 2)
  code.cells.forEach((v, i) => { if (v) ctx.fillRect(margin + (i % code.cols) * m, y0 + Math.floor(i / code.cols) * m, m, m) })
  t?.draw(ctx, margin + size + gap)
  return toBitmap(ctx)
}

function textBlock(raw, style, height, inline = []) {
  const rows = raw.replace(/\r/g, '').split('\n').map(s => s.trim())
  while (rows.length && !rows.at(-1)) rows.pop()
  while (rows.length && !rows[0]) rows.shift()
  if (!rows.length) throw fail('empty')
  const ctx = new OffscreenCanvas(1, 1).getContext('2d')
  const font = size => `${style.isBold ? 'bold ' : ''}${size}px "${style.font}", "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif`
  const ink = s => { const m = ctx.measureText(s); return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent } }
  ctx.font = font(100)
  const ref = ink(SAMPLE), units = rows.length + (rows.length - 1) * GAP, line = (height / units) * style.scale
  const size = (100 * line) / (ref.a + ref.d)
  ctx.font = font(size)
  const full = ((ref.a + ref.d) * size) / 100, h = full * style.artScale, pad = full * 0.08
  let used = 0
  /** 그림이 섞인 줄은 글자와 그림 조각으로 나눈다. */
  const split = s => s.split(new RegExp(`(${CLIP})`)).filter(Boolean).map(t => {
    if (t !== CLIP) return { t, width: ctx.measureText(t).width }
    const art = inline[used++]
    return art ? { art, width: (art.image.width * h) / art.image.height + 2 * pad } : { t: '', width: 0 }
  })
  const parts = rows.map(s => s.includes(CLIP) ? split(s) : null)
  const inks = rows.map((s, i) => parts[i] ? { l: 0, r: parts[i].reduce((a, p) => a + p.width, 0) } : ink(s)), width = Math.ceil(Math.max(...inks.map(b => b.l + b.r)))
  return {
    width, isTiny: size < 9, // 180dpi 에서 읽기 어려운 크기
    draw(target, x, top = 0) {
      target.font = font(size); target.textAlign = 'left'
      inks.forEach((b, i) => {
        const spare = width - b.l - b.r, dx = style.align === 'left' ? 0 : style.align === 'center' ? spare / 2 : spare
        let at = x + dx + b.l
        const base = top + (height - line * units) / 2 + i * line * (1 + GAP) + (ref.a * size) / 100
        if (!parts[i]) return fillLetters(target, rows[i], at, base)
        for (const p of parts[i]) {
          if (p.art) drawArt(target, p.art, at + pad, base - (ref.a * size) / 100 + (full - h) / 2, p.width - 2 * pad, h)
          else fillLetters(target, p.t, at, base)
          at += p.width
        }
      })
    }
  }
}
