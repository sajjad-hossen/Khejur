import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, qs } from '../lib/api'
import { useStore } from '../lib/store'
import type { Paged, Product } from '../lib/types'
import { ProductGrid } from '../components/ProductCard'

export default function Shop() {
  const [sp] = useSearchParams()
  const { categories } = useStore()
  const category = sp.get('category') ?? undefined
  const search = sp.get('search') ?? undefined
  const featured = sp.get('featured') === 'true' || undefined
  const [page, setPage] = useState(1)
  const [data, setData] = useState<Paged<Product> | null>(null)
  const [err, setErr] = useState('')

  useEffect(() => { setPage(1) }, [category, search, featured])
  useEffect(() => {
    setData(null); setErr('')
    api.get<Paged<Product>>(`/store/products${qs({ category, search, featured, page, pageSize: 24 })}`).then(setData).catch(e => setErr(e.message))
  }, [category, search, featured, page])

  const title = search ? `Results for "${search}"` : category ? categories.find(c => c.slug === category)?.name ?? 'Products' : featured ? 'Top Selling' : 'All Products'

  return (
    <div className="mx-auto max-w-7xl px-4 py-6">
      <h1 className="mb-1 text-xl font-bold">{title}</h1>
      {data && <p className="mb-4 text-sm text-stone-500">{data.total} product{data.total === 1 ? '' : 's'}</p>}
      {err && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</div>}
      {!data && !err && <div className="py-20 text-center text-stone-400">Loading…</div>}
      {data && data.items.length === 0 && <div className="py-20 text-center text-stone-500">No products found.</div>}
      {data && <ProductGrid products={data.items} />}
      {data && data.total > data.pageSize && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span className="text-sm">Page {page} of {Math.ceil(data.total / data.pageSize)}</span>
          <button className="btn-ghost" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  )
}
