// 템플릿 묶음. 앱 데이터 폴더의 library/ 에 있고, 앱과 함께 배포하지 않는다.
import { unzipSync } from 'fflate'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fail } from '../core/errors.js'

const exists = p => fs.access(p).then(() => true, () => false)
const readJSON = async (p, fallback) => { try { return JSON.parse(await fs.readFile(p, 'utf8')) } catch (e) { if (e.code === 'ENOENT') return fallback; throw e } }

export class Library {
  constructor(dir) { this.dir = dir }

  async list() {
    const [items, mine, fonts] = await Promise.all(['library.json', 'mine.json', 'fonts.json'].map(f => readJSON(path.join(this.dir, f), [])))
    return { items: [...mine, ...items], fonts }
  }

  /** .lbx 하나 또는 다른 컴퓨터에서 만든 템플릿 묶음(.zip)을 추가한다. */
  async add(file) {
    let files
    try { files = unzipSync(await fs.readFile(file)) } catch { throw fail('badTemplate', `열 수 없는 파일입니다: ${path.basename(file)}`) }
    return path.extname(file).toLowerCase() === '.zip' ? this.#addBundle(files) : this.#addOne(file, files)
  }

  async #addBundle(files) {
    if (!files['library/library.json']) throw fail('badTemplate', '템플릿 묶음 파일이 아닙니다.')
    const count = JSON.parse(new TextDecoder().decode(files['library/library.json'])).length
    const temp = `${this.dir}.new`, old = `${this.dir}.old`
    await fs.rm(temp, { recursive: true, force: true })
    for (const [name, data] of Object.entries(files)) {
      if (!name.startsWith('library/') || name.endsWith('/')) continue
      const to = path.resolve(temp, name.slice('library/'.length))
      if (!to.startsWith(path.resolve(temp) + path.sep)) throw fail('badTemplate', '템플릿 묶음 파일이 아닙니다.') // 폴더 밖으로 나가는 이름
      await fs.mkdir(path.dirname(to), { recursive: true })
      await fs.writeFile(to, data)
    }
    // 직접 추가한 템플릿은 새 묶음으로 옮긴다
    const mine = await readJSON(path.join(this.dir, 'mine.json'), [])
    for (const m of mine) await fs.cp(path.join(this.dir, 'items', m.id), path.join(temp, 'items', m.id), { recursive: true })
    if (mine.length) await fs.writeFile(path.join(temp, 'mine.json'), JSON.stringify(mine))
    await fs.rm(old, { recursive: true, force: true })
    if (await exists(this.dir)) await fs.rename(this.dir, old)
    await fs.rename(temp, this.dir)
    await fs.rm(old, { recursive: true, force: true })
    return { count }
  }

  async #addOne(file, files) {
    const xml = files['label.xml'] && new TextDecoder().decode(files['label.xml'])
    const paper = xml?.match(/<style:paper [^>]*>/)?.[0], pt = k => parseFloat(paper?.match(new RegExp(` ${k}="([\\d.]+)pt"`))?.[1])
    if (!paper || !pt('width') || !pt('height')) throw fail('badTemplate', 'P-touch 라벨 템플릿이 아닙니다.')
    const id = `my-${Date.now()}`, dir = path.join(this.dir, 'items', id)
    await fs.mkdir(dir, { recursive: true })
    for (const [name, data] of Object.entries(files)) if (name === 'label.xml' || /^Object\d+\.\w+$/.test(name)) await fs.writeFile(path.join(dir, name), data)
    const item = { id, lang: 'mine', kind: 'Label', category: '', name: path.basename(file, path.extname(file)), width: pt('width'), length: pt('height'), art: 0 }
    const list = path.join(this.dir, 'mine.json')
    await fs.writeFile(list, JSON.stringify([item, ...await readJSON(list, [])]))
    return { item }
  }
}
