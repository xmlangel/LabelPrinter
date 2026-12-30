import { HEAD_PINS } from './tape.js'

// PT-P700 래스터 명령. 원본 ptouch-print 에서 실제 인쇄로 확인한 최소 명령만 보낸다.
export const STATUS_REQUEST = Uint8Array.from([...new Array(100).fill(0), 0x1b, 0x40, 0x1b, 0x69, 0x53])

/** isPrecut: 앞쪽 빈 테이프를 먼저 잘라 낸다. 끄면 약 24mm 가 라벨 앞에 붙어 나온다.
 * image: { width, height, black: Uint8Array } 왼쪽 위가 원점이고 1 이 검은 점이다. */
export function rasterJob(image, tape, mediaType, { isPrecut = true } = {}) {
  const n = image.width
  const out = [
    0x1b, 0x69, 0x61, 0x01, // 래스터 모드
    0x1b, 0x69, 0x7a, 0x86, mediaType, tape.mm, 0, n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255, 0, 0, // 인쇄 정보
    0x1b, 0x69, 0x4d, isPrecut ? 0x40 : 0, // 앞 여백 자르기
    0x4d, 0x02 // PackBits 압축
  ]
  for (let x = 0; x < image.width; x++) {
    const line = new Uint8Array(HEAD_PINS / 8)
    for (let y = 0; y < image.height; y++) {
      if (!image.black[y * image.width + x]) continue
      const pin = tape.margin + y
      line[pin >> 3] |= 0x80 >> (pin & 7)
    }
    out.push(0x47, 17, 0, 15, ...line) // 16바이트를 그대로 보낸다
  }
  out.push(0x1a) // 인쇄 후 배출
  return Uint8Array.from(out)
}
