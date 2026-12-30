import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'

const dir = new URL('../assets/clips/', import.meta.url), groups = JSON.parse(fs.readFileSync(new URL('clips.json', dir), 'utf8'))
const find = word => groups.flatMap(g => g.clips).filter(c => `${c.name} ${c.words}`.includes(word))

test('기본 클립아트는 두 글꼴만 쓰고 겹치지 않는다', () => {
  const all = groups.flatMap(g => g.clips)
  assert.deepEqual([...new Set(all.map(c => c.font))].sort(), ['Label Material Icons', 'Label Noto Emoji'])
  assert.equal(new Set(all.map(c => `${c.font}:${c.code}`)).size, all.length)
  assert.ok(all.length > 3000)
})
test('기본 클립아트를 한글로 찾는다', () => { for (const w of ['꿀벌', '자전거', '가위', '세탁', '커피']) assert.ok(find(w).length, w) })
test('클립아트의 라이선스 파일이 함께 있다', () => { for (const f of ['NotoEmoji-OFL.txt', 'materialdesignicons-LICENSE.txt', 'Apache-2.0.txt', 'CLDR-LICENSE.txt']) assert.ok(fs.statSync(new URL(f, dir)).size > 500, f) })
