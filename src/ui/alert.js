// 문제가 생겼을 때 띄우는 알림 창.
const $ = id => document.getElementById(id)

/** action 이 있으면 { label, run } 버튼을 하나 더 보여 준다. 이미 떠 있으면 새 내용으로 바꾼다. */
export function showAlert(title, text, action) {
  $('alertTitle').textContent = title; $('alertText').textContent = text
  $('alertDo').hidden = !action; $('alertDo').textContent = action?.label ?? ''
  $('alertBox').returnValue = ''
  $('alertBox').onclose = () => { if ($('alertBox').returnValue === 'do') action?.run() }
  if (!$('alertBox').open) $('alertBox').showModal()
}
