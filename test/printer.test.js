import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Printer } from '../src/core/printer.js'
import { rasterJob } from '../src/core/raster.js'
import { parseStatus } from '../src/core/status.js'
import { findTape, HEAD_PINS, isPadded, TAPES } from '../src/core/tape.js'

const t18 = findTape(18)
const reply = ({ mm = 18, e1 = 0, e2 = 0, type = 0, phase = 0 } = {}) => {
  const b = new Array(32).fill(0)
  b[0] = 0x80; b[1] = 0x20; b[8] = e1; b[9] = e2; b[10] = mm; b[11] = 1; b[18] = type; b[19] = phase
  return b
}
const fake = (replies, { failJob = false } = {}) => {
  const f = {
    written: [], isClosed: false,
    async write(b) { f.written.push(b); if (failJob && f.written.length === 2) throw new Error('끊김') },
    async read() { return f.written.length ? replies.shift() ?? [] : [] },
    async close() { f.isClosed = true }
  }
  return f
}
const printer = t => new Printer(async () => t, { statusMs: 200, printMs: 300 })
const label = (width = 3, height = 112, v = 1) => ({ width, height, black: new Uint8Array(width * height).fill(v) })
const code = c => e => e.code === c

test('모든 테이프는 헤드 가운데에 놓인다', () => { for (const t of TAPES) assert.equal(t.dots + 2 * t.margin, HEAD_PINS, t.name) })

test('24.5mm보다 짧은 라벨은 빈 테이프가 더 붙는다', () => { assert.deepEqual([80, 173, 174, 400].map(isPadded), [true, true, false, false]) })

test('실물 PT-P700 응답을 읽는다', () => { // 2026-12-31 실측
  const s = parseStatus([0x80, 0x20, 0x42, 0x30, 0x67, 0x30, 0, 0, 0, 0, 0x12, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 8, 0, 0, 0, 0, 0, 0])
  assert.deepEqual([s.tapeMM, s.hasError, s.kind, s.paper.name, s.ink.name], [18, false, 0, '흰색', '검정'])
})

test('오류 비트', () => {
  assert.deepEqual(parseStatus(reply({ e1: 0x40 })).errors, ['전압이 맞지 않는 어댑터'])
  assert.deepEqual(parseStatus(reply({ e1: 0x80 })).errors, ['알 수 없는 오류'])
  assert.deepEqual(parseStatus(reply({ e1: 1, e2: 0x10 })).errors, ['테이프 없음', '덮개 열림'])
})

test('점이 정해진 핀에 놓인다', () => {
  const image = label(2, 112, 0); image.black[0] = 1; image.black[111 * 2 + 1] = 1 // 첫 열 맨 위, 둘째 열 맨 아래
  const j = [...rasterJob(image, t18, 1)]
  assert.deepEqual(j.slice(4, 17), [0x1b, 0x69, 0x7a, 0x86, 1, 18, 0, 2, 0, 0, 0, 0, 0])
  const rows = j.slice(23)
  assert.deepEqual(rows.slice(0, 4), [0x47, 17, 0, 15])
  assert.deepEqual([rows[5], rows[38], rows.length, rows.at(-1)], [0x80, 0x01, 41, 0x1a]) // 8번 핀과 119번 핀
})

test('한 장을 뽑을 때 앞 여백 자르기를 끄면 앞은 자르지 않고 끝만 자른다', () => {
  assert.deepEqual([...rasterJob(label(), t18, 1)].slice(17, 23), [0x1b, 0x69, 0x4d, 0x40, 0x4d, 2])
  assert.deepEqual([...rasterJob(label(), t18, 1, { isPrecut: false })].slice(17, 27), [0x1b, 0x69, 0x4d, 0, 0x1b, 0x69, 0x4b, 8, 0x4d, 2])
})

test('인쇄 완료까지 기다린다', async () => {
  const t = fake([reply(), reply({ type: 6, phase: 1 }), reply({ type: 1 }), reply({ type: 6 })])
  await printer(t).print(label(), t18)
  assert.equal(t.written.length, 2); assert.ok(t.isClosed)
})

