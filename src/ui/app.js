import { paint, withSideMargin } from '../core/canvas.js'
import { DEFAULT_STYLE, dots, drawSimple } from '../core/draw-simple.js'
import { drawTemplate, drawWhole } from '../core/draw-template.js'
import { tooLong } from '../core/printer.js'
import { DPI, findTape, lengthMM, MAX_DOTS, TAPES } from '../core/tape.js'
import { clipImage, clipList, clipThumb, trimmed } from './art.js'
import { loadTemplate, registerFonts, thumbnail } from './load.js'

const $ = id => document.getElementById(id), api = window.ggulbam
const LANGS = { mine: '내 템플릿', en: '영어', de: '독일어', es: '스페인어', fr: '프랑스어', it: '이탈리아어', ja: '일본어', pt: '포르투갈어(브라질)', 'pt-PT': '포르투갈어', 'zh-Hans': '중국어' }
const LEAD_MM = 24 // 헤드와 칼 사이 거리. 앞을 자르지 않으면 라벨 앞에 붙는다.
const STATUS_MS = 4000
const FULL = 96 / DPI // 배율 100%
const MIN_ZOOM = 0.1 * FULL, MAX_ZOOM = 4 * FULL, FIT_MAX = 1.1, STEP = 1.25

let mode = 'template', items = [], selected = null, values = {}, image = null
let status = null, statusError = '', lastTape = null, label = null, isPrinting = false, message = ''
let clips = [], art = null // art: 글자와 함께 넣는 그림 { image, name, key }
let zoom = null, shownZoom = FULL // zoom 이 null 이면 페이지 맞춤

const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text })
const tapeOf = item => TAPES.find(t => Math.abs(t.pt - item.width) < 0.6)
const tape = () => findTape(Number($('tape').value))

function setMode(next) {
  mode = next
  for (const b of $('modes').children) b.setAttribute('aria-selected', b.dataset.mode === mode)
  for (const e of document.querySelectorAll('[data-for]')) e.hidden = !e.dataset.for.split(' ').includes(mode)
  document.querySelector('main').classList.toggle('solo', !['template', 'text'].includes(mode))
  redraw()
}

// 라벨 만들기

function makeLabel() {
  if (mode === 'template') {
    if (!selected) return null
    const drawn = drawTemplate(selected.doc, tape(), { values, images: selected.images })
    return $('ownMargin').checked ? withSideMargin(drawn, dots(Number($('tplSide').value))) : drawn
  }
  if (mode === 'image' && !image) return null
  const style = { ...DEFAULT_STYLE, font: $('font').value, isBold: $('bold').checked, scale: $('scale').value / 100, align: $('align').value, marginMM: Number($('margin').value), artSide: $('artSide').value, artScale: $('artScale').value / 100 }
  return drawSimple({ type: mode, text: $(mode === 'image' ? 'text' : mode).value, caption: $('caption').value, image, art: art?.image, isPhoto: art && !art.key }, style, tape())
}

function redraw() {
  $('scaleOut').value = `${$('scale').value}%`; $('artScaleOut').value = `${$('artScale').value}%`; $('marginOut').value = `${$('margin').value}mm`
  $('tplSideOut').value = `${$('tplSide').value}mm`; $('tplSideBox').hidden = !$('ownMargin').checked
const first = Number($('copies').value) > 1 ? '첫 장 ' : ''
  $('precutHint').textContent = $('precut').checked ? `${first}앞쪽 빈 테이프 약 ${LEAD_MM}mm를 먼저 잘라 냅니다.` : `빈 테이프 약 ${LEAD_MM}mm가 ${first || '라벨 '}앞에 붙어 나옵니다.`
  let error = ''
  try { label = makeLabel() } catch (e) { label = null; error = e.message }
  $('label').hidden = $('view').hidden = !label
  if (label) {
    const t = tape(), isLoaded = status?.tapeMM === t.mm
    const paper = isLoaded && status.paper?.hex || '#ffffff', ink = isLoaded && status.ink?.hex || '#111111'
    paint($('canvas'), label, paper, ink)
    const lead = $('precut').checked ? 0 : (LEAD_MM / 25.4) * DPI
    const edge = Math.max(0, ((parseFloat(t.name) / 25.4) * DPI - t.dots) / 2) // 인쇄할 수 없는 위아래
    if (label.width > MAX_DOTS) error = tooLong(label.width).message
    const z = shownZoom = zoom ?? Math.min(FIT_MAX, ($('stage').clientWidth - 8) / (label.width + lead))
    $('canvas').style.width = `${label.width * z}px`
    $('label').style.background = paper
    $('label').style.padding = `${edge * z}px 0 ${edge * z}px ${lead * z}px`
    $('zoomNow').value = `${Math.round((z / FULL) * 100)}%`
    $('fit').setAttribute('aria-pressed', zoom === null)
    $('zoomOut').disabled = z <= MIN_ZOOM; $('zoomIn').disabled = z >= MAX_ZOOM
  }
  const missing = mode === 'template' && selected?.missing ? ` · 표시하지 못하는 그림 ${selected.missing}개` : ''
  const tiny = label?.isTiny ? ' · 글자가 작아 읽기 어려울 수 있습니다' : ''
  $('info').textContent = label ? `${tape().name} 테이프 · 길이 ${(lengthMM(label.width) + ($('precut').checked ? 0 : LEAD_MM)).toFixed(0)}mm${missing}${tiny}` : ''
  $('error').textContent = error || message
  updatePrint()
}

