// 템플릿 목록. 기본 템플릿은 앱에 들어 있고(assets/templates), P-touch 의 템플릿 묶음은 앱 데이터 폴더의 library/ 에 두며 배포하지 않는다.
import { unzipSync } from 'fflate'
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fail } from '../core/errors.js'

const titleOf = file => path.parse(file).name.normalize('NFC') // 맥은 한글 자모를 나눠 저장하기도 한다
const exists = p => fs.access(p).then(() => true, () => false)
const readJSON = async (p, fallback) => { try { return JSON.parse(await fs.readFile(p, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return fallback; throw e } }

export class Library {
  #made = new Map()

  /** myDir: 직접 추가하는 .lbx 를 두는 폴더. 넣거나 지우면 목록에 그대로 반영된다. openDir: 기본 템플릿 폴더. */
  constructor(dir, myDir, openDir) { this.dir = dir; this.myDir = myDir; this.openDir = openDir }

  async list() {
    const [open, items, fonts, mine] = await Promise.all([this.openDir ? readJSON(path.join(this.openDir, 'templates.json'), []) : [], readJSON(path.join(this.dir, 'library.json'), []), readJSON(path.join(this.dir, 'fonts.json'), []), this.#mine()])
    return { items: [...open, ...mine.items, ...items], fonts, failed: mine.failed }
  }

  /** 템플릿 파일의 위치. 원본 .lbx 가 없는 묶음이면 앱이 읽는 파일을 알려 준다. */
  async fileOf(id) {
    const x = (await this.list()).items.find(i => i.id === id)
    if (!x) throw fail('badTemplate', '템플릿 파일이 없습니다. 목록에서 다시 고르세요.')
    if (x.lang === 'open') return '' // 앱 안에 묶여 있어 파일로 열 수 없다
    if (x.file) return path.join(this.myDir, x.file)
    const original = path.join(this.dir, 'originals', ...[x.lang, x.kind, x.category, x.name].filter(Boolean).map(s => s.replaceAll('/', '-'))) + '.lbx'
    return await exists(original) ? original : path.join(this.dir, 'items', x.id, 'label.xml')
  }

  /** .lbx 는 내 템플릿 폴더로 복사하고, 다른 컴퓨터에서 만든 템플릿 묶음(.zip)은 통째로 바꾼다. */
  async add(paths) {
    const isZip = f => path.extname(f).toLowerCase() === '.zip', added = []
    for (const file of paths) {
      if (isZip(file)) { await this.#addBundle(unpack(await fs.readFile(file), path.basename(file))); continue }
      const data = await fs.readFile(file)
      toItem(data, path.basename(file)) // 잘못된 파일은 복사하지 않는다
      await fs.mkdir(this.myDir, { recursive: true })
      const { name, ext } = path.parse(file)
      let to = path.join(this.myDir, name + ext)
      for (let n = 2; await exists(to) && !data.equals(await fs.readFile(to)); n++) to = path.join(this.myDir, `${name} ${n}${ext}`) // 이름이 같은 다른 파일을 덮지 않는다
      if (path.resolve(file) !== path.resolve(to)) await fs.writeFile(to, data)
      added.push(titleOf(to))
    }
    return { added }
  }

  async #mine() {
    await fs.mkdir(this.myDir, { recursive: true })
    const names = (await fs.readdir(this.myDir)).filter(n => /\.lbx$/i.test(n) && !n.startsWith('.')).sort((a, b) => titleOf(a).localeCompare(titleOf(b), 'ko', { numeric: true }))
    const items = [], failed = []
    for (const name of names) {
      try {
        const file = path.join(this.myDir, name), { mtimeMs, size } = await fs.stat(file), key = `${name}:${mtimeMs}:${size}`
        let item = this.#made.get(key)
        if (!item || !await exists(path.join(this.dir, 'items', item.id, 'label.xml'))) {
          const made = toItem(await fs.readFile(file), name), to = path.join(this.dir, 'items', made.item.id)
          await fs.mkdir(to, { recursive: true })
          for (const [n, data] of Object.entries(made.files)) await fs.writeFile(path.join(to, n), data)
          this.#made.set(key, item = made.item)
        }
        items.push({ ...item, file: name })
      } catch { failed.push(name) } // 복사 중인 파일일 수 있어 다음에 다시 읽는다
    }
    return { items, failed }
  }

  async #addBundle(files) {
    if (!files['library/library.json']) throw fail('badTemplate', '템플릿 묶음 파일이 아닙니다.')
    const temp = `${this.dir}.new`, old = `${this.dir}.old`
    await fs.rm(temp, { recursive: true, force: true })
    for (const [name, data] of Object.entries(files)) {
      if (!name.startsWith('library/') || name.endsWith('/')) continue
      const to = path.resolve(temp, name.slice('library/'.length))
      if (!to.startsWith(path.resolve(temp) + path.sep)) throw fail('badTemplate', '템플릿 묶음 파일이 아닙니다.') // 폴더 밖으로 나가는 이름
      await fs.mkdir(path.dirname(to), { recursive: true })
      await fs.writeFile(to, data)
    }
    await fs.rm(old, { recursive: true, force: true })
    if (await exists(this.dir)) await fs.rename(this.dir, old)
    await fs.rename(temp, this.dir)
    await fs.rm(old, { recursive: true, force: true })
  }
}

function unpack(data, name) {
  try { return unzipSync(data) } catch { throw fail('badTemplate', `열 수 없는 파일입니다: ${name}`) }
}

function toItem(data, fileName) {
  const all = unpack(data, fileName), xml = all['label.xml'] && new TextDecoder().decode(all['label.xml'])
  const paper = xml?.match(/<style:paper [^>]*>/)?.[0], pt = k => parseFloat(paper?.match(new RegExp(` ${k}="([\\d.]+)pt"`))?.[1])
  if (!paper || !pt('width') || !pt('height')) throw fail('badTemplate', `P-touch 라벨 템플릿이 아닙니다: ${fileName}`)
  const id = 'my-' + createHash('sha256').update(fileName).update(data).digest('hex').slice(0, 16)
  const files = Object.fromEntries(Object.entries(all).filter(([n]) => n === 'label.xml' || /^Object\d+\.\w+$/.test(n)))
  return { files, item: { id, lang: 'mine', kind: 'Label', category: '', name: titleOf(fileName), width: pt('width'), length: pt('height'), art: 0 } }
}
