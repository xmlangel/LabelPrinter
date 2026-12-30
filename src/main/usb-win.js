// 윈도우 기본 드라이버 usbprint.sys 를 그대로 쓴다. 드라이버를 바꾸지 않으므로 P-touch Editor 도 계속 쓸 수 있다.
import koffi from 'koffi'
import { fail } from '../core/errors.js'
import { EDITOR_LITE, PRODUCT, VENDOR } from './usb-ids.js'

const USBPRINT = '{28d78fad-5a12-11d1-ae5b-0000f803a8c2}' // GUID_DEVINTERFACE_USBPRINT
const USB_DEVICE = '{a5dcbf10-6530-11d2-901f-00c04fb951ed}' // GUID_DEVINTERFACE_USB_DEVICE
const PRESENT = 0 // CM_GET_DEVICE_INTERFACE_LIST_PRESENT
const ERROR = { accessDenied: 5, sharing: 32, gone: [2, 3, 31, 55, 1167], pending: 997 }
const WAIT_OK = 0

let api
function load() {
  if (api) return api
  const k = koffi.load('kernel32.dll'), cfg = koffi.load('cfgmgr32.dll')
  koffi.struct('GUID', { a: 'uint32', b: 'uint16', c: 'uint16', d: koffi.array('uint8', 8) })
  const H = 'intptr_t'
  api = {
    listSize: cfg.func('__stdcall', 'CM_Get_Device_Interface_List_SizeW', 'uint32', [koffi.out('uint32 *'), 'GUID *', 'str16', 'uint32']),
    list: cfg.func('__stdcall', 'CM_Get_Device_Interface_ListW', 'uint32', ['GUID *', 'str16', 'void *', 'uint32', 'uint32']),
    create: k.func('__stdcall', 'CreateFileW', H, ['str16', 'uint32', 'uint32', 'void *', 'uint32', 'uint32', H]),
    write: k.func('__stdcall', 'WriteFile', 'int', [H, 'void *', 'uint32', 'void *', 'void *']),
    read: k.func('__stdcall', 'ReadFile', 'int', [H, 'void *', 'uint32', 'void *', 'void *']),
    event: k.func('__stdcall', 'CreateEventW', H, ['void *', 'int', 'int', 'void *']),
    wait: k.func('__stdcall', 'WaitForSingleObject', 'uint32', [H, 'uint32']),
    cancel: k.func('__stdcall', 'CancelIoEx', 'int', [H, 'void *']),
    result: k.func('__stdcall', 'GetOverlappedResult', 'int', [H, 'void *', koffi.out('uint32 *'), 'int']),
    close: k.func('__stdcall', 'CloseHandle', 'int', [H]),
    lastError: k.func('__stdcall', 'GetLastError', 'uint32', [])
  }
  return api
}

const guid = s => {
  const h = s.replace(/[{}-]/g, '')
  return { a: parseInt(h.slice(0, 8), 16), b: parseInt(h.slice(8, 12), 16), c: parseInt(h.slice(12, 16), 16), d: h.slice(16).match(/../g).map(x => parseInt(x, 16)) }
}

/** 연결된 장치의 경로. 기본은 USB 프린터만 찾는다. */
export function printerPaths(kind = USBPRINT) {
  const w = load(), g = guid(kind), size = [0]
  if (w.listSize(size, g, null, PRESENT) !== 0 || size[0] <= 1) return []
  const buf = Buffer.alloc(size[0] * 2)
  if (w.list(g, null, buf, size[0], PRESENT) !== 0) return []
  return buf.toString('utf16le').split('\0').filter(Boolean)
}

export const matches = (path, product) => path.toLowerCase().includes(`vid_${VENDOR.toString(16).padStart(4, '0')}&pid_${product.toString(16)}`)

export async function openWindows() {
  const w = load(), paths = printerPaths()
  const path = paths.find(p => matches(p, PRODUCT))
  // Editor Lite 모드에서는 저장 장치로 잡혀 프린터 목록에 없으므로 USB 장치 전체에서 찾는다
  if (!path) throw fail(printerPaths(USB_DEVICE).some(p => matches(p, EDITOR_LITE)) ? 'editorLite' : 'notConnected')
  const wrap = code => ERROR.gone.includes(code) ? fail('notConnected')
    : code === ERROR.accessDenied || code === ERROR.sharing ? fail('busy') : fail('usb', `USB 오류: Windows 오류 ${code}`)
  // 읽기·쓰기 권한, 공유 허용, 기존 장치 열기, 비동기(OVERLAPPED)
  const handle = w.create(path, 0xc0000000, 3, null, 3, 0x40000000, 0)
  if (Number(handle) === -1) throw wrap(w.lastError())
  const event = w.event(null, 1, 0, null)

  /** 한 번 읽거나 쓴다. 시간 안에 끝나지 않으면 취소하고 그때까지 옮긴 바이트 수를 돌려준다. */
  const transfer = async (fn, buf, ms) => {
    const overlapped = Buffer.alloc(32) // 64비트 OVERLAPPED. 이벤트 핸들은 24번째 바이트부터
    overlapped.writeBigInt64LE(BigInt(event), 24)
    if (!fn(handle, buf, buf.length, null, overlapped)) {
      const code = w.lastError()
      if (code !== ERROR.pending) throw wrap(code)
      const waited = await new Promise((ok, no) => w.wait.async(event, ms, (e, r) => e ? no(e) : ok(r)))
      if (waited !== WAIT_OK) w.cancel(handle, overlapped)
    }
    const n = [0]
    w.result(handle, overlapped, n, 1) // 취소가 끝날 때까지 기다려야 버퍼를 놓을 수 있다
    return n[0]
  }
  return {
    async write(bytes) {
      for (let i = 0; i < bytes.length; i += 4096) {
        const part = Buffer.from(bytes.subarray(i, i + 4096))
        if (await transfer(w.write, part, 10000) !== part.length) throw fail('usb', 'USB 오류: 데이터를 끝까지 보내지 못했습니다.')
      }
    },
    async read(ms) {
      const buf = Buffer.alloc(64)
      return buf.subarray(0, await transfer(w.read, buf, ms))
    },
    async close() { w.close(event); w.close(handle) }
  }
}
