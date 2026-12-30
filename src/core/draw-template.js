// 읽은 템플릿을 캔버스에 그린다. 실행할 때 P-touch Editor 는 필요 없다.
import { encode } from './barcode.js'
import { dithered, fillLetters, newCanvas, toBitmap } from './canvas.js'
import { fail } from './errors.js'
import { DPI, TAPES } from './tape.js'

const KOREAN = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif'
const ALIASES = { // 맥과 윈도우에서 이름이 다른 글꼴
  'ＭＳ ゴシック': '"MS Gothic", "Osaka-Mono", "Hiragino Sans"', 'ＭＳ Ｐゴシック': '"MS PGothic", "Hiragino Sans"',
  'Apple SD 산돌고딕 Neo': '"Apple SD Gothic Neo"', // 한국어 맥에서 만든 파일에 적히는 이름
  '宋体': 'SimSun, "Songti SC"', '黑体': 'SimHei, "Heiti SC"'
}
const isApple = r => r.font.startsWith('Apple SD'), isCJK = r => r.font in ALIASES && !isApple(r)
const css = (r, size) => `${r.isItalic ? 'italic ' : ''}${isApple(r) ? `${r.weight} ` : r.isBold ? 'bold ' : ''}${size}px "${r.font}", ${ALIASES[r.font] ? ALIASES[r.font] + ', ' : ''}${KOREAN}`

/** 이 템플릿을 그리기 전에 불러와야 하는 글꼴. */
export const fontsOf = doc => [...new Set(doc.objects.filter(o => o.type === 'text').flatMap(o => o.runs.map(r => css(r, 20))))]

/** 테이프에 맞춘 흑백 라벨. values 는 { 항목 번호: 바꾼 내용 }. */
export function drawTemplate(doc, tape, { values = {}, images = {} } = {}) {
  const own = TAPES.find(t => Math.abs(t.pt - doc.width) < 0.6), fit = tape.dots / (doc.width - doc.margins[0] - doc.margins[1])
  // 같은 폭이면 실제 크기로 그리되, 인쇄 영역이 더 넓은 프린터용 템플릿은 잘리지 않게 줄인다. 다른 폭이면 테이프에 꽉 차게 맞춘다
  const isReal = own?.mm === tape.mm && fit >= DPI / 72, scale = isReal ? DPI / 72 : fit
  const offset = isReal ? (doc.width * scale - tape.dots) / 2 : doc.margins[0] * scale
  const ctx = newCanvas(Math.max(1, Math.round(doc.length * scale)), tape.dots)
  if (doc.isPortrait) { ctx.translate(0, tape.dots + offset); ctx.rotate(-Math.PI / 2) } else ctx.translate(0, -offset) // 세로형은 눕힌다
  drawPage(ctx, doc, scale, values, images)
  return toBitmap(ctx)
}

/** 원본과 비교할 때 쓰는 종이 전체 그림. */
export function drawWhole(doc, dpi, { values = {}, images = {} } = {}) {
  const s = dpi / 72, size = [Math.round(doc.length * s), Math.round(doc.width * s)]
  const ctx = newCanvas(...(doc.isPortrait ? size.reverse() : size))
  drawPage(ctx, doc, s, values, images)
  return toBitmap(ctx)
}

function drawPage(ctx, doc, s, values, images) {
  ctx.scale(s, s)
  const page = { s, images, hair: 1.3 / s } // hair: 가늘어도 흑백으로 나눌 때 사라지지 않는 선 폭
  for (const o of doc.objects) {
    const value = values[o.field]
    ctx.save()
    const color = o.isInverted ? '#fff' : '#000'
    ctx.fillStyle = ctx.strokeStyle = color
    DRAW[o.type](ctx, o, page, value)
    ctx.restore()
  }
}

const outline = (ctx, o, page, path) => {
  if (o.isFilled || o.isWhite) { ctx.save(); if (!o.isFilled) ctx.fillStyle = '#fff'; path(0); ctx.fill(); ctx.restore() }
  if (!o.pen) return
  const w = Math.max(o.pen, page.hair)
  ctx.lineWidth = w
  if (o.isDashed) ctx.setLineDash([w * 4, w * 3])
  path(w / 2); ctx.stroke()
}

