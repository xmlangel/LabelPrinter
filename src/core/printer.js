import { fail } from './errors.js'
import { cutJob, rasterJob, STATUS_REQUEST } from './raster.js'
import { BEGIN, checkSettings, GET, SET, STORE, valueOf } from './settings.js'
import { KIND, parseStatus, STATUS_LENGTH } from './status.js'
import { DPI, findTape, MAX_DOTS } from './tape.js'

export const MAX_COPIES = 20
const sleep = ms => new Promise(r => setTimeout(r, ms))

/**
 * open() 은 { write(bytes), read(timeoutMs), close() } 를 돌려준다. read 는 받은 것이 없으면 빈 배열이다.
 * 맥과 윈도우는 open 만 다르다.
 */
export class Printer {
  #open; #statusMs; #printMs; #cutMs; #queue = Promise.resolve(); #heldMM; #onHeld

  constructor(open, { statusMs = 3000, printMs = 30000, cutMs = 10000, heldMM = null, onHeld = () => {} } = {}) { this.#heldMM = heldMM; this.#onHeld = onHeld; this.#open = open; this.#cutMs = cutMs; this.#statusMs = statusMs; this.#printMs = printMs }

  status() {
    return this.#exclusive(async t => {
      const st = await this.#query(t)
      if (this.hasHeld && st.tapeMM && st.tapeMM !== this.#heldMM) this.#hold(null) // 테이프를 바꿨으면 남아 있던 라벨도 빠졌다
      return st
    })
  }

