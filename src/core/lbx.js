// P-touch Editor 템플릿(.lbx)의 label.xml 을 읽는다. 길이는 모두 pt, 원점은 왼쪽 위다.
import { fail } from './errors.js'

const kids = e => e ? [...e.children] : []
const child = (e, name) => kids(e).find(k => k.nodeName === name)
const attr = (e, k) => e?.getAttribute(k) ?? ''
const pt = (e, k) => parseFloat(attr(e, k)) || 0
const nums = s => s.split(' ').map(v => parseFloat(v)).filter(Number.isFinite)

const ART = new Set(['image:clipart', 'image:picture', 'draw:frame', 'text:arrangetext']) // 가져올 때 그림으로 뽑아 둔 요소

export function parseLbx(xml, today = new Date()) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const sheet = doc.getElementsByTagName('style:sheet')[0], paper = sheet?.getElementsByTagName('style:paper')[0], root = child(sheet, 'pt:objects')
  if (doc.getElementsByTagName('parsererror').length || !paper || !root || !pt(paper, 'width') || !pt(paper, 'height')) {
    throw fail('badTemplate', 'P-touch 라벨 템플릿이 아닙니다.')
  }
  const objects = [], fields = [], back = child(sheet, 'style:backGround')
  if (attr(back, 'brushStyle') !== 'NULL' && +attr(back, 'brushId') > 0) {
    objects.push({ type: 'rect', x: pt(back, 'x'), y: pt(back, 'y'), w: pt(back, 'width'), h: pt(back, 'height'), rx: 0, ry: 0, pen: 0, angle: 0, isFilled: true, isInverted: false })
  }
  let art = 0

  const add = (e, shape, field) => {
    const st = child(e, 'pt:objectStyle'), pen = child(st, 'pt:pen'), brush = child(st, 'pt:brush'), fill = attr(brush, 'style')
    objects.push({
      ...shape, field,
      x: pt(st, 'x'), y: pt(st, 'y'), w: pt(st, 'width'), h: pt(st, 'height'), angle: +attr(st, 'angle') || 0,
      pen: attr(pen, 'style') === 'NULL' ? 0 : pt(pen, 'widthX') || 0.5, isDashed: attr(pen, 'style') === 'DASH',
      isFilled: fill === 'SOLID' || (fill === 'PATTERN' && attr(brush, 'id') !== '0'),
      isWhite: fill === 'PATTERN' && attr(brush, 'id') === '0', // 0번 무늬는 바탕색으로 채운다
      isInverted: attr(st, 'ropMode') === 'NOTCOPYPEN' // 흰색으로 그린다
    })
  }
  const addField = (value, isBarcode) => fields.push({ id: fields.length, value, isBarcode }) - 1

  const read = e => {
    if (!child(e, 'pt:objectStyle')) return
    if (ART.has(e.nodeName)) return add(e, { type: 'art', file: `art-${art++}.png`, ...readArt(e) })
    switch (e.nodeName) {
      case 'pt:group': return kids(child(e, 'pt:objects')).forEach(read)
      case 'draw:rect': {
        const s = child(e, 'draw:rectStyle'), shape = attr(s, 'shape')
        return add(e, shape === 'ELLIPSE' ? { type: 'ellipse' } : { type: 'rect', rx: shape === 'ROUNDRECTANGLE' ? pt(s, 'roundnessX') / 2 : 0, ry: shape === 'ROUNDRECTANGLE' ? pt(s, 'roundnessY') / 2 : 0 })
      }
      case 'draw:poly': {
        const s = child(e, 'draw:polyStyle')
        const org = child(s, 'draw:polyOrgPos'), st = child(e, 'pt:objectStyle')
        // 점은 처음 그린 자리를 기준으로 적혀 있어, 옮기거나 늘린 지금 자리로 바꾼다
        const move = (v, k, size) => pt(st, k) + (v - pt(org, k)) * (pt(org, size) > 0.01 ? pt(st, size) / pt(org, size) : 1)
        const points = attr(child(s, 'draw:polyLinePoints'), 'points').split(' ').map(p => p.split(',').map(parseFloat)).filter(p => p.length === 2 && p.every(Number.isFinite))
          .map(([x, y]) => [move(x, 'x', 'width'), move(y, 'y', 'height')])
        return add(e, { type: 'poly', points, isClosed: attr(s, 'shape') === 'POLYGON' })
      }
      case 'text:text': {
        const t = readText(e)
        return add(e, { type: 'text', ...t }, addField(t.text, false))
      }
      case 'text:datetime': {
        const s = child(e, 'text:dateTimeStyle'), text = now(today, attr(s, 'mode') === 'TIME')
        const run = readRun(child(e, 'text:ptFontInfo'), text.length)
        return add(e, { type: 'text', text, runs: [run], align: attr(s, 'horizontalAlignment'), valign: attr(s, 'verticalAlignment') }, addField(text, false))
      }
      case 'barcode:barcode': {
        const s = child(e, 'barcode:barcodeStyle'), data = child(e, 'pt:data')?.textContent ?? ''
        return add(e, {
          type: 'barcode', protocol: attr(s, 'protocol'), data, module: pt(child(e, 'barcode:qrcodeStyle'), 'cellSize') || pt(s, 'barWidth') || 0.8,
          showsText: attr(s, 'humanReadable') === 'true', align: attr(s, 'humanReadableAlignment'), isNarrow: attr(s, 'barRatio') === '1:2'
        }, addField(data, true))
      }
      case 'image:image': {
        const s = child(e, 'image:imageStyle')
        return add(e, { type: 'image', file: attr(s, 'fileName'), isDithered: attr(child(s, 'image:mono'), 'operationKind') === 'ERRORDIFFUSION' })
      }
      case 'table:table': {
        const g = child(e, 'table:gridPosition')
        const cells = kids(child(e, 'table:cells')), cols = nums(attr(g, 'x')), rows = nums(attr(g, 'y'))
        const isBlack = c => kids(c).some(o => { const b = child(child(o, 'pt:objectStyle'), 'pt:brush'); return attr(b, 'style') === 'PATTERN' && +attr(b, 'id') > 0 })
        const filled = cells.filter(isBlack).map(c => { // 칸 번호는 1부터 센다
          const [x, y] = [+attr(c, 'addressX') - 1, +attr(c, 'addressY') - 1]
          return [cols[x], rows[y], cols[x + (+attr(c, 'spanX') || 1)], rows[y + (+attr(c, 'spanY') || 1)]]
        }).filter(c => c.every(Number.isFinite))
        add(e, { type: 'grid', cols, rows, filled })
        return cells.flatMap(kids).forEach(read)
      }
    }
  }
  kids(root).forEach(read)
  const isPortrait = attr(paper, 'orientation') === 'portrait'
  return {
    width: pt(paper, 'width'), length: attr(paper, 'autoLength') === 'true' ? autoLength(paper, back, objects, isPortrait) : pt(paper, 'height'), isPortrait,
    margins: [pt(paper, 'marginLeft'), pt(paper, 'marginRight')], objects, fields
  }
}

