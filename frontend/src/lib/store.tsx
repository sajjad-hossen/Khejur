import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api } from './api'
import { kgPlan, kgTiers, maxKg, type KgTier } from './kg'
import type { Category, Product, Settings } from './types'

// ---------- Store settings + categories ----------
interface StoreCtx { settings: Settings; categories: Category[]; money: (n: number) => string }
const StoreContext = createContext<StoreCtx | null>(null)
export const useStore = () => useContext(StoreContext)!

const fallback: Settings = {
  storeName: 'Store', currencySymbol: '৳', bkashEnabled: true, bkashAccountType: 'Personal', codEnabled: true,
  deliveryInsideDhaka: 60, deliveryOutsideDhaka: 120, freeDeliveryAbove: 0, lowStockThreshold: 5,
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api.get<Settings>('/store/settings'), api.get<Category[]>('/store/categories')])
      .then(([s, c]) => { setSettings(s); setCategories(c); document.title = s.storeName })
      .catch(e => { setError(e.message); setSettings(fallback) })
  }, [])

  const value = useMemo(() => {
    const s = settings ?? fallback
    return { settings: s, categories, money: (n: number) => `${s.currencySymbol}${Math.round(n).toLocaleString('en-US')}` }
  }, [settings, categories])

  if (!settings) return <div className="grid h-screen place-items-center text-stone-500">Loading…</div>
  return (
    <StoreContext.Provider value={value}>
      {error && <div className="bg-red-50 p-2 text-center text-sm text-red-700">{error}</div>}
      {children}
    </StoreContext.Provider>
  )
}

// ---------- Cart ----------
export interface CartLine {
  variantId: number; productId: number; slug: string; name: string; variantLabel: string
  price: number; imageUrl?: string; qty: number; max: number
  tiers?: KgTier[] // set for by-the-kg lines: qty is then the weight in kg
}
interface CartCtx {
  lines: CartLine[]; count: number; subtotal: number; open: boolean; setOpen: (v: boolean) => void
  add: (p: Product, variantId: number, qty?: number) => void
  notify: (name: string) => void // short "added to cart" message
  setQty: (variantId: number, qty: number) => void
  remove: (variantId: number) => void; clear: () => void
}
export const lineTotal = (l: CartLine) => l.tiers ? kgPlan(l.tiers, l.qty).total : l.qty * l.price
export const orderItems = (l: CartLine) => l.tiers ? kgPlan(l.tiers, l.qty).items : [{ variantId: l.variantId, quantity: l.qty }]

const CartContext = createContext<CartCtx | null>(null)
export const useCart = () => useContext(CartContext)!

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => { try { return JSON.parse(localStorage.getItem('cart') ?? '[]') } catch { return [] } })
  const [open, setOpen] = useState(false)
  const [toast, setToast] = useState<{ name: string } | null>(null)
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2500); return () => clearTimeout(t) }, [toast])
  useEffect(() => { localStorage.setItem('cart', JSON.stringify(lines)) }, [lines])

  const value: CartCtx = {
    lines, open, setOpen,
    notify: name => setToast({ name }),
    count: lines.reduce((a, l) => a + (l.tiers ? 1 : l.qty), 0),
    subtotal: lines.reduce((a, l) => a + lineTotal(l), 0),
    add: (p, variantId, qty = 1) => {
      const v = p.variants.find(x => x.id === variantId)
      if (!v || !v.inStock) return
      const tiers = kgTiers(p)
      if (tiers) {
        const key = tiers[0].variantId, max = maxKg(tiers)
        setLines(ls => {
          const ex = ls.find(l => l.variantId === key)
          const line: CartLine = { variantId: key, productId: p.id, slug: p.slug, name: p.name, variantLabel: 'kg', price: tiers[0].price, imageUrl: p.imageUrl, qty: Math.min((ex?.tiers ? ex.qty : 0) + qty, max), max, tiers }
          return ex ? ls.map(l => l.variantId === key ? line : l) : [...ls, line]
        })
        return
      }
      setLines(ls => {
        const ex = ls.find(l => l.variantId === variantId)
        if (ex) return ls.map(l => l.variantId === variantId ? { ...l, qty: Math.min(l.qty + qty, v.stock) } : l)
        return [...ls, { variantId, productId: p.id, slug: p.slug, name: p.name, variantLabel: v.label, price: v.effectivePrice, imageUrl: p.imageUrl, qty: Math.min(qty, v.stock), max: v.stock }]
      })
    },
    setQty: (id, qty) => setLines(ls => ls.map(l => l.variantId === id ? { ...l, qty: Math.max(1, Math.min(qty, l.max)) } : l)),
    remove: id => setLines(ls => ls.filter(l => l.variantId !== id)),
    clear: () => setLines([]),
  }
  return (
    <CartContext.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
        {toast && <div className="rounded-lg bg-leaf-700 px-4 py-3 text-sm font-medium text-white shadow-lg">✓ {toast.name} added to cart</div>}
      </div>
    </CartContext.Provider>
  )
}
