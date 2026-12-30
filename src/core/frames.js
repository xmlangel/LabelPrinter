// 직접 그리는 테두리. draw(c, w, h, u) 는 w × h 네모에 선 굵기 u 로 그리고, pad(h, u) 는 글자를 두지 않을 [왼쪽, 위아래, 오른쪽] 폭이다.
const all = n => (h, u) => [n * u, n * u, n * u]
const rows = n => (h, u) => [0, n * u, 0]

function box(c, w, h, line, inset = 0, r = 0) {
  const d = inset + line / 2
  c.lineWidth = line; c.beginPath(); c.roundRect(d, d, w - 2 * d, h - 2 * d, Math.max(0, r - d)); c.stroke()
}
const shape = (c, u, points) => { c.lineWidth = u; c.beginPath(); points.forEach(p => c.lineTo(...p)); c.closePath(); c.stroke() }

/** 이어 붙인 자리에 틈이 생기지 않게 점 단위로 맞춘다. */
const whole = list => list.map(([x, len]) => [Math.round(x), Math.round(x + len) - Math.round(x)])

/** 길이 len 에 step 과 가까운 간격으로 나눈 자리. 간격을 조금 늘리거나 줄여 끝이 맞는다. */
function spots(len, step) {
  const n = Math.max(1, Math.round(len / step))
  return Array.from({ length: n }, (_, i) => [(i * len) / n, len / n])
}

/** 위아래 가장자리에 같은 무늬를 놓는다. motif 는 (0, 0) 에서 오른쪽으로 그리고 아래가 라벨 안쪽이다. */
function topBottom(c, w, h, step, motif) {
  for (const low of [0, 1]) {
    c.save(); if (low) { c.translate(w, h); c.rotate(Math.PI) }
    for (const [x, size] of spots(w, step)) { c.save(); c.translate(x, 0); motif(size); c.restore() }
    c.restore()
  }
}
/** 네 변을 두께 t 의 무늬로 두른다. 모서리 네 칸은 corner 가 따로 그린다. */
function around(c, w, h, t, step, motif, corner = () => motif(t)) {
  for (const [x, y, angle, len] of [[0, 0, 0, w], [w, 0, 1, h], [w, h, 2, w], [0, h, 3, h]]) {
    c.save(); c.translate(x, y); c.rotate((angle * Math.PI) / 2); corner()
    for (const [at, size] of spots(len - 2 * t, step)) { c.save(); c.translate(t + at, 0); motif(size); c.restore() }
    c.restore()
  }
}
const poly = (c, points) => { c.beginPath(); points.forEach(p => c.lineTo(...p)); c.closePath(); c.fill() }
const path = (c, line, points) => { c.lineWidth = line; c.lineJoin = 'round'; c.beginPath(); points.forEach(p => c.lineTo(...p)); c.stroke() }
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill() }
const star = (c, x, y, r) => poly(c, Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, d = i % 2 ? r * 0.45 : r; return [x + d * Math.cos(a), y + d * Math.sin(a)] }))
function heart(c, x, y, r) {
  c.beginPath(); c.moveTo(x, y + r)
  c.bezierCurveTo(x - 2 * r, y - r * 0.2, x - r * 0.8, y - r * 1.6, x, y - r * 0.4)
  c.bezierCurveTo(x + r * 0.8, y - r * 1.6, x + 2 * r, y - r * 0.2, x, y + r); c.fill()
}
const between = (c, w, h, t, work) => { c.save(); c.beginPath(); c.rect(0, 0, w, h); c.rect(t, t, w - 2 * t, h - 2 * t); c.clip('evenodd'); work(); c.restore() }

