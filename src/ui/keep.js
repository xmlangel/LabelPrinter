// 라벨의 그림을 파일에 담을 수 있는 글로 바꾸고 되돌린다.
const MAX = 640 // 가장 넓은 테이프도 128점이라 이보다 크게 둘 필요가 없다

function pack(image) {
  const s = Math.min(1, MAX / image.height), c = document.createElement('canvas'), ctx = c.getContext('2d')
  c.width = Math.max(1, Math.round(image.width * s)); c.height = Math.max(1, Math.round(image.height * s))
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(image, 0, 0, c.width, c.height)
  return c.toDataURL()
}

async function unpack(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return createImageBitmap(image)
}

export const packArt = a => a.image ? { ...a, image: pack(a.image) } : a
export const unpackArt = async a => a.image ? { ...a, image: await unpack(a.image) } : a
