function pageList(current: number, total: number): (number | '…')[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, 2, current - 1, current, current + 1, total])
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('…')
    out.push(p)
  })
  return out
}

export default function Pagination({page,totalPages,setPage}:{page:number;totalPages:number;setPage:(p:number)=>void}) {
  if(totalPages<2) return null
  return <nav className="pagination" aria-label="Сторінки каталогу">
    <button type="button" aria-label="Попередня сторінка" disabled={page === 1} onClick={() => setPage(page - 1)}>‹</button>
    {pageList(page, totalPages).map((item, index) =>
      item === '…' ? (
        <span key={`gap-${index}`} aria-hidden="true">…</span>
      ) : (
        <button
          key={item}
          type="button"
          aria-current={item === page ? 'page' : undefined}
          className={item === page ? 'is-active' : ''}
          onClick={() => setPage(item)}
        >
          {item}
        </button>
      ),
    )}
    <button type="button" aria-label="Наступна сторінка" disabled={page === totalPages} onClick={() => setPage(page + 1)}>›</button>
  </nav>
}
