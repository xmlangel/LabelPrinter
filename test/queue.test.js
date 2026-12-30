import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PrintQueue } from '../src/main/queue.js'

const tick = () => new Promise(r => setImmediate(r))
function setup() {
  const started = [], ends = []
  const queue = new PrintQueue(name => { started.push(name); return new Promise((ok, no) => ends.push({ ok, no })) })
  const add = (name, owner = null) => { const p = queue.add([name], { owner, device: 'PC', title: name, copies: 2 }); p.catch(() => {}); return p }
  return { queue, started, ends, add }
}

test('누른 차례대로 하나씩 인쇄한다', async () => {
  const { queue, started, ends, add } = setup(), first = add('a'), second = add('b', 'p1')
  assert.deepEqual(started, ['a'])
  assert.deepEqual(queue.list('p1').map(j => [j.title, j.copies, j.isPrinting, j.isMine, j.canCancel]), [['a', 2, true, false, false], ['b', 2, false, true, true]])
  ends[0].ok(); await first; await tick()
  assert.deepEqual(started, ['a', 'b'])
  ends[1].ok(); await second; await tick()
  assert.equal(queue.isBusy, false)
})

test('앞의 인쇄가 실패해도 다음 것을 인쇄한다', async () => {
  const { started, ends, add } = setup(), first = add('a')
  add('b'); ends[0].no(new Error('덮개 열림'))
  await assert.rejects(first, /덮개 열림/); await tick()
  assert.deepEqual(started, ['a', 'b'])
})

test('기다리는 인쇄만 취소하고, 브라우저는 자기 것만 취소한다', async () => {
  const { queue, started, ends, add } = setup()
  add('a', 'p1'); const b = add('b', 'p1'), c = add('c', 'p2'); add('d')
  const id = t => queue.list().find(j => j.title === t).id, code = x => e => e.code === x
  assert.throws(() => queue.cancel(id('a'), 'p1'), code('printing'))
  assert.throws(() => queue.cancel(id('c'), 'p1'), code('noJob'))
  assert.throws(() => queue.cancel(999), code('noJob'))
  queue.cancel(id('b'), 'p1'); queue.cancel(id('c'))
  await assert.rejects(b, code('canceled')); await assert.rejects(c, code('canceled'))
  ends[0].ok(); await tick()
  assert.deepEqual(started, ['a', 'd'])
})

test('접속이 끊긴 기기의 인쇄만 빠진다', () => {
  const { queue, add } = setup(), left = () => queue.list().map(j => j.title).join('')
  add('a'); add('b', 'p1'); add('c', 'p2'); add('d')
  queue.leave('p1'); assert.equal(left(), 'acd')
  queue.leave(); assert.equal(left(), 'ad')
})

test('기다리는 인쇄가 너무 많으면 받지 않는다', async () => {
  const { add } = setup()
  for (let i = 0; i < 51; i++) add('x')
  await assert.rejects(add('y'), e => e.code === 'queueFull')
})
