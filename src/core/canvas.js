import { fail } from './errors.js'
import { tooLong } from './printer.js'
import { MAX_PREVIEW_DOTS } from './tape.js'

export function newCanvas(width, height) {
  if (!(width > 0)) throw fail('empty')
  if (width > MAX_PREVIEW_DOTS) throw tooLong(width)
  const c = new OffscreenCanvas(width, height), ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); ctx.fillStyle = '#000'
  return ctx
}

/** 절반 밝기를 기준으로 흑백을 나눈다. 인쇄할 수 있는 길이인지는 보지 않는다. */
export function toBitmap(ctx) {
  const { width, height } = ctx.canvas
  const p = ctx.getImageData(0, 0, width, height).data, black = new Uint8Array(width * height)
  for (let i = 0; i < black.length; i++) black[i] = p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114 < 128 ? 1 : 0
  return { width, height, black }
}

/** 좌우의 빈 부분을 잘라 내고 양쪽에 side 점만큼 여백을 둔다. */
export function withSideMargin(bitmap, side) {
  const { width, height, black } = bitmap, hasInk = x => { for (let y = 0; y < height; y++) if (black[y * width + x]) return true; return false }
  let left = 0, right = width - 1
  while (left <= right && !hasInk(left)) left++
  if (left > right) return bitmap // 빈 라벨
  while (!hasInk(right)) right--
  const w = right - left + 1 + 2 * side, out = new Uint8Array(w * height)
  if (w > MAX_PREVIEW_DOTS) throw tooLong(w)
  for (let y = 0; y < height; y++) out.set(black.subarray(y * width + left, y * width + right + 1), y * w + side)
  return { width: w, height, black: out }
}

/** 화면에 보여 줄 때 테이프 색과 글자색을 입힌다. */
export function paint(canvas, bitmap, paper, ink) {
  canvas.width = bitmap.width; canvas.height = bitmap.height
  const ctx = canvas.getContext('2d'), d = ctx.createImageData(bitmap.width, bitmap.height)
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), on = rgb(ink), off = rgb(paper)
  for (let i = 0; i < bitmap.black.length; i++) { d.data.set(bitmap.black[i] ? on : off, i * 4); d.data[i * 4 + 3] = 255 }
  ctx.putImageData(d, 0, 0)
}