/** 보던 자리를 가운데에 둔 채 배율을 바꾼다. null 은 페이지 맞춤이다. */
function setZoom(next) {
  const s = $('stage'), at = (s.scrollLeft + s.clientWidth / 2) / s.scrollWidth
  zoom = next && Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next))
  redraw()
  s.scrollLeft = at * s.scrollWidth - s.clientWidth / 2
}

// 템플릿

function fillFilters() {
  const lang = $('lang').value || 'en'
  const langs = Object.keys(LANGS).filter(l => items.some(x => x.lang === l))
  $('lang').replaceChildren(...langs.map(l => option(l, LANGS[l])))
  $('lang').value = langs.includes(lang) ? lang : langs[0] ?? ''
  fillCategories()
}

function fillCategories() {
  const was = $('category').value
  const all = [...new Set(items.filter(x => x.lang === $('lang').value).map(x => x.category).filter(Boolean))].sort()
  $('category').replaceChildren(option('', '모든 분류'), ...all.map(c => option(c, c)))
  $('category').value = all.includes(was) ? was : ''
  showItems()
}

function showItems() {
  const word = $('search').value.trim().toLowerCase(), width = $('width').value
  const shown = items.filter(x => x.lang === $('lang').value && (!$('category').value || x.category === $('category').value) &&
    (!width || String(tapeOf(x)?.mm) === width) && `${x.name} ${x.category}`.toLowerCase().includes(word))
  $('count').textContent = items.length ? `템플릿 ${shown.length}개` : '템플릿이 없습니다. 「파일 추가」로 템플릿 묶음(.zip)이나 .lbx 파일을 넣으세요.'
  $('grid').replaceChildren(...shown.map(item => {
    const b = document.createElement('button'), pic = document.createElement('span'), name = document.createElement('span'), src = thumbnail(item)
    b.title = [item.name, item.category, tapeOf(item)?.name].filter(Boolean).join(' · ')
    b.setAttribute('aria-pressed', selected?.item.id === item.id)
    b.dataset.id = item.id; pic.className = 'pic'; name.className = 'name'; name.textContent = item.name
    pic.append(src ? Object.assign(new Image(), { src, loading: 'lazy', alt: '' }) : myPicture(item))
    b.append(pic, name); b.onclick = () => choose(item)
    return b
  }))
}

/** 내 템플릿은 저장된 그림이 없어 직접 그린다. */
function myPicture(item) {
  const c = document.createElement('canvas')
  loadTemplate(item).then(({ doc, images }) => paint(c, drawWhole(doc, 180, { images }), '#ffffff', '#000000')).catch(() => c.replaceWith('미리보기 없음'))
  return c
}

let choosing = 0
async function choose(item) {
  const turn = ++choosing
  message = ''
  let loaded
  try { loaded = await loadTemplate(item) } catch (e) { if (turn === choosing) { message = e.message; redraw() } return }
  if (turn !== choosing) return // 그 사이 다른 템플릿을 골랐다
  selected = { item, ...loaded }; values = {}
  for (const b of $('grid').children) b.setAttribute('aria-pressed', b.dataset.id === item.id)
  $('tplName').textContent = item.name
  $('tplMargin').hidden = false
  showPath(item)
  $('tplSide').min = loaded.doc.objects.some(o => o.type === 'barcode') ? 3 : 0 // 바코드는 좌우가 비어 있어야 읽힌다
  $('fields').replaceChildren(...loaded.doc.fields.map((f, i) => {
    const l = document.createElement('label'), box = document.createElement(f.isBarcode ? 'input' : 'textarea')
    if (!f.isBarcode) box.rows = Math.min(4, f.value.split('\n').length)
    box.value = f.value
    box.oninput = () => { values = { ...values, [f.id]: box.value }; redraw() }
    l.append(f.isBarcode ? '바코드 내용' : `글자 ${i + 1}`, box)
    return l
  }))
  if (!loaded.doc.fields.length) $('fields').textContent = '바꿀 글자가 없는 템플릿입니다.'
  redraw()
}

