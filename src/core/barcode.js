import bwipjs from 'bwip-js'
import { fail } from './errors.js'

// 템플릿에 적힌 이름 → bwip-js 이름과 사용자에게 보여 줄 입력 안내
const TYPES = {
  CODE128: ['code128', 'CODE128', '영문·숫자·기호'], CODE39: ['code39', 'CODE39', '영문 대문자·숫자·- . $ / + %'],
  EAN13: ['ean13', 'EAN-13', '숫자 12자리'], EAN8: ['ean8', 'EAN-8', '숫자 7자리'], UPCA: ['upca', 'UPC-A', '숫자 11자리'], UPCE: ['upce', 'UPC-E', '숫자 6자리'],
  ITF: ['interleaved2of5', 'ITF', '짝수 자리 숫자'], CODABAR: ['rationalizedCodabar', 'CODABAR', 'A로 시작해 A로 끝나는 숫자'],
  PDF417: ['pdf417', 'PDF417', '글자·숫자'], QRCODE: ['qrcode', 'QR', '글자·주소'], DATAMATRIX: ['datamatrix', 'DataMatrix', '글자·숫자'], MAXICODE: ['maxicode', 'MaxiCode', '글자·숫자']
}

/**
 * 바코드를 모듈 단위로 만든다.
 * 1차원: { bars: [검정 폭, 흰 폭, …], width, text }, 2차원: { cells, cols, rows, ratio }, 마름모형: { canvas }
 */
export function encode(protocol, raw, { isNarrow = false } = {}) {
  const type = TYPES[protocol]
  if (!type) throw fail('barcode', `지원하지 않는 바코드입니다: ${protocol}`)
  const [bcid, name, hint] = type
  let text = raw.trim()
  if (!text) throw fail('empty')
  const isLinear = !['pdf417', 'qrcode', 'datamatrix', 'maxicode'].includes(bcid)
  if (isLinear && !/^[\x20-\x7e]+$/.test(text)) throw fail('barcode', `${name} 바코드에는 ${hint}만 넣을 수 있습니다. 한글은 QR 을 쓰세요.`)
  if (bcid === 'code39') text = text.toUpperCase().replace(/^\*|\*$/g, '')
  if (bcid === 'upce' && text.length === 6) text = '0' + text
  if (bcid === 'code128' && text.length > 80) throw fail('barcode', '바코드에는 80자까지 넣을 수 있습니다.')
  const options = { bcid, text, includetext: isLinear }
  if (bcid === 'qrcode') options.eclevel = 'M'
  if (bcid === 'maxicode') options.mode = 4
  if (!isLinear) options.text = String.fromCharCode(...new TextEncoder().encode(text)), options.binarytext = true
  try {
    if (bcid === 'maxicode') {
      const canvas = document.createElement('canvas')
      bwipjs.toCanvas(canvas, { ...options, scale: 4 })
      return { canvas }
    }
    const s = bwipjs.raw(options)[0]
    if (s.pixs) return { cells: s.pixs, cols: s.pixx, rows: s.pixs.length / s.pixx, ratio: bcid === 'pdf417' ? 3 : 1 }
    const bars = bcid === 'code39' && isNarrow ? s.sbs.map(n => n === 3 ? 2 : n) : [...s.sbs] // 굵은 막대가 가는 막대의 2배인 형식
    const shown = s.txt?.filter(t => /\S/.test(t[0])).map(t => t[0]).join('') || text
    return { bars, width: bars.reduce((a, b) => a + b, 0), text: shown }
  } catch (e) {
    throw fail('barcode', `${name} 바코드로 만들 수 없는 내용입니다. ${hint}를 넣으세요.`)
  }
}