  /** 상태를 확인하고 copies 장을 이어서 인쇄한다. 이어서 인쇄하면 앞쪽 빈 테이프가 첫 장에만 나온다. 실패해도 다시 보내지 않는다(중복 인쇄 방지).
   * isHeld 이면 마지막 장이 프린터 안에 남고, 다음 인쇄가 그 뒤를 잘라 내보낸다. */
  print(image, tape, { isPrecut, copies = 1, isHeld = false } = {}) {
    if (!Number.isInteger(copies) || copies < 1 || copies > MAX_COPIES) return Promise.reject(fail('badInput', `매수는 1～${MAX_COPIES}장으로 넣으세요.`))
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
      const isCut = isPrecut || this.hasHeld // 안에 남은 라벨과 붙어 나오지 않게 한다
      if (isHeld) this.#hold(tape.mm) // 도중에 실패해도 남아 있을 수 있으므로 먼저 적는다
      for (let page = 0; page < copies; page++) {
        const isLast = page === copies - 1
        try {
          try { await t.write(rasterJob(image, tape, st.mediaType, { isPrecut: isCut, page, isLast, isHeld })) } catch { throw fail('unconfirmed') } // 일부가 이미 전송됐을 수 있다
          await this.#waitForPrint(t, isLast)
        } catch (e) {
          // 완료 응답은 실제로 다 찍히기 전에 오므로 몇 장이 나왔는지 단정하지 않는다
          throw copies > 1 ? fail(e.code, `${copies}장 중 ${page + 1}번째에서 멈췄습니다. 나온 라벨 수를 확인하세요. ${e.message}`) : e
        }
      }
      if (!isHeld) this.#hold(null)
    })
  }

  /** 이 앱이 남긴 라벨이 프린터 안에 있는지. 프린터의 버튼으로 꺼낸 것은 알 수 없다. heldMM 은 그 테이프 폭이고, 바뀔 때마다 onHeld 로 알려 앱을 다시 켜도 기억하게 한다. */
  get hasHeld() { return this.#heldMM !== null }
  #hold(mm) { if (mm !== this.#heldMM) { this.#heldMM = mm; this.#onHeld(mm) } }

  /** 프린터의 버튼으로 이미 꺼냈다고 알려 주면 기록만 지운다. 프린터에는 아무것도 보내지 않는다. */
  forgetHeld() { this.#hold(null) }

  /** 안에 남은 라벨을 내보내 자른다. */
  cut() {
    return this.#exclusive(async t => {
      const st = await this.#query(t)
      if (st.hasError) throw fail('printer', `프린터 오류: ${st.errors.join(', ')}`)
      const tape = findTape(st.tapeMM)
      if (!tape) throw fail('unsupportedTape', '테이프가 없습니다.')
      try { await t.write(cutJob(tape, st.mediaType)); await this.#waitForPrint(t, true, this.#cutMs) } catch (e) {
        throw e.code === 'printer' ? e : fail('uncut', '프린터가 답하지 않았습니다. 라벨이 나왔는지 확인하고, 안 나왔으면 프린터의 자르기(Feed & Cut) 버튼을 누르세요.')
      }
      this.#hold(null)
    })
  }

  /** 전원 설정을 읽는다. { autoOff: 10분 단위, autoOn } */
  settings() { return this.#exclusive(async t => { await this.#query(t); return this.#readSettings(t) }) }

  /** 전원 설정을 저장하고, 프린터에서 다시 읽어 확인한 값을 돌려준다. */
  async setSettings(next) {
    const want = checkSettings(next)
    return this.#exclusive(async t => {
      await this.#query(t)
      await t.write(BEGIN)
      for (const [name, value] of Object.entries(want)) await t.write(SET[name](value))
      await t.write(STORE)
      const now = await this.#readSettings(t)
      if (now.autoOff !== want.autoOff || Number(now.autoOn) !== want.autoOn) throw fail('notSaved', '프린터에 저장되지 않았습니다. 다시 해 보세요.')
      return now
    })
  }

  async #readSettings(t) {
    await t.write(BEGIN)
    const read = async name => {
      await t.write(GET[name])
      const reply = await this.#bytes(t, Date.now() + this.#statusMs)
      if (!reply) throw fail('noSettings', '이 프린터에서는 전원 설정을 읽을 수 없습니다.')
      return valueOf(reply)
    }
    return { autoOff: await read('autoOff'), autoOn: await read('autoOn') === 1 }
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

  async #waitForPrint(t, isLast, ms = this.#printMs) {
    const deadline = Date.now() + ms
    for (;;) {
      let st
      try { st = await this.#next(t, deadline) } catch (e) { if (e.code === 'badReply') continue; throw fail('unconfirmed') }
      if (!st) throw fail('unconfirmed')
      if (st.kind === KIND.error) throw fail('printer', `인쇄 중 오류: ${st.errors.join(', ') || '알 수 없는 오류'}`)
      if (st.kind !== KIND.completed) continue
      // 수신 대기 알림을 받아야 다음 장을 보낼 수 있다. 마지막 장은 알림이 오지 않아도 인쇄가 끝났다.
      const settle = isLast ? Date.now() + 2000 : deadline
      for (;;) {
        let s
        try { s = await this.#next(t, settle) } catch (e) { if (e.code === 'badReply') continue; if (isLast) return; throw fail('unconfirmed') }
        if (s?.kind === KIND.error) throw fail('printer', `인쇄 중 오류: ${s.errors.join(', ') || '알 수 없는 오류'}`)
        if (!s && !isLast) throw fail('unconfirmed')
        if (!s || (s.kind === KIND.phase && s.isWaiting)) return
      }
    }
  }

  /** 32바이트 응답 하나를 모은다. 시간이 다 되면 null. */
  async #bytes(t, deadline) {
    const buf = []
    while (buf.length < STATUS_LENGTH) {
      if (Date.now() >= deadline) return null
      const got = await t.read(200)
      if (!got.length) await sleep(20)
      buf.push(...got)
    }
    return buf
  }

  async #next(t, deadline) {
    const buf = await this.#bytes(t, deadline)
    return buf && parseStatus(buf)
  }
}

export const tooLong = width => fail('tooLong', `라벨 길이가 ${((width / DPI) * 2.54).toFixed(1)}cm 입니다. 최대 ${Math.floor((MAX_DOTS / DPI) * 2.54)}cm 까지 인쇄합니다.`)
