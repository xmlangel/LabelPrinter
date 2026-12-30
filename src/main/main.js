import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, net, protocol, session, shell } from 'electron'
import { readFileSync, writeFileSync } from 'node:fs'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Printer } from '../core/printer.js'
import { findTape } from '../core/tape.js'
import { fail } from '../core/errors.js'
import { Library } from './library.js'
import { PrintQueue } from './queue.js'
import { Saved } from './saved.js'
import { Web } from './web.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const icon = path.join(root, 'src/icon.png')
const isCheck = process.argv.includes('--check-templates') && !app.isPackaged
app.setPath('userData', path.join(app.getPath('appData'), 'ggulbam-label')) // 예전 이름. 저장한 라벨과 템플릿이 여기 있어 바꾸지 않는다
if (!isCheck && !app.requestSingleInstanceLock()) app.exit()
app.on('second-instance', showWindow) // 이미 켜져 있으면 그 창을 앞으로 가져온다

const library = new Library(path.join(app.getPath('userData'), 'library'), path.join(app.getPath('userData'), 'lbx'), path.join(root, 'assets/templates'))
const saved = new Saved(path.join(app.getPath('userData'), 'saved'))
const isFake = Boolean(process.env.GGULBAM_FAKE_PRINTER) && !app.isPackaged // 개발용: 인쇄하지 않고 장마다 몇 초씩 기다리기만 한다
/** 프린터 안에 남긴 라벨을 앱을 다시 켜도 기억한다. */
const heldFile = path.join(app.getPath('userData'), 'held.json')
function readHeld() { try { return findTape(JSON.parse(readFileSync(heldFile, 'utf8')))?.mm ?? null } catch { return null } }
const printer = isFake ? fakePrinter(Number(process.env.GGULBAM_FAKE_PRINTER)) : new Printer(async () => process.platform === 'win32'
  ? (await import('./usb-win.js')).openWindows()
  : (await import('./usb-mac.js')).openMac(), { heldMM: readHeld(), onHeld: mm => { try { writeFileSync(heldFile, JSON.stringify(mm)) } catch (e) { console.error(e) } } })

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }])

