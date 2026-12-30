// 자주 새로 읽는 목록을 그린다. 줄을 새로 만들면 누르고 있던 버튼이 사라지므로 같은 id 의 줄은 다시 쓴다.

/** make(id) 는 빈 줄을 만들고, fill(row, item, i) 는 내용을 채운다. */
export function showRows(list, items, make, fill) {
  const old = new Map([...list.children].map(row => [row.dataset.id, row])), ids = new Set(items.map(item => String(item.id)))
  for (const [id, row] of old) if (!ids.has(id)) row.remove()
  items.forEach((item, i) => {
    const row = old.get(String(item.id)) ?? make(item.id)
    row.dataset.id = item.id
    if (list.children[i] !== row) list.insertBefore(row, list.children[i] ?? null)
    fill(row, item, i)
  })
}

/** 달라졌을 때만 글자를 바꾼다. */
export const setText = (el, text) => { if (el.textContent !== text) el.textContent = text }