const LINES = [
  { id: 'box-thin', name: '가는 네모', pad: all(1), draw: (c, w, h, u) => box(c, w, h, Math.max(1, u * 0.6)) },
  { id: 'box', name: '네모', pad: all(1), draw: (c, w, h, u) => box(c, w, h, u) },
  { id: 'box-thick', name: '굵은 네모', pad: all(2), draw: (c, w, h, u) => box(c, w, h, u * 2) },
  { id: 'round-thin', name: '가는 둥근 네모', pad: all(1.5), draw: (c, w, h, u) => box(c, w, h, Math.max(1, u * 0.6), 0, h * 0.18) },
  { id: 'round', name: '둥근 네모', pad: all(2), draw: (c, w, h, u) => box(c, w, h, u, 0, h * 0.18) },
  { id: 'round-thick', name: '굵은 둥근 네모', pad: all(3), draw: (c, w, h, u) => box(c, w, h, u * 2, 0, h * 0.18) },
  { id: 'double', name: '두 줄', pad: all(3), draw: (c, w, h, u) => { box(c, w, h, u); box(c, w, h, u, 2 * u) } },
  { id: 'double-round', name: '둥근 두 줄', pad: all(4), draw: (c, w, h, u) => { box(c, w, h, u, 0, h * 0.2); box(c, w, h, u, 2 * u, h * 0.2) } },
  { id: 'double-out', name: '바깥이 굵은 두 줄', pad: all(4), draw: (c, w, h, u) => { box(c, w, h, 2 * u); box(c, w, h, u, 3 * u) } },
  { id: 'double-in', name: '안쪽이 굵은 두 줄', pad: all(4), draw: (c, w, h, u) => { box(c, w, h, u); box(c, w, h, 2 * u, 2 * u) } },
  { id: 'dots', name: '점선', pad: all(1), draw: (c, w, h, u) => around(c, w, h, u, 2 * u, s => c.fillRect(s / 2, 0, s / 2, u), () => c.fillRect(0, 0, u, u)) },
  { id: 'dash', name: '긴 점선', pad: all(1), draw: (c, w, h, u) => around(c, w, h, u, 5 * u, s => c.fillRect(s * 0.2, 0, s * 0.6, u), () => c.fillRect(0, 0, u * 1.5, u)) },
  { id: 'dash-thick', name: '굵은 점선', pad: all(2), draw: (c, w, h, u) => around(c, w, h, 2 * u, 5 * u, s => c.fillRect(s * 0.25, 0, s * 0.55, 2 * u), () => c.fillRect(0, 0, 2 * u, 2 * u)) },
  { id: 'round-dash', name: '둥근 점선', pad: all(2), draw: (c, w, h, u) => { c.save(); c.setLineDash([4 * u, 2.5 * u]); box(c, w, h, u, 0, h * 0.18); c.restore() } }
]

const ROWS = [
  { id: 'rule', name: '위아래 줄', pad: rows(1), draw: (c, w, h, u) => topBottom(c, w, h, w, s => c.fillRect(0, 0, s, u)) },
  { id: 'rule-thick', name: '위아래 굵은 줄', pad: rows(3), draw: (c, w, h, u) => topBottom(c, w, h, w, s => c.fillRect(0, 0, s, 3 * u)) },
  { id: 'rule-double', name: '위아래 두 줄', pad: rows(4), draw: (c, w, h, u) => topBottom(c, w, h, w, s => { c.fillRect(0, 0, s, 2 * u); c.fillRect(0, 3 * u, s, u) }) },
  { id: 'rule-bottom', name: '아래 줄', pad: rows(1), draw: (c, w, h, u) => c.fillRect(0, h - u, w, u) },
  { id: 'rule-slant', name: '빗금', pad: rows(3), draw: (c, w, h, u) => topBottom(c, w, h, 6 * u, s => poly(c, [[s / 2, 0], [s, 0], [s / 2, 3 * u], [0, 3 * u]])) },
  { id: 'rule-square', name: '네모 점', pad: rows(2.5), draw: (c, w, h, u) => topBottom(c, w, h, 5 * u, s => c.fillRect(s / 2 - 1.25 * u, 0, 2.5 * u, 2.5 * u)) },
  { id: 'rule-dot', name: '둥근 점', pad: rows(3), draw: (c, w, h, u) => topBottom(c, w, h, 5 * u, s => disc(c, s / 2, 1.5 * u, 1.5 * u)) },
  { id: 'rule-diamond', name: '마름모', pad: rows(3), draw: (c, w, h, u) => topBottom(c, w, h, 3 * u, s => poly(c, [[0, 1.5 * u], [s / 2, 0], [s, 1.5 * u], [s / 2, 3 * u]])) },
  { id: 'rule-zigzag', name: '지그재그 줄', pad: rows(4), draw: (c, w, h, u) => topBottom(c, w, h, 5 * u, s => path(c, u, [[0, 3.5 * u], [s / 2, 0.6 * u], [s, 3.5 * u]])) },
  { id: 'rule-wave', name: '물결 줄', pad: rows(3.5), draw: (c, w, h, u) => topBottom(c, w, h, 8 * u, s => { c.lineWidth = u; c.beginPath(); c.moveTo(0, 1.8 * u); c.quadraticCurveTo(s / 4, -0.8 * u, s / 2, 1.8 * u); c.quadraticCurveTo((s * 3) / 4, 4.4 * u, s, 1.8 * u); c.stroke() }) },
  { id: 'rule-scallop', name: '레이스 줄', pad: rows(4), draw: (c, w, h, u) => topBottom(c, w, h, 6 * u, s => { c.lineWidth = u; c.beginPath(); c.ellipse(s / 2, 0.5 * u, s / 2, 3 * u, 0, 0, Math.PI); c.closePath(); c.stroke() }) }
]

