import { paint } from '../core/canvas.js'
import { drawTemplate, drawWhole } from '../core/draw-template.js'
import { findTape } from '../core/tape.js'
import { api } from './api.js'
import { loadTemplate, registerFonts, thumbnail } from './load.js'

const q = new URLSearchParams(location.search), part = +q.get('part'), of = +q.get('of'), step = +q.get('step')
const isMine = q.get('mine') === '1' // .workspace/mine/ 에 둔 기준 그림과 비교한다
const { items, fonts } = await api.library()
registerFonts(fonts)

/** 검은 점마다 상대 그림의 r 점 안에 검은 점이 있는 비율. 양쪽의 조화 평균을 쓴다. */
function similarity(a, b, r) {
  const near = m => { // r 만큼 넓힌 그림을 누적합으로 구한다
    const W = m.width + 1, sum = new Int32Array(W * (m.height + 1))
    for (let y = 0; y < m.height; y++) { let row = 0; for (let x = 0; x < m.width; x++) { row += m.black[y * m.width + x]; sum[(y + 1) * W + x + 1] = sum[y * W + x + 1] + row } }
    const c = (v, n) => Math.min(Math.max(v, 0), n)
    return (x, y) => { const [l, t, R, B] = [c(x - r, m.width), c(y - r, m.height), c(x + r + 1, m.width), c(y + r + 1, m.height)]; return sum[B * W + R] - sum[t * W + R] - sum[B * W + l] + sum[t * W + l] > 0 }
  }
  const hit = (m, isNear) => { let n = 0, ok = 0; m.black.forEach((v, i) => { if (v) { n++; if (isNear(i % m.width, Math.floor(i / m.width))) ok++ } }); return n ? ok / n : 1 }
  const p = hit(a, near(b)), s = hit(b, near(a))
  return p + s ? (2 * p * s) / (p + s) : 0
}

async function reference(item) {
  const img = await createImageBitmap(await (await fetch(isMine ? `/.workspace/mine/${encodeURIComponent(item.name)}.png` : thumbnail(item))).blob())
  const c = new OffscreenCanvas(img.width, img.height), ctx = c.getContext('2d')
  ctx.drawImage(img, 0, 0)
  const d = ctx.getImageData(0, 0, img.width, img.height).data
  return { width: img.width, height: img.height, black: Uint8Array.from({ length: img.width * img.height }, (_, i) => d[i * 4] < 128 ? 1 : 0) }
}

const out = []
for (const item of items.filter((x, i) => x.lang !== 'open' && (x.lang === 'mine') === isMine && i % step === 0).filter((_, i) => i % of === part)) {
  try {
    const { doc, images, missing } = await loadTemplate(item), ref = await reference(item)
    if (missing) throw new Error(`그림 ${missing}개가 없습니다`)
    const dpi = (Math.max(ref.width, ref.height) * 72) / Math.max(doc.width, doc.length)
    const rounded = [180, 300, 360].reduce((a, b) => Math.abs(b - dpi) < Math.abs(a - dpi) ? b : a)
    const whole = drawWhole(doc, rounded, { images }), result = { id: item.id, name: item.name, score: similarity(ref, whole, Math.round(rounded / 90)) }
    if (isMine || result.score < 0.9) { const c = document.createElement('canvas'); paint(c, whole, '#ffffff', '#000000'); result.png = c.toDataURL() }
    try { if (!drawTemplate(doc, findTape(18), { images }).black.some(Boolean)) throw new Error('18mm 라벨이 비어 있습니다') } catch (e) { if (!['tooLong', 'barcode'].includes(e.code)) throw e; result.isLong = true }
    out.push(result)
  } catch (e) { out.push({ id: item.id, name: item.name, score: 0, error: String(e.message ?? e) }) }
}
ggulbam.checked(out)
