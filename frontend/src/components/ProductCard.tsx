import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { img } from '../lib/api'
import { useCart, useStore } from '../lib/store'
import type { Product, Variant } from '../lib/types'

export const discountPct = (v: Variant) => v.discountPrice && v.discountPrice < v.price ? Math.round((1 - v.discountPrice / v.price) * 100) : 0

export function ProductImage({ product }: { product: Pick<Product, 'name' | 'imageUrl'> }) {
  const src = img(product.imageUrl)
  return src
    ? <img src={src} alt={product.name} loading="lazy" className="h-full w-full object-cover" />
    : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-brand-50 to-brand-100 text-4xl font-bold text-brand-500/70">{product.name[0]}</div>
}

export function StockBadge({ inStock }: { inStock: boolean }) {
  return <span className={`badge ${inStock ? 'bg-leaf-50 text-leaf-700' : 'bg-red-50 text-red-600'}`}>{inStock ? 'In Stock' : 'Out of Stock'}</span>
}

export function PriceView({ v, big, qty = 1 }: { v: Variant; big?: boolean; qty?: number }) {
  const { money } = useStore()
  return (
    <div className="flex items-baseline gap-2">
      <span className={`${big ? 'text-2xl' : 'text-base'} font-bold text-brand-500`}>{money(v.effectivePrice * qty)}</span>
      {v.effectivePrice < v.price && <span className="text-xs text-stone-400 line-through">{money(v.price * qty)}</span>}
    </div>
  )
}

export function VariantPicker({ variants, value, onChange }: { variants: Variant[]; value: number; onChange: (id: number) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {variants.map(v => (
        <button key={v.id} type="button" onClick={() => onChange(v.id)}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${v.id === value ? 'border-brand-500 bg-brand-50 text-brand-600' : 'border-stone-300 text-stone-600 hover:border-brand-500'} ${!v.inStock ? 'opacity-50' : ''}`}>
          {v.label}
        </button>
      ))}
    </div>
  )
}

import KgPicker from './KgPicker'
import { QtyPicker } from './CartDrawer'
import { kgTiers } from '../lib/kg'

export default function ProductCard({ product }: { product: Product }) {
  const first = product.variants.find(v => v.inStock) ?? product.variants[0]
  const [vid, setVid] = useState(first?.id)
  const v = product.variants.find(x => x.id === vid) ?? first
  const cart = useCart()
  const nav = useNavigate()
  const [kg, setKg] = useState(1)
  const tiers = useMemo(() => kgTiers(product), [product])
  if (!v) return null
  const buyId = tiers ? tiers[0].variantId : v.id
  const inStock = tiers ? true : v.inStock
  const qty = tiers ? kg : Math.min(kg, Math.max(1, v.stock))
  const pct = tiers ? 0 : discountPct(v)

  return (
    <div className="card flex flex-col overflow-hidden transition hover:shadow-md">
      <Link to={`/product/${product.slug}`} className="relative block aspect-square overflow-hidden bg-stone-100">
        <ProductImage product={product} />
        {pct > 0 && <span className="absolute left-2 top-2 rounded-md bg-brand-500 px-2 py-0.5 text-xs font-bold text-white">Save {pct}%</span>}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link to={`/product/${product.slug}`} className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 hover:text-brand-500">{product.name}</Link>
        {tiers ? <KgPicker tiers={tiers} kg={kg} onChange={setKg} /> : <>
          <VariantPicker variants={product.variants} value={v.id} onChange={id => { setVid(id); setKg(1) }} />
          <div className="flex items-center justify-between"><PriceView v={v} qty={qty} /><StockBadge inStock={v.inStock} /></div>
          <div><QtyPicker qty={qty} onChange={n => setKg(Math.max(1, n))} max={Math.max(1, v.stock)} /></div>
        </>}
        <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
          <button disabled={!inStock} onClick={() => { cart.add(product, buyId, qty); cart.notify(product.name) }} className="btn-outline !px-2 !py-2 text-xs">Add to Cart</button>
          <button disabled={!inStock} onClick={() => { cart.add(product, buyId, qty); nav('/checkout') }} className="btn-primary !px-2 !py-2 text-xs">Order Now</button>
        </div>
      </div>
    </div>
  )
}

export function ProductGrid({ products }: { products: Product[] }) {
  return <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">{products.map(p => <ProductCard key={p.id} product={p} />)}</div>
}
