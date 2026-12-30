const { contextBridge, ipcRenderer } = require('electron')
// 오류의 안내 문구를 그대로 넘긴다. Electron 이 앞에 붙이는 말을 피하려고 값으로 주고받는다.
const call = (name, ...args) => ipcRenderer.invoke(name, ...args).then(r => { if (r.error) throw Object.assign(new Error(r.error.message), { code: r.error.code }); return r.value })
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
