import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { DRAWN, drawnFrame, frameSpace } from '../src/core/frames.js'
import { TAPES } from '../src/core/tape.js'

const dir = new URL('../assets/frames/', import.meta.url), open = JSON.parse(fs.readFileSync(new URL('frames.json', dir), 'utf8'))
const all = [...DRAWN, ...open].flatMap(g => g.frames)

test('테두리마다 이름이 있고 겹치지 않는다', () => {
  assert.equal(new Set(all.map(f => f.id)).size, all.length)
  assert.ok(all.every(f => f.name))
  assert.equal(drawnFrame('box').name, '네모')
})
test('테두리 안에 글자를 넣을 자리가 남는다', () => {
  for (const f of all) for (const t of TAPES) {
    if (f.min > t.dots) continue
    const s = frameSpace(f, t.dots)
    assert.ok(t.dots - s.top - s.bottom >= t.dots * 0.3, `${f.name} ${t.name}`)
    assert.ok(s.left < t.dots && s.right < t.dots, `${f.name} ${t.name}`)
  }
})
test('그림으로 된 테두리의 파일과 라이선스가 있다', () => {
  for (const f of open.flatMap(g => g.frames)) assert.ok(fs.statSync(new URL(f.file, dir)).size > 60, f.file)
  for (const f of ['kenney-LICENSE.txt', 'CC0-1.0.txt', 'roughjs-LICENSE.txt']) assert.ok(fs.statSync(new URL(f, dir)).size > 300, f)
})
