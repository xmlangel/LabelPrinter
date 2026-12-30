import { paint, withSideMargin } from '../core/canvas.js'
import { CLIP, DEFAULT_STYLE, dots, drawSimple } from '../core/draw-simple.js'
import { drawTemplate, drawWhole } from '../core/draw-template.js'
import { tooLong } from '../core/printer.js'
import { DPI, findTape, isPadded, lengthMM, MAX_DOTS, MIN_TAPE_MM, TAPES } from '../core/tape.js'
import { api, isWeb } from './api.js'
import { showRows, setText } from './rows.js'
import { startSettings } from './settings.js'
import { clipImage, clipList, clipText, clipThumb, trimmed } from './art.js'
import { frameList } from './frames.js'
import { BARCODES, barcodeHint } from '../core/barcode.js'
import { packArt, unpackArt } from './keep.js'
import { loadTemplate, registerFonts, thumbnail } from './load.js'
import { showAlert } from './alert.js'
import { startWeb } from './web.js'

const $ = id => document.getElementById(id)
const LANGS = { open: '기본 템플릿', mine: '내 템플릿', en: '영어', de: '독일어', es: '스페인어', fr: '프랑스어', it: '이탈리아어', ja: '일본어', pt: '포르투갈어(브라질)', 'pt-PT': '포르투갈어', 'zh-Hans': '중국어' }
const LEAD_MM = 24 // 헤드와 칼 사이 거리. 앞을 자르지 않으면 라벨 앞에 붙는다.
const STATUS_MS = 4000, SENT_MS = 1000
const FULL = 96 / DPI // 배율 100%
const MIN_ZOOM = 0.1 * FULL, MAX_ZOOM = 4 * FULL, FIT_MAX = 1.1, STEP = 1.25

let mode = 'template', items = [], selected = null, values = {}
let status = null, statusError = '', lastTape = null, label = null, isSent = false, isCutting = false, hasHeld = false, message = ''
const HELD = '인쇄했습니다. 마지막 라벨은 프린터 안에 남아 있습니다.'
const CANCELED = '인쇄를 취소했습니다.'
let printError = '', myCuts = 0 // 보낸 라벨이 실패한 까닭은 다음 라벨을 만드는 동안에도 남긴다. myCuts 는 직접 취소해 답을 기다리는 수
let notice = '' // 직접 한 일의 결과. message 가 이것과 같으면 오류로 보이지 않게 한다
let clips = [], arts = [] // arts: 글자 옆에 넣는 것 [{ image, name, side, isPhoto } 또는 { type, text, name, side }]
let frames = [], frame = '', pick = 'clips' // frame: 고른 테두리의 id, pick: 오른쪽에 보여 줄 목록
let zoom = null, shownZoom = FULL // zoom 이 null 이면 페이지 맞춤

const option = (value, text) => Object.assign(document.createElement('option'), { value, textContent: text })
const tapeOf = item => TAPES.find(t => Math.abs(t.pt - item.width) < 0.6)
/** 템플릿이 원래 만들어진 폭. 이 프린터에 없는 폭(36mm 등)도 알려 준다. */
const ownWidth = item => tapeOf(item)?.name ?? `${Math.round((item.width / 72) * 25.4)}mm`
const tape = () => findTape(Number($('tape').value))

function setMode(next) {
  mode = next
  for (const b of $('modes').children) b.setAttribute('aria-selected', b.dataset.mode === mode)
  for (const e of document.querySelectorAll('[data-for]')) e.hidden = !e.dataset.for.split(' ').includes(mode)
  showPick()
  redraw()
}

// 라벨 만들기

function makeLabel() {
  if (mode === 'template') {
    if (!selected) return null
    const drawn = drawTemplate(selected.doc, tape(), { values, images: selected.images })
    return $('ownMargin').checked ? withSideMargin(drawn, dots(Number($('tplSide').value))) : drawn
  }
  const typed = readText()
  if (!typed.text.trim() && !arts.some(isReady)) return null
  if (mode === 'saved') return null
  const style = { ...DEFAULT_STYLE, font: $('font').value, isBold: $('bold').checked, scale: $('scale').value / 100, align: $('align').value, marginMM: Number($('margin').value), artScale: $('artScale').value / 100 }
  const chosen = frames.flatMap(g => g.frames).find(f => f.id === frame)
  if (chosen?.min > tape().dots) throw new Error(`「${chosen.name}」 테두리는 ${TAPES.find(t => t.dots >= chosen.min).name} 이상 테이프에 쓸 수 있습니다.`)
  return drawSimple({ ...typed, arts, frame: chosen }, style, tape())
}