test('준비되지 않았으면 라벨을 보내지 않는다', async () => {
  for (const [r, c] of [[reply({ e2: 0x10 }), 'printer'], [reply({ mm: 12 }), 'tapeMismatch'], [reply({ mm: 0 }), 'unsupportedTape']]) {
    const t = fake([r])
    await assert.rejects(printer(t).print(label(), t18), code(c)); assert.equal(t.written.length, 1)
  }
  const t = fake([])
  await assert.rejects(printer(t).print(label(3, 70), t18), code('wrongHeight'))
  await assert.rejects(printer(t).print(label(1, 112, 0), t18), code('empty'))
  await assert.rejects(printer(t).print(label(3601), t18), code('tooLong'))
  assert.equal(t.written.length, 0)
})

test('같은 라벨을 다시 보내지 않는다', async () => {
  for (const t of [fake([reply()]), fake([reply()], { failJob: true })]) {
    await assert.rejects(printer(t).print(label(), t18), code('unconfirmed')); assert.equal(t.written.length, 2)
  }
  await assert.rejects(printer(fake([reply(), reply({ e1: 2, type: 2 })])).print(label(), t18), /인쇄 중 오류: 테이프 끝/)
  await assert.rejects(printer(fake([])).status(), code('noReply'))
})

test('동시에 불러도 한 번에 하나씩 연다', async () => {
  let open = 0, most = 0
  const p = new Printer(async () => { most = Math.max(most, ++open); const t = fake([reply()]); t.close = async () => { open-- }; return t }, { statusMs: 200 })
  await Promise.all([p.status(), p.status(), p.status()])
  assert.equal(most, 1)
})

const done = () => [reply({ type: 6, phase: 1 }), reply({ type: 1 }), reply({ type: 6 })]
const parts = job => { const j = [...job]; return [j[15], j[20], j.at(-1)] } // 첫 장 여부, 앞 자르기, 인쇄 명령

test('여러 장은 한 작업으로 이어서 보낸다', async () => {
  for (const [isPrecut, first] of [[true, 0x40], [false, 0]]) {
    const t = fake([reply(), ...done(), ...done(), ...done()])
    await printer(t).print(label(), t18, { copies: 3, isPrecut })
    assert.deepEqual(t.written.slice(1).map(parts), [[0, first, 0x0c], [1, 0x40, 0x0c], [1, 0x40, 0x1a]]) // 상태 요청은 처음 한 번뿐이다
  }
})

test('마지막 라벨을 남기면 다음 인쇄가 앞을 잘라 내보낸다', async () => {
  const opened = [], ready = [fake([reply(), ...done(), ...done()]), fake([reply(), ...done()]), fake([reply(), ...done()])]
  const p = new Printer(async () => { opened.push(ready.shift()); return opened.at(-1) }, { statusMs: 200, printMs: 300 })
  await p.print(label(), t18, { copies: 2, isPrecut: false, isHeld: true })
  await p.print(label(), t18, { isPrecut: false })
  await p.print(label(), t18, { isPrecut: false })
  const jobs = opened.flatMap(t => t.written.slice(1))
  assert.deepEqual(jobs.map(parts), [[0, 0, 0x0c], [1, 0x40, 0x0c], [0, 0x40, 0x1a], [0, 0, 0x1a]]) // 남긴 뒤에는 앞을 자르고, 그다음부터는 고른 대로 한다
  assert.deepEqual([...jobs[1]].slice(21, 25), [0x1b, 0x69, 0x4b, 0])
  assert.deepEqual([...jobs[2]], [...rasterJob(label(), t18, 1)]) // 남은 라벨을 내보내는 작업은 실물로 확인된 명령과 같다
})

test('남은 라벨을 꺼내면 빈 라벨을 이어 찍으며 그 앞만 자르고, 답이 없으면 확인하라고 알린다', async () => {
  const run = async replies => { const ts = [fake([reply(), ...done()]), fake(replies)], all = [...ts], p = new Printer(async () => ts.shift(), { statusMs: 200, printMs: 300, cutMs: 300 }); await p.print(label(), t18, { isHeld: true }); return { p, t: all[1] } }
  const a = await run([reply(), ...done()])
  assert.equal(a.p.hasHeld, true); await a.p.cut(); assert.equal(a.p.hasHeld, false)
  assert.deepEqual([...a.t.written[1]], [...rasterJob(label(180, 112, 0), t18, 1, { isHeld: true })]) // 빈 라벨은 안에 남겨 빈 조각이 따로 나오지 않는다
  const b = await run([reply()])
  await assert.rejects(b.p.cut(), code('uncut')); assert.deepEqual([b.p.hasHeld, b.t.written.length], [true, 2]) // 다시 보내지 않는다
  const c = await run([reply({ e2: 0x10 })])
  await assert.rejects(c.p.cut(), code('printer')); assert.equal(c.t.written.length, 1)
})

