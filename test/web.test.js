import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fail } from '../src/core/errors.js'
import { addresses, deviceOf, Web } from '../src/main/web.js'

const root = path.resolve(import.meta.dirname, '..')
async function setup(t, more = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-')), prints = []
  await fs.mkdir(path.join(dir, 'library/items/my-ab'), { recursive: true })
  await fs.mkdir(path.join(dir, 'library/items/0001'), { recursive: true })
  for (const f of ['library/items/my-ab/label.xml', 'library/items/0001/label.xml', 'library/clips.json', 'secret.txt']) await fs.writeFile(path.join(dir, f), 'x')
  const left = [], actions = { status: () => ({ tapeMM: 18 }), echo: (...a) => a, bad: () => { throw fail('empty') }, print: async (...a) => { prints.push(a) } }
  const make = () => new Web({ root, libraryDir: path.join(dir, 'library'), file: path.join(dir, 'web.json'), actionsFor: () => actions, onLeave: id => left.push(id), port: 0, ...more })
  const web = make(), all = [web]
  t.after(async () => { for (const w of all) await w.set(false); await fs.rm(dir, { recursive: true }) })
  await web.set(true)
  // fetch 는 주소의 .. 를 정리하고 Origin 을 정할 수 없어 직접 보낸다
  const ask = (to, { method = 'GET', headers = {}, body, from = web } = {}) => new Promise((ok, no) => {
    const port = new URL(from.state().urls[0] ?? 'http://x:1/').port
    http.request({ host: '127.0.0.1', port, path: to, method, headers: { ...(method === 'POST' && { origin: `http://127.0.0.1:${port}` }), ...headers }, agent: false }, res => {
      let text = ''; res.on('data', d => { text += d }); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, text }))
    }).on('error', no).end(body)
  })
  const cookie = async () => (await ask(`/?code=${web.state().code}`)).headers['set-cookie'][0].split(';')[0]
  return { web, ask, cookie, prints, left, actions, make: () => { const w = make(); all.push(w); return w } }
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
  assert.match((await ask('/', { headers })).text, /app\.js/)
  const old = await ask('/src/ui/index.html', { headers }); assert.deepEqual([old.status, old.headers.location], [302, '/'])
  assert.equal((await ask(`/?code=${web.state().code}`)).headers.location, '/') // 주소창에 번호와 파일 경로가 남지 않는다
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
  assert.deepEqual(prints, [[{ width: 2, height: 1, black: new Uint8Array([1, 0]) }, 18, { isPrecut: false, isHeld: false, copies: 3, title: '' }]])
  await ask(to.replace('job=a', 'job=b&held=true'), one)
  assert.deepEqual([prints.length, prints[1][2].isHeld], [2, true])
})

test('인쇄는 접수만 하고 바로 답하며, 결과는 따로 묻는다', async t => {
  const { ask, cookie, actions } = await setup(t), headers = { cookie: await cookie() }, ends = []
  actions.print = () => new Promise((done, stop) => ends.push({ done, stop }))
  const post = to => ask(to, { method: 'POST', headers, body: Buffer.from([1, 0]) }).then(r => JSON.parse(r.text))
  for (const job of 'ab') assert.deepEqual(await post(`/api/print?job=${job}&width=2&height=1&tape=18`), { value: null })
  assert.deepEqual(await post('/api/printed?job=a'), { value: false })
  ends[0].done(); ends[1].stop(Object.assign(new Error('테이프 없음'), { name: 'LabelError', code: 'printer' }))
  assert.deepEqual(await post('/api/printed?job=a'), { value: true })
  assert.deepEqual(await post('/api/printed?job=b'), { error: { code: 'printer', message: '테이프 없음' } })
  assert.equal((await post('/api/printed?job=c')).error.code, 'unconfirmed')
  const other = await ask('/api/printed?job=a', { method: 'POST', headers: { cookie: await cookie() } })
  assert.equal(JSON.parse(other.text).error.code, 'unconfirmed') // 다른 기기의 인쇄 결과는 알려 주지 않는다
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

test('번호를 넣고 접속한 기기만 목록에 나온다', async t => {
  const { ask, cookie, web } = await setup(t), agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Version/26.0 Mobile/15E148 Safari/604.1'
  await ask('/', { headers: { 'user-agent': agent } })
  const c = await cookie()
  assert.deepEqual(web.state().clients, [])
  for (let i = 0; i < 2; i++) await ask('/api/status', { method: 'POST', headers: { cookie: c, 'user-agent': agent } })
  const [{ id, ...one }] = web.state().clients
  assert.match(id, /^[0-9a-f]{24}$/)
  assert.deepEqual([one], [{ ip: '127.0.0.1', device: 'iPhone · Safari', seconds: 0, isNow: true }])
  await ask('/', { headers: { cookie: await cookie(), 'user-agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0' } })
  assert.deepEqual(web.state().clients.map(x => x.device).sort(), ['Windows PC · Edge', 'iPhone · Safari'])
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 120000 })
  assert.deepEqual(web.state().clients.map(x => x.isNow), [false, false])
  t.mock.timers.reset()
  await web.renew()
  assert.deepEqual(web.state().clients, [])
})