const DRAW = {
  rect(ctx, o, page) {
    outline(ctx, o, page, d => {
      ctx.beginPath()
      ctx.roundRect(o.x + d, o.y + d, Math.max(0, o.w - 2 * d), Math.max(0, o.h - 2 * d), [{ x: Math.max(0, o.rx - d), y: Math.max(0, o.ry - d) }])
    })
  },
  ellipse(ctx, o, page) {
    outline(ctx, o, page, d => { ctx.beginPath(); ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, Math.max(0, o.w / 2 - d), Math.max(0, o.h / 2 - d), 0, 0, 7) })
  },
  poly(ctx, o, page) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'miter'
    outline(ctx, { ...o, isFilled: o.isFilled && o.isClosed, isWhite: o.isWhite && o.isClosed }, page, () => {
      ctx.beginPath(); o.points.forEach(p => ctx.lineTo(...p)); if (o.isClosed) ctx.closePath()
    })
  },
  grid(ctx, o, page) {
    for (const [l, t, r, b] of o.filled) ctx.fillRect(o.x + l, o.y + t, r - l, b - t)
    if (!o.pen) return
    ctx.lineWidth = Math.max(o.pen, page.hair); ctx.beginPath()
    const [w, h] = [o.cols.at(-1), o.rows.at(-1)]
    for (const x of o.cols) { ctx.moveTo(o.x + x, o.y); ctx.lineTo(o.x + x, o.y + h) }
    for (const y of o.rows) { ctx.moveTo(o.x, o.y + y); ctx.lineTo(o.x + w, o.y + y) }
    ctx.stroke()
  },
  image: (ctx, o, { images }) => images[o.file] && turned(ctx, o, (w, h) => {
    const draw = c => c.drawImage(images[o.file], 0, 0, w, h)
    if (o.isDithered) dithered(ctx, draw); else draw(ctx)
  }),
  art(ctx, o, { images }) {
    if (!images[o.file]) return
    ctx.globalCompositeOperation = 'multiply' // 흰 바탕이 뒤를 가리지 않게 한다
    ctx.drawImage(images[o.file], o.x, o.y, o.w, o.h)
  },
  barcode: (ctx, o, page, value) => turned(ctx, o, (w, h) => drawBarcode(ctx, o, page, value ?? o.data, w, h)),
  text: (ctx, o, page, value) => turned(ctx, o, (w, h) => (o.isVertical ? drawVertical : drawText)(ctx, o, page, value, w, h))
}

/** 회전한 요소는 돌려 놓고 0,0 에서 그린다. 각도는 시계 방향이다. */
function turned(ctx, o, body) {
  const side = o.angle % 180 !== 0
  ctx.translate(o.x + o.w / 2, o.y + o.h / 2); ctx.rotate((o.angle * Math.PI) / 180)
  const [w, h] = side ? [o.h, o.w] : [o.w, o.h]
  ctx.translate(-w / 2, -h / 2)
  body(w, h)
}

function drawBarcode(ctx, o, { s }, raw, w, h) {
  const code = encode(o.protocol, raw, o)
  if (code.canvas) return ctx.drawImage(code.canvas, 0, 0, w, h)
  const dot = 1 / s, whole = v => Math.floor(v * s + 0.01) // 막대는 프린터 점에 맞춘다
  const wanted = Math.max(2, whole(o.module)) // 점 하나짜리 막대는 잘 읽히지 않는다. 자리가 없을 때만 쓴다
  if (code.cells) {
    const m = Math.min(wanted, whole(w / code.cols), whole(h / code.rows / code.ratio))
    if (m < 1) throw fail('barcode', '코드 내용이 길어 이 자리에 넣을 수 없습니다. 줄이거나 넓은 테이프를 쓰세요.')
    const [cw, ch] = [m * dot, m * dot * code.ratio], x0 = (w - cw * code.cols) / 2, y0 = (h - ch * code.rows) / 2
    code.cells.forEach((v, i) => { if (v) ctx.fillRect(x0 + (i % code.cols) * cw, y0 + Math.floor(i / code.cols) * ch, cw, ch) })
    return
  }
  const m = Math.min(wanted, whole(w / code.width))
  if (m < 1) throw fail('barcode', '바코드 내용이 길어 이 자리에 넣을 수 없습니다. 줄이거나 넓은 테이프를 쓰세요.')
  const width = code.width * m * dot, th = o.showsText ? Math.min(h * 0.3, 9) : 0
  const left = Math.min(10 * m * dot, (w - width) / 2)
  let x = left
  code.bars.forEach((n, i) => { if (i % 2 === 0) ctx.fillRect(x, 0, n * m * dot, h - th); x += n * m * dot })
  if (!th) return
  ctx.font = `${th}px "BR-OCRB", "Courier New", ${KOREAN}`
  ctx.textAlign = o.align === 'CENTER' ? 'center' : 'left'
  const at = [code.text, o.align === 'CENTER' ? left + width / 2 : left, h - th * 0.12, width]
  ctx.lineWidth = dot * 0.7 // 얇은 획이 흑백으로 나뉠 때 끊기면 0 이 C 처럼 보인다
  ctx.fillText(...at); ctx.strokeText(...at)
}

