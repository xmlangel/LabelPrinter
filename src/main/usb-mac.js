// macOS(와 Linux)는 프린터 클래스 장치를 점유하지 않으므로 USB 로 바로 연다.
import { fail } from '../core/errors.js'
import { EDITOR_LITE, PRODUCT, VENDOR } from './usb-ids.js'

const CHUNK = 4096
const text = e => String(e?.message ?? e)

export async function openMac() {
  const { usb } = await import('usb')
  const device = await usb.findDeviceByIds(VENDOR, PRODUCT)
  if (!device) throw fail(await usb.findDeviceByIds(VENDOR, EDITOR_LITE) ? 'editorLite' : 'notConnected')
  const wrap = e => /busy|access|exclusive|claim/i.test(text(e)) ? fail('busy')
    : /disconnect|no device|not found/i.test(text(e)) ? fail('notConnected') : fail('usb', `USB 오류: ${text(e)}`)
  try {
    await device.open()
    await device.claimInterface(0)
  } catch (e) { await device.close().catch(() => {}); throw wrap(e) }
  const ends = device.configuration.interfaces[0].alternate.endpoints
  const number = dir => ends.find(e => e.direction === dir).endpointNumber
  const input = number('in'), output = number('out')
  return {
    async write(bytes) {
      for (let i = 0; i < bytes.length; i += CHUNK) {
        const part = bytes.subarray(i, i + CHUNK)
        const sent = await device.nativeTransferOut(output, 10000, part).catch(e => { throw wrap(e) })
        if (sent !== part.length) throw fail('usb', 'USB 오류: 데이터를 끝까지 보내지 못했습니다.')
      }
    },
    async read(ms) {
      try { return (await device.nativeTransferIn(input, ms, 64)) ?? [] } catch (e) {
        if (/time|cancel/i.test(text(e))) return []
        throw wrap(e)
      }
    },
    async close() {
      await device.releaseInterface(0).catch(() => {})
      await device.close().catch(() => {})
    }
  }
}
