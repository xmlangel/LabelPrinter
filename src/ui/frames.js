// 고를 수 있는 테두리. 직접 그리는 것, 손그림(Rough.js), 오픈소스 그림(assets/frames)을 한 목록으로 모은다.
import rough from 'roughjs'
import { DRAWN } from '../core/frames.js'

const AT = 'app://local/assets/frames/'
const sketch = (id, name, n, more, draw) => ({ id: `sketch-${id}`, name, pad: (h, u) => [n * u, n * u, n * u], draw(c, w, h, u) {
  const line = { roughness: h / 90, bowing: 0.6, strokeWidth: u, seed: 7, stroke: '#000', ...more(u) }
  draw(rough.canvas(c.canvas), w, h, 1.6 * u, line)
} })
const rect = (r, w, h, d, o) => r.rectangle(d, d, w - 2 * d, h - 2 * d, o)
const SKETCH = [
  sketch('box', '손그림 네모', 3, () => ({}), rect),
  sketch('single', '손그림 한 줄', 3, () => ({ disableMultiStroke: true }), rect),
  sketch('thick', '손그림 굵은 네모', 4, u => ({ strokeWidth: 1.8 * u, seed: 11 }), rect),
  sketch('dash', '손그림 점선', 3, u => ({ strokeLineDash: [5 * u, 3 * u], disableMultiStroke: true }), rect),
  sketch('double', '손그림 두 줄', 6, () => ({ disableMultiStroke: true }), (r, w, h, d, o) => { rect(r, w, h, d, o); rect(r, w, h, d * 2.7, { ...o, seed: 23 }) }),
  { ...sketch('under', '손그림 밑줄', 0, () => ({ seed: 5 }), (r, w, h, d, o) => r.line(d, h - 2 * d, w - d, h - 2 * d, o)), low: 0.14 }
]

export async function frameList() {
  const open = await (await fetch(`${AT}frames.json`)).json()
  await Promise.all(open.flatMap(g => g.frames).map(async f => { f.image = await createImageBitmap(await (await fetch(AT + f.file)).blob()) }))
  return [...DRAWN, { title: '손그림', frames: SKETCH }, ...open]
}
