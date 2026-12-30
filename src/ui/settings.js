// 앱의 「프린터 설정」 창. 프린터에 저장된 전원 설정을 읽고 바꾼다.
import { AUTO_OFF } from '../core/settings.js'
import { api, isWeb } from './api.js'

const $ = id => document.getElementById(id)
let saved = null

const say = (text, isBad = false) => { $('setNote').textContent = text; $('setNote').className = isBad ? 'bad' : '' }
const chosen = () => ({ autoOff: Number($('autoOff').value), autoOn: $('autoOn').checked })
const isKnown = value => AUTO_OFF.some(([v]) => v === value)

function update(isBusy = false) {
  $('autoOff').disabled = $('autoOn').disabled = isBusy || !saved
  const now = chosen()
  $('setOk').disabled = isBusy || !saved || !isKnown(now.autoOff) || (now.autoOff === saved.autoOff && now.autoOn === saved.autoOn)
}

function show(next) {
  saved = next
  // 다른 프로그램에서 2시간 이상으로 정해 둔 값은 뜻을 단정하지 않고 그대로 둔다
  const options = isKnown(next.autoOff) ? AUTO_OFF : [...AUTO_OFF, [next.autoOff, '다른 프로그램에서 정한 값']]
  $('autoOff').replaceChildren(...options.map(([value, textContent]) => Object.assign(document.createElement('option'), { value, textContent })))
  $('autoOff').value = next.autoOff
  $('autoOn').checked = next.autoOn
}

async function run(doing, done, work) {
  update(true); say(doing)
  try { show(await work()); say(done) } catch (e) { say(e.message, e.code !== 'printing') }
  update()
}

export function startSettings() {
  if (isWeb) return
  $('printerSet').onclick = () => {
    saved = null; $('autoOff').replaceChildren(); $('autoOn').checked = false // 읽지 못했을 때 전에 본 값이 지금 값처럼 보이지 않게 비운다
    $('setBox').showModal()
    run('프린터에서 읽는 중입니다.', '', api.printerSettings)
  }
  $('autoOff').onchange = $('autoOn').onchange = () => { say(''); update() }
  $('setClose').onclick = () => $('setBox').close()
  $('setBox').querySelector('form').onsubmit = e => { // Enter 를 눌러도 저장한다. 바뀐 값이 없으면 저장 버튼이 꺼져 있어 오지 않는다
    e.preventDefault()
    const next = chosen()
    run('저장하는 중입니다.', '프린터에 저장했습니다.', () => api.setPrinterSettings(next))
  }
}
