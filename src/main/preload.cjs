const { contextBridge, ipcRenderer } = require('electron')
// 성공과 실패를 { value } 나 { error } 로 그대로 넘긴다. 오류 객체로 던지면 화면으로 넘어가면서 code 가 사라진다. api.js 가 오류로 바꾼다.
const call = (name, ...args) => ipcRenderer.invoke(name, ...args)
contextBridge.exposeInMainWorld('ggulbam', {
  platform: process.platform,
  version: () => call('version'),
  printerSettings: () => call('printerSettings'),
  setPrinterSettings: next => call('setPrinterSettings', next),
  webState: () => call('webState'),
  webSet: isOn => call('webSet', isOn),
  webPort: port => call('webPort', port),
  webKick: id => call('webKick', id),
  webRenew: () => call('webRenew'),
  copyText: text => call('copyText', text),
  status: () => call('status'),
  print: (image, tapeMM, options) => call('print', image, tapeMM, options),
  cut: () => call('cut'),
  forgetHeld: () => call('forgetHeld'),
  queue: () => call('queue'),
  cancelPrint: id => call('cancelPrint', id),
  library: () => call('library'),
  addTemplate: () => call('addTemplate'),
  templateFile: id => call('templateFile', id),
  copyTemplateFile: id => call('copyTemplateFile', id),
  showTemplateFile: id => call('showTemplateFile', id),
  openMyFolder: () => call('openMyFolder'),
  savedList: () => call('savedList'),
  savedRead: name => call('savedRead', name),
  savedWrite: (name, data) => call('savedWrite', name, data),
  savedTrash: name => call('savedTrash', name),
  openSavedFolder: () => call('openSavedFolder'),
  openHome: () => call('openHome'),
  checked: result => ipcRenderer.send('checked', result)
})
