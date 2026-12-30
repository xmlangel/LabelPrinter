import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BARCODES, barcodeHint, encode } from '../src/core/barcode.js'

// 종류: [넣는 내용, 막대 아래에 나오는 글자]
const SAMPLES = {
  CODE128: ['A-0012', 'A-0012'], CODE39: ['abc-123', '*ABC-123*'], CODE93: ['ABC-123', 'ABC-123'], CODABAR: ['A1234A', 'A1234A'], ITF: ['123456', '123456'],
  ITF14: ['0880123456789', '08801234567893'], EAN13: ['880123456789', '8801234567893'], EAN8: ['8801234', '88012346'], UPCA: ['01234567890', '012345678905'], UPCE: ['123456', '01234565'],
  GS1128: ['(01)08801234567893', '(01)08801234567893'], DATAMATRIX: ['ABC123'], PDF417: ['ABC123'], AZTEC: ['ABC123']
}
const kinds = BARCODES.flatMap(([, list]) => Object.keys(list))

test('고를 수 있는 바코드를 모두 만든다', () => {
  assert.deepEqual([...kinds].sort(), Object.keys(SAMPLES).sort())
  for (const kind of kinds) {
    const [text, shown] = SAMPLES[kind], code = encode(kind, text)
    assert.ok(barcodeHint(kind), kind)
    if (shown) assert.equal(code.text, shown, kind)
    else assert.equal(code.cells.length, code.cols * code.rows, kind)
  }
})

test('넣을 수 없는 내용이면 알려 준다', () => {
  for (const [kind, text] of [['EAN13', '123'], ['EAN13', '8801234567890'], ['CODE128', '한글'], ['GS1128', '12345'], ['ITF', 'ABC']]) assert.throws(() => encode(kind, text), e => e.code === 'barcode', `${kind} ${text}`)
})
