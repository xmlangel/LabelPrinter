// P-touch 에 내장된 클립아트와 테두리. 그림은 템플릿 묶음에 있고, 글꼴로 된 클립아트는 글자로 그린다.
const at = p => 'app://local/library/' + p.split('/').map(encodeURIComponent).join('/')
const RATIOS = [1, 1.3, 1.7, 2.2, 2.8, 8], PX = 5 // tools/import-clips.swift 와 같아야 한다. PX: 그림의 1pt
const FONT_BOX = 512, ASCENT = 0.811 // 글꼴의 기준선 위 높이

const bitmapOf = async path => {
  const r = await fetch(at(path))
  if (!r.ok) throw new Error('클립아트 파일이 없습니다. 템플릿 묶음을 다시 추가하세요.')
  return createImageBitmap(await r.blob())
}
const canvas = (w, h) => {
  const c = new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))), ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#000'
  return ctx
}

export const clipThumb = clip => at(`clips/${clip.file}`)

/** 클립아트가 놓일 네모 전체를 그림으로 준다. */
export async function clipImage(clip) {
  if (clip.file) return bitmapOf(`clips/${clip.file}`)
  const font = `${FONT_BOX}px "${clip.font}"`, text = String.fromCodePoint(clip.code)
  if (!(await document.fonts.load(font, text)).length) throw new Error('클립아트 글꼴이 없습니다. 템플릿 묶음을 다시 추가하세요.')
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

/** 테두리를 w × h pt 크기에 맞춘다. 양 끝은 그대로 두고 가운데 길이만 달라진다. */
async function frameImage({ category, style }, w, h) {
  const isFixed = !category.startsWith('SPECIAL'), ratio = w / h
  if (isFixed) { // 두께가 정해져 있다. 네 귀퉁이를 잘라 붙인다
    const image = await bitmapOf(`frames/${category}-${style}.png`), W = Math.round(w * PX), H = Math.round(h * PX), ctx = canvas(W, H)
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

/** 템플릿 안의 내장 그림. 모르는 종류면 null. */
export async function builtIn(o) {
  const isSide = o.angle % 180 !== 0, [w, h] = isSide ? [o.h, o.w] : [o.w, o.h]
  const image = o.clip ? await clipImage(o.clip) : o.frame ? await frameImage(o.frame, w, h) : null
  if (!image || !o.angle) return image
  const ctx = isSide ? canvas(image.height, image.width) : canvas(image.width, image.height)
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2); ctx.rotate((o.angle * Math.PI) / 180)
  ctx.drawImage(image, -image.width / 2, -image.height / 2)
  return ctx.canvas.transferToImageBitmap()
}

/** 고를 수 있는 클립아트. [{ title, clips }] */
export async function clipList() {
  const r = await fetch(at('clips.json')).catch(() => null)
  return r?.ok ? r.json() : []
}
