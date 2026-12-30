// 앱 창에서는 preload 가 준 기능을, 브라우저로 접속했을 때는 같은 이름의 기능을 웹 요청으로 쓴다.
import { fail } from '../core/errors.js'

export const isWeb = !window.ggulbam
const ASK_MS = 1000, MAX_MISSES = 15

async function call(name, body, query = '') {
  let r
  try { r = await fetch(`/api/${name}${query}`, { method: 'POST', body }) } catch {
    throw name === 'print' ? fail('unconfirmed') : fail('offline', '앱에 연결할 수 없습니다. 컴퓨터에서 앱과 웹 접속이 켜져 있는지 확인하세요.')
  }
  if (r.status === 401) { location.href = '/'; throw fail('login', '접속 번호를 다시 넣으세요.') }
  const { value, error } = await r.json()
  if (error) throw fail(error.code, error.message)
  return value
}

const web = {
  /** 보낸 뒤 끝날 때까지 결과를 묻는다. */
  print: async ({ width, height, black }, tape, { isPrecut, isHeld, copies, title }) => {
    const job = [...crypto.getRandomValues(new Uint32Array(4))].join('-')
    await call('print', black, `?${new URLSearchParams({ job, width, height, tape, precut: isPrecut, held: isHeld, copies, title })}`)
    for (let misses = 0; ;) {
      await new Promise(r => setTimeout(r, ASK_MS))
      try { if (await call('printed', '', `?job=${job}`)) return; misses = 0 } catch (e) {
        if (e.code !== 'offline') throw e
        if (++misses >= MAX_MISSES) throw fail('unconfirmed') // 와이파이가 잠깐 끊긴 것은 기다린다
      }
    }
  },
  templateFile: async () => '', // 파일 위치는 앱에서만 쓸모가 있다
  openHome: async () => { window.open('https://github.com/xmlangel/LabelPrinter/wiki', '_blank', 'noopener') }
}
for (const name of ['version', 'status', 'cut', 'forgetHeld', 'queue', 'cancelPrint', 'library', 'savedList', 'savedRead', 'savedWrite', 'savedTrash']) web[name] = (...args) => call(name, JSON.stringify(args))

const unwrap = work => async (...args) => {
  const { value, error } = await work(...args) ?? {}
  if (error) throw fail(error.code, error.message)
  return value
}
const inApp = () => Object.fromEntries(Object.entries(window.ggulbam).map(([name, x]) => [name, typeof x === 'function' ? unwrap(x) : x]))

export const api = isWeb ? web : inApp()
