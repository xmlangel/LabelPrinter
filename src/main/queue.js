// 인쇄 대기열. 앱과 여러 브라우저에서 보낸 라벨을 누른 차례대로 하나씩 인쇄한다.
import { fail } from '../core/errors.js'

const MAX_WAITING = 50

export class PrintQueue {
  #jobs = []; #nextId = 1; #print; #isRunning = false

  /** print(...args) 는 라벨 하나(여러 장이면 모두)를 다 인쇄하면 끝난다. */
  constructor(print) { this.#print = print }

  get isBusy() { return this.#jobs.length > 0 }

  /** owner: 보낸 기기의 번호. 앱에서 보낸 것은 null 이다. */
  add(args, { owner = null, device, title = '', copies = 1 }) {
    if (this.#jobs.length > MAX_WAITING) return Promise.reject(fail('queueFull', '기다리는 인쇄가 너무 많습니다. 잠시 뒤 다시 누르세요.'))
    return new Promise((done, stop) => {
      this.#jobs.push({ id: this.#nextId++, args, owner, device, title: String(title).trim().slice(0, 40) || '라벨', copies, done, stop, isPrinting: false })
      this.#run()
    })
  }

  list(owner = null) {
    return this.#jobs.map(({ id, title, device, copies, isPrinting, owner: by }) => ({ id, title, device, copies, isPrinting, isMine: by === owner, canCancel: !isPrinting && (owner === null || by === owner) }))
  }

  /** 기다리는 것만 취소한다. 앱에서는 모두, 브라우저에서는 자기가 보낸 것만 된다. */
  cancel(id, owner = null) {
    const job = this.#jobs.find(j => j.id === id)
    if (!job || (owner !== null && job.owner !== owner)) throw fail('noJob', '이미 끝났거나 없는 인쇄입니다.')
    if (job.isPrinting) throw fail('printing', '이미 인쇄하고 있어 취소할 수 없습니다.')
    this.#drop(j => j === job)
  }

  /** 접속이 끊긴 기기가 기다리던 인쇄를 뺀다. 번호를 주지 않으면 브라우저에서 보낸 것을 모두 뺀다. */
  leave(owner) { this.#drop(j => j.owner !== null && (owner === undefined || j.owner === owner)) }

  #drop(match) {
    const out = this.#jobs.filter(j => !j.isPrinting && match(j))
    this.#jobs = this.#jobs.filter(j => !out.includes(j))
    for (const j of out) j.stop(fail('canceled', '인쇄를 취소했습니다.'))
  }

  async #run() {
    if (this.#isRunning) return
    this.#isRunning = true
    while (this.#jobs.length) {
      const job = this.#jobs[0]
      job.isPrinting = true
      try { job.done(await this.#print(...job.args)) } catch (e) { job.stop(e) } // 실패해도 다음 라벨은 인쇄한다
      this.#jobs = this.#jobs.filter(j => j !== job)
    }
    this.#isRunning = false
  }
}
