import { fail } from './errors.js'
import { rasterJob, STATUS_REQUEST } from './raster.js'
import { KIND, parseStatus, STATUS_LENGTH } from './status.js'
import { DPI, findTape, MAX_DOTS } from './tape.js'

const sleep = ms => new Promise(r => setTimeout(r, ms))

/**
 * open() 은 { write(bytes), read(timeoutMs), close() } 를 돌려준다. read 는 받은 것이 없으면 빈 배열이다.
 * 맥과 윈도우는 open 만 다르다.
 */
export class Printer {
  #open; #statusMs; #printMs; #queue = Promise.resolve()

  constructor(open, { statusMs = 3000, printMs = 30000 } = {}) { this.#open = open; this.#statusMs = statusMs; this.#printMs = printMs }

  status() { return this.#exclusive(t => this.#query(t)) }

  /** 상태를 확인하고 한 장 인쇄한다. 실패해도 다시 보내지 않는다(중복 인쇄 방지). */
  print(image, tape, options) {
    if (!image.black.some(Boolean)) return Promise.reject(fail('empty'))
    if (image.height !== tape.dots || image.black.length !== image.width * image.height) {
      return Promise.reject(fail('wrongHeight', `라벨 높이가 ${image.height}점입니다. 이 테이프는 ${tape.dots}점이어야 합니다.`))
    }
    if (image.width > MAX_DOTS) return Promise.reject(tooLong(image.width))
    return this.#exclusive(async t => {
      const st = await this.#query(t)
      if (st.hasError) throw fail('printer', `프린터 오류: ${st.errors.join(', ')}`)
      if (!findTape(st.tapeMM)) throw fail('unsupportedTape', st.tapeMM ? `${st.tapeMM}mm 테이프는 지원하지 않습니다.` : '테이프가 없습니다.')
      if (st.tapeMM !== tape.mm) throw fail('tapeMismatch', `${tape.name} 라벨인데 ${findTape(st.tapeMM).name} 테이프가 끼워져 있습니다.`)
      try { await t.write(rasterJob(image, tape, st.mediaType, options)) } catch { throw fail('unconfirmed') } // 일부가 이미 전송됐을 수 있다
      await this.#waitForPrint(t)
    })
  }

  /** USB 작업은 한 번에 하나만 한다. */
  #exclusive(work) {
    const run = async () => {
      const t = await this.#openWaiting()
      try { return await work(t) } finally { await t.close() }
    }
    const result = this.#queue.then(run, run)
    this.#queue = result.catch(() => {})
    return result
  }

  /** 다른 프로그램이 잠깐 쓰는 중이면 기다린다. 아직 아무것도 보내지 않았으므로 다시 열어도 안전하다. */
  async #openWaiting() {
    const deadline = Date.now() + this.#statusMs
    for (;;) {
      try { return await this.#open() } catch (e) {
        if (e.code !== 'busy' || Date.now() >= deadline) throw e
        await sleep(100)
      }
    }
  }

  async #query(t) {
    for (let i = 0; i < 50 && (await t.read(20)).length; i++); // 이전 작업이 남긴 응답을 버린다
    await t.write(STATUS_REQUEST)
    const st = await this.#next(t, Date.now() + this.#statusMs)
    if (!st) throw fail('noReply')
    return st
  }

  async #waitForPrint(t) {
    const deadline = Date.now() + this.#printMs
    for (;;) {
      let st
      try { st = await this.#next(t, deadline) } catch (e) { if (e.code === 'badReply') continue; throw fail('unconfirmed') }
      if (!st) throw fail('unconfirmed')
      if (st.kind === KIND.error) throw fail('printer', `인쇄 중 오류: ${st.errors.join(', ') || '알 수 없는 오류'}`)
      if (st.kind !== KIND.completed) continue
      // 다음 장을 바로 보낼 수 있게 수신 대기 알림까지 받는다. 오지 않아도 인쇄는 끝났다.
      const settle = Date.now() + 2000
      try { for (let s; (s = await this.#next(t, settle)) && !(s.kind === KIND.phase && s.isWaiting);); } catch {}
      return
    }
  }

  /** 32바이트 응답 하나를 모은다. 시간이 다 되면 null. */
  async #next(t, deadline) {
    const buf = []
    while (buf.length < STATUS_LENGTH) {
      if (Date.now() >= deadline) return null
      const got = await t.read(200)
      if (!got.length) await sleep(20)
      buf.push(...got)
    }
    return parseStatus(buf)
  }
}

export const tooLong = width => fail('tooLong', `라벨 길이가 ${((width / DPI) * 2.54).toFixed(1)}cm 입니다. 최대 ${Math.floor((MAX_DOTS / DPI) * 2.54)}cm 까지 인쇄합니다.`)