async function showPath(item) {
  $('place').hidden = true
  const file = await api.templateFile(item.id).catch(() => '')
  if (selected?.item.id !== item.id) return // 그 사이 다른 템플릿을 골랐다
  $('path').textContent = file; $('place').hidden = !file; $('copyPath').textContent = '경로 복사'
}

$('copyPath').onclick = async () => {
  try { await api.copyTemplateFile(selected.item.id) } catch (e) { message = e.message; return redraw() }
  $('copyPath').textContent = '복사했습니다'
  setTimeout(() => { $('copyPath').textContent = '경로 복사' }, 1500)
}
$('showFile').onclick = () => api.showTemplateFile(selected.item.id).catch(e => { message = e.message; redraw() })

/** 내 템플릿 폴더가 바뀌었는지 볼 때도 쓴다. */
async function loadItems() {
  const r = await api.library(), ids = list => list.map(x => x.id).join()
  if (r.failed.length) message = `읽을 수 없는 템플릿: ${r.failed.join(', ')}`
  const isChanged = ids(r.items) !== ids(items)
  items = r.items
  if (isChanged) fillFilters()
  redraw()
  return r
}

async function loadLibrary() {
  const r = await loadItems()
  const families = registerFonts(r.fonts)
  await loadClips()
  const system = await systemFonts() // 처음에는 몇 초 걸릴 수 있어 템플릿을 먼저 보여 준다
  const was = $('font').value
  $('font').replaceChildren(option('', '기본 글꼴'), ...[...new Set([...system, ...families])].sort((a, b) => a.localeCompare(b, 'ko')).map(f => option(f, f)))
  $('font').value = was
}

async function systemFonts() {
  try { return [...new Set((await window.queryLocalFonts()).map(f => f.family))].filter(f => !f.startsWith('.')) } catch { return [] }
}

$('add').onclick = async () => {
  message = ''
  try {
    const r = await api.addTemplate()
    if (!r) return
    await loadLibrary()
    if (!r.added.length) return
    showMine()
    await choose(items.find(x => x.lang === 'mine' && x.name === r.added.at(-1)))
  } catch (e) { message = e.message; redraw() }
}

function showMine() { $('lang').value = 'mine'; $('width').value = ''; $('search').value = ''; fillCategories() }

$('folder').onclick = () => { showMineNext = true; api.openMyFolder().catch(e => { message = e.message; redraw() }) }
let showMineNext = false
window.addEventListener('focus', async () => { // 폴더에 파일을 넣고 돌아왔을 때
  message = ''
  await loadItems().catch(e => { message = e.message; redraw() })
  if (showMineNext && items.some(x => x.lang === 'mine')) showMine()
  showMineNext = false
})

// 글자와 함께 넣는 클립아트

// P-touch 에는 이름만 조금 다른 같은 분류가 여럿 있어 하나로 모은다
const SAME = { 식음료: '식품/음료', 점성술: '점성학', 사무실: '오피스', '아기/어린이': '아기/아동', 가정: '홈', '일반 모양1': '모양', '일반 모양2': '모양', '표지판1(안내 표지판)': '표지판(안내)', '표지판2(기타 안내 표지판)': '표지판(안내)', '표지판3(금지)': '표지판(금지)', '표지판4(경고)': '표지판(경고·주의)', '표지판5(주의)': '표지판(경고·주의)', '서식 파일 부분 1': '서식 파일 부분', '서식 파일 부분 2': '서식 파일 부분' }
const CLIP_STEP = 200 // 아래로 내릴 때마다 더 보여 줄 개수
let found = [] // 분류 제목과 클립아트를 보이는 차례대로 담는다

