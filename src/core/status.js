import { fail } from './errors.js'

export const STATUS_LENGTH = 32
export const KIND = { reply: 0, completed: 1, error: 2, off: 4, notice: 5, phase: 6 }

// PT-P700 래스터 명령 문서 1.01 의 표
const ERRORS1 = [[0x01, '테이프 없음'], [0x02, '테이프 끝'], [0x04, '커터 걸림'], [0x08, '배터리 부족'], [0x40, '전압이 맞지 않는 어댑터']]
const ERRORS2 = [[0x01, '맞지 않는 테이프'], [0x04, '테이프 카세트가 바뀜'], [0x10, '덮개 열림'], [0x20, '헤드 과열']]

const c = (name, hex) => ({ name, hex })
export const WHITE = c('흰색', '#ffffff')
export const BLACK = c('검정', '#111111')
const CLEAR = c('투명', '#e9edef'), RED = c('빨강', '#d7263d'), BLUE = c('파랑', '#1f5fbf'), YELLOW = c('노랑', '#ffd92e')
const TAPE_COLORS = {
  0x01: WHITE, 0x03: CLEAR, 0x04: RED, 0x05: BLUE, 0x06: YELLOW, 0x07: c('초록', '#2e9e5b'), 0x08: BLACK, 0x09: CLEAR,
  0x20: c('무광 흰색', '#f7f7f4'), 0x21: c('무광 투명', '#e4e8ea'), 0x22: c('무광 은색', '#bfc3c7'), 0x23: c('새틴 금색', '#d4b66a'),
  0x24: c('새틴 은색', '#c9cdd2'), 0x30: BLUE, 0x31: RED, 0x40: c('형광 주황', '#ff7a1a'), 0x41: c('형광 노랑', '#eeff2b'),
  0x50: c('베리 핑크', '#d9437f'), 0x51: c('연회색', '#d3d6d8'), 0x52: c('라임', '#b5d334'), 0x60: YELLOW, 0x61: c('분홍', '#f7a8c4'),
  0x62: BLUE, 0x70: WHITE, 0x71: WHITE, 0x90: WHITE, 0x91: YELLOW
}
const INK_COLORS = { 0x01: WHITE, 0x04: RED, 0x05: BLUE, 0x08: BLACK, 0x0a: c('금색', '#b8933a'), 0x62: BLUE }

export function parseStatus(b) {
  if (b.length < STATUS_LENGTH || b[0] !== 0x80 || b[1] !== 0x20) throw fail('badReply')
  const known = [...ERRORS1.filter(([bit]) => b[8] & bit), ...ERRORS2.filter(([bit]) => b[9] & bit)].map(e => e[1])
  const hasError = b[8] !== 0 || b[9] !== 0
  return {
    tapeMM: b[10], mediaType: b[11],
    paper: TAPE_COLORS[b[24]] ?? null, ink: INK_COLORS[b[25]] ?? null, // 모르는 색이면 null
    hasError, errors: hasError && !known.length ? ['알 수 없는 오류'] : known,
    kind: b[18], isWaiting: b[19] === 0 // 단계 변경 알림에서 0 이면 수신 대기
  }
}
