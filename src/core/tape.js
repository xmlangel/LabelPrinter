// 테이프 폭마다 인쇄할 수 있는 영역. 헤드는 128핀, 180dpi 이다.
export const HEAD_PINS = 128
export const DPI = 180
export const MAX_DOTS = 3600 // 인쇄할 수 있는 길이, 약 50cm
export const MAX_PREVIEW_DOTS = 16000 // 미리보기로 그리는 길이, 약 225cm

// mm: 프린터가 알려 주는 값(3.5mm 는 4), dots: 인쇄 가능한 높이, margin: 그 앞에서 쓰지 않는 핀, pt: 템플릿에 적힌 폭
export const TAPES = [
  { mm: 4, dots: 24, margin: 52, pt: 9.9, name: '3.5mm' },
  { mm: 6, dots: 32, margin: 48, pt: 16.8, name: '6mm' },
  { mm: 9, dots: 50, margin: 39, pt: 25.6, name: '9mm' },
  { mm: 12, dots: 70, margin: 29, pt: 34, name: '12mm' },
  { mm: 18, dots: 112, margin: 8, pt: 51.2, name: '18mm' },
  { mm: 24, dots: 128, margin: 0, pt: 68, name: '24mm' }
]
export const MIN_TAPE_MM = 24.5 // 헤드와 칼 사이 거리 때문에 이보다 짧은 라벨은 빈 테이프가 붙어 이 길이로 나온다
export const findTape = mm => TAPES.find(t => t.mm === mm)
export const lengthMM = width => (width / DPI) * 25.4
/** 프린터가 짧게 자르지 못해 빈 테이프가 더 붙는 라벨인지 */
export const isPadded = width => lengthMM(width) < MIN_TAPE_MM
