// 클립아트와 테두리. 오픈소스 클립아트는 앱에 들어 있고(assets/clips), P-touch 의 것은 예전에 가져온 컴퓨터에만 있다. 글꼴로 된 클립아트는 글자로 그린다.
import { drawFrame, drawnFrame } from '../core/frames.js'
import { isWeb } from './api.js'

const OPEN = '/assets/clips/'
const OPEN_FONTS = { 'Label Noto Emoji': ['NotoEmoji.ttf', '300 700'], 'Label Material Icons': ['materialdesignicons.woff2', '400'] }
for (const [family, [file, weight]] of Object.entries(OPEN_FONTS)) document.fonts.add(new FontFace(family, `url("${OPEN}${file}")`, { weight }))
const at = p => '/library/' + p.split('/').map(encodeURIComponent).join('/')
const RATIOS = [1, 1.3, 1.7, 2.2, 2.8, 8], PX = 5 // P-touch 테두리 견본의 비율. PX: 그림의 1pt
const FONT_BOX = 512, ASCENT = 0.811 // 글꼴의 기준선 위 높이

const bitmapOf = async path => {
  const r = await fetch(at(path))
  if (!r.ok) throw new Error('이 컴퓨터에 없는 P-touch 클립아트입니다.')
  return createImageBitmap(await r.blob())
}
const canvas = (w, h) => {
  const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#000'
  return ctx
}

/** 글꼴로 된 클립아트의 글자. U+FE0E 를 붙이지 않으면 컴퓨터의 컬러 이모지로 바뀔 수 있다. */
export const clipText = clip => String.fromCodePoint(clip.code) + (clip.font === 'Label Noto Emoji' ? '\uFE0E' : '')

export const clipThumb = clip => at(`clips/${clip.file}`)

/** 클립아트가 놓일 네모 전체를 그림으로 준다. */
export async function clipImage(clip) {
  if (clip.file) return bitmapOf(`clips/${clip.file}`)
  const font = `${FONT_BOX}px "${clip.font}"`, text = clipText(clip)
  if (!(await document.fonts.load(font, text)).length) throw new Error('이 컴퓨터에 없는 클립아트 글꼴입니다.')
  if (clip.font in OPEN_FONTS) { // 글꼴마다 자리가 달라 넉넉히 그린다. 남는 자리는 trimmed 가 잘라 낸다
    const ctx = canvas(FONT_BOX * 2, FONT_BOX * 2)
    ctx.font = font; ctx.fillText(text, FONT_BOX / 2, FONT_BOX * 1.4)
    return ctx.canvas.transferToImageBitmap()
  }
  const ctx = canvas(FONT_BOX, FONT_BOX)
  ctx.font = font; ctx.fillText(text, 0, FONT_BOX * ASCENT)
  return ctx.canvas.transferToImageBitmap()
}

/** 흰 가장자리를 잘라 낸다. */
export async function trimmed(image) {
  const { width: w, height: h } = image, ctx = canvas(w, h)
  ctx.drawImage(image, 0, 0)
  const p = ctx.getImageData(0, 0, w, h).data
  let [l, t, r, b] = [w, h, -1, -1]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 1] < 200) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = y }
  return r < 0 ? image : createImageBitmap(ctx.canvas, l, t, r - l + 1, b - t + 1)
}

// P-touch 의 일반적인 선과 무늬는 그림이 없는 컴퓨터에서 직접 그린 테두리로 대신한다. [테두리, 선 굵기(그림의 점)]
const PLAIN = {
  SIMPLE: { 0: ['box', 4], 1: ['box', 8], 2: ['box', 14], 3: ['round', 4], 4: ['round', 8], 5: ['round', 14], 6: ['double', 4], 7: ['double', 6], 8: ['double-out', 4], 9: ['dots', 4], 10: ['dash', 8], 11: ['dash-thick', 5], 12: ['rule-slant', 5], 14: ['rule-double', 5], 16: ['rule-diamond', 5], 17: ['rule-square', 6], 19: ['rule-scallop', 4], 20: ['rule-zigzag', 4] },
  THIN: { 0: ['zigzag', 2], 3: ['lattice', 3], 5: ['stripes', 4], 6: ['stars', 3], 10: ['checker', 4], 14: ['double-in', 4], 15: ['double-round', 4] }
}

