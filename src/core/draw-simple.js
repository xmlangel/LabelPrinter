// 템플릿 없이 바로 만드는 라벨. 글자, 바코드, QR, 이미지를 함께 넣는다
import { encode } from './barcode.js'
import { dithered, fillLetters, newCanvas, toBitmap } from './canvas.js'
import { fail } from './errors.js'
import { drawFrame, frameSpace } from './frames.js'
import { DPI } from './tape.js'

export const DEFAULT_STYLE = { font: '', isBold: true, scale: 1, align: 'center', marginMM: 2, artScale: 1 }
export const CLIP = '\uFFFC' // 글자 사이에 넣은 그림, 바코드, QR 의 자리. 차례대로 inline 의 것이 들어간다
const GAP = 0.12, SAMPLE = '힣꿇Ågj|' // 줄마다 크기가 달라지지 않도록 기준 글자로 높이를 잰다
export const dots = mm => Math.round((mm / 25.4) * DPI)

/** 그림, 바코드, QR 은 글자 왼쪽이나 오른쪽에 놓고, 글자가 없으면 그것만 차례대로 놓는다. frame 이 있으면 모두 테두리 안에 넣는다. */
export function drawSimple({ text, inline, arts = [], frame }, style, tape) {
  // arts: { type: 'barcode' | 'qr', kind, text, side } 또는 { image, isPhoto, side }
  const space = frame ? frameSpace(frame, tape.dots) : { left: 0, right: 0, top: 0, bottom: 0 }, height = tape.dots - space.top - space.bottom
  const pieces = arts.filter(a => a.image || a.text.trim()).map(a => ({ side: a.side, ...PIECE[a.type ?? 'art'](a, style, height) }))
  const t = !pieces.length || text.trim() ? textBlock(text, style, height, inline) : null
  const on = side => pieces.filter(p => p.side === side || p.side === 'both')
  const row = t ? [...on('left'), t, ...on('right')] : pieces
  const margin = dots(style.marginMM), gap = Math.round(height * 0.1), at = []
  let x = frame ? margin + space.left + (row[0].edge ?? 0) : Math.max(margin, row[0].edge ?? 0)
  row.forEach((p, i) => {
    if (i) x += Math.max(gap, p.quiet ?? 0, row[i - 1].quiet ?? 0) // 바코드와 QR 은 옆이 비어 있어야 읽힌다
    at.push(x); x += p.width
  })
  const last = row.at(-1).edge ?? 0, width = x + (frame ? last + space.right + margin : Math.max(margin, last))
  const ctx = newCanvas(width, tape.dots)
  if (frame) drawFrame(ctx, frame, margin, width - 2 * margin, tape.dots)
  row.forEach((p, i) => p.draw(ctx, at[i], space.top))
  return { ...toBitmap(ctx), isTiny: t?.isTiny }
}

// 높이 height 안에 그릴 것. quiet 는 옆에 비워 둘 폭, edge 는 라벨 끝에 비워 둘 폭이다
const PIECE = {
  art(a, style, height) {
    const h = Math.round(height * style.artScale), dy = Math.round((height - h) / 2), w = Math.max(1, Math.round((a.image.width * h) / a.image.height))
    return { width: w, draw: (c, x, y) => drawArt(c, a, x, y + dy, w, h) }
  },
  barcode({ text, kind = 'CODE128' }, style, height) {
    const code = encode(kind, text), m = 2 // 막대 하나 0.28mm
    if (code.cells) return cells(code, kind, height)
    const th = height >= 50 ? Math.floor(height / 4) : 0 // 낮은 자리에는 막대만 넣는다
    const t = th ? textBlock(code.text, { ...style, scale: 1, align: 'center' }, th) : null
    const bars = code.width * m, width = Math.max(bars, t?.width ?? 0)
    return {
      width, edge: 10 * m, quiet: 10 * m, // 규격의 좌우 여백 10모듈
      draw(ctx, left, y) {
        let x = left + Math.floor((width - bars) / 2)
        code.bars.forEach((n, i) => { if (i % 2 === 0) ctx.fillRect(x, y, n * m, height - th); x += n * m })
        t?.draw(ctx, left + Math.floor((width - t.width) / 2), y + height - th)
      }
    }
  },
  qr: ({ text }, style, height) => cells(encode('QRCODE', text), 'QRCODE', height)
}

const QUIET = { QRCODE: 4, PDF417: 2, DATAMATRIX: 2, AZTEC: 2 } // 규격의 여백 모듈. DataMatrix 는 1, Aztec 은 0 이지만 글자와 붙지 않게 둔다

/** 네모 칸으로 된 코드. */
function cells(code, kind, height) {
  const m = Math.min(Math.floor(height / code.rows / code.ratio), kind === 'PDF417' ? 3 : Infinity), h = m * code.ratio // PDF417 은 옆으로 길어 크게 두지 않는다
  const name = kind === 'QRCODE' ? 'QR' : '코드'
  if (m < 2) throw fail('barcode', `${name}${name === 'QR' ? ' 이' : '가'} 들어갈 자리가 작습니다. 글자 줄 수나 ${name} 내용을 줄이거나, 자리를 왼쪽·오른쪽으로 바꾸세요.`)
  const dy = Math.floor((height - h * code.rows) / 2)
  return {
    width: m * code.cols, quiet: QUIET[kind] * m, edge: kind === 'QRCODE' ? undefined : QUIET[kind] * m,
    draw(ctx, x, y) { code.cells.forEach((v, i) => { if (v) ctx.fillRect(x + (i % code.cols) * m, y + dy + Math.floor(i / code.cols) * h, m, h) }) }
  }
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
    if (art?.type) { const code = PIECE[art.type](art, style, Math.floor(full)); return { code, width: code.width + 2 * code.quiet } }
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
          else if (p.code) {
            target.save() // 바코드 아래 글자가 글꼴을 바꾼다
            p.code.draw(target, Math.round(at + p.code.quiet), Math.round(base - (ref.a * size) / 100))
            target.restore()
          }
          else fillLetters(target, p.t, at, base)
          at += p.width
        }
      })
    }
  }
}
