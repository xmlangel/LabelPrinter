// 앱의 「웹 접속」 창. 켜고 끄며, 다른 기기에서 접속할 주소를 QR 로 보여 준다.
import { encode } from '../core/barcode.js'
import { showAlert } from './alert.js'
import { api, isWeb } from './api.js'
import { showRows, setText } from './rows.js'

const $ = id => document.getElementById(id), QUIET = 4, PX = 5, WATCH_MS = 3000 // QR 둘레에 비워 둘 칸, 한 칸의 점
let state = null

function drawQR(text) {
  const { cells, cols, rows } = encode('QRCODE', text), c = $('webQR'), ctx = c.getContext('2d')
  c.width = (cols + QUIET * 2) * PX; c.height = (rows + QUIET * 2) * PX
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#000'
  cells.forEach((v, i) => { if (v) ctx.fillRect((i % cols + QUIET) * PX, (Math.floor(i / cols) + QUIET) * PX, PX, PX) })
}

function show(next) {
  state = next
  showClients()
  const was = $('webUrl').value, { isOn, isRunning, urls, code, error } = state, hasUrl = isRunning && urls.length > 0
  $('web').className = error ? 'bad' : isRunning ? 'on' : ''
  $('webOn').checked = isOn
  $('webPort').value = state.port; $('webPortSet').disabled = true
  $('webNote').textContent = error || (isRunning && !hasUrl ? '연결된 네트워크가 없습니다. 와이파이나 랜선을 확인하세요.' : '')
  $('webInfo').hidden = !hasUrl
  if (!hasUrl) return
  $('webUrl').replaceChildren(...urls.map(u => Object.assign(document.createElement('option'), { value: u, textContent: u.replace(/^http:\/\/|\/$/g, '') })))
  $('webUrl').value = urls.includes(was) ? was : urls[0]
  $('webCode').value = code; $('webDefault').hidden = !state.isDefaultCode
  showQR()
}

const ago = s => s < 60 ? `${s}초 전` : s < 3600 ? `${Math.floor(s / 60)}분 전` : `${Math.floor(s / 3600)}시간 전`
/** 접속한 기기. 지금 접속 중인 기기의 수는 위쪽 버튼에도 나온다. */
function showClients() {
  const { clients, error, isRunning } = state, n = clients.filter(c => c.isNow).length
  $('web').textContent = error ? '웹 접속 오류' : !isRunning ? '웹 접속 꺼짐' : n ? `웹 접속 켜짐 · ${n}대` : '웹 접속 켜짐'
  $('webCount').textContent = clients.length ? `접속한 기기 · 지금 ${n}대` : '접속한 기기가 없습니다'
  $('webCutNote').hidden = !clients.length
  showRows($('webList'), clients, clientRow, (row, c) => {
    const [device, ip, when, cut] = row.children
    row.className = c.isNow ? 'now' : ''
    setText(device, c.device); setText(ip, c.ip); setText(when, c.isNow ? '접속 중' : ago(c.seconds))
    cut.setAttribute('aria-label', `${c.device} ${c.ip} 끊기`)
  })
}

function clientRow(id) {
  const row = document.createElement('li')
  row.append(...['span', 'span', 'span'].map(tag => document.createElement(tag)),
    Object.assign(document.createElement('button'), { type: 'button', textContent: '끊기', onclick: () => run(() => api.webKick(id)) }))
  return row
}

async function watch() {
  // 쓰고 있는 포트 번호나 고른 주소가 바뀌지 않게 목록만 새로 고친다
  if (state?.isRunning && !document.hidden) try { const { clients } = await api.webState(); state = { ...state, clients }; showClients() } catch { /* 다음에 다시 읽는다 */ }
  setTimeout(watch, WATCH_MS)
}
const showQR = () => drawQR(`${$('webUrl').value}?code=${state.code}`)

const run = async work => {
  $('webOn').disabled = $('webRenew').disabled = true
  try { show(await work()) } catch (e) { $('webNote').textContent = e.message }
  $('webOn').disabled = $('webRenew').disabled = false
}

export function startWeb() {
  if (isWeb) return
  $('web').hidden = false
  const open = () => { $('webBox').showModal(); run(api.webState) }
  $('web').onclick = open // 네트워크가 바뀌었을 수 있어 열 때마다 읽는다
  $('webOn').onchange = () => run(() => api.webSet($('webOn').checked))
  $('webUrl').onchange = showQR
  $('webPort').oninput = () => { $('webPortSet').disabled = Number($('webPort').value) === state?.port }
  $('webPortSet').onclick = () => run(() => api.webPort(Number($('webPort').value)))
  $('webPort').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('webPortSet').click() } } // 창이 닫히지 않게 한다
  $('webRenew').onclick = () => run(api.webRenew)
  $('webCopy').onclick = async () => {
    await api.copyText($('webUrl').value)
    $('webCopy').textContent = '복사했습니다'
    setTimeout(() => { $('webCopy').textContent = '주소 복사' }, 1500)
  }
  run(api.webState).then(() => {
    if (state?.error) showAlert('웹 접속을 켜지 못했습니다', `${state.error} 이 컴퓨터에서 인쇄하는 데는 문제가 없습니다.`, { label: '웹 접속 설정 열기', run: open })
    watch()
  })
}
