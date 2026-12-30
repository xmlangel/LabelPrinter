// 템플릿 묶음에서 템플릿, 그림, 글꼴을 불러온다.
import { builtIn } from './art.js'
import { fontsOf } from '../core/draw-template.js'
import { parseLbx } from '../core/lbx.js'

const OPEN = 'app://local/assets/templates/' // 기본 템플릿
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
  const r = await fetch(item.lang === 'open' ? `${OPEN}${item.id}.xml` : at(`items/${item.id}/label.xml`))
  if (!r.ok) throw new Error('템플릿 파일이 없습니다. 템플릿 묶음을 다시 추가하세요.')
  const doc = parseLbx(await r.text()), images = {}
  let missing = 0
  await Promise.all([...new Map(doc.objects.filter(o => o.file).map(o => [o.file, o])).values()].map(async o => {
    try {
      const g = item.lang === 'open' ? null : await fetch(at(`items/${item.id}/${o.file}`))
      const image = g?.ok ? await createImageBitmap(await g.blob()) : await builtIn(o) // 가져온 템플릿은 그림이 있고, 직접 넣은 것은 내장 그림을 찾는다
      if (image) images[o.file] = image; else missing++
    } catch { missing++ }
  }))
  await Promise.all(fontsOf(doc).map(f => document.fonts.load(f, 'Ag가').catch(() => {})))
  return { doc, images, missing }
}

export const thumbnail = item => ['open', 'mine'].includes(item.lang) ? null : at(`items/${item.id}/ref.png`)