const PATTERNS = [
  { id: 'zigzag', name: '지그재그', pad: all(4), draw: (c, w, h, u) => around(c, w, h, 4 * u, 5 * u, s => path(c, u, [[0, 3.4 * u], [s / 2, 0.6 * u], [s, 3.4 * u]]), () => path(c, u, [[0.6 * u, 4 * u], [0.6 * u, 0.6 * u], [4 * u, 3.4 * u]])) },
  { id: 'lattice', name: '그물', pad: all(5), draw: (c, w, h, u) => around(c, w, h, 5 * u, 5 * u, s => { path(c, u, [[0, 4.4 * u], [s, 0.6 * u]]); path(c, u, [[0, 0.6 * u], [s, 4.4 * u]]) }) },
  { id: 'stripes', name: '세로줄', pad: all(4), draw: (c, w, h, u) => around(c, w, h, 4 * u, 2.4 * u, s => c.fillRect(s / 4, 0, s / 2, 4 * u), () => { c.fillRect(0, 0, 4 * u, 4 * u); c.clearRect(u, u, 2 * u, 2 * u) }) },
  { id: 'checker', name: '체크무늬', pad: all(4), draw: (c, w, h, u) => around(c, w, h, 4 * u, 4 * u, s => { c.fillRect(0, 0, s / 2, 2 * u); c.fillRect(s / 2, 2 * u, s / 2, 2 * u) }) },
  { id: 'caution', name: '주의 표시', pad: all(5), draw: (c, w, h, u) => { between(c, w, h, 5 * u, () => { for (const [x, s] of spots(w + h, 9 * u)) poly(c, [[x - h, h], [x - h + s / 2, h], [x + s / 2, 0], [x, 0]]) }); box(c, w, h, Math.max(1, u * 0.7)); box(c, w, h, Math.max(1, u * 0.7), 4.3 * u) } },
  { id: 'triangles', name: '세모', pad: all(4), draw: (c, w, h, u) => around(c, w, h, 4 * u, 5 * u, s => poly(c, [[0, 0], [s, 0], [s / 2, 4 * u]]), () => poly(c, [[0, 0], [4 * u, 0], [0, 4 * u]])) },
  { id: 'dots-round', name: '동그라미', pad: all(4), draw: (c, w, h, u) => around(c, w, h, 4 * u, 5 * u, s => disc(c, s / 2, 2 * u, 1.7 * u), () => disc(c, 2 * u, 2 * u, 1.7 * u)) },
  { id: 'stars', name: '별', pad: all(6), draw: (c, w, h, u) => around(c, w, h, 6 * u, 7 * u, s => star(c, s / 2, 3.2 * u, 3 * u), () => star(c, 3 * u, 3.2 * u, 3 * u)) },
  { id: 'hearts', name: '하트', pad: all(6), draw: (c, w, h, u) => around(c, w, h, 6 * u, 7 * u, s => heart(c, s / 2, 3 * u, 2.5 * u), () => heart(c, 3 * u, 3 * u, 2.5 * u)) },
  { id: 'scallop', name: '레이스', pad: all(5), draw: (c, w, h, u) => { box(c, w, h, u); around(c, w, h, 5 * u, 6 * u, s => { c.lineWidth = u; c.beginPath(); c.ellipse(s / 2, u, s / 2, 3 * u, 0, 0, Math.PI); c.stroke() }, () => { c.lineWidth = u; c.beginPath(); c.arc(0, 0, 5 * u, 0, Math.PI / 2); c.stroke() }) } }
]