/** 테두리를 w × h pt 크기에 맞춘다. 양 끝은 그대로 두고 가운데 길이만 달라진다. */
async function frameImage({ category, style }, w, h) {
  const isFixed = !category.startsWith('SPECIAL'), ratio = w / h
  if (isFixed) { // 두께가 정해져 있다. 네 귀퉁이를 잘라 붙인다
    const W = Math.round(w * PX), H = Math.round(h * PX), ctx = canvas(W, H), plain = PLAIN[category]?.[style]
    const image = await bitmapOf(`frames/${category}-${style}.png`).catch(e => { if (!plain) throw e })
    if (!image) { drawFrame(ctx, drawnFrame(plain[0]), 0, W, H, plain[1]); return ctx.canvas.transferToImageBitmap() }
    const cw = Math.min(Math.ceil(W / 2), image.width / 2), ch = Math.min(Math.ceil(H / 2), image.height / 2)
    if (W > image.width || H > image.height) ctx.drawImage(image, image.width / 2 - 1, 0, 2, image.height, 0, 0, W, H) // 견본보다 크면 가운데를 늘린다
    for (const right of [0, 1]) for (const low of [0, 1]) ctx.drawImage(image, right ? image.width - cw : 0, low ? image.height - ch : 0, cw, ch, right ? W - cw : 0, low ? H - ch : 0, cw, ch)
    return ctx.canvas.transferToImageBitmap()
  }
  const isLong = ratio >= 2.8, near = RATIOS.slice(0, -1).map((r, i) => [Math.abs(Math.log(ratio / r)), i]).sort((a, b) => a[0] - b[0])[0][1]
  const image = await bitmapOf(`frames/${category}-${style}-${isLong ? RATIOS.length - 1 : near}.png`), H = image.height
  if (!isLong || ratio >= RATIOS.at(-1)) return image // 그릴 때 자리에 맞춰 늘어난다
  const W = Math.round(H * ratio), half = Math.ceil(W / 2), ctx = canvas(W, H)
  ctx.drawImage(image, 0, 0, half, H, 0, 0, half, H)
  ctx.drawImage(image, image.width - half, 0, half, H, W - half, 0, half, H)
  return ctx.canvas.transferToImageBitmap()
}

/** 흰 가장자리를 잘라 낸 뒤, 비율(폭/높이)이 ratio 인 네모 가운데에 놓는다. */
async function centered(image, ratio) {
  const i = await trimmed(image), h = Math.max(i.height, i.width / ratio), ctx = canvas(h * ratio, h)
  ctx.drawImage(i, (ctx.canvas.width - i.width) / 2, (ctx.canvas.height - i.height) / 2)
  return ctx.canvas.transferToImageBitmap()
}

/** 템플릿 안의 내장 그림. 모르는 종류면 null. */
export async function builtIn(o) {
  const isSide = o.angle % 180 !== 0, [w, h] = isSide ? [o.h, o.w] : [o.w, o.h]
  const image = o.clip ? o.clip.font in OPEN_FONTS ? await centered(await clipImage(o.clip), w / h) : await clipImage(o.clip) : o.frame ? await frameImage(o.frame, w, h) : null
  if (!image || !o.angle) return image
  const ctx = isSide ? canvas(image.height, image.width) : canvas(image.width, image.height)
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2); ctx.rotate((o.angle * Math.PI) / 180)
  ctx.drawImage(image, -image.width / 2, -image.height / 2)
  return ctx.canvas.transferToImageBitmap()
}

/** 고를 수 있는 클립아트. [{ title, clips }] */
export async function clipList() {
  const lists = await Promise.all([`${OPEN}clips.json`, ...(isWeb ? [] : [at('clips.json')])].map(async url => {
    const r = await fetch(url).catch(() => null)
    return r?.ok ? r.json() : []
  }))
  return lists.flat()
}
