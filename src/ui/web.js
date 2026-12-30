// 앱의 「웹 접속」 창. 켜고 끄며, 다른 기기에서 접속할 주소를 QR 로 보여 준다.
import { encode } from '../core/barcode.js'
import { api, isWeb } from './api.js'

const $ = id => document.getElementById(id), QUIET = 4, PX = 5 // QR 둘레에 비워 둘 칸, 한 칸의 점
let state = null

function drawQR(text) {
  const { cells, cols, rows } = encode('QRCODE', text), c = $('webQR'), ctx = c.getContext('2d')
  c.width = (cols + QUIET * 2) * PX; c.height = (rows + QUIET * 2) * PX
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.fillStyle = '#000'
  cells.forEach((v, i) => { if (v) ctx.fillRect((i % cols + QUIET) * PX, (Math.floor(i / cols) + QUIET) * PX, PX, PX) })
}

function show(next) {
  state = next
  const was = $('webUrl').value, { isOn, isRunning, urls, code, error } = state, hasUrl = isRunning && urls.length > 0
  $('web').textContent = isRunning ? '웹 접속 켜짐' : '웹 접속 꺼짐'
  $('web').classList.toggle('on', isRunning)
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
const showQR = () => drawQR(`${$('webUrl').value}?code=${state.code}`)

const run = async work => {
  $('webOn').disabled = $('webRenew').disabled = true
  try { show(await work()) } catch (e) { $('webNote').textContent = e.message }
  $('webOn').disabled = $('webRenew').disabled = false
}

export function startWeb() {
  if (isWeb) return
  $('web').hidden = false
  $('web').onclick = () => { $('webBox').showModal(); run(api.webState) } // 네트워크가 바뀌었을 수 있어 열 때마다 읽는다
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
  run(api.webState)
}