test('남은 라벨을 앱을 다시 켜도 기억하고, 인쇄에 실패해도 잊지 않으며, 테이프를 바꾸면 지운다', async () => {
  const saved = [], start = (heldMM, ...ts) => new Printer(async () => ts.shift(), { statusMs: 200, printMs: 300, heldMM, onHeld: mm => saved.push(mm) })
  await start(null, fake([reply(), ...done()])).print(label(), t18, { isHeld: true }); assert.deepEqual(saved, [18])
  const job = fake([reply(), ...done()]), p = start(18, fake([reply()]), fake([reply()]), job)
  await p.status(); assert.equal(p.hasHeld, true)
  await assert.rejects(p.print(label(), t18, { isPrecut: false }), code('unconfirmed')); assert.equal(p.hasHeld, true)
  await p.print(label(), t18, { isPrecut: false }); assert.equal(p.hasHeld, false); assert.equal(parts(job.written[1])[1], 0x40)
  const q = start(18, fake([reply({ mm: 0 })]), fake([reply({ mm: 12 })]))
  await q.status(); assert.equal(q.hasHeld, true); await q.status(); assert.equal(q.hasHeld, false) // 뚜껑만 연 것은 바꾼 것이 아니다
  assert.deepEqual(saved, [18, null, null])
  const r = start(18); r.forgetHeld(); assert.deepEqual([r.hasHeld, saved.at(-1), saved.length], [false, null, 4]) // 프린터를 열지 않고 기록만 지운다
})

test('수신 대기 알림이 없거나 오류가 나면 다음 장을 보내지 않는다', async () => {
  const t = fake([reply(), reply({ type: 1 })])
  await assert.rejects(printer(t).print(label(), t18, { copies: 2 }), code('unconfirmed')); assert.equal(t.written.length, 2)
  const u = fake([reply(), ...done(), reply({ e1: 2, type: 2 })])
  await assert.rejects(printer(u).print(label(), t18, { copies: 3 }), /3장 중 2번째에서 멈췄습니다.*테이프 끝/); assert.equal(u.written.length, 3)
  for (const copies of [0, 1.5, 21, NaN]) await assert.rejects(printer(fake([])).print(label(), t18, { copies }), code('badInput'))
})

/** 설정을 기억하는 프린터. isDeaf 이면 써도 바뀌지 않는다. */
const settable = (values, { isDeaf = false } = {}) => {
  const out = [], f = fake(out), is = (b, ...head) => head.every((x, i) => b[i] === x)
  const write = f.write
  f.write = async b => {
    await write(b)
    if (b.length === 105) out.push(reply())
    if (!is(b, 0x1b, 0x69, 0x55)) return
    const key = b[3]
    if (b[4] === 1) { const r = reply(); r[18] = 0xf0; r[30] = values[key]; r[31] = 1; out.push(r) } else if (!isDeaf) values[key] = b.at(-1)
  }
  return f
}

test('전원 설정을 읽고, 저장한 뒤 다시 읽어 확인한다', async () => {
  const values = { 0x41: 6, 0x70: 1 }, t = settable(values)
  assert.deepEqual(await printer(t).settings(), { autoOff: 6, autoOn: true })
  assert.deepEqual(await printer(t).setSettings({ autoOff: 0, autoOn: false }), { autoOff: 0, autoOn: false })
  assert.deepEqual(values, { 0x41: 0, 0x70: 0 })
  assert.deepEqual(t.written.map(b => [...b]).filter(b => b[2] === 0x55 && b[4] === 0), [[0x1b, 0x69, 0x55, 0x41, 0, 0, 0], [0x1b, 0x69, 0x55, 0x70, 0, 0]])
  await assert.rejects(printer(settable({ 0x41: 6, 0x70: 1 }, { isDeaf: true })).setSettings({ autoOff: 3, autoOn: true }), code('notSaved'))
})

test('뜻을 확인하지 못한 설정 값은 보내지 않는다', async () => {
  const t = settable({ 0x41: 6, 0x70: 1 })
  for (const bad of [{ autoOff: 7, autoOn: true }, { autoOff: 12, autoOn: true }, { autoOff: 1 }, undefined]) await assert.rejects(printer(t).setSettings(bad), code('badInput'))
  assert.equal(t.written.length, 0)
  await assert.rejects(printer(fake([reply()])).settings(), code('noSettings'))
})
