// 템플릿 묶음에서 템플릿, 그림, 글꼴을 불러온다.
import { fontsOf } from '../core/draw-template.js'
import { parseLbx } from '../core/lbx.js'

const at = p => 'app://local/library/' + p.split('/').map(encodeURIComponent).join('/')
const loadedFonts = new Map()

/** 템플릿 묶음의 글꼴을 이름만 등록한다. 파일은 처음 쓸 때 읽는다. */
export function registerFonts(fonts) {
  const families = new Set(fonts.map(f => f.family))
  for (const family of families) {
    const own = fonts.filter(f => f.family === family)
    for (const f of own) {
      if (loadedFonts.has(f.file)) continue
      const face = new FontFace(f.family, `url("${at('fonts/' + f.file)}")`, { weight: f.bold ? '700' : '400', style: f.italic ? 'italic' : 'normal' })
      loadedFonts.set(f.file, face); document.fonts.add(face)
    }
  }
  return [...families].sort()
}

export async function loadTemplate(item) {
  const r = await fetch(at(`items/${item.id}/label.xml`))
  if (!r.ok) throw new Error('템플릿 파일이 없습니다. 템플릿 묶음을 다시 추가하세요.')
  const doc = parseLbx(await r.text()), images = {}
  let missing = 0
  await Promise.all([
    ...new Set(doc.objects.filter(o => o.file).map(o => o.file))].map(async file => {
    const g = await fetch(at(`items/${item.id}/${file}`)).catch(() => null)
    try { images[file] = await createImageBitmap(await g.blob()) } catch { missing++ }
  }))
  await Promise.all(fontsOf(doc).map(f => document.fonts.load(f, 'Ag가').catch(() => {})))
  return { doc, images, missing }
}

export const thumbnail = item => item.lang === 'mine' ? null : at(`items/${item.id}/ref.png`)