function redraw() {
  const hasPicture = Boolean($('text').querySelector('img'))
  $('text').classList.toggle('blank', !hasPicture && ['', '\n'].includes(readText().text))
  $('artSet').hidden = !arts.length && !hasPicture; $('artScaleBox').hidden = ![...arts, ...[...$('text').querySelectorAll('img')].map(e => inlineArts.get(e.dataset.art))].some(a => a?.image)
  const now = listKey()
  if (now !== shownKey) showList()
  $('scaleOut').value = `${$('scale').value}%`; $('artScaleOut').value = `${$('artScale').value}%`; $('marginOut').value = `${$('margin').value}mm`
  $('tplSideOut').value = `${$('tplSide').value}mm`; $('tplSideBox').hidden = !$('ownMargin').checked
const first = Number($('copies').value) > 1 ? '첫 장 ' : ''
  $('precutHint').textContent = $('precut').checked ? `${first}앞쪽 빈 테이프 약 ${LEAD_MM}mm를 먼저 잘라 냅니다.` : `빈 테이프 약 ${LEAD_MM}mm가 ${first || '라벨 '}앞에 붙어 나옵니다.`
  let error = '', blank = 0 // 최소 길이를 채우려고 뒤에 붙는 빈 테이프(mm)
  try { label = makeLabel() } catch (e) { label = null; error = e.message }
  $('label').hidden = !label; $('view').classList.toggle('off', !label)
  $('empty').hidden = Boolean(label || error)
  $('empty').textContent = mode === 'saved' ? savedItems.length ? '아래에서 라벨을 고르세요.' : '' : mode === 'text' ? '글자를 쓰거나 QR, 바코드, 이미지를 넣으세요.' : items.length ? '아래에서 템플릿을 고르세요.' : ''
  if (label) {
    const t = tape(), isLoaded = status?.tapeMM === t.mm
    const paper = isLoaded && status.paper?.hex || '#ffffff', ink = isLoaded && status.ink?.hex || '#111111'
    paint($('canvas'), label, paper, ink)
    if ($('precut').checked && isPadded(label.width)) blank = MIN_TAPE_MM - lengthMM(label.width)
    const tail = (blank / 25.4) * DPI
    const lead = $('precut').checked ? 0 : (LEAD_MM / 25.4) * DPI
    const edge = Math.max(0, ((parseFloat(t.name) / 25.4) * DPI - t.dots) / 2) // 인쇄할 수 없는 위아래
    if (label.width > MAX_DOTS) error = tooLong(label.width).message
    const side = parseFloat(getComputedStyle($('stage')).paddingLeft)
    const z = shownZoom = zoom ?? Math.min(FIT_MAX, ($('stage').clientWidth - side * 2 - 8) / (label.width + lead + tail))
    $('canvas').style.width = `${label.width * z}px`
    $('label').style.background = paper
    $('tail').style.width = `${tail * z}px`; $('tail').style.margin = `${-edge * z}px 0`
    $('tail').textContent = tail * z >= 64 ? `빈 테이프\n${blank.toFixed(0)}mm` : ''
    $('label').style.padding = `${edge * z}px 0 ${edge * z}px ${lead * z}px`
    $('zoomNow').value = `${Math.round((z / FULL) * 100)}%`
    $('fit').setAttribute('aria-pressed', zoom === null)
    $('zoomOut').disabled = z <= MIN_ZOOM; $('zoomIn').disabled = z >= MAX_ZOOM
  }
  const refit = mode === 'template' && selected && ownWidth(selected.item) !== tape().name ? ` · 원래 ${ownWidth(selected.item)}용을 ${tape().name}에 맞춤` : ''
  const isShort = blank >= 0.5, side = Number($('margin').value) + Math.ceil(blank / 2), warnings = []
  if (label?.isTiny) warnings.push(['글자가 작아 읽기 어려울 수 있습니다', `줄 수를 줄이거나 더 넓은 테이프를 쓰세요.${Number($('scale').value) < 100 ? ' 글자 크기를 올려도 됩니다.' : ''}`])
  if (label && mode === 'template' && selected?.missing) warnings.push([`표시하지 못하는 그림이 ${selected.missing}개 있습니다`, '이 그림은 인쇄에도 나오지 않습니다.'])
  if (isShort) warnings.push([`뒤에 빈 테이프 ${blank.toFixed(0)}mm가 더 붙어 ${MIN_TAPE_MM}mm로 나옵니다`, `프린터가 ${MIN_TAPE_MM}mm보다 짧게 자르지 못합니다.${mode === 'text' && side <= Number($('margin').max) ? ` 좌우 여백을 ${side}mm로 올리면 글자가 가운데에 옵니다.` : ''}`])
  $('tail').hidden = !isShort
  $('warnings').hidden = !warnings.length
  $('warnings').replaceChildren(...warnings.map(([title, detail]) => { const li = document.createElement('li'), b = document.createElement('strong'); b.textContent = title; li.append(b, detail); return li }))
  $('info').textContent = label ? `${tape().name} 테이프 · 길이 ${(lengthMM(label.width) + ($('precut').checked ? 0 : LEAD_MM)).toFixed(0)}mm${refit}` : ''
  $('error').textContent = error || message || printError
  $('error').className = !error && message && message === notice ? 'note' : ''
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
  const lang = $('lang').value || 'open'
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
  const found = items.filter(x => x.lang === $('lang').value && (!$('category').value || x.category === $('category').value) && `${x.name} ${x.category}`.toLowerCase().includes(word))
  const own = width ? found.filter(x => String(tapeOf(x)?.mm) === width) : found
  const isOther = !own.length && found.length > 0, shown = isOther ? found : own // 끼운 테이프 폭에 맞는 것이 없을 때 목록이 비면 템플릿이 사라진 것처럼 보인다
  $('count').textContent = isOther ? `${findTape(Number(width)).name}용 템플릿이 없어 다른 폭의 템플릿 ${shown.length}개를 보여 줍니다. 고르면 테이프에 맞춰 크기를 바꿉니다.` : items.length ? `템플릿 ${shown.length}개` : '템플릿이 없습니다.'
  $('grid').replaceChildren(...shown.map(item => {
    const b = document.createElement('button'), pic = document.createElement('span'), name = document.createElement('span'), src = thumbnail(item)
    b.title = [item.name, item.category, ownWidth(item)].filter(Boolean).join(' · ')
    b.setAttribute('aria-pressed', selected?.item.id === item.id)
    b.dataset.id = item.id; pic.className = 'pic'; name.className = 'name'; name.textContent = item.name
    pic.append(src ? Object.assign(new Image(), { src, loading: 'lazy', alt: '' }) : myPicture(item))
    b.append(pic, name)
    if (!width || isOther) b.append(Object.assign(document.createElement('span'), { className: 'own', textContent: ownWidth(item) }))
    b.onclick = () => choose(item)
    return b
  }))
}

