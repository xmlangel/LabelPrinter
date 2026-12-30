// 저장한 라벨. 라벨 하나가 앱 데이터 폴더 saved/ 의 파일 하나다.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fail } from '../core/errors.js'

const BAD = /[\\/:*?"<>|\u0000-\u001f]|^\.|[. ]$|^(con|prn|aux|nul|com\d|lpt\d)$/i // 맥과 윈도우에서 파일 이름으로 쓸 수 없는 것

export class Saved {
  constructor(dir) { this.dir = dir }

  fileOf(name) {
    const clean = String(name ?? '').normalize('NFC').trim()
    if (!clean) throw fail('badInput', '이름을 쓰세요.')
    if (clean.length > 60 || BAD.test(clean)) throw fail('badInput', '이름은 60자까지 쓸 수 있고, \\ / : * ? " < > | 는 쓸 수 없습니다.')
    return path.join(this.dir, `${clean}.json`)
  }

  /** 최근에 저장한 것부터. 목록에 필요한 것만 준다. */
  async list() {
    await fs.mkdir(this.dir, { recursive: true })
    const names = (await fs.readdir(this.dir)).filter(n => n.endsWith('.json') && !n.startsWith('.')), items = [], failed = []
    await Promise.all(names.map(async n => {
      const file = path.join(this.dir, n), name = path.parse(n).name.normalize('NFC')
      try {
        const { thumb, tapeMM, mode } = JSON.parse(await fs.readFile(file, 'utf8'))
        items.push({ name, thumb, tapeMM, mode, time: (await fs.stat(file)).mtimeMs })
      } catch { failed.push(name) }
    }))
    return { items: items.sort((a, b) => b.time - a.time), failed }
  }

  async read(name) {
    try { return JSON.parse(await fs.readFile(this.fileOf(name), 'utf8')) } catch (e) {
      if (e.name === 'LabelError') throw e
      throw fail('badSaved', `저장한 라벨을 열 수 없습니다: ${name}`)
    }
  }

  async write(name, data) {
    const file = this.fileOf(name), temp = path.join(this.dir, `.${process.pid}-${Date.now()}.tmp`)
    await fs.mkdir(this.dir, { recursive: true })
    await fs.writeFile(temp, JSON.stringify(data))
    await fs.rename(temp, file) // 쓰다가 멈춰도 전에 저장한 것이 남는다
    return path.parse(file).name
  }
}
