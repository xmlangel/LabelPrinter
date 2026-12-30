import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Library } from '../src/main/library.js'

const root = path.resolve(import.meta.dirname, '..'), dir = path.join(root, 'assets/templates')
const read = async f => JSON.parse(await fs.readFile(f, 'utf8'))

test('기본 템플릿은 묶음을 넣지 않아도 목록에 나오고, 앱 안에 있어 파일 경로는 주지 않는다', async t => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-'))
  t.after(() => fs.rm(temp, { recursive: true }))
  const library = new Library(path.join(temp, 'library'), path.join(temp, 'lbx'), dir), { items } = await library.list()
  assert.ok(items.length >= 30 && items.every(x => x.lang === 'open' && x.name && x.category))
  assert.equal(new Set(items.map(x => x.id)).size, items.length)
  assert.equal(await library.fileOf(items[0].id), '')
})

test('기본 템플릿의 그림은 모두 기본 클립아트에 있다', async () => {
  const clips = new Set((await read(path.join(root, 'assets/clips/clips.json'))).flatMap(g => g.clips).map(c => `FONT,${c.font},${c.code}`))
  for (const { id, name } of await read(path.join(dir, 'templates.json'))) {
    const xml = await fs.readFile(path.join(dir, `${id}.xml`), 'utf8')
    for (const [, clip] of xml.matchAll(/originalName="([^"]*)"/g)) assert.ok(clips.has(clip), `${name}: ${clip}`)
    assert.ok(!/fileName=|draw:frame/.test(xml), `${name}: 앱에 없는 그림`)
  }
})