/** 기본 템플릿과 내 템플릿은 저장된 그림이 없어 직접 그린다. */
function myPicture(item) {
  const c = document.createElement('canvas')
  loadTemplate(item).then(({ doc, images }) => paint(c, drawWhole(doc, 180, { images }), '#ffffff', '#000000')).catch(() => c.replaceWith('미리보기 없음'))
  return c
}

let choosing = 0
async function choose(item, kept) {
  const turn = ++choosing
  message = ''
  let loaded
  try { loaded = await loadTemplate(item) } catch (e) { if (turn === choosing) { message = e.message; redraw() } return }
  if (turn !== choosing) return // 그 사이 다른 템플릿을 골랐다
  selected = { item, ...loaded }; values = kept?.values ?? {}
  if (kept) { $('ownMargin').checked = kept.ownMargin; $('tplSide').value = kept.side }
  for (const b of $('grid').children) b.setAttribute('aria-pressed', b.dataset.id === item.id)
  $('tplName').textContent = item.name
  $('tplMargin').hidden = false
  showPath(item)
  $('tplSide').min = loaded.doc.objects.some(o => o.type === 'barcode') ? 3 : 0 // 바코드는 좌우가 비어 있어야 읽힌다
  $('fields').replaceChildren(...loaded.doc.fields.map((f, i) => {
    const l = document.createElement('label'), box = document.createElement(f.isBarcode ? 'input' : 'textarea')
    box.value = values[f.id] ?? f.value
    box.oninput = () => { values = { ...values, [f.id]: box.value }; redraw() }
    l.append(f.isBarcode ? '바코드 내용' : `글자 ${i + 1}`, box)
    return l
  }))
  if (!loaded.doc.fields.length) $('fields').textContent = '바꿀 글자가 없는 템플릿입니다.'
  redraw() // 미리보기 자리가 정해진 뒤에 옮긴다
  if (!kept && matchMedia('(max-width: 760px), (max-height: 500px)').matches) $('tplName').scrollIntoView({ behavior: 'smooth' }) // 휴대폰에서는 글자 칸이 목록 아래에 있다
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
  clips = [...groups].map(([title, clips]) => ({ title, clips })).sort((a, b) => (a.title === '기타') - (b.title === '기타') || a.title.localeCompare(b.title, 'ko'))
  showClips()
}

function showClips() {
  const word = $('clipSearch').value.trim().toLowerCase()
  // 번호만 있는 클립아트는 분류 이름으로 찾는다
  const groups = word ? clips.map(c => c.title.toLowerCase().includes(word) ? c : { ...c, clips: c.clips.filter(x => `${x.name} ${x.words ?? ''}`.toLowerCase().includes(word)) }).filter(c => c.clips.length) : clips
  const total = groups.reduce((a, c) => a + c.clips.length, 0)
  found = groups.flatMap(c => [{ heading: c.title, count: c.clips.length }, ...c.clips])
  $('clipCount').textContent = `클립아트 ${total.toLocaleString()}개`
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
  if (!grid.clientHeight) return // 다른 탭에 있으면 위치를 잴 수 없다
  const head = heads.find(h => h.dataset.title === title) ?? heads.findLast(h => h.offsetTop - grid.offsetTop <= grid.scrollTop + 8) ?? heads[0]
  $('clipNow').textContent = head?.textContent ?? ''
  for (const b of $('clipIndex').children) {
    const isNow = b.dataset.title === head?.dataset.title
    if (isNow && b.getAttribute('aria-current') !== 'true') { // scrollIntoView 는 휴대폰에서 페이지까지 움직인다
      const box = $('clipIndex'), top = b.offsetTop - box.offsetTop
      box.scrollTop = Math.min(top, Math.max(box.scrollTop, top + b.offsetHeight - box.clientHeight))
    }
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
    b.title = clip.name; b.setAttribute('aria-label', `클립아트 ${clip.name}`); b.dataset.key = clip.key
    pic.className = 'pic'
    if (clip.file) pic.append(Object.assign(new Image(), { src: clipThumb(clip), loading: 'lazy', alt: '' }))
    else { pic.style.fontFamily = `"${clip.font}"`; pic.textContent = clipText(clip) }
    b.append(pic); b.onclick = () => addArt(() => clipImage(clip), { name: clip.font && !clip.words ? '클립아트' : clip.name })
    return b
  }))
}

// 테두리

