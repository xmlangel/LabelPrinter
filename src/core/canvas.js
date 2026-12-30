import { fail } from './errors.js'
import { tooLong } from './printer.js'
import { MAX_DOTS } from './tape.js'

export function newCanvas(width, height) {
  if (!(width > 0)) throw fail('empty')
  const c = new OffscreenCanvas(width, height), ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, width, height); ctx.fillStyle = '#000'
  return ctx
}

/** 절반 밝기를 기준으로 흑백을 나눈다. */
export function toBitmap(ctx, { limit = true } = {}) {
  const { width, height } = ctx.canvas
  if (limit && width > MAX_DOTS) throw tooLong(width)
  const p = ctx.getImageData(0, 0, width, height).data, black = new Uint8Array(width * height)
  for (let i = 0; i < black.length; i++) black[i] = p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114 < 128 ? 1 : 0
  return { width, height, black }
}

/** 화면에 보여 줄 때 테이프 색과 글자색을 입힌다. */
export function paint(canvas, bitmap, paper, ink) {
  canvas.width = bitmap.width; canvas.height = bitmap.height
  const ctx = canvas.getContext('2d'), d = ctx.createImageData(bitmap.width, bitmap.height)
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), on = rgb(ink), off = rgb(paper)
  for (let i = 0; i < bitmap.black.length; i++) { d.data.set(bitmap.black[i] ? on : off, i * 4); d.data[i * 4 + 3] = 255 }
  ctx.putImageData(d, 0, 0)
}