const mid = (h, u, points) => points.map(([x, y]) => [x, Math.min(h - u / 2, Math.max(u / 2, y))])
const SHAPES = [
  { id: 'arrow-right', name: '오른쪽 화살표', pad: (h, u) => [2 * u, h * 0.2 + u, h * 0.5], draw: (c, w, h, u) => shape(c, u, mid(h, u, [[u / 2, h * 0.2], [w - h * 0.5, h * 0.2], [w - h * 0.5, 0], [w - u, h / 2], [w - h * 0.5, h], [w - h * 0.5, h * 0.8], [u / 2, h * 0.8]])) },
  { id: 'arrow-left', name: '왼쪽 화살표', pad: (h, u) => [h * 0.5, h * 0.2 + u, 2 * u], draw: (c, w, h, u) => { c.translate(w, 0); c.scale(-1, 1); SHAPES[0].draw(c, w, h, u) } },
  { id: 'pentagon', name: '오각형 표지', pad: (h, u) => [2 * u, u, h * 0.4], draw: (c, w, h, u) => shape(c, u, mid(h, u, [[u / 2, 0], [w - h * 0.4, 0], [w - u, h / 2], [w - h * 0.4, h], [u / 2, h]])) },
  { id: 'hexagon', name: '육각형', pad: (h, u) => [h * 0.35, u, h * 0.35], draw: (c, w, h, u) => shape(c, u, mid(h, u, [[h * 0.35, 0], [w - h * 0.35, 0], [w - u, h / 2], [w - h * 0.35, h], [h * 0.35, h], [u, h / 2]])) },
  { id: 'flag', name: '깃발', pad: (h, u) => [2 * u, u, h * 0.4], draw: (c, w, h, u) => shape(c, u, mid(h, u, [[u / 2, 0], [w - u, 0], [w - h * 0.32, h / 2], [w - u, h], [u / 2, h]])) },
  { id: 'ribbon', name: '리본', pad: (h, u) => [h * 0.46, u, h * 0.46], draw(c, w, h, u) {
    const a = h * 0.4, d = h * 0.18
    for (const right of [0, 1]) { c.save(); if (right) { c.translate(w, 0); c.scale(-1, 1) } shape(c, u, mid(h, u, [[a, d], [u, d], [a * 0.45, (h + d) / 2], [u, h], [a * 0.98, h]])); c.restore() }
    c.clearRect(a - u, 0, w - 2 * a + 2 * u, h - d); c.lineWidth = u; c.strokeRect(a - u / 2, u / 2, w - 2 * a + u, h - d - u)
    c.clearRect(a, h - d + 1, w - 2 * a, d)
  }, low: 0.18 },
  { id: 'tag', name: '꼬리표', pad: (h, u) => [h * 0.55, u, 2 * u], draw: (c, w, h, u) => { shape(c, u, mid(h, u, [[h * 0.3, 0], [w - u / 2, 0], [w - u / 2, h], [h * 0.3, h], [u / 2, h * 0.7], [u / 2, h * 0.3]])); c.beginPath(); c.arc(h * 0.3, h / 2, h * 0.1, 0, 7); c.stroke() } },
  { id: 'ticket', name: '티켓', pad: (h, u) => [h * 0.26, u, h * 0.26], draw: (c, w, h, u) => { const r = h * 0.18, e = u / 2; c.lineWidth = u; c.beginPath(); c.moveTo(e, e); c.lineTo(w - e, e); c.arc(w - e, h / 2, r, -Math.PI / 2, Math.PI / 2, true); c.lineTo(w - e, h - e); c.lineTo(e, h - e); c.arc(e, h / 2, r, Math.PI / 2, -Math.PI / 2, true); c.closePath(); c.stroke() } },
  { id: 'concave', name: '오목한 모서리', pad: (h, u) => [h * 0.2, u * 1.5, h * 0.2], draw: (c, w, h, u) => { const r = h * 0.2, e = u / 2; c.lineWidth = u; c.beginPath(); for (const [x, y, a] of [[e, e, 0], [e, h - e, 3], [w - e, h - e, 2], [w - e, e, 1]]) c.arc(x, y, r, (a * Math.PI) / 2, ((a + 1) * Math.PI) / 2); c.closePath(); c.stroke() } },
  { id: 'cut', name: '깎은 모서리', pad: (h, u) => [h * 0.14, u * 1.5, h * 0.14], draw: (c, w, h, u) => { const r = h * 0.18, e = u / 2; shape(c, u, [[r, e], [w - r, e], [w - e, r], [w - e, h - r], [w - r, h - e], [r, h - e], [e, h - r], [e, r]]) } },
  { id: 'fold', name: '접힌 메모', pad: (h, u) => [2 * u, u, h * 0.28], draw: (c, w, h, u) => { const r = h * 0.28, e = u / 2; shape(c, u, [[e, e], [w - r, e], [w - e, r], [w - e, h - e], [e, h - e]]); path(c, u, [[w - r, e], [w - r, r], [w - e, r]]) } },
  { id: 'shadow', name: '그림자 네모', pad: (h, u) => [2 * u, u, 5 * u], low: 0.08, draw: (c, w, h, u) => { const d = h * 0.08; c.fillRect(d, d, w - d, h - d); c.clearRect(u, u, w - d - 2 * u, h - d - 2 * u); c.lineWidth = u; c.strokeRect(u / 2, u / 2, w - d - u, h - d - u) } },
  { id: 'receipt', name: '뜯은 종이', pad: (h, u) => [h * 0.14, u, h * 0.14], draw(c, w, h, u) { const t = h * 0.1, n = 5, e = u / 2, side = Array.from({ length: 2 * n + 1 }, (_, i) => [i % 2, e + (i * (h - 2 * e)) / (2 * n)]); shape(c, u, [...side.map(([k, y]) => [w - e - k * t, y]), ...side.toReversed().map(([k, y]) => [e + k * t, y])]) } },
  { id: 'bubble', name: '말풍선', pad: (h, u) => [3 * u, u, 3 * u], low: 0.2, draw(c, w, h, u) { const b = h * 0.8, r = h * 0.18, e = u / 2, x = Math.min(w * 0.3, h * 0.6); c.lineWidth = u; c.lineJoin = 'round'; c.beginPath(); c.moveTo(r, e); c.arcTo(w - e, e, w - e, b, r); c.arcTo(w - e, b, r, b, r); c.lineTo(x + h * 0.22, b); c.lineTo(x, h - u); c.lineTo(x + h * 0.04, b); c.arcTo(e, b, e, e, r); c.arcTo(e, e, w, e, r); c.closePath(); c.stroke() } },
  { id: 'corners', name: '모서리 표시', pad: all(2), draw: (c, w, h, u) => { const s = h * 0.28; for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { c.fillRect(x ? w - s : 0, y ? h - u : 0, s, u); c.fillRect(x ? w - u : 0, y ? h - s : 0, u, s) } } },
  { id: 'corner-blocks', name: '모서리 네모', pad: (h, u) => [4 * u, u * 1.5, 4 * u], draw: (c, w, h, u) => { box(c, w, h, u); for (const x of [0, w - 4 * u]) for (const y of [0, h - 4 * u]) c.fillRect(x, y, 4 * u, 4 * u) } },
  { id: 'brackets', name: '대괄호', pad: (h, u) => [h * 0.2, 0, h * 0.2], draw: (c, w, h, u) => { const s = h * 0.16, e = u * 0.75; for (const k of [0, 1]) path(c, 1.5 * u, [[s, e], [e, e], [e, h - e], [s, h - e]].map(([x, y]) => [k ? w - x : x, y])) } },
  { id: 'braces', name: '중괄호', pad: (h, u) => [h * 0.26, 0, h * 0.26], draw: (c, w, h, u) => { const s = h * 0.1, e = u * 0.75; c.lineWidth = 1.5 * u; for (const k of [0, 1]) { const x = v => k ? w - v : v; c.beginPath(); c.moveTo(x(2 * s), e); c.quadraticCurveTo(x(s), e, x(s), e + s); c.lineTo(x(s), h / 2 - s); c.quadraticCurveTo(x(s), h / 2, x(e), h / 2); c.quadraticCurveTo(x(s), h / 2, x(s), h / 2 + s); c.lineTo(x(s), h - e - s); c.quadraticCurveTo(x(s), h - e, x(2 * s), h - e); c.stroke() } } }
]