function showPick() {
  for (const b of $('picks').children) b.setAttribute('aria-selected', b.dataset.pick === pick)
  for (const id of ['clips', 'frames']) $(id).hidden = mode !== 'text' || id !== pick
}

async function loadFrames() {
  frames = await frameList()
  $('frameCount').textContent = `테두리 ${frames.reduce((a, g) => a + g.frames.length, 0)}개. 한 번 더 누르면 빠집니다.`
  $('frameGrid').replaceChildren(...frames.flatMap(g => [Object.assign(document.createElement('h3'), { textContent: `${g.title} · ${g.frames.length}개` }), ...g.frames.map(f => {
    const b = document.createElement('button'), pic = document.createElement('span'), name = document.createElement('span'), c = document.createElement('canvas')
    paint(c, drawSimple({ text: '가나다', frame: f }, { ...DEFAULT_STYLE, marginMM: 0 }, findTape(18)), '#ffffff', '#111111')
    b.dataset.id = f.id; b.title = f.name; pic.className = 'pic'; name.className = 'name'; name.textContent = f.name
    pic.append(c); b.append(pic, name); b.onclick = () => setFrame(frame === f.id ? '' : f.id)
    return b
  })]))
  setFrame(frame)
}

function setFrame(id) {
  frame = id; message = ''
  $('frameName').textContent = frames.flatMap(g => g.frames).find(f => f.id === id)?.name ?? '없음'
  $('frameOff').disabled = !id
  for (const b of $('frameGrid').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === id)
  redraw()
}

const SIDES = { inline: '커서', left: '왼쪽', right: '오른쪽', both: '양쪽' }
let adding = Promise.resolve() // 빠르게 여러 개를 눌러도 누른 차례대로 넣는다

function addArt(open, info) {
  adding = adding.then(async () => {
    message = ''
    const side = $('artPlace').value
    try {
      const art = { ...info, side, image: await trimmed(await open()) }
      if (side === 'inline') insertArt(art); else setArts([...arts, art])
    } catch (e) { message = e.message; redraw() }
  })
  return adding
}

const inlineArts = new Map() // 글자 칸의 그림 번호와 실제 그림
let caret = null // 글자 칸에서 마지막으로 있던 커서
document.addEventListener('selectionchange', () => {
  const s = getSelection()
  if (s.rangeCount && $('text').contains(s.getRangeAt(0).commonAncestorContainer)) caret = s.getRangeAt(0).cloneRange()
})

/** 글자 칸에 들어갈 그림. */
function artTag(art) {
  const pic = art.image ? picture(art.image) : badge(art.name), id = String(inlineArts.size)
  const img = Object.assign(new Image(), { src: pic.toDataURL(), alt: art.name, title: art.name })
  img.dataset.art = id; inlineArts.set(id, art)
  return img
}

/** 글자 칸의 커서 자리에 그림을 넣고, 커서를 그 뒤로 옮긴다. */
function insertArt(art) {
  const box = $('text'), img = artTag(art)
  const range = caret && box.contains(caret.commonAncestorContainer) ? caret : document.createRange()
  if (range !== caret) { range.selectNodeContents(box); range.collapse(false) }
  box.focus()
  const s = getSelection(); s.removeAllRanges(); s.addRange(range)
  document.execCommand('insertHTML', false, img.outerHTML) // 실행 취소가 되도록 편집 명령으로 넣는다
  caret = s.getRangeAt(0).cloneRange() // 바로 내용 칸으로 옮겨 가도 다음 것은 이 뒤에 들어간다
  redraw()
}