/** 줄마다 원래 줄의 글꼴과 크기를 이어받는다. */
function linesOf(o, value) {
  const at = []
  for (const r of o.runs) for (let i = 0; i < r.length; i++) at.push(r)
  const last = o.runs.at(-1), original = o.text.split('\n')
  let start = 0
  const base = original.map(l => { const first = at[start] ?? last, runs = [...l].length ? split(l, start, at, last) : [{ r: first, t: '' }]; start += l.length + 1; return { first, runs } })
  if (value === undefined || value === o.text) return base.map(b => b.runs)
  return value.split('\n').map((t, i) => [{ r: (base[i] ?? base.at(-1)).first, t }])
}

function split(line, start, at, last) {
  const out = []
  for (let i = 0; i < line.length; i++) {
    const r = at[start + i] ?? last, p = out.at(-1)
    if (p && css(p.r, p.r.size) === css(r, r.size) && p.r.effect === r.effect) p.t += line[i]; else out.push({ r, t: line[i] })
  }
  return out
}

/** 지금 글꼴의 평균 글자 폭. */
function meanWidth(ctx) {
  const sample = 'the standard measure of a weighted lower case text line'
  return ctx.measureText(sample).width / sample.length
}

/** 가로로 좁히거나 넓힌 비율. 파일에는 평균 글자 폭으로 적혀 있다. */
function stretchOf(ctx, r) {
  if (!r.charWidth) return 1
  ctx.font = css(r, r.size)
  const k = r.charWidth / meanWidth(ctx)
  return Math.abs(k - 1) < 0.12 ? 1 : Math.min(3, Math.max(0.3, k))
}

function measure(ctx, runs, charSpace = 0) {
  let width = 0, up = 0, down = 0
  for (const p of runs) {
    if (/^ＭＳ/.test(p.r.font)) p.t = p.t.replaceAll('\\', '¥') // 일본어 글꼴은 이 자리에 엔 기호가 있다
    p.stretch = stretchOf(ctx, p.r)
    ctx.font = css(p.r, p.r.size); ctx.letterSpacing = '0px'
    const m = ctx.measureText(p.t || ' ')
    p.space = p.t && charSpace ? (isCJK(p.r) ? m.width / p.t.length : meanWidth(ctx)) * charSpace : 0
    p.width = p.t ? (m.width + p.space * p.t.length) * p.stretch : 0
    // 한중일 글꼴은 맥과 윈도우의 줄 높이가 달라 원래 글꼴의 값을 쓴다
    const [a, d] = isApple(p.r) ? [p.r.size * 0.9, p.r.size * 0.3] : isCJK(p.r) ? [p.r.size * 0.86, p.r.size * 0.14] : [m.fontBoundingBoxAscent, m.fontBoundingBoxDescent]
    width += p.width; up = Math.max(up, a); down = Math.max(down, d)
  }
  if (charSpace) width -= runs.at(-1).space * runs.at(-1).stretch // 마지막 글자 뒤는 띄우지 않는다
  return { runs, width, up, down }
}

function wrap(ctx, runs, w) {
  if (runs.length !== 1 || measure(ctx, runs).width <= w) return [runs]
  const { r, t } = runs[0], out = []
  let line = ''
  for (const word of t.match(/\S+\s*|\s+/g) ?? []) {
    if (line && measure(ctx, [{ r, t: (line + word).trimEnd() }]).width > w) { out.push(line); line = '' }
    line += word
  }
  return [...out, line].map(x => [{ r, t: x }])
}

function drawText(ctx, o, page, value, w, h) {
  let rows = linesOf(o, value)
  if (o.wraps) rows = rows.flatMap(r => wrap(ctx, r, w))
  const lines = rows.map(r => measure(ctx, r, o.charSpace)), gap = l => (l.up + l.down) * (o.lineSpace ?? 0)
  if (o.align === 'EQUALLEN') lines.forEach(l => spread(l, w))
  const width = Math.max(...lines.map(l => l.width)), height = lines.reduce((a, l) => a + l.up + l.down + gap(l), 0) - gap(lines.at(-1))
  if (!width) return
  const isEdited = value !== undefined && value !== o.text
  // 폭이 조금 넘치면 가로로만 좁히고, 많이 넘치면 전체를 줄인다. 바꾸지 않은 글자는 위아래로 조금 넘쳐도 원래 크기를 지킨다
  const kx = w / width, k = Math.min(1, kx * 1.18, (h * (isEdited ? 1.1 : 1.35)) / height), squeeze = Math.min(1, kx / k)
  let y = o.valign === 'TOP' ? 0 : o.valign === 'BOTTOM' ? h - height * k : (h - height * k) / 2
  for (const l of lines) {
    const lw = l.width * k * squeeze
    const x = o.align === 'CENTER' ? (w - lw) / 2 : o.align === 'RIGHT' ? w - lw : 0
    y += l.up * k
    ctx.save(); ctx.translate(x, y); ctx.scale(k * squeeze, k)
    let dx = 0
    for (const p of l.runs) { glyphs(ctx, page, p, dx, 0, l); dx += p.width }
    ctx.restore()
    y += (l.down + gap(l)) * k
  }
}