/** app://local/library/ 는 앱 데이터 폴더의 템플릿, 나머지는 앱 파일이다. 두 폴더 밖은 주지 않는다. */
async function serve(request) {
  const name = decodeURIComponent(new URL(request.url).pathname), isLibrary = name.startsWith('/library/')
  const base = isLibrary ? library.dir : root
  const file = path.resolve(base, '.' + (isLibrary ? name.slice('/library'.length) : name))
  if (!file.startsWith(base + path.sep)) return new Response(null, { status: 403 })
  const r = await net.fetch(pathToFileURL(file).href).catch(() => null)
  return r ? new Response(r.body, { headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream' } }) : new Response(null, { status: 404 })
}

const handle = (name, work) => ipcMain.handle(name, async (event, ...args) => {
  try { return { value: await work(...args) } } catch (e) {
    if (!e.code || e.name !== 'LabelError') console.error(e)
    return { error: { code: e.code ?? 'unknown', message: e.message } }
  }
})

function openWindow(page, options = {}) {
  const w = new BrowserWindow({
    icon,
    width: 1040, height: 720, minWidth: 860, minHeight: 560, title: 'Label Printer', ...options,
    webPreferences: { preload: path.join(root, 'src/main/preload.cjs'), sandbox: true, contextIsolation: true, backgroundThrottling: false }
  })
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  w.webContents.on('will-navigate', e => e.preventDefault())
  w.loadURL(`app://local/src/ui/${page}`)
  return w
}

function showWindow() {
  if (!app.isReady()) return
  const w = BrowserWindow.getAllWindows()[0] ?? openWindow('index.html')
  if (w.isMinimized()) w.restore()
  w.show()
  w.focus()
}

const queue = new PrintQueue((...args) => printer.print(...args))
let lastStatus = null
/** 인쇄하는 동안에는 프린터에 물을 수 없으므로 마지막으로 읽은 상태를 준다. */
async function readStatus() {
  if (queue.isBusy && lastStatus) return lastStatus
  lastStatus = null
  return lastStatus = { ...await printer.status(), hasHeld: printer.hasHeld }
}

/** 앱 창과 브라우저가 함께 쓰는 일. id 는 접속한 기기의 번호이고, 앱 창은 null 이다. */
const actionsFor = ({ id, device }) => ({
  version: () => app.getVersion(),
  status: readStatus,
  async print(image, tapeMM, { isPrecut, isHeld, copies = 1, title } = {}) {
    const tape = findTape(tapeMM)
    if (!tape || !(image?.black instanceof Uint8Array)) throw fail('badInput', '인쇄할 라벨이 올바르지 않습니다.')
    return queue.add([image, tape, { isPrecut: isPrecut !== false, isHeld: isHeld === true, copies }], { owner: id, device, title, copies })
  },
  cut() {
    if (queue.isBusy) throw fail('printing', '인쇄가 끝난 뒤 다시 누르세요.')
    return printer.cut()
  },
  forgetHeld() {
    if (queue.isBusy) throw fail('printing', '인쇄가 끝난 뒤 다시 누르세요.')
    printer.forgetHeld()
    if (lastStatus) lastStatus = { ...lastStatus, hasHeld: false }
  },
  queue: () => queue.list(id),
  cancelPrint: job => queue.cancel(job, id),
  savedList: () => saved.list(),
  savedRead: name => saved.read(name),
  savedWrite: (name, data) => saved.write(name, data),
  savedTrash: name => shell.trashItem(saved.fileOf(name)) // 잘못 지워도 휴지통에서 되살릴 수 있다
})
for (const [name, work] of Object.entries(actionsFor({ id: null, device: '앱' }))) handle(name, work)

/** P-touch 에서 가져온 자료는 이 컴퓨터에서만 쓰므로 브라우저의 목록에서 뺀다. */
async function webLibrary() {
  const { items, failed } = await library.list()
  return { items: items.filter(x => ['open', 'mine'].includes(x.lang)).map(({ file, ...x }) => x), fonts: [], failed }
}
const web = new Web({
  root, libraryDir: library.dir, file: path.join(app.getPath('userData'), 'web.json'),
  actionsFor: client => ({ ...actionsFor(client), library: webLibrary }), onLeave: id => queue.leave(id)
})
/** 전원 설정은 프린터 옆에 있는 앱에서만 바꾼다. */
const whenIdle = work => (...args) => { if (queue.isBusy) throw fail('printing', '인쇄 중에는 설정을 볼 수 없습니다. 인쇄가 끝난 뒤 다시 여세요.'); return work(...args) }
handle('printerSettings', whenIdle(() => printer.settings()))
handle('setPrinterSettings', whenIdle(next => printer.setSettings(next)))
handle('webKick', id => web.kick(id))
handle('webState', () => web.state())
handle('webSet', isOn => web.set(isOn))
handle('webPort', port => web.setPort(port))
handle('webRenew', () => web.renew())
handle('copyText', text => clipboard.writeText(String(text)))

handle('library', () => library.list())
handle('addTemplate', async () => {
  const r = await dialog.showOpenDialog({ properties: ['openFile', 'multiSelections'], filters: [{ name: 'P-touch 템플릿', extensions: ['lbx'] }] })
  return r.canceled ? null : library.add(r.filePaths)
})
handle('templateFile', id => library.fileOf(id))
handle('copyTemplateFile', async id => clipboard.writeText(await library.fileOf(id)))
handle('showTemplateFile', async id => shell.showItemInFolder(await library.fileOf(id)))
handle('openMyFolder', async () => { await library.list(); await shell.openPath(library.myDir) })

handle('openHome', () => shell.openExternal('https://github.com/xmlangel/LabelPrinter/wiki'))
handle('openSavedFolder', async () => { await saved.list(); await shell.openPath(saved.dir) })

app.whenReady().then(async () => {
  if (!app.isPackaged) app.dock?.setIcon(icon)
  protocol.handle('app', serve)
  // 설치된 글꼴 목록만 허용한다
  session.defaultSession.setPermissionRequestHandler((_, permission, done) => done(permission === 'local-fonts'))
  session.defaultSession.setPermissionCheckHandler((_, permission) => permission === 'local-fonts')
  if (isCheck) return checkTemplates()
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]))
  else Menu.setApplicationMenu(null)
  await web.start()
  const w = openWindow('index.html')
  if (process.env.GGULBAM_SNAPSHOT && !app.isPackaged) await snapshot(w)
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) openWindow('index.html') })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin' || isCheck) app.quit() })

