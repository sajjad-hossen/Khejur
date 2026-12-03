import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import KgPicker from '../components/KgPicker'
import { kgTiers } from '../lib/kg'
import { api } from '../lib/api'
import { useCart } from '../lib/store'
import type { Product } from '../lib/types'
import { QtyPicker } from '../components/CartDrawer'
import { PriceView, ProductImage, StockBadge, VariantPicker, discountPct } from '../components/ProductCard'

export default function ProductPage() {
  const { slug } = useParams()
  const [p, setP] = useState<Product | null>(null)
  const [err, setErr] = useState('')
  const [vid, setVid] = useState<number>(0)
  const [qty, setQty] = useState(1)
  const cart = useCart()
  const nav = useNavigate()
  const tiers = useMemo(() => p && kgTiers(p), [p])

  useEffect(() => {
    setP(null); setErr('')
    api.get<Product>(`/store/products/${slug}`).then(x => { setP(x); setVid((x.variants.find(v => v.inStock) ?? x.variants[0])?.id ?? 0); setQty(1) })
      .catch(() => setErr('Product not found.'))
  }, [slug])

  if (err) return <div className="py-24 text-center text-stone-500">{err} <Link to="/shop" className="text-brand-500 underline">Back to shop</Link></div>
  if (!p) return <div className="py-24 text-center text-stone-400">Loading…</div>
  const v = p.variants.find(x => x.id === vid)!
  const pct = tiers ? 0 : discountPct(v)
  const buyId = tiers ? tiers[0].variantId : v.id
  const inStock = tiers ? true : v.inStock

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-4 text-xs text-stone-500"><Link to="/">Home</Link> / <Link to={`/shop?category=${p.categorySlug}`}>{p.categoryName}</Link> / {p.name}</div>
      <div className="card grid gap-6 p-4 md:grid-cols-2 md:p-6">
        <div className="relative aspect-square overflow-hidden rounded-xl bg-stone-100">
          <ProductImage product={p} />
          {pct > 0 && <span className="absolute left-3 top-3 rounded-md bg-brand-500 px-2.5 py-1 text-sm font-bold text-white">Save {pct}%</span>}
        </div>
        <div className="flex flex-col gap-4">
          <div><h1 className="text-2xl font-bold">{p.name}</h1><div className="mt-1 text-sm text-stone-500">{p.categoryName}</div></div>
          {tiers ? <KgPicker tiers={tiers} kg={qty} onChange={setQty} big /> : <>
            <div className="flex items-center gap-3"><PriceView v={v} qty={qty} big /><StockBadge inStock={v.inStock} /></div>
            <div><div className="label">Pack size</div><VariantPicker variants={p.variants} value={vid} onChange={id => { setVid(id); setQty(1) }} /></div>
            <div><div className="label">Quantity</div><QtyPicker qty={qty} onChange={setQty} max={Math.max(1, v.stock)} /></div>
          </>}
          <div className="grid grid-cols-2 gap-3">
            <button disabled={!inStock} className="btn-outline !py-3" onClick={() => { cart.add(p, buyId, qty); cart.notify(p.name) }}>Add to Cart</button>
            <button disabled={!inStock} className="btn-primary !py-3" onClick={() => { cart.add(p, buyId, qty); nav('/checkout') }}>Order Now</button>
          </div>
          {p.origin && <div className="rounded-lg bg-leaf-50 p-3 text-sm text-leaf-700">🌿 <b>Origin / Quality:</b> {p.origin}</div>}
          {p.description && <div><div className="label">Description</div><p className="whitespace-pre-line text-sm leading-6 text-stone-700">{p.description}</p></div>}
        </div>
      </div>
    </div>
  )
}
