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
  return { dir, put, library: new Library(path.join(dir, 'library'), path.join(dir, 'lbx')) }
}

test('템플릿이 없어도 빈 목록을 준다', async t => assert.deepEqual(await (await setup(t)).library.list(), { items: [], fonts: [], failed: [] }))

test('폴더에 넣거나 지운 파일이 목록에 반영된다', async t => {
  const { dir, put, library } = await setup(t)
  await library.list() // 폴더를 만든다
  await put('lbx/명함.lbx', { 'label.xml': XML, 'Object0.bmp': 'x', 'prop.xml': '' })
  await fs.writeFile(path.join(dir, 'lbx/깨짐.lbx'), 'x')
  const r = await library.list(), [item] = r.items
  assert.deepEqual([r.items.length, item.name, item.width, item.length, r.failed], [1, '명함', 51.2, 120, ['깨짐.lbx']])
  await fs.access(path.join(dir, 'library/items', item.id, 'Object0.bmp'))
  await put('lbx/명함.lbx', { 'label.xml': XML.replace('120', '90') }) // 고친 파일
  assert.equal((await library.list()).items[0].length, 90)
  await fs.rm(path.join(dir, 'lbx/명함.lbx'))
  assert.equal((await library.list()).items.length, 0)
})

test('묶음을 새로 넣어도 내 템플릿은 남고, 같은 이름의 다른 파일을 덮지 않는다', async t => {
  const { put, library } = await setup(t), a = await put('명함.lbx', { 'label.xml': XML })
  assert.deepEqual(await library.add([a, a]), { added: ['명함', '명함'] })
  assert.deepEqual(await library.add([await put('명함.lbx', { 'label.xml': XML.replace('120', '90') })]), { added: ['명함 2'] })
  await library.add([await put('b.zip', { 'library/library.json': '[{"id":"0001"}]', 'library/items/0001/label.xml': XML })])
  const { items } = await library.list()
  assert.deepEqual(items.map(x => x.name ?? x.id), ['명함', '명함 2', '0001'])
  await fs.access(path.join(library.dir, 'items', items[0].id, 'label.xml'))
})

test('템플릿 파일의 위치를 알려 준다', async t => {
  const { dir, put, library } = await setup(t)
  await library.add([await put('b.zip', { 'library/library.json': JSON.stringify([{ id: '0001', lang: 'en', kind: 'Label', category: 'A', name: 'x' }, { id: '0002', lang: 'en', kind: 'Label', category: '', name: 'y' }]), 'library/originals/en/Label/A/x.lbx': '' }), await put('명함.lbx', { 'label.xml': XML })])
  const mine = (await library.list()).items[0]
  assert.equal(await library.fileOf(mine.id), path.join(dir, 'lbx/명함.lbx'))
  assert.equal(await library.fileOf('0001'), path.join(dir, 'library/originals/en/Label/A/x.lbx'))
  assert.equal(await library.fileOf('0002'), path.join(dir, 'library/items/0002/label.xml')) // 원본이 없는 묶음
  await assert.rejects(library.fileOf('없음'), e => e.code === 'badTemplate')
})

test('잘못된 파일은 기존 템플릿을 바꾸지 않는다', async t => {
  const { dir, put, library } = await setup(t)
  await library.add([await put('b.zip', { 'library/library.json': '[{"id":"0001"}]' })])
  const isBad = e => e.code === 'badTemplate'
  await assert.rejects(library.add([await put('c.zip', { 'other.txt': '' })]), isBad)
  await assert.rejects(library.add([await put('d.zip', { 'library/library.json': '[]', 'library/../../out.txt': 'x' })]), isBad)
  await assert.rejects(library.add([await put('e.lbx', { 'label.xml': '<x/>' })]), isBad)
  await fs.writeFile(path.join(dir, 'f.lbx'), '글'); await assert.rejects(library.add([path.join(dir, 'f.lbx')]), isBad)
  assert.equal((await library.list()).items.length, 1)
  await assert.rejects(fs.access(path.join(dir, 'out.txt')))
})
