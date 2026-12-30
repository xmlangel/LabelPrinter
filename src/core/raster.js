import { HEAD_PINS } from './tape.js'

// PT-P700 래스터 명령. 원본 ptouch-print 에서 실제 인쇄로 확인한 최소 명령만 보낸다.
export const STATUS_REQUEST = Uint8Array.from([...new Array(100).fill(0), 0x1b, 0x40, 0x1b, 0x69, 0x53])

/**
 * 한 장의 명령. 여러 장이면 장마다 만들어 차례로 보낸다.
 * isPrecut: 첫 장 앞쪽 빈 테이프를 먼저 잘라 낸다. 끄면 약 24mm 가 라벨 앞에 붙어 나온다.
 * isHeld: 마지막 장을 내보내지 않고 프린터 안에 남긴다. 다음 인쇄가 앞을 자를 때 나오므로 빈 테이프가 생기지 않는다.
 * image: { width, height, black: Uint8Array } 왼쪽 위가 원점이고 1 이 검은 점이다. */
export function rasterJob(image, tape, mediaType, { isPrecut = true, page = 0, isLast = true, isHeld = false } = {}) {
  const n = image.width
  const out = [
    0x1b, 0x69, 0x61, 0x01, // 래스터 모드
    0x1b, 0x69, 0x7a, 0x86, mediaType, tape.mm, 0, n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255, page ? 1 : 0, 0, // 인쇄 정보
    0x1b, 0x69, 0x4d, isPrecut || page ? 0x40 : 0, // 이 장의 앞을 자른다. 둘째 장부터는 앞 라벨과 나누려고 항상 자른다
    ...(isHeld ? [0x1b, 0x69, 0x4b, 0] : isPrecut && !page && isLast ? [] : [0x1b, 0x69, 0x4b, 0x08]), // 마지막 장을 내보내고 자른다. 한 장만 앞을 자르며 뽑을 때는 실물로 확인된 명령을 그대로 쓴다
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
  out.push(isLast && !isHeld ? 0x1a : 0x0c) // 0x1a 인쇄 후 배출, 0x0c 다음 장이 이어짐
  return Uint8Array.from(out)
}

const BLANK_DOTS = 180 // 헤드와 칼 사이(문서 2.3.3 의 172점, 24.3mm)보다 조금 길어야 라벨 끝이 칼까지 간다
/**
 * 안에 남은 라벨을 내보내 자른다. 문서에 자르기만 하는 명령이 없고, 그림 없이 내보내기(0x1a)만 보내면 PT-P700 이 받지 않는다(2026-12-31 실물).
 * 그래서 빈 라벨을 이어 찍으며 그 앞을 자르고, 빈 라벨은 안에 남긴다. 끝까지 내보내면 빈 조각이 따로 나온다(2026-12-31 실물).
 */
export const cutJob = (tape, mediaType) => rasterJob({ width: BLANK_DOTS, height: tape.dots, black: new Uint8Array(BLANK_DOTS * tape.dots) }, tape, mediaType, { isHeld: true })
