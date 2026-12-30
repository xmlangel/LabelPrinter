// 같은 네트워크의 휴대폰과 다른 PC 가 브라우저로 접속하는 서버. 화면은 앱과 같은 파일을 쓴다.
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { fail } from '../core/errors.js'

const PORT = 9090, CODE = '123456' // 처음 접속 번호. 앱에서 무작위 번호로 바꿀 수 있다
const BLOCKED = [1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080] // 브라우저가 접속을 막는 포트
const COOKIE = 'labelprinter', KEEP_DAYS = 180
const MAX_BODY = 32 * 1024 * 1024
const MAX_WRONG = 10, LOCK_MS = 60000 // 접속 번호를 이만큼 틀리면 잠시 막는다
const PAGE = '/src/ui/index.html'
const OPEN = ['/src/ui/', '/src/core/', '/assets/', '/node_modules/bwip-js/dist/', '/node_modules/roughjs/bundled/']
const MINE = /^\/library\/items\/my-[0-9a-f]+\/[\w.]+$/ // 직접 추가한 템플릿만 준다. P-touch 에서 가져온 자료는 이 컴퓨터에서만 쓴다
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', xml: 'text/xml; charset=utf-8', txt: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', bmp: 'image/bmp', ttf: 'font/ttf', woff2: 'font/woff2' }

const NOW_MS = 15000, MAX_CLIENTS = 50 // 화면이 보이는 동안 4초마다 상태를 물으므로, 이 시간 안에 요청이 있으면 접속 중으로 본다

/** 브라우저가 알려 준 정보로 기기와 브라우저 이름을 만든다. */
export function deviceOf(agent = '') {
  const find = list => list.find(([, r]) => r.test(agent))?.[0]
  const device = find([['iPhone', /iPhone/], ['iPad', /iPad/], ['안드로이드', /Android/], ['Windows PC', /Windows/], ['맥', /Macintosh/], ['리눅스 PC', /Linux|CrOS/]]) ?? '알 수 없는 기기'
  const browser = find([['삼성 인터넷', /SamsungBrowser/], ['카카오톡', /KAKAOTALK/i], ['네이버 앱', /NAVER/], ['웨일', /Whale/], ['Edge', /Edg/], ['Firefox', /Firefox|FxiOS/], ['Chrome', /Chrome|CriOS/], ['Safari', /Safari/]])
  return browser ? `${device} · ${browser}` : device
}

const isSame = (a, b) => { const [x, y] = [a, b].map(s => crypto.createHash('sha256').update(String(s)).digest()); return crypto.timingSafeEqual(x, y) }
const isPort = n => Number.isInteger(n) && n >= 1024 && n <= 65535 && !BLOCKED.includes(n)
// token 은 접속한 기기의 쿠키에 넣는 값이다. 처음 번호가 모두 같아도 이 값은 설치마다 달라야 한다
const newKeys = code => ({ code, token: crypto.randomBytes(24).toString('hex') })
const randomCode = () => { const c = String(crypto.randomInt(1e6)).padStart(6, '0'); return c === CODE ? randomCode() : c }

