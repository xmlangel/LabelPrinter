// 프린터에 저장되는 전원 설정. Brother 명령 문서에는 없는 명령이라 2026-12-31 실물 PT-P700 에서 읽고 쓰는 것을 확인했다.
import { fail } from './errors.js'

/** 10분 단위 값. 2시간 이상은 기종마다 표기가 다르고 PT-P700 이 어느 쪽인지 확인하지 못해 넣지 않았다. 프린터는 틀린 값도 그대로 저장한다. */
export const AUTO_OFF = [[0, '끄지 않음'], [1, '10분'], [2, '20분'], [3, '30분'], [4, '40분'], [5, '50분'], [6, '1시간']]

const VALUE_AT = 30 // 32바이트 상태 응답에서 값이 있는 자리
const bytes = (...b) => Uint8Array.from(b)
export const BEGIN = bytes(0x1b, 0x40, 0x1b, 0x69, 0x61, 1)
export const STORE = bytes(0x1b, 0x7e, 0x53, 0x1b, 0x69, 0x61, 0xff)
export const GET = { autoOff: bytes(0x1b, 0x69, 0x55, 0x41, 1, 0), autoOn: bytes(0x1b, 0x69, 0x55, 0x70, 1) }
export const SET = { autoOff: v => bytes(0x1b, 0x69, 0x55, 0x41, 0, 0, v), autoOn: v => bytes(0x1b, 0x69, 0x55, 0x70, 0, v) }

export function valueOf(reply) {
  if (reply[0] !== 0x80 || reply[1] !== 0x20 || reply[31] !== 1) throw fail('badReply') // 설정 응답은 1 로 끝난다
  return reply[VALUE_AT]
}

export function checkSettings({ autoOff, autoOn } = {}) {
  if (!AUTO_OFF.some(([v]) => v === autoOff) || typeof autoOn !== 'boolean') throw fail('badInput', '프린터 설정 값이 올바르지 않습니다.')
  return { autoOff, autoOn: Number(autoOn) }
}
