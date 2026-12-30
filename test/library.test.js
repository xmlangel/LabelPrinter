import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { strToU8, zipSync } from 'fflate'
import { Library } from '../src/main/library.js'

const XML = '<pt:document><style:paper media="0" width="51.2pt" height="120pt"/></pt:document>'
const setup = async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-'))
  t.after(() => fs.rm(dir, { recursive: true }))
  const put = async (name, files) => { const f = path.join(dir, name); await fs.writeFile(f, zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))); return f }
  return { dir, put, library: new Library(path.join(dir, 'library')) }
}

test('템플릿이 없어도 빈 목록을 준다', async t => assert.deepEqual(await (await setup(t)).library.list(), { items: [], fonts: [] }))

test('묶음을 새로 넣어도 직접 추가한 템플릿은 남는다', async t => {
  const { dir, put, library } = await setup(t)
  const { item } = await library.add(await put('명함.lbx', { 'label.xml': XML, 'Object0.bmp': 'x', 'prop.xml': '' }))
  assert.deepEqual([item.name, item.width, item.length], ['명함', 51.2, 120])
  const r = await library.add(await put('b.zip', { 'library/library.json': '[{"id":"0001"}]', 'library/items/0001/label.xml': XML }))
  assert.equal(r.count, 1)
  assert.deepEqual((await library.list()).items.map(x => x.id), [item.id, '0001'])
  await fs.access(path.join(dir, 'library/items', item.id, 'Object0.bmp'))
})

test('잘못된 파일은 기존 템플릿을 바꾸지 않는다', async t => {
  const { dir, put, library } = await setup(t)
  await library.add(await put('b.zip', { 'library/library.json': '[{"id":"0001"}]' }))
  const isBad = e => e.code === 'badTemplate'
  await assert.rejects(library.add(await put('c.zip', { 'other.txt': '' })), isBad)
  await assert.rejects(library.add(await put('d.zip', { 'library/library.json': '[]', 'library/../../out.txt': 'x' })), isBad)
  await assert.rejects(library.add(await put('e.lbx', { 'label.xml': '<x/>' })), isBad)
  await fs.writeFile(path.join(dir, 'f.lbx'), '글'); await assert.rejects(library.add(path.join(dir, 'f.lbx')), isBad)
  assert.equal((await library.list()).items.length, 1)
  await assert.rejects(fs.access(path.join(dir, 'out.txt')))
})