function fakePrinter(seconds) {
  let settings = { autoOff: 6, autoOn: true }
  return {
    hasHeld: false,
    async cut() { console.log('가짜 자르기'); this.hasHeld = false },
    forgetHeld() { this.hasHeld = false },
    settings: async () => settings,
    setSettings: async next => settings = next,
    status: async () => ({ tapeMM: 18, mediaType: 1, paper: null, ink: null, hasError: false, errors: [] }),
    print(_image, _tape, { copies, isHeld }) { console.log('가짜 인쇄', copies); this.hasHeld = isHeld; return new Promise(r => setTimeout(r, seconds * 1000 * copies)) }
  }
}

/** 개발용: 화면을 조작한 뒤 창 모양을 파일로 저장한다. */
async function snapshot(w) {
  const wait = ms => new Promise(r => setTimeout(r, ms))
  w.webContents.on('console-message', e => console.log('[화면]', e.message))
  await wait(2500)
  const steps = JSON.parse(process.env.GGULBAM_STEPS ?? '[""]')
  for (const [i, code] of steps.entries()) {
    if (code) console.log(JSON.stringify(await w.webContents.executeJavaScript(code, true).catch(e => String(e))))
    await wait(900)
    await fs.writeFile(process.env.GGULBAM_SNAPSHOT.replace('#', i), (await w.webContents.capturePage()).toPNG())
  }
  app.quit()
}

/** 개발용: 모든 템플릿을 그려 P-touch Editor 가 그린 원본과 비교한다. */
function checkTemplates() {
  const n = 6, results = []
  let done = 0
  ipcMain.on('checked', async (_, r) => {
    results.push(...r)
    if (++done < n) return
    const out = path.join(root, '.workspace/check.json')
    await fs.writeFile(out, JSON.stringify(results.sort((a, b) => a.score - b.score)))
    const errors = results.filter(x => x.error), scores = results.filter(x => !x.error).map(x => x.score)
    const at = q => scores[Math.floor((scores.length - 1) * q)].toFixed(3)
    console.log(`템플릿 ${results.length}개, 그리기 실패 ${errors.length}개, 일치도 하위 1% ${at(0.01)}, 하위 10% ${at(0.1)}, 중간 ${at(0.5)}`)
    console.log(`18mm 테이프에 넣을 수 없는 템플릿(길이·바코드) ${results.filter(x => x.isLong).length}개, 0.9 이상 ${scores.filter(s => s >= 0.9).length}개, 0.7 미만 ${scores.filter(s => s < 0.7).length}개`)
    app.exit(errors.length ? 1 : 0)
  })
  const step = Number(process.env.GGULBAM_CHECK_STEP ?? 1) // 2 이상이면 그만큼 건너뛰며 일부만 본다
  for (let i = 0; i < n; i++) {
    const w = openWindow(`check.html?part=${i}&of=${n}&step=${step}&mine=${process.env.GGULBAM_CHECK_MINE ?? 0}`, { show: false })
    w.webContents.on('console-message', e => { console.error(e.message, e.sourceId, e.lineNumber); if (e.level === 'error') app.exit(1) })
  }
}
