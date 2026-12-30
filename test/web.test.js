import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fail } from '../src/core/errors.js'
import { addresses, Web } from '../src/main/web.js'

const root = path.resolve(import.meta.dirname, '..')
async function setup(t, more = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-')), prints = []
  await fs.mkdir(path.join(dir, 'library/items/my-ab'), { recursive: true })
  await fs.mkdir(path.join(dir, 'library/items/0001'), { recursive: true })
  for (const f of ['library/items/my-ab/label.xml', 'library/items/0001/label.xml', 'library/clips.json', 'secret.txt']) await fs.writeFile(path.join(dir, f), 'x')
  const actions = { status: () => ({ tapeMM: 18 }), echo: (...a) => a, bad: () => { throw fail('empty') }, print: async (...a) => { prints.push(a) } }
  const make = () => new Web({ root, libraryDir: path.join(dir, 'library'), file: path.join(dir, 'web.json'), actions, port: 0, ...more })
  const web = make(), all = [web]
  t.after(async () => { for (const w of all) await w.set(false); await fs.rm(dir, { recursive: true }) })
  await web.set(true)
  // fetch 는 주소의 .. 를 정리하고 Origin 을 정할 수 없어 직접 보낸다
  const ask = (to, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, no) => {
    const port = new URL(web.url).port
    http.request({ host: '127.0.0.1', port, path: to, method, headers: { ...(method === 'POST' && { origin: `http://127.0.0.1:${port}` }), ...headers }, agent: false }, res => {
      let text = ''; res.on('data', d => { text += d }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text }))
    }).on('error', no).end(body)
  })
  Object.defineProperty(web, 'url', { get: () => web.state().urls[0] ?? 'http://x:1/' })
  const cookie = async () => (await ask(`/?code=${web.state().code}`)).headers['set-cookie'][0].split(';')[0]
  return { web, ask, cookie, prints, make: () => { const w = make(); all.push(w); return w } }
}

test('접속 번호가 없으면 화면도 기능도 주지 않는다', async t => {
  const { ask, prints } = await setup(t)
  const page = await ask('/src/ui/index.html')
  assert.match(page.text, /접속 번호/); assert.doesNotMatch(page.text, /app\.js/)
  assert.equal((await ask('/src/ui/app.js')).status, 401)
  assert.equal((await ask('/api/print?job=1', { method: 'POST' })).status, 401)
  assert.equal((await ask('/', { headers: { cookie: 'labelprinter=x' } })).text.includes('접속 번호'), true)
  assert.equal(prints.length, 0)
})

test('번호를 넣으면 화면과 기능을 쓸 수 있다', async t => {
  const { ask, cookie, web } = await setup(t), headers = { cookie: await cookie() }
  assert.match((await ask('/src/ui/index.html', { headers })).text, /app\.js/)
  assert.match((await ask('/src/ui/app.js', { headers })).headers['content-type'], /javascript/)
  assert.deepEqual(JSON.parse((await ask('/api/echo', { method: 'POST', headers, body: '["가",2]' })).text), { value: ['가', 2] })
  assert.equal(JSON.parse((await ask('/api/bad', { method: 'POST', headers })).text).error.code, 'empty')
  for (const name of ['toString', 'webSet']) assert.equal(JSON.parse((await ask(`/api/${name}`, { method: 'POST', headers })).text).error.code, 'badInput')
  assert.equal((await ask('/login', { method: 'POST', body: `code=${web.state().code}` })).status, 302)
})

test('허용한 폴더 밖의 파일과 가져온 P-touch 자료는 주지 않는다', async t => {
  const { ask, cookie } = await setup(t), headers = { cookie: await cookie() }
  assert.equal((await ask('/library/items/my-ab/label.xml', { headers })).status, 200)
  for (const p of ['/package.json', '/src/main/main.js', '/library/clips.json', '/library/items/0001/label.xml', '/assets/../package.json', '/assets/%2e%2e%2fpackage.json', '/assets/..%5cpackage.json', '/library/items/my-ab/..', '/src/ui/%00', '/%']) assert.notEqual((await ask(p, { headers })).status, 200, p)
})

test('다른 웹사이트가 보낸 요청은 받지 않는다', async t => {
  const { ask, cookie } = await setup(t), c = await cookie()
  for (const origin of ['http://evil.example', 'null', '']) assert.equal((await ask('/api/status', { method: 'POST', headers: { cookie: c, origin } })).status, 403)
})