/** 다른 기기에서 쓸 수 있는 이 컴퓨터의 IPv4 주소. 공유기에서 받은 주소를 먼저 준다. */
export function addresses(nets = os.networkInterfaces()) {
  const rank = ip => [/^192\.168\./, /^10\./, /^172\.(1[6-9]|2\d|3[01])\./].findIndex(r => r.test(ip)) >>> 0 // 해당하지 않으면 맨 뒤
  return Object.values(nets).flat().filter(n => n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.')).map(n => n.address).sort((a, b) => rank(a) - rank(b))
}

const loginPage = note => `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Label Printer</title>
<style>body{margin:0;min-height:90vh;display:grid;place-items:center;font:16px/24px system-ui,sans-serif;color:#1d2529;background:#eceff1}form{box-sizing:border-box;width:min(328px,calc(100vw - 32px));padding:24px;border-radius:8px;background:#fff}h1{margin:0 0 8px;font-size:18px}p{margin:0 0 12px;word-break:keep-all;color:#5d6a71;font-size:14px}.bad{color:#b3261e}input,button{box-sizing:border-box;width:100%;height:44px;border-radius:5px;font:inherit}input{border:1px solid #87939a;text-align:center;font-size:22px;letter-spacing:4px}button{margin-top:12px;border:0;background:#12615a;color:#fff;font-weight:600}</style>
<form method="post" action="/login"><h1>Label Printer</h1><p>앱의 「웹 접속」 창에 있는 접속 번호 6자리를 넣으세요.</p>${note ? `<p class="bad" role="alert">${note}</p>` : ''}<input name="code" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="접속 번호" required autofocus><button>접속</button></form></html>`

async function readBody(req) {
  const parts = []
  let size = 0
  for await (const part of req) {
    if ((size += part.length) > MAX_BODY) throw fail('badInput', '보낸 내용이 너무 큽니다.')
    parts.push(part)
  }
  return Buffer.concat(parts)
}

export class Web {
  #server = null; #keys = newKeys(CODE); #isOn = false; #error = ''; #wrong = 0; #lockedUntil = 0
  #clients = new Map(); #kicked = new Set(); #jobs = new Map(); #turn = Promise.resolve()

  /** actionsFor({ id, device }): 그 기기가 부를 수 있는 일. 여기에 없는 이름은 받지 않는다. onLeave(id): 기기를 끊었을 때, 번호가 없으면 모두 끊었을 때 부른다. */
  constructor({ root, libraryDir, file, actionsFor, onLeave = () => {}, port = PORT }) { Object.assign(this, { root, libraryDir, file, actionsFor, onLeave, port }) }

  /** 앱을 켤 때 부른다. 처음이면 켜고, 그 뒤로는 마지막에 켜거나 끈 대로 한다. */
  start() {
    return this.#inTurn(async () => {
      try {
        const { isOn, port, code, token, kicked } = JSON.parse(await fs.readFile(this.file, 'utf8'))
        if (isPort(port)) this.port = port
        if (/^\d{6}$/.test(code) && /^[0-9a-f]{48}$/.test(token)) { this.#keys = { code, token }; this.#kicked = new Set(kicked); this.#isOn = isOn === true }
      } catch (e) { // 파일을 읽을 수 없으면 꺼 둔 것일 수 있으므로 처음일 때만 켠다
        if (e.code === 'ENOENT') { this.#isOn = true; await this.#save().catch(console.error) }
      }
      if (this.#isOn) await this.#listen()
      return this.state()
    })
  }

  state() {
    const port = this.#server?.address()?.port
    const clients = [...this.#clients.values()].map(c => ({ ...c, isNow: Date.now() - c.time < NOW_MS }))
      .sort((a, b) => b.isNow - a.isNow || (a.isNow ? a.since - b.since : b.time - a.time)) // 접속 중인 기기끼리는 자리가 바뀌지 않게 한다
      .map(({ id, ip, device, time, isNow }) => ({ id, ip, device, isNow, seconds: Math.floor((Date.now() - time) / 1000) }))
    return { clients, isOn: this.#isOn, isRunning: Boolean(port), error: this.#error, port: this.port, code: this.#keys.code, isDefaultCode: this.#keys.code === CODE, urls: port ? addresses().map(ip => `http://${ip}:${port}/`) : [] }
  }

  set(isOn) {
    return this.#inTurn(async () => {
      this.#isOn = isOn === true
      if (!this.#isOn) this.#close(); else if (!this.#server) await this.#listen()
      await this.#save()
      return this.state()
    })
  }

  /** 포트를 바꾼다. 켜져 있으면 새 포트로 다시 켠다. */
  setPort(port) {
    if (BLOCKED.includes(port)) return Promise.reject(fail('badInput', `${port}번은 브라우저가 막는 포트입니다. 다른 번호를 넣으세요.`))
    if (!isPort(port)) return Promise.reject(fail('badInput', '포트는 1024～65535 사이의 숫자로 넣으세요.'))
    return this.#inTurn(async () => {
      this.port = port
      this.#close()
      if (this.#isOn) await this.#listen()
      await this.#save()
      return this.state()
    })
  }

  /** 접속 번호를 무작위로 바꾼다. 이미 접속한 기기도 새 번호를 넣어야 한다. */
  renew() {
    return this.#inTurn(async () => { this.#keys = newKeys(randomCode()); this.#kicked.clear(); this.#leaveAll(); this.#wrong = 0; this.#lockedUntil = 0; await this.#save(); return this.state() })
  }

  /** 기기 하나를 끊는다. 다시 접속하려면 번호를 넣어야 한다. */
  kick(id) {
    return this.#inTurn(async () => {
      if (this.#clients.delete(id)) { this.#kicked.add(id); this.onLeave(id); await this.#save() }
      return this.state()
    })
  }

  /** 기기마다 다른 쿠키. 번호가 같아도 한 기기만 끊을 수 있다. */
  #cookieOf(id) { return `${id}.${crypto.createHmac('sha256', this.#keys.token).update(id).digest('hex')}` }

  /** 접속한 기기의 번호. 접속한 적이 없으면 ''. */
  #idOf(req) {
    const value = req.headers.cookie?.split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '', id = value.split('.')[0]
    return id && isSame(value, this.#cookieOf(id)) ? id : ''
  }

  /** 빠르게 켜고 꺼도 차례대로 한다. */
  #inTurn(work) { const r = this.#turn.then(work); this.#turn = r.catch(() => {}); return r }

  async #save() {
    await fs.mkdir(path.dirname(this.file), { recursive: true })
    await fs.writeFile(this.file, JSON.stringify({ isOn: this.#isOn, port: this.port, ...this.#keys, kicked: [...this.#kicked] }), { mode: 0o600 })
  }

  #leaveAll() { this.#clients.clear(); this.onLeave() }

  #close() { this.#error = ''; this.#leaveAll(); this.#server?.close(); this.#server?.closeAllConnections(); this.#server = null }

  async #listen() {
    this.#error = ''
    const server = http.createServer((req, res) => this.#answer(req, res).catch(e => { console.error(e); if (!res.headersSent) res.writeHead(500); res.end() }))
    try {
      await new Promise((ok, no) => { server.once('error', no); server.listen(this.port, '0.0.0.0', ok) })
      server.on('error', console.error)
      this.#server = server
    } catch (e) { this.#error = e.code === 'EADDRINUSE' ? `${this.port}번 포트를 다른 프로그램이 쓰고 있습니다. 다른 번호를 넣으세요.` : `웹 접속을 켜지 못했습니다: ${e.message}` }
  }

  async #answer(req, res) {
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('x-frame-options', 'DENY')
    res.setHeader('cache-control', 'no-cache')
    const send = (status, type, body) => { res.writeHead(status, { 'content-type': TYPES[type] ?? 'application/octet-stream' }); res.end(req.method === 'HEAD' ? undefined : body) }
    let url, name
    try { url = new URL(req.url, 'http://local'); name = decodeURIComponent(url.pathname) } catch { return send(400, 'txt', '') }
    const isPost = req.method === 'POST'
    if (!isPost && !['GET', 'HEAD'].includes(req.method)) return send(405, 'txt', '')
    // 다른 웹사이트가 이 앱에 인쇄를 시키지 못하게 한다
    if (isPost && req.headers.origin !== `http://${req.headers.host}`) return send(403, 'txt', '')

    const code = isPost && name === '/login' ? new URLSearchParams((await readBody(req)).toString()).get('code') ?? '' : !isPost && name === '/' ? url.searchParams.get('code') : null
    if (code !== null) return this.#login(code, req, res, send)
    const id = this.#idOf(req), isKicked = this.#kicked.has(id)
    if (!id || isKicked) return name !== '/' && name !== PAGE ? send(401, 'txt', '') : send(200, 'html', loginPage(isKicked ? '접속이 끊어졌습니다. 다시 쓰려면 번호를 넣으세요.' : ''))
    const client = this.#seen(id, req)
    if (name === PAGE && !isPost) { res.writeHead(302, { location: '/' }); return res.end() } // 전에 저장해 둔 긴 주소도 짧은 주소로 보낸다
    if (name === '/' && !isPost) return this.#file(PAGE, send)
    if (isPost) return name.startsWith('/api/') ? this.#call(client, name.slice(5), url.searchParams, req, send) : send(404, 'txt', '')
    return this.#file(name, send)
  }

  /** 접속한 기기를 기록한다. */
  #seen(id, req) {
    const ip = req.socket.remoteAddress, agent = String(req.headers['user-agent'] ?? '').slice(0, 400), since = this.#clients.get(id)?.since ?? Date.now(), client = { id, ip, device: deviceOf(agent), since, time: Date.now() }
    this.#clients.delete(id) // 최근 것이 맨 뒤로 가게 다시 넣는다
    this.#clients.set(id, client)
    if (this.#clients.size > MAX_CLIENTS) this.#clients.delete(this.#clients.keys().next().value)
    return client
  }

  #login(code, req, res, send) {
    if (Date.now() < this.#lockedUntil) return send(429, 'html', loginPage('번호를 여러 번 틀려 잠시 막았습니다. 1분 뒤에 다시 해 보세요.'))
    if (!isSame(code.trim(), this.#keys.code)) {
      if (++this.#wrong >= MAX_WRONG) { this.#wrong = 0; this.#lockedUntil = Date.now() + LOCK_MS }
      return send(403, 'html', loginPage('접속 번호가 다릅니다.'))
    }
    this.#wrong = 0
    const was = this.#idOf(req), id = was && !this.#kicked.has(was) ? was : crypto.randomBytes(12).toString('hex')
    res.writeHead(302, { location: '/', 'set-cookie': `${COOKIE}=${this.#cookieOf(id)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${KEEP_DAYS * 86400}` })
    res.end()
  }

  async #file(name, send) {
    const isMine = MINE.test(name)
    if (!isMine && !OPEN.some(p => name.startsWith(p))) return send(404, 'txt', '')
    const base = path.resolve(isMine ? this.libraryDir : this.root), file = path.resolve(base, '.' + (isMine ? name.slice('/library'.length) : name))
    // 주소에 .. 를 넣어 허용한 폴더를 벗어나는 것을 막는다
    if (!(isMine ? [path.join(base, 'items')] : OPEN.map(p => path.join(base, p))).some(d => file.startsWith(path.resolve(d) + path.sep))) return send(403, 'txt', '')
    const data = await fs.readFile(file).catch(() => null)
    return data ? send(200, path.extname(file).slice(1).toLowerCase(), data) : send(404, 'txt', '')
  }

  async #call(client, name, query, req, send) {
    const reply = value => send(200, 'json', JSON.stringify(value))
    try {
      if (name === 'printed') return reply({ value: this.#printed(client, query) })
      const actions = this.actionsFor(client)
      if (!Object.hasOwn(actions, name)) throw fail('badInput', '이 기능은 앱에서만 쓸 수 있습니다.')
      const body = await readBody(req)
      return reply({ value: await (name === 'print' ? this.#print(client, actions, query, body) : actions[name](...this.#args(body))) ?? null })
    } catch (e) {
      if (e.name !== 'LabelError') console.error(e)
      return reply({ error: { code: e.code ?? 'unknown', message: e.message } })
    }
  }

  #args(body) {
    let args
    try { args = JSON.parse(body.toString() || '[]') } catch { /* 아래에서 알린다 */ }
    if (!Array.isArray(args)) throw fail('badInput', '요청이 올바르지 않습니다.')
    return args
  }

  /**
   * 접수만 하고 바로 답한다. 인쇄가 끝날 때까지 연결을 잡고 있으면, 브라우저가 한 서버에 여섯 개까지만 연결하므로 여러 장을 보냈을 때 취소도 할 수 없다.
   * 브라우저가 끊긴 요청을 스스로 다시 보낼 때가 있다. 같은 번호의 인쇄는 한 번만 한다.
   */
  #print(client, actions, query, body) {
    const id = `${client.id} ${query.get('job')}`
    if (!query.get('job')) throw fail('badInput', '요청이 올바르지 않습니다.')
    if (this.#jobs.has(id)) return
    const image = { width: Number(query.get('width')), height: Number(query.get('height')), black: new Uint8Array(body) }, job = { isDone: false, error: null }
    this.#jobs.set(id, job)
    Promise.resolve(actions.print(image, Number(query.get('tape')), { isPrecut: query.get('precut') !== 'false', isHeld: query.get('held') === 'true', copies: Number(query.get('copies')), title: query.get('title') ?? '' }))
      .catch(e => { job.error = e }).finally(() => { job.isDone = true })
    if (this.#jobs.size > 100) this.#jobs.delete(this.#jobs.keys().next().value)
  }

  /** 접수한 인쇄가 끝났으면 true. 실패했으면 그 오류를 낸다. */
  #printed(client, query) {
    const job = this.#jobs.get(`${client.id} ${query.get('job')}`)
    if (!job) throw fail('unconfirmed') // 앱을 다시 켜면 결과를 알 수 없다
    if (job.error) throw job.error
    return job.isDone
  }
}