export const DRAWN = [{ title: '기본 선', frames: LINES }, { title: '위아래 선', frames: ROWS }, { title: '무늬', frames: PATTERNS }, { title: '모양', frames: SHAPES }]
export const drawnFrame = id => DRAWN.flatMap(g => g.frames).find(f => f.id === id)

const layerOf = (w, h) => new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))).getContext('2d', { willReadFrequently: true })
const unit = h => Math.max(1, Math.round(h / 40)) // 선 굵기. 18mm 테이프에서 3점
const scaleOf = (f, h) => f.isPixel ? Math.max(1, Math.round(h / 56)) : (h * f.size) / f.thick

/** 높이 h 인 라벨에서 테두리가 차지하는 폭. 글자는 이 안쪽에 놓는다. */
export function frameSpace(f, h) {
  const gap = Math.max(1, Math.round(h * 0.045))
  const [left, y, right] = f.pad ? f.pad(h, unit(h)) : [f.side, f.thick, f.side].map(v => v * scaleOf(f, h))
  const top = Math.round(y + gap)
  return { left: Math.round(left + 2 * gap), right: Math.round(right + 2 * gap), top, bottom: Math.round(top + h * (f.low ?? 0)) }
}

/** ctx 의 x 자리에 w × h 크기 테두리를 그린다. image 는 그림으로 된 테두리의 견본이다. */
export function drawFrame(ctx, f, x, w, h, u = unit(h)) {
  const c = layerOf(w, h)
  if (f.draw) f.draw(c, w, h, u); else spread(c, f, w, h)
  const d = c.getImageData(0, 0, c.canvas.width, c.canvas.height)
  const limit = f.draw ? 120 : 90 // 그림은 줄이면 가는 선이 옅어진다
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > limit ? 255 : 0 // 흐린 가장자리가 남으면 선 굵기가 들쭉날쭉하다
  c.putImageData(d, 0, 0)
  ctx.drawImage(c.canvas, Math.round(x), 0)
}

