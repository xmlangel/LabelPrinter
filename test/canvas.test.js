import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withSideMargin } from '../src/core/canvas.js'

const rows = b => Array.from({ length: b.height }, (_, y) => [...b.black.subarray(y * b.width, (y + 1) * b.width)].join(''))
const bitmap = (...r) => ({ width: r[0].length, height: r.length, black: Uint8Array.from([...r.join('')], Number) })

test('좌우 여백을 정한 만큼으로 바꾼다', () => {
  const b = bitmap('0001000000', '0000010000')
  assert.deepEqual(rows(withSideMargin(b, 0)), ['100', '001'])
  assert.deepEqual(rows(withSideMargin(b, 2)), ['0010000', '0000100'])
  assert.equal(withSideMargin(bitmap('000'), 2).width, 3)
  assert.equal(withSideMargin(b, 1800).width, 3603) // 인쇄 한도를 넘어도 미리보기는 그린다
  assert.throws(() => withSideMargin(b, 8000), e => e.code === 'tooLong')
})