// 글자 칸에는 글자와 그림만 둔다
const typeText = text => document.execCommand('insertHTML', false, text.replace(/\r\n?/g, '\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('\n', '<br>'))
$('text').addEventListener('beforeinput', e => {
  if (e.inputType.startsWith('format')) e.preventDefault()
})
$('text').addEventListener('paste', e => { e.preventDefault(); typeText(e.clipboardData.getData('text/plain')) })
$('text').addEventListener('drop', e => e.preventDefault())

/** 글자 칸의 내용. 그림 자리는 CLIP 글자로 바꾼다. isAll 이면 내용을 아직 쓰지 않은 QR 과 바코드도 담는다. */
function readText(isAll = false) {
  const inline = []
  const read = node => [...node.childNodes].map(n => {
    if (n.nodeType === Node.TEXT_NODE) return n.data.replaceAll(CLIP, '').replaceAll('\u00a0', ' ')
    if (n.nodeName === 'BR') return node !== $('text') && !n.nextSibling ? '' : '\n' // 빈 줄의 <br> 은 줄 상자가 이미 센다
    if (n.nodeName === 'IMG') { const art = inlineArts.get(n.dataset.art); if (!art || (!isAll && !isReady(art))) return ''; inline.push(art); return CLIP }
    return `\n${read(n)}`
  }).join('')
  return { text: read($('text')), inline }
}

function picture(image) {
  const c = document.createElement('canvas')
  c.width = image.width; c.height = image.height; c.getContext('2d').drawImage(image, 0, 0)
  return c
}

/** 글자 칸에서 QR 과 바코드를 나타내는 표시. */
function badge(name) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = '600 36px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
  x.font = font; c.width = Math.ceil(x.measureText(name).width) + 32; c.height = 60
  x.fillStyle = '#e3eceb'; x.strokeStyle = '#12615a'; x.lineWidth = 3
  x.beginPath(); x.roundRect(2, 2, c.width - 4, 56, 10); x.fill(); x.stroke()
  x.fillStyle = '#12615a'; x.font = font; x.textBaseline = 'middle'; x.fillText(name, 16, 32)
  return c
}

/** 내용이 비어 있는 QR 과 바코드는 아직 그리지 않는다. */
const isReady = a => Boolean(a.image || a.text.trim())
/** 글자 칸에 있는 QR 과 바코드. 지우거나 실행 취소하면 바뀌므로 그때그때 읽는다. */
const inlineCodes = () => [...$('text').querySelectorAll('img')].filter(e => inlineArts.get(e.dataset.art)?.type)
const listKey = () => inlineCodes().map(e => e.dataset.art).join()
let shownKey = ''

function setArts(next) { arts = next; showList(); redraw() }

/** 넣은 것의 목록. 커서 자리에 넣은 QR 과 바코드가 먼저 나오고, 글자 옆에 넣은 것이 이어진다. */
function showList() {
  shownKey = listKey()
  $('artList').replaceChildren(
    ...inlineCodes().map(img => {
      const a = inlineArts.get(img.dataset.art), remove = () => { img.remove(); redraw() }
      const row = artRow(a, 'inline', to => { const now = inlineArts.get(img.dataset.art); img.remove(); setArts([...arts, { ...now, side: to }]) }, [listButton(a, '×', '빼기', remove)])
      const set = part => inlineArts.set(img.dataset.art, { ...inlineArts.get(img.dataset.art), ...part })
      if (a.type === 'barcode') row.append(kindSelect(a, kind => set({ kind })))
      row.append(codeInput(a, text => set({ text }), img))
      row.dataset.art = img.dataset.art
      return row
    }),
    ...arts.map((a, i) => {
      const without = () => arts.filter((_, k) => k !== i)
      const up = listButton(a, '↑', '앞으로 옮기기', () => setArts([...arts.slice(0, i - 1), arts[i], arts[i - 1], ...arts.slice(i + 1)]))
      up.disabled = i === 0
      const move = to => { const x = arts[i]; if (to !== 'inline') return setArts(arts.map((y, k) => k === i ? { ...y, side: to } : y)); setArts(without()); insertArt(x) }
      const row = artRow(a, a.side, move, [up, listButton(a, '×', '빼기', () => setArts(without()))])
      const set = part => { arts = arts.map((x, k) => k === i ? { ...x, ...part } : x) }
      if (a.type === 'barcode') row.append(kindSelect(a, kind => set({ kind })))
      if (!a.image) row.append(codeInput(a, text => set({ text })))
      return row
    }))
}

function artRow(a, side, move, buttons) {
  const row = document.createElement('li'), name = document.createElement('span'), at = document.createElement('select')
  name.textContent = name.title = a.name
  at.setAttribute('aria-label', `${a.name} 자리`)
  at.append(...Object.entries(SIDES).map(([k, v]) => option(k, v))); at.value = side
  at.onchange = () => move(at.value)
  row.append(a.image ? picture(a.image) : '', name, at, ...buttons)
  return row
}

function listButton(a, text, label, onclick) {
  const b = Object.assign(document.createElement('button'), { textContent: text, title: label, onclick })
  b.setAttribute('aria-label', `${a.name} ${label}`)
  return b
}

/** QR 과 바코드의 내용. 쓰는 동안에는 목록을 다시 만들지 않아야 커서가 남는다. */
function codeInput(a, save, img) {
  const box = Object.assign(document.createElement(a.type === 'qr' ? 'textarea' : 'input'), { rows: 1, value: a.text, placeholder: a.type === 'qr' ? 'QR 내용 (글자·주소)' : `내용: ${barcodeHint(a.kind ?? 'CODE128')}` })
  box.setAttribute('aria-label', `${a.name} 내용`)
  box.oninput = () => { save(box.value); message = ''; redraw() }
  box.onfocus = () => img?.classList.add('now'); box.onblur = () => img?.classList.remove('now')
  return box
}

/** 바코드 종류. 고르면 내용 칸의 안내도 바뀐다. */
function kindSelect(a, save) {
  const box = document.createElement('select')
  box.className = 'kind'; box.setAttribute('aria-label', '바코드 종류')
  box.append(...BARCODES.map(([label, kinds]) => { const g = Object.assign(document.createElement('optgroup'), { label }); g.append(...Object.entries(kinds).map(([k, v]) => option(k, v))); return g }))
  box.value = a.kind ?? 'CODE128'
  box.onchange = () => {
    lastKind = box.value; save(lastKind); message = ''
    box.parentElement.querySelector('input').placeholder = `내용: ${barcodeHint(lastKind)}`
    redraw()
  }
  return box
}

let lastKind = 'CODE128' // 다음에 넣는 바코드도 같은 종류로 시작한다
function addCode(type, name) {
  const side = $('artPlace').value, code = { type, name, text: '', side, ...(type === 'barcode' && { kind: lastKind }) }
  message = ''
  if (side !== 'inline') { setArts([...arts, code]); return $('artList').lastElementChild.querySelector('input, textarea').focus() }
  insertArt(code)
  editCode(String(inlineArts.size - 1))
}
const editCode = id => $('artList').querySelector(`[data-art="${id}"]`)?.querySelector('input, textarea').focus()
$('addQR').onclick = () => addCode('qr', 'QR')
$('addBarcode').onclick = () => addCode('barcode', '바코드')
$('text').addEventListener('click', e => { if (e.target.dataset.art) editCode(e.target.dataset.art) }) // 표시를 누르면 그 내용을 고친다

$('artOff').onclick = () => { $('text').querySelectorAll('img').forEach(e => e.remove()); setArts([]) }
$('addImage').onclick = () => $('artInput').click()
$('artInput').onchange = async () => {
  const files = [...$('artInput').files]
  $('artInput').value = '' // 같은 파일을 다시 골라도 바뀐 것으로 본다
  for (const file of files) addArt(() => createImageBitmap(file).catch(() => { throw new Error(`열 수 없는 이미지입니다: ${file.name}`) }), { name: file.name, isPhoto: true })
}

// 저장

const KEPT = ['font', 'scale', 'align', 'margin', 'artScale'] // 글자 라벨에서 함께 저장하는 설정
let savedItems = [], opened = {} // opened: 탭마다 지금 열려 있는 라벨 { name, content }

/** 지금 라벨을 다시 열 수 있는 형태로 담는다. */
function contentOf(at) {
  if (at === 'template') return selected && { mode: at, tapeMM: tape().mm, template: { id: selected.item.id, lang: selected.item.lang, name: selected.item.name }, values, ownMargin: $('ownMargin').checked, side: $('tplSide').value }
  const { text, inline } = readText(true)
  return { mode: at, tapeMM: tape().mm, text, inline: inline.map(packArt), arts: arts.map(packArt), frame, isBold: $('bold').checked, style: Object.fromEntries(KEPT.map(id => [id, $(id).value])) }
}

/** 테이프 폭은 프린터를 따라 저절로 바뀌므로 고친 것으로 보지 않는다. */
const contentKey = c => c && JSON.stringify({ ...c, tapeMM: 0 })
function isChanged(at) {
  const c = contentOf(at)
  if (!c || (at === 'text' ? !c.text.trim() && !c.arts.length : !Object.keys(c.values).length)) return false
  return contentKey(c) !== opened[at]?.key
}

function ask(title, text, ok) {
  $('askTitle').textContent = title; $('askText').textContent = text; $('askOk').textContent = ok
  $('askBox').returnValue = ''; $('askBox').showModal()
  return new Promise(done => { $('askBox').onclose = () => done($('askBox').returnValue === 'ok') })
}

async function loadSaved() {
  const r = await api.savedList()
  savedItems = r.items
  if (r.failed.length) message = `읽을 수 없는 저장 파일: ${r.failed.join(', ')}`
  $('savedCount').textContent = savedItems.length ? `저장한 라벨 ${savedItems.length}개` : '저장한 라벨이 없습니다. 라벨을 만든 뒤 「저장」을 누르세요.'
  $('savedGrid').replaceChildren(...savedItems.map(x => {
    const make = (tag, className, more) => Object.assign(document.createElement(tag), { className, ...more })
    const card = make('div', 'card'), open = make('button', '', { title: x.name, onclick: () => openSaved(x.name) }), pic = make('span', 'pic')
    pic.append(Object.assign(new Image(), { src: x.thumb, alt: '' }))
    open.append(pic, make('span', 'name', { textContent: x.name }), make('span', 'own', { textContent: findTape(x.tapeMM)?.name ?? '' }))
    const drop = make('button', 'drop', { textContent: '×', title: '휴지통으로 옮기기', onclick: () => dropSaved(x.name) })
    drop.setAttribute('aria-label', `${x.name} 휴지통으로 옮기기`)
    card.append(open, drop)
    return card
  }))
  redraw()
}

const report = work => work().catch(e => { message = e.message; redraw() })

const openSaved = name => report(async () => {
  message = ''
  const c = await api.savedRead(name), at = c.mode
  const item = at === 'template' && (items.find(x => x.id === c.template.id) ?? items.find(x => x.lang === c.template.lang && x.name === c.template.name))
  if (at === 'template' && !item) throw new Error(`이 라벨에 쓴 템플릿이 없습니다: ${c.template.name}`)
  if (isChanged(at) && !await ask('저장하지 않은 라벨이 있습니다', `「${name}」을 열면 지금 만들던 내용이 사라집니다.`, '저장하지 않고 열기')) return
  $('tape').value = c.tapeMM
  if (at === 'template') {
    $('lang').value = item.lang; $('width').value = ''; $('search').value = ''; $('category').value = ''; fillCategories()
    await choose(item, c)
  } else {
    const [inline, side] = await Promise.all([c.inline, c.arts].map(list => Promise.all(list.map(unpackArt))))
    if (![...$('font').options].some(o => o.value === c.style.font)) $('font').append(option(c.style.font, c.style.font)) // 글꼴 목록을 아직 읽는 중일 수 있다
    for (const [id, v] of Object.entries(c.style)) $(id).value = v
    $('bold').checked = c.isBold
    writeText(c.text, inline); setArts(side); setFrame(c.frame ?? '')
  }
  opened[at] = { name, key: contentKey(contentOf(at)) }
  setMode(at)
})

/** readText 로 읽은 내용을 글자 칸에 되돌린다. */
function writeText(text, inline) {
  let used = 0
  $('text').replaceChildren(...text.split(new RegExp(`(${CLIP}|\n)`)).filter(Boolean).map(t => t === CLIP ? artTag(inline[used++]) : t === '\n' ? document.createElement('br') : t))
  caret = null
}

const dropSaved = name => report(async () => {
  if (!await ask('휴지통으로 옮길까요?', `「${name}」을 휴지통으로 옮깁니다.`, '옮기기')) return
  message = ''
  await api.savedTrash(name)
  for (const k of Object.keys(opened)) if (opened[k].name === name) delete opened[k]
  await loadSaved()
})

const sameName = () => savedItems.find(x => x.name.toLowerCase() === $('saveName').value.normalize('NFC').trim().toLowerCase())
function noteSave() {
  $('saveNote').textContent = sameName() ? '같은 이름으로 저장한 라벨을 지금 내용으로 바꿉니다.' : ''
  $('saveOk').textContent = sameName() ? '바꾸기' : '저장'
}

/** 라벨을 알아볼 이름. */
const titleOf = () => mode === 'template' ? selected.item.name : readText().text.replaceAll(CLIP, ' ').trim().split('\n')[0]

$('save').onclick = () => {
  const first = titleOf()
  $('saveName').value = opened[mode]?.name ?? (first.replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 40) || '라벨')
  noteSave(); $('saveBox').showModal(); $('saveName').select()
}
$('saveName').oninput = noteSave
$('saveCancel').onclick = () => $('saveBox').close()
$('saveBox').querySelector('form').onsubmit = async e => {
  e.preventDefault()
  const content = contentOf(mode), c = document.createElement('canvas')
  paint(c, label, '#ffffff', '#111111')
  try {
    const name = await api.savedWrite(sameName()?.name ?? $('saveName').value, { version: 1, ...content, thumb: c.toDataURL() })
    opened[mode] = { name, key: contentKey(content) }
    $('saveBox').close()
    await loadSaved()
    $('save').textContent = '저장됨'
    setTimeout(() => { $('save').textContent = '저장' }, 1500)
  } catch (e) { $('saveNote').textContent = e.message }
}
$('savedFolder').onclick = () => report(() => api.openSavedFolder())
document.addEventListener('keydown', e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('save').disabled && !document.querySelector('dialog[open]')) $('save').click() }
})

