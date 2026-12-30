import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { Saved } from '../src/main/saved.js'

const setup = async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-'))
  t.after(() => fs.rm(dir, { recursive: true }))
  return new Saved(path.join(dir, 'saved'))
}

test('저장한 라벨을 최근 것부터 보여 주고 그대로 다시 연다', async t => {
  const s = await setup(t), data = { mode: 'text', tapeMM: 18, text: '창고', thumb: 'x' }
  await s.write('창고 A-12', data)
  await s.write(' 공구함 '.normalize('NFD'), { ...data, text: '공구' })
  await fs.utimes(s.fileOf('창고 A-12'), 1, 1)
  assert.deepEqual((await s.list()).items.map(x => x.name), ['공구함', '창고 A-12'])
  assert.deepEqual(await s.read('창고 A-12'), data)
  await s.write('창고 A-12', { ...data, text: '바뀜' })
  assert.equal((await s.read('창고 A-12')).text, '바뀜')
  assert.deepEqual((await fs.readdir(s.dir)).length, 2) // 임시 파일이 남지 않는다
})

test('파일로 만들 수 없는 이름은 막고, 깨진 파일은 따로 알린다', async t => {
  const s = await setup(t)
  for (const name of ['', '  ', '../밖', 'a/b', 'a:b', '.숨김', 'CON', '가'.repeat(61)]) await assert.rejects(s.write(name, {}), { name: 'LabelError' }, name)
  await s.list(); await fs.writeFile(path.join(s.dir, '깨짐.json'), '{')
  assert.deepEqual(await s.list(), { items: [], failed: ['깨짐'] })
  await assert.rejects(s.read('깨짐'), { code: 'badSaved' })
  await assert.rejects(s.read('없음'), { code: 'badSaved' })
})