/** 길이가 자동이면 파일에는 최대 길이(1m)가 적혀 있다. 내용이 끝나는 곳에 여백을 더한 길이를 쓴다. */
function autoLength(paper, back, objects, isPortrait) {
  const [at, size] = isPortrait ? ['y', 'height'] : ['x', 'width'], [o1, o2] = isPortrait ? ['y', 'h'] : ['x', 'w']
  const end = pt(back, size) ? pt(back, at) + pt(back, size) : Math.max(0, ...objects.map(o => o[o1] + o[o2]))
  return end ? Math.min(pt(paper, 'height'), end + pt(paper, 'marginBottom')) : pt(paper, 'height')
}

/** P-touch 내장 클립아트와 테두리가 무엇인지 읽는다. */
function readArt(e) {
  if (e.nodeName === 'draw:frame') { const s = child(e, 'draw:frameStyle'); return { frame: { category: attr(s, 'category'), style: +attr(s, 'style') || 0 } } }
  const [kind, set, number] = attr(child(e, 'image:clipartStyle'), 'originalName').split(',')
  if (kind === 'FONT') return { clip: { font: set, code: +number } }
  return kind === 'BEC' ? { clip: { file: `${set}-${number}.png` } } : {}
}

function readRun(info, length) {
  const f = child(info, 'text:logFont'), x = child(info, 'text:fontExt')
  return { length, font: attr(f, 'name') || 'Arial', isBold: +attr(f, 'weight') >= 600, weight: +attr(f, 'weight') || 400, isItalic: attr(f, 'italic') === 'true', size: pt(x, 'size') || 9, charWidth: pt(f, 'width'), isUnderlined: attr(x, 'underline') === '1', effect: attr(x, 'effect') }
}

function readText(e) {
  const text = (child(e, 'pt:data')?.textContent ?? '').replace(/\r\n?/g, '\n')
  let runs = kids(e).filter(k => k.nodeName === 'text:stringItem').map(k => readRun(child(k, 'text:ptFontInfo'), +attr(k, 'charLen'))).filter(r => r.length > 0)
  if (!runs.length) runs = [readRun(child(e, 'text:ptFontInfo'), text.length)]
  const a = child(e, 'text:textAlign'), s = child(e, 'text:textStyle')
  return {
    text, runs, align: attr(a, 'horizontalAlignment'), valign: attr(a, 'verticalAlignment'),
    charSpace: (+attr(s, 'charSpace') || 0) / 100, lineSpace: (+attr(s, 'lineSpace') || 0) / 100,
    isVertical: attr(s, 'vertical') === 'true', wraps: attr(child(e, 'text:textControl'), 'autoLF') === 'true'
  }
}

function now(d, isTime) {
  const p = n => String(n).padStart(2, '0')
  return isTime ? `${p(d.getHours())}:${p(d.getMinutes())}` : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