test('같은 인쇄 요청이 두 번 와도 한 번만 인쇄한다', async t => {
  const { ask, cookie, prints } = await setup(t), headers = { cookie: await cookie() }
  const one = { method: 'POST', headers, body: Buffer.from([1, 0]) }, to = '/api/print?job=a&width=2&height=1&tape=18&precut=false&copies=3'
  await Promise.all([ask(to, one), ask(to, one)])
  assert.deepEqual(prints, [[{ width: 2, height: 1, black: new Uint8Array([1, 0]) }, 18, { isPrecut: false, copies: 3 }]])
  await ask(to.replace('job=a', 'job=b'), one)
  assert.equal(prints.length, 2)
})

test('번호를 여러 번 틀리면 맞는 번호도 잠시 받지 않는다', async t => {
  const { ask, web } = await setup(t), { code } = web.state(), wrong = code === '000000' ? '000001' : '000000'
  for (let i = 0; i < 10; i++) assert.equal((await ask(`/?code=${wrong}`)).status, 403)
  assert.equal((await ask(`/?code=${code}`)).status, 429)
})

test('처음 번호는 123456 이고, 쿠키 값은 설치마다 다르다', async t => {
  const [a, b] = [await setup(t), await setup(t)]
  assert.deepEqual([a.web.state().code, a.web.state().isDefaultCode], ['123456', true])
  assert.notEqual(await a.cookie(), await b.cookie())
})

test('랜덤 생성한 번호는 기본 번호와 다르고 앱을 다시 켜도 남는다', async t => {
  const { web, make } = await setup(t), { code, isDefaultCode } = await web.renew()
  assert.match(code, /^\d{6}$/); assert.notEqual(code, '123456'); assert.equal(isDefaultCode, false)
  assert.equal((await make().start()).code, code)
})

test('번호를 바꾸면 접속해 있던 기기도 막힌다', async t => {
  const { ask, cookie, web } = await setup(t), headers = { cookie: await cookie() }, was = web.state().code
  await web.renew()
  assert.notEqual(web.state().code, was)
  assert.equal((await ask('/src/ui/app.js', { headers })).status, 401)
})

test('끄면 접속이 끊기고, 켜 둔 상태와 번호는 앱을 다시 켜도 남는다', async t => {
  const { ask, web, make } = await setup(t), { code } = web.state()
  const again = await make().start()
  assert.deepEqual([again.isOn, again.isRunning, again.code], [true, true, code])
  const stopped = ask('/').then(r => r.status); assert.equal(await stopped, 200)
  await web.set(false)
  assert.deepEqual([web.state().isRunning, web.state().urls], [false, []])
  assert.deepEqual([(await make().start()).isOn], [false])
})

test('포트를 바꾸면 새 포트로 열리고, 앱을 다시 켜도 남는다', async t => {
  const other = http.createServer().listen(0, '0.0.0.0'); await new Promise(r => other.once('listening', r)); t.after(() => other.close())
  const { web, ask, make } = await setup(t), used = other.address().port
  assert.match((await web.setPort(used)).error, /다른 프로그램/) // 쓰고 있는 포트
  assert.equal(web.state().isRunning, false)
  await new Promise(r => other.close(r))
  assert.deepEqual([(await web.setPort(used)).error, new URL(web.state().urls[0]).port], ['', String(used)])
  assert.equal((await ask('/')).status, 200)
  await web.set(false)
  assert.equal((await make().start()).port, used)
  for (const bad of [80, 70000, 1.5, NaN, '9090', 6000]) await assert.rejects(web.setPort(bad), e => e.code === 'badInput')
  assert.equal(web.state().port, used)
})

test('포트를 정하지 않으면 9090 을 쓴다', () => assert.equal(new Web({}).state().port, 9090))

test('공유기 주소를 먼저 보여 준다', () => {
  const n = (address, more) => ({ address, family: 'IPv4', internal: false, ...more })
  assert.deepEqual(addresses({ lo: [n('127.0.0.1', { internal: true })], vpn: [n('100.74.1.2')], hyper: [n('172.20.0.1')], en0: [n('192.168.0.5'), n('fe80::1', { family: 'IPv6' })], x: [n('169.254.1.1')] }), ['192.168.0.5', '172.20.0.1', '100.74.1.2'])
})