/** 양끝 맞춤. 글자 사이를 벌려 줄을 폭에 맞춘다. */
function spread(line, w) {
  const n = line.runs.reduce((a, p) => a + [...p.t].length, 0), extra = (w - line.width) / (n - 1)
  if (n < 2 || extra <= 0) return
  for (const p of line.runs) { p.space += extra / p.stretch; p.width += extra * [...p.t].length }
  line.width = w
}

/** 세로쓰기. 글자를 위에서 아래로 놓고, 줄은 오른쪽에서 왼쪽으로 간다. */
function drawVertical(ctx, o, page, value, w, h) {
  const cols = linesOf(o, value).map(runs => runs.flatMap(p => [...p.t].map(t => {
    const m = measure(ctx, [{ r: p.r, t }])
    return { r: p.r, t, m, step: (isCJK(p.r) ? (t === ' ' ? m.width : p.r.size) : m.up + m.down) * (1 + (o.charSpace ?? 0)) }
  })))
  const widths = cols.map(c => Math.max(1, ...c.map(g => g.r.size)) * 1.05 * (1 + (o.lineSpace ?? 0))), heights = cols.map(c => c.reduce((a, g) => a + g.step, 0))
  const width = widths.reduce((a, b) => a + b, 0), height = Math.max(...heights)
  if (!height) return
  const k = Math.min(1, (w * 1.1) / width, (h * 1.05) / height)
  let x = (w + width * k) / 2
  cols.forEach((c, i) => {
    x -= widths[i] * k
    let y = o.align === 'CENTER' ? (h - heights[i] * k) / 2 : o.align === 'RIGHT' ? h - heights[i] * k : 0
    for (const g of c) {
      ctx.save(); ctx.translate(x + (widths[i] * k) / 2, y + (g.step - g.m.up - g.m.down) * k / 2 + g.m.up * k); ctx.scale(k, k)
      ctx.font = css(g.r, g.r.size); ctx.textAlign = 'center'
      if (/[ー－\-~～…()（）「」]/.test(g.t)) { ctx.translate(0, -g.r.size * 0.38); ctx.rotate(Math.PI / 2); ctx.textBaseline = 'middle' }
      glyphs(ctx, page, { ...g, width: g.m.width, space: 0, stretch: 1 }, 0, 0, g.m)
      ctx.restore(); y += g.step * k
    }
  })
}

function glyphs(ctx, page, p, x, y, line) {
  if (!p.t) return
  ctx.save(); ctx.translate(x, y); ctx.scale(p.stretch, 1)
  ctx.font = css(p.r, p.r.size); ctx.letterSpacing = `${p.space}px`; ctx.lineJoin = 'round'
  const width = p.width / p.stretch
  if (p.r.isUnderlined) ctx.fillRect(0, p.r.size * 0.1, width, Math.max(p.r.size * 0.06, page.hair))
  letters(ctx, page, p.r, p.t, width, line)
  ctx.restore()
}

function letters(ctx, page, r, t, width, line) {
  const x = 0, y = 0
  const thin = Math.max(r.size * 0.02, page.hair * 0.6)
  const hollow = () => { ctx.lineWidth = thin * 2; ctx.strokeStyle = '#000'; ctx.strokeText(t, x, y); ctx.fillStyle = '#fff'; ctx.fillText(t, x, y) }
  switch (r.effect) {
    case 'OUTLINE': return hollow()
    case 'SHADOW': {
      const d = Math.max(r.size * 0.07, page.hair)
      ctx.lineWidth = thin * 2
      for (let i = 1; i <= 3; i++) { ctx.fillText(t, x + (d * i) / 3, y + (d * i) / 3); ctx.strokeText(t, x + (d * i) / 3, y + (d * i) / 3) }
      return hollow()
    }
    case 'SURROUND':
      ctx.strokeStyle = '#000'; ctx.lineWidth = thin * 7; ctx.strokeText(t, x, y)
      ctx.strokeStyle = '#fff'; ctx.lineWidth = thin * 4; ctx.strokeText(t, x, y)
      return ctx.fillText(t, x, y)
    case 'REVERSAL':
      ctx.fillRect(x, y - line.up, width, line.up + line.down); ctx.fillStyle = '#fff'
      return ctx.fillText(t, x, y)
    default: fillLetters(ctx, t, x, y)
  }
}