/** 견본의 네 모서리는 그대로 두고 그 사이는 무늬 한 칸을 되풀이한다. 견본은 모서리, 한 칸, 모서리 차례로 놓여 있다. */
function spread(c, f, w, h) {
  const s = scaleOf(f, h), { image: g, cx, cy } = f, px = g.width - 2 * cx, py = g.height - 2 * cy
  const near = (c, len) => Math.min(Math.round(c * s), Math.floor(len / 2)) / s, cw = near(cx, w), ch = near(cy, h), W = w - 2 * cw * s, H = h - 2 * ch * s // 테이프가 좁으면 모서리의 바깥쪽만 쓴다
  c.imageSmoothingEnabled = !f.isPixel; c.imageSmoothingQuality = 'high'
  for (const right of [0, 1]) for (const low of [0, 1]) c.drawImage(g, right ? g.width - cw : 0, low ? g.height - ch : 0, cw, ch, right ? w - cw * s : 0, low ? h - ch * s : 0, cw * s, ch * s)
  const band = Math.min(f.thick, cy), side = Math.min(f.thick, cx)
  if (W > 0.5) for (const [x, len] of whole(spots(W, px * s))) for (const low of [0, 1]) c.drawImage(g, cx, low ? g.height - band : 0, px, band, cw * s + x, low ? h - band * s : 0, len, band * s)
  if (H > 0.5) for (const [y, len] of whole(spots(H, py * s))) for (const right of [0, 1]) c.drawImage(g, right ? g.width - side : 0, cy, side, py, right ? w - side * s : 0, ch * s + y, side * s, len)
}