async function loadClips() {
  const groups = new Map()
  for (const [i, c] of (await clipList()).entries()) {
    const name = c.title.replace(/^DP_/, ''), title = SAME[name] ?? name
    groups.set(title, [...groups.get(title) ?? [], ...c.clips.map((x, k) => ({ ...x, key: `${i}-${k}` }))])
  }
  clips = [...groups].map(([title, clips]) => ({ title, clips })).sort((a, b) => a.title.localeCompare(b.title, 'ko'))
  showClips()
}

function showClips() {
  const word = $('clipSearch').value.trim().toLowerCase()
  // 번호만 있는 클립아트는 분류 이름으로 찾는다
  const groups = word ? clips.map(c => c.title.toLowerCase().includes(word) ? c : { ...c, clips: c.clips.filter(x => x.name.toLowerCase().includes(word)) }).filter(c => c.clips.length) : clips
  const total = groups.reduce((a, c) => a + c.clips.length, 0)
  found = groups.flatMap(c => [{ heading: c.title, count: c.clips.length }, ...c.clips])
  $('clipCount').textContent = !clips.length ? '클립아트가 없습니다. 템플릿 탭의 「파일 추가」로 템플릿 묶음(.zip)을 넣으세요.' : `클립아트 ${total.toLocaleString()}개`
  $('clipIndex').replaceChildren(...groups.map(c => {
    const b = Object.assign(document.createElement('button'), { textContent: c.title, title: `${c.title} ${c.clips.length}개` })
    b.dataset.title = c.title; b.onclick = () => jumpTo(c.title)
    return b
  }))
  $('clipGrid').replaceChildren(); $('clipGrid').scrollTop = 0
  moreClips(); showWhere()
}

/** 색인에서 고른 분류로 간다. 아직 불러오지 않았으면 그곳까지 불러온다. */
function jumpTo(title) {
  const grid = $('clipGrid'), at = found.findIndex(x => x.heading === title)
  while (grid.children.length <= at) addClips()
  grid.scrollTop = grid.children[at].offsetTop - grid.offsetTop
  moreClips()
  showWhere(title)
}

/** 지금 보고 있는 분류를 목록 위와 색인에 나타낸다. */
function showWhere(title) {
  const grid = $('clipGrid'), heads = [...grid.querySelectorAll('h3')]
  const head = heads.find(h => h.dataset.title === title) ?? heads.findLast(h => h.offsetTop - grid.offsetTop <= grid.scrollTop + 8) ?? heads[0]
  $('clipNow').textContent = head?.textContent ?? ''
  for (const b of $('clipIndex').children) {
    const isNow = b.dataset.title === head?.dataset.title
    if (isNow && b.getAttribute('aria-current') !== 'true') b.scrollIntoView({ block: 'nearest' })
    b.setAttribute('aria-current', isNow)
  }
}

/** 목록 끝에 가까워지면 다음 묶음을 붙인다. */
function moreClips() {
  const grid = $('clipGrid'), n = grid.children.length
  if (n >= found.length || (n && !grid.clientHeight) || (n && grid.scrollTop + grid.clientHeight < grid.scrollHeight - 600)) return
  addClips()
  moreClips() // 창이 커서 목록이 다 차지 않았으면 더 붙인다
}

function addClips() {
  const grid = $('clipGrid'), n = grid.children.length
  grid.append(...found.slice(n, n + CLIP_STEP).map(clip => {
    if (clip.heading) {
      const h = Object.assign(document.createElement('h3'), { textContent: `${clip.heading} · ${clip.count}개` })
      h.dataset.title = clip.heading
      return h
    }
    const b = document.createElement('button'), pic = document.createElement('span')
    b.title = clip.name; b.setAttribute('aria-label', `클립아트 ${clip.name}`); b.dataset.key = clip.key; b.setAttribute('aria-pressed', art?.key === clip.key)
    pic.className = 'pic'
    if (clip.file) pic.append(Object.assign(new Image(), { src: clipThumb(clip), loading: 'lazy', alt: '' }))
    else { pic.style.fontFamily = `"${clip.font}"`; pic.textContent = String.fromCodePoint(clip.code) }
    b.append(pic); b.onclick = () => art?.key === clip.key ? setArt(null) : pickClip(clip)
    return b
  }))
}

let picking = 0
async function pickClip(clip) {
  const turn = ++picking
  message = ''
  try {
    const image = await trimmed(await clipImage(clip))
    if (turn === picking) setArt({ image, key: clip.key, name: clip.font ? '클립아트' : clip.name })
  } catch (e) { message = e.message; redraw() }
}

