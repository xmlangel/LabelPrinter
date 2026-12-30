import bwipjs from 'bwip-js'
import { fail } from './errors.js'

// 템플릿에 적힌 이름 → bwip-js 이름과 사용자에게 보여 줄 입력 안내
const TYPES = {
  CODE128: ['code128', 'CODE128', '영문·숫자·기호'], CODE39: ['code39', 'CODE39', '영문 대문자·숫자·- . $ / + %'],
  EAN13: ['ean13', 'EAN-13', '숫자 12자리'], EAN8: ['ean8', 'EAN-8', '숫자 7자리'], UPCA: ['upca', 'UPC-A', '숫자 11자리'], UPCE: ['upce', 'UPC-E', '숫자 6자리'],
  ITF: ['interleaved2of5', 'ITF', '짝수 자리 숫자'], CODABAR: ['rationalizedCodabar', 'CODABAR', 'A로 시작해 A로 끝나는 숫자'],
  PDF417: ['pdf417', 'PDF417', '글자·숫자'], QRCODE: ['qrcode', 'QR', '글자·주소'], DATAMATRIX: ['datamatrix', 'DataMatrix', '글자·숫자'], MAXICODE: ['maxicode', 'MaxiCode', '글자·숫자'],
  CODE93: ['code93', 'CODE93', '영문 대문자·숫자·- . $ / + %'], ITF14: ['itf14', 'ITF-14', '숫자 13자리'], GS1128: ['gs1-128', 'GS1-128', '(01)08801234567893 처럼 괄호 번호와 값'],
  AZTEC: ['azteccode', 'Aztec', '글자·숫자']
}
const FLAT = ['pdf417', 'qrcode', 'datamatrix', 'maxicode', 'azteccode'] // 2차원 코드

/** 라벨 만들기에서 고를 수 있는 바코드. QR 은 버튼이 따로 있고, MaxiCode 는 정해진 크기가 테이프보다 커서 뺐다. */
export const BARCODES = [
  ['막대 바코드', { CODE128: 'CODE128 (기본)', CODE39: 'CODE39', CODE93: 'CODE93', CODABAR: 'CODABAR', ITF: 'ITF', ITF14: 'ITF-14 (상자)', EAN13: 'EAN-13 (상품)', EAN8: 'EAN-8 (작은 상품)', UPCA: 'UPC-A', UPCE: 'UPC-E', GS1128: 'GS1-128 (물류)' }],
  ['네모 코드', { DATAMATRIX: 'DataMatrix', PDF417: 'PDF417', AZTEC: 'Aztec' }]
]
export const barcodeHint = protocol => TYPES[protocol][2]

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
  const isLinear = !FLAT.includes(bcid)
  if (isLinear && !/^[\x20-\x7e]+$/.test(text)) throw fail('barcode', `${name} 바코드에는 ${hint}만 넣을 수 있습니다. 한글은 QR 을 쓰세요.`)
  if (bcid === 'code39') text = text.toUpperCase().replace(/^\*|\*$/g, '')
  if (bcid === 'upce' && text.length === 6) text = '0' + text
  if (bcid === 'code128' && text.length > 80) throw fail('barcode', '바코드에는 80자까지 넣을 수 있습니다.')
  const options = { bcid, text, includetext: isLinear }
  if (bcid === 'code93') options.includecheck = true // 확인 문자가 없으면 읽히지 않는다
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
