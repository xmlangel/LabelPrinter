// 템플릿 없이 바로 만드는 라벨: 글자, 바코드, QR, 이미지
import { encode } from './barcode.js'
import { dithered, fillLetters, newCanvas, toBitmap } from './canvas.js'
import { fail } from './errors.js'
import { DPI } from './tape.js'

export const DEFAULT_STYLE = { font: '', isBold: true, scale: 1, align: 'center', marginMM: 2, artSide: 'left', artScale: 1 }
const GAP = 0.12, SAMPLE = '힣꿇Ågj|' // 줄마다 크기가 달라지지 않도록 기준 글자로 높이를 잰다
export const dots = mm => Math.round((mm / 25.4) * DPI)

export function drawSimple(content, style, tape) {
  const margin = dots(style.marginMM)
  if (content.type === 'text') {
    const { art } = content, t = !art || content.text.trim() ? textBlock(content.text, style, tape.dots) : null
    const h = art ? Math.round(tape.dots * style.artScale) : 0, w = art ? Math.max(1, Math.round((art.width * h) / art.height)) : 0
    const gap = t ? Math.round(tape.dots * 0.1) : 0, sides = { left: [1, 0], right: [0, 1], both: [1, 1] }[style.artSide].map(n => n && art ? w + gap : 0)
    const ctx = newCanvas((t ? t.width + sides[0] + sides[1] : w) + 2 * margin, tape.dots), y = Math.round((tape.dots - h) / 2)
    const draw = (c, x) => { c.imageSmoothingQuality = 'high'; c.drawImage(art, x, y, w, h) }
    const put = x => content.isPhoto ? dithered(ctx, c => draw(c, x)) : draw(ctx, x)
    if (art && (sides[0] || !t)) put(margin) // 글자가 없으면 그림 하나만 넣는다
    if (art && t && sides[1]) put(margin + sides[0] + t.width + gap)
    t?.draw(ctx, margin + sides[0])
    return { ...toBitmap(ctx), isTiny: t?.isTiny }
  }
  if (content.type === 'barcode') return drawBarcode(content.text, style, tape, margin)
  if (content.type === 'qr') return drawQR(content.text, content.caption, style, tape, margin)
  if (!content.image) throw fail('empty')
  const w = Math.max(1, Math.round((content.image.width * tape.dots) / content.image.height)), ctx = newCanvas(w + 2 * margin, tape.dots)
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(content.image, margin, 0, w, tape.dots)
  return toBitmap(ctx)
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

function textBlock(raw, style, height) {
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
  const inks = rows.map(ink), width = Math.ceil(Math.max(...inks.map(b => b.l + b.r)))
  return {
    width, isTiny: size < 9, // 180dpi 에서 읽기 어려운 크기
    draw(target, x, top = 0) {
      target.font = font(size); target.textAlign = 'left'
      inks.forEach((b, i) => {
        const spare = width - b.l - b.r, dx = style.align === 'left' ? 0 : style.align === 'center' ? spare / 2 : spare
        fillLetters(target, rows[i], x + dx + b.l, top + (height - line * units) / 2 + i * line * (1 + GAP) + (ref.a * size) / 100)
      })
    }
  }
}