function setArt(next) {
  picking++; art = next
  $('artName').textContent = art ? art.name : '클립아트를 오른쪽 목록에서 고르면 글자와 함께 들어갑니다.'
  $('artPic').hidden = $('artOff').hidden = $('artSet').hidden = !art
  if (art) { $('artPic').width = art.image.width; $('artPic').height = art.image.height; $('artPic').getContext('2d').drawImage(art.image, 0, 0) }
  for (const b of $('clipGrid').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.key === art?.key)
  redraw()
}

$('artOff').onclick = () => setArt(null)
$('artFile').onclick = () => $('artInput').click()
$('artInput').onchange = async () => {
  const file = $('artInput').files[0]
  $('artInput').value = '' // 같은 파일을 다시 골라도 바뀐 것으로 본다
  if (!file) return
  message = ''
  try { setArt({ image: await trimmed(await createImageBitmap(file)), key: null, name: file.name }) } catch { message = '열 수 없는 이미지입니다.'; redraw() }
}

// 프린터

async function poll() {
  if (!isPrinting && !document.hidden) {
    try { status = await api.status(); statusError = '' } catch (e) { status = null; statusError = e.message }
    // 테이프를 갈아 끼웠을 때만 따라간다. 직접 고른 폭은 그대로 둔다.
    if (status && findTape(status.tapeMM) && status.tapeMM !== lastTape) { $('tape').value = $('width').value = lastTape = status.tapeMM; showItems() }
    showStatus(); redraw()
  }
  setTimeout(poll, STATUS_MS)
}

function showStatus() {
  const t = status && findTape(status.tapeMM), isBad = Boolean(status?.hasError)
  $('dot').className = isBad || !status ? 'bad' : 'ok'
  $('status').textContent = !status ? statusError : isBad ? `프린터 오류: ${status.errors.join(', ')}`
    : t ? `PT-P700 연결됨 · ${t.name} ${status.paper?.name ?? '알 수 없는 색'} 테이프 · ${status.ink?.name ?? '알 수 없는 색'} 글자` : 'PT-P700 연결됨 · 테이프 없음'
}

function updatePrint() {
  const isOther = status && status.tapeMM !== tape().mm
  $('print').disabled = isPrinting || !label || label.width > MAX_DOTS || !status || status.hasError || isOther
  $('print').textContent = isPrinting ? '인쇄 중' : isOther && findTape(status.tapeMM) ? `${tape().name} 테이프를 끼우세요` : '인쇄'
}

$('print').onclick = async () => {
  isPrinting = true; message = ''; updatePrint()
  try { await api.print(label, tape().mm, { isPrecut: $('precut').checked, copies: Number($('copies').value) }) } catch (e) { message = e.message }
  isPrinting = false; redraw()
}

// 시작

$('tape').replaceChildren(...TAPES.map(t => option(t.mm, t.name)))
$('width').replaceChildren(option('', '모든 폭'), ...TAPES.map(t => option(t.mm, t.name)))
$('tape').value = $('width').value = 18
$('precut').checked = localStorage.getItem('isPrecut') !== 'false'
$('precut').addEventListener('change', () => localStorage.setItem('isPrecut', $('precut').checked))
for (const b of $('modes').children) b.onclick = () => { message = ''; setMode(b.dataset.mode) }
for (const id of ['text', 'barcode', 'qr', 'caption', 'font', 'bold', 'scale', 'align', 'margin', 'tape', 'precut', 'copies', 'artSide', 'artScale', 'ownMargin', 'tplSide']) $(id).addEventListener('input', () => { message = ''; redraw() })
$('image').onchange = async () => {
  message = ''
  try { image = $('image').files[0] ? await createImageBitmap($('image').files[0]) : null } catch { image = null; message = '열 수 없는 이미지입니다.' }
  redraw()
}
$('fit').onclick = () => setZoom(null)
$('zoomOut').onclick = () => setZoom(shownZoom / STEP)
$('zoomIn').onclick = () => setZoom(shownZoom * STEP)
$('lang').onchange = fillCategories
$('clipSearch').oninput = showClips
$('clipGrid').onscroll = () => { moreClips(); showWhere() }
$('width').onchange = $('category').onchange = $('search').oninput = showItems
new ResizeObserver(() => { redraw(); moreClips() }).observe(document.querySelector('main'))
new ResizeObserver(moreClips).observe($('clipGrid'))
setMode('template')
setArt(null)
loadLibrary().catch(e => { message = e.message; redraw() })
poll()
