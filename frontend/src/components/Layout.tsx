import { kgTiers } from '../lib/kg'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api, img, qs } from '../lib/api'
import { useAuth } from '../lib/auth'
import { useCart, useStore } from '../lib/store'
import type { Paged, Product } from '../lib/types'
import CartDrawer from './CartDrawer'
import { ProductImage } from './ProductCard'

function SearchBox() {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<Product[]>([])
  const [show, setShow] = useState(false)
  const nav = useNavigate()
  const { money } = useStore()
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (term.trim().length < 2) { setResults([]); return }
    const t = setTimeout(() => api.get<Paged<Product>>(`/store/products${qs({ search: term.trim(), pageSize: 6 })}`).then(r => setResults(r.items)).catch(() => {}), 250)
    return () => clearTimeout(t)
  }, [term])
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setShow(false) }
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [])

  const submit = (e: React.FormEvent) => { e.preventDefault(); setShow(false); nav(`/shop${qs({ search: term.trim() })}`) }

  return (
    <div ref={box} className="relative w-full">
      <form onSubmit={submit}>
        <input className="input !rounded-full !pl-4 !pr-10" placeholder="Search products… / পণ্য খুঁজুন" value={term}
          onChange={e => { setTerm(e.target.value); setShow(true) }} onFocus={() => setShow(true)} />
        <button className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500" aria-label="Search">🔍</button>
      </form>
      {show && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-1 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-lg">
          {results.map(p => (
            <Link key={p.id} to={`/product/${p.slug}`} onClick={() => { setShow(false); setTerm('') }} className="flex items-center gap-3 px-3 py-2 hover:bg-stone-50">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md"><ProductImage product={p} /></div>
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{p.name}</div><div className="text-xs text-stone-500">{p.categoryName}</div></div>
              <div className="text-sm font-semibold text-brand-500">{money(kgTiers(p)?.[0].price ?? Math.min(...p.variants.map(v => v.effectivePrice)))}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

export default function Layout() {
  const { settings, categories, money } = useStore()
  const cart = useCart()
  const { customer } = useAuth()
  const loc = useLocation()
  const [sp] = useSearchParams()
  useEffect(() => { window.scrollTo(0, 0) }, [loc.pathname])
  const wa = settings.whatsAppNumber?.replace(/\D/g, '')
  const activeCat = loc.pathname === '/shop' ? sp.get('category') : null
  const navCats = categories.filter(c => c.showInNav)

  return (
    <div className="flex min-h-screen flex-col">
      {/* announcement bar */}
      <div className="bg-leaf-600 text-xs text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5">
          <span>{settings.announcementText}</span>
          <span className="flex items-center gap-4">
            {settings.hotline && <a href={`tel:${settings.hotline}`}>📞 {settings.hotline}</a>}
            {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp</a>}
            <Link to="/track-order" className="font-semibold underline">Track Order</Link>
          </span>
        </div>
      </div>

      {/* sticky header */}
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
          <Link to="/" className="flex shrink-0 items-center gap-2">
            {settings.logoUrl ? <img src={img(settings.logoUrl)!} alt={settings.storeName} className="h-9 max-w-[140px] object-contain" />
              : <span className="text-xl font-bold text-brand-500">{settings.storeName}</span>}
          </Link>
          <div className="hidden flex-1 md:block md:max-w-xl md:mx-auto"><SearchBox /></div>
          <Link to={customer ? '/account' : '/login'} className="btn-ghost ml-auto max-w-[130px] truncate !rounded-full">👤 {customer ? customer.name.split(' ')[0] : 'Login'}</Link>
          <button onClick={() => cart.setOpen(true)} className="btn-primary !rounded-full" aria-label="Open cart">
            🛒 <span className="hidden sm:inline">Cart</span>
            <span className="rounded-full bg-white px-1.5 text-xs font-bold text-brand-500">{cart.count}</span>
            <span className="hidden sm:inline">{money(cart.subtotal)}</span>
          </button>
        </div>
        <div className="px-4 pb-3 md:hidden"><SearchBox /></div>

        {/* category navigation */}
        <nav className="border-t border-stone-100">
          <div className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 text-sm font-medium">
            <NavLink to="/shop" end className={() => `whitespace-nowrap px-3 py-2.5 ${loc.pathname === '/shop' && !activeCat ? 'border-b-2 border-brand-500 text-brand-500' : 'text-stone-700 hover:text-brand-500'}`}>All</NavLink>
            {navCats.map(c => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className={`whitespace-nowrap px-3 py-2.5 ${activeCat === c.slug ? 'border-b-2 border-brand-500 text-brand-500' : 'text-stone-700 hover:text-brand-500'}`}>{c.name}</Link>
            ))}
          </div>
        </nav>
      </header>

      <main className="flex-1"><Outlet /></main>

      {/* trust strip */}
      <section className="border-y border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 py-6 md:grid-cols-4">
          {[['✅', 'Authentic Quality', 'Carefully sourced & checked'], ['🚚', 'Fast Delivery', 'All over Bangladesh'], ['💳', 'bKash & COD', 'Pay the way you prefer'], ['💬', 'Easy Support', 'Call or WhatsApp us']].map(([i, t, d]) => (
            <div key={t} className="flex items-center gap-3"><span className="text-3xl">{i}</span><div><div className="text-sm font-semibold text-leaf-700">{t}</div><div className="text-xs text-stone-500">{d}</div></div></div>
          ))}
        </div>
      </section>

      <footer className="bg-stone-900 text-stone-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
          <div><div className="text-lg font-bold text-white">{settings.storeName}</div><p className="mt-2 text-sm">{settings.footerAbout}</p>{settings.address && <p className="mt-2 text-sm">📍 {settings.address}</p>}</div>
          <div><div className="mb-2 font-semibold text-white">Shop</div><ul className="space-y-1 text-sm">{navCats.map(c => <li key={c.id}><Link className="hover:text-white" to={`/shop?category=${c.slug}`}>{c.name}</Link></li>)}<li><Link className="hover:text-white" to="/track-order">Track your order</Link></li></ul></div>
          <div>
            <div className="mb-2 font-semibold text-white">Order by phone / WhatsApp</div>
            {settings.hotline && <p className="text-sm">📞 {settings.hotline}</p>}
            {wa && <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="btn-green mt-3">💬 Order on WhatsApp</a>}
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-5 gap-y-1 px-4 pb-4 text-sm">
          {[['/contact', 'যোগাযোগ'], ['/return-policy', 'পণ্য ফেরত নীতি'], ['/refund-policy', 'টাকা ফেরত নীতি'], ['/privacy-policy', 'গোপনীয়তা নীতি']].map(([to, label]) => <Link key={to} to={to} className="hover:text-white">{label}</Link>)}
        </nav>
        <div className="border-t border-stone-800 py-3 text-center text-xs text-stone-500">© {new Date().getFullYear()} {settings.storeName}. All rights reserved.</div>
      </footer>
      <CartDrawer />
    </div>
  )
}