// 프린터

async function poll() {
  if (!document.hidden) {
    try { status = await api.status(); statusError = '' } catch (e) { status = null; statusError = e.message }
    // 테이프를 갈아 끼웠을 때만 따라간다. 직접 고른 폭은 그대로 둔다.
    if (status && findTape(status.tapeMM) && status.tapeMM !== lastTape) { $('tape').value = $('width').value = lastTape = status.tapeMM; showItems() }
    showStatus(); redraw()
  }
  setTimeout(poll, STATUS_MS)
}

function showStatus() {
  const t = status && findTape(status.tapeMM), isBad = Boolean(status?.hasError)
  $('dot').className = isBad || !status ? 'bad' : status.tapeMM === tape().mm ? 'ok' : 'warn'
  $('status').textContent = !status ? statusError : isBad ? `프린터 오류: ${status.errors.join(', ')}`
    : t ? `PT-P700 연결됨 · ${t.name} ${status.paper?.name ?? '알 수 없는 색'} 테이프 · ${status.ink?.name ?? '알 수 없는 색'} 글자` : 'PT-P700 연결됨 · 테이프 없음'
}

let jobs = [] // 앱과 모든 브라우저에서 보낸 인쇄. 먼저 누른 것이 앞에 있다
async function readJobs() {
  try { jobs = await api.queue() } catch { jobs = [] } // 연결이 끊긴 것은 프린터 상태에서 알린다
  showJobs()
}