test('한 기기만 끊고, 끊긴 상태는 앱을 다시 켜도 남는다', async t => {
  const { ask, cookie, web, left, make } = await setup(t), [a, b] = [await cookie(), await cookie()]
  const status = (c, from) => ask('/api/status', { method: 'POST', headers: { cookie: c }, from }).then(r => r.status)
  assert.deepEqual([await status(a), await status(b)], [200, 200])
  const { id } = web.state().clients.find(c => a.includes(c.id))
  left.length = 0
  await web.kick(id)
  assert.deepEqual(left, [id])
  assert.deepEqual([await status(a), await status(b)], [401, 200])
  assert.match((await ask('/', { headers: { cookie: a } })).text, /접속이 끊어졌습니다/)
  assert.deepEqual(web.state().clients.map(c => b.includes(c.id)), [true])
  const next = make(); await next.start()
  assert.deepEqual([await status(a, next), await status(b, next)], [401, 200])
  const again = (await ask(`/?code=${web.state().code}`, { headers: { cookie: a } })).headers['set-cookie'][0].split(';')[0]
  assert.equal(await status(again), 200) // 번호를 다시 넣으면 접속된다
  assert.equal(await status(`labelprinter=${id}x.${a.split('.')[1]}`), 401) // 만들어 낸 쿠키
})

test('기기 이름을 알 수 없어도 목록에 나온다', () => assert.deepEqual([deviceOf(), deviceOf('curl/8')], ['알 수 없는 기기', '알 수 없는 기기']))

test('포트를 정하지 않으면 9090 을 쓴다', () => assert.equal(new Web({}).state().port, 9090))

test('공유기 주소를 먼저 보여 준다', () => {
  const n = (address, more) => ({ address, family: 'IPv4', internal: false, ...more })
  assert.deepEqual(addresses({ lo: [n('127.0.0.1', { internal: true })], vpn: [n('100.74.1.2')], hyper: [n('172.20.0.1')], en0: [n('192.168.0.5'), n('fe80::1', { family: 'IPv6' })], x: [n('169.254.1.1')] }), ['192.168.0.5', '172.20.0.1', '100.74.1.2'])
})

test('처음 켜면 웹 접속이 켜지고, 끈 뒤나 설정 파일이 깨졌을 때는 켜지 않는다', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ggulbam-')), file = path.join(dir, 'web.json'), all = []
  t.after(async () => { for (const w of all) await w.set(false); await fs.rm(dir, { recursive: true }) })
  const start = () => { const w = new Web({ root, libraryDir: dir, file, actionsFor: () => ({}), port: 0 }); all.push(w); return w.start() }
  assert.deepEqual([(await start()).isRunning, JSON.parse(await fs.readFile(file, 'utf8')).isOn], [true, true])
  const { token } = JSON.parse(await fs.readFile(file, 'utf8')); await start()
  assert.equal(JSON.parse(await fs.readFile(file, 'utf8')).token, token) // 다시 켜도 접속해 있던 기기가 번호를 다시 넣지 않는다
  await all[0].set(false); assert.equal((await start()).isRunning, false)
  await fs.writeFile(file, '{'); assert.equal((await start()).isRunning, false)
})