const make = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent })

function jobRow(id) {
  const row = make('li', ''), what = make('span', 'what'), cut = make('button', '', '취소')
  what.append(make('span', ''), make('small', ''))
  cut.onclick = () => cancelJob(id)
  row.append(what, make('span', 'state'), cut)
  return row
}

async function cancelJob(id) {
  const isMine = jobs.find(j => j.id === id)?.isMine
  if (isMine) myCuts++
  await report(() => api.cancelPrint(id).catch(e => { if (isMine) myCuts--; throw e }))
  readJobs()
}

function showJobs() {
  $('queue').hidden = !jobs.length
  setText($('queueTitle'), `인쇄 대기열 ${jobs.length}건`)
  showRows($('queueList'), jobs, jobRow, (row, j, i) => {
    const [what, state, cut] = row.children, [title, from] = what.children
    title.className = j.isMine ? 'mine' : ''; setText(title, j.title)
    setText(from, `${j.device} · ${j.copies}장`)
    state.className = j.isPrinting ? 'state now' : 'state'; setText(state, j.isPrinting ? '인쇄 중' : `대기 ${i}번째`)
    cut.hidden = !j.canCancel; cut.setAttribute('aria-label', `${j.title} 인쇄 취소`)
  })
  updatePrint()
}

async function watchJobs() {
  if (!document.hidden) await readJobs()
  setTimeout(watchJobs, jobs.length ? 1000 : STATUS_MS)
}

function updatePrint() {
  if (status || statusError) showStatus()
  const isOther = status && status.tapeMM !== tape().mm
  $('save').disabled = !label
  if (status) hasHeld = status.hasHeld // 잠깐 상태를 못 읽어도 버튼이 사라지지 않게 한다
  $('heldBox').hidden = !hasHeld; $('heldHint').hidden = !hasHeld && !$('held').checked
  setText($('heldHint'), hasHeld ? '지금 프린터 안에 라벨이 남아 있습니다. 다음 라벨을 인쇄하거나 꺼내기를 누르면 나옵니다. 테이프를 바꾸기 전에는 먼저 꺼내세요. 프린터의 버튼으로 꺼냈으면 「이미 꺼냈음」을 누르세요.' : '마지막 라벨은 프린터 안에 남았다가 다음 라벨을 인쇄할 때 나옵니다.')
  $('forget').disabled = isCutting || isSent || jobs.length > 0
  $('cut').disabled = isCutting || isSent || jobs.length > 0 || !status || status.hasError
  $('cut').textContent = isCutting ? '꺼내는 중' : '남은 라벨 꺼내기'
  $('print').disabled = isSent || !label || label.width > MAX_DOTS || !status || status.hasError || isOther
  $('print').textContent = isSent ? '보냈습니다' : status?.hasError || (!status && statusError) ? '프린터를 확인하세요' : isOther && findTape(status.tapeMM) ? `${tape().name} 테이프를 끼우세요` : isOther ? '테이프를 끼우세요' : jobs.length ? `인쇄 · 앞에 ${jobs.length}건` : '인쇄'
}

/** 앞의 인쇄가 끝나기를 기다리지 않고 이어서 보낼 수 있다. 두 번 눌러 같은 라벨이 두 장 나오지 않게 잠깐만 막는다. */
$('print').onclick = async () => {
  isSent = true; message = notice = printError = ''; $('error').textContent = ''; updatePrint()
  setTimeout(() => { isSent = false; updatePrint() }, SENT_MS)
  setTimeout(readJobs, 100)
  const title = titleOf(), isHeld = $('held').checked
  try {
    await api.print(label, tape().mm, { isPrecut: $('precut').checked, isHeld, copies: Number($('copies').value), title })
    if (status) status = { ...status, hasHeld: isHeld }
    if (isHeld) message = notice = HELD
  } catch (e) {
    if (e.code === 'canceled' && myCuts > 0) { myCuts--; message = notice = CANCELED } else showAlert('인쇄에 문제가 있습니다', printError = title ? `「${title.slice(0, 20)}」 ${e.message}` : e.message)
  }
  redraw(); readJobs()
}

$('cut').onclick = async () => {
  isCutting = true; message = notice = printError = ''; redraw()
  try { await api.cut(); status = status && { ...status, hasHeld: false }; message = notice = '남은 라벨을 잘라 내보냈습니다.' } catch (e) { showAlert('남은 라벨을 꺼내지 못했습니다', printError = e.message) }
  isCutting = false; redraw()
}

$('forget').onclick = async () => {
  message = notice = printError = ''
  try { await api.forgetHeld(); hasHeld = false; status = status && { ...status, hasHeld } } catch (e) { printError = e.message }
  redraw()
}

$('home').onclick = () => report(() => api.openHome())

// 시작

$('tape').replaceChildren(...TAPES.map(t => option(t.mm, t.name)))
$('width').replaceChildren(option('', '모든 폭'), ...TAPES.map(t => option(t.mm, t.name)))
$('tape').value = $('width').value = 18
$('precut').checked = localStorage.getItem('isPrecut') !== 'false'
$('held').checked = localStorage.getItem('isHeld') === 'true'
$('held').addEventListener('change', () => localStorage.setItem('isHeld', $('held').checked))
$('precut').addEventListener('change', () => localStorage.setItem('isPrecut', $('precut').checked))
for (const b of $('modes').children) b.onclick = () => { message = ''; setMode(b.dataset.mode); if (mode === 'saved') report(loadSaved) } // 다른 기기에서 저장한 것도 보여 준다
for (const id of ['text', 'font', 'bold', 'scale', 'align', 'margin', 'tape', 'precut', 'held', 'copies', 'artScale', 'ownMargin', 'tplSide']) $(id).addEventListener('input', () => { message = ''; redraw() })
for (const b of $('picks').children) b.onclick = () => { pick = b.dataset.pick; showPick(); moreClips(); showWhere() }
$('framePick').onclick = () => { pick = 'frames'; showPick(); $('frameGrid').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }) }
$('frameOff').onclick = () => setFrame('')
$('fit').onclick = () => setZoom(null)
$('zoomOut').onclick = () => setZoom(shownZoom / STEP)
$('zoomIn').onclick = () => setZoom(shownZoom * STEP)
$('lang').onchange = fillCategories
$('clipSearch').oninput = showClips
$('clipGrid').onscroll = () => { moreClips(); showWhere() }
$('width').onchange = $('category').onchange = $('search').oninput = showItems
new ResizeObserver(() => { redraw(); moreClips() }).observe(document.body)
new ResizeObserver(() => { moreClips(); showWhere() }).observe($('clipGrid'))
document.body.classList.toggle('web', isWeb)
startWeb()
startSettings()
report(async () => { $('version').textContent = `버전 ${await api.version()} · ` })
setMode('template')
setArts([])
setFrame('')
report(loadFrames)
report(loadSaved)
loadLibrary().catch(e => { message = e.message; redraw() })
poll()
watchJobs()
