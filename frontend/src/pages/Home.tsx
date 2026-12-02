import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, img } from '../lib/api'
import { useStore } from '../lib/store'
import type { Banner, HomeSection } from '../lib/types'
import { ProductGrid } from '../components/ProductCard'

function Hero({ banners }: { banners: Banner[] }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    if (banners.length < 2) return
    const t = setInterval(() => setI(x => (x + 1) % banners.length), 5000)
    return () => clearInterval(t)
  }, [banners.length])
  if (!banners.length) return null
  const b = banners[i % banners.length]
  const src = img(b.imageUrl)
  return (
    <section className="mx-auto max-w-7xl px-4 pt-4">
      <div className="relative overflow-hidden rounded-2xl text-white" style={{ background: b.bgColor || '#15803D' }}>
        {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {src && <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-transparent" />}
        <div className="relative flex min-h-[200px] flex-col justify-center gap-3 p-6 sm:min-h-[300px] sm:p-12">
          <h1 className="max-w-xl text-2xl font-bold leading-tight sm:text-4xl">{b.title}</h1>
          {b.subtitle && <p className="max-w-lg text-sm opacity-90 sm:text-lg">{b.subtitle}</p>}
          {b.linkUrl && <Link to={b.linkUrl} className="btn mt-1 w-fit !bg-white !px-6 !py-2.5 !text-brand-500 hover:!bg-brand-50">{b.buttonText || 'Shop Now'}</Link>}
        </div>
        {banners.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((_, n) => <button key={n} onClick={() => setI(n)} aria-label={`Slide ${n + 1}`} className={`h-2 rounded-full transition-all ${n === i % banners.length ? 'w-6 bg-white' : 'w-2 bg-white/50'}`} />)}
          </div>
        )}
      </div>
    </section>
  )
}

export default function Home() {
  const { categories } = useStore()
  const [banners, setBanners] = useState<Banner[]>([])
  const [sections, setSections] = useState<HomeSection[] | null>(null)
  useEffect(() => {
    api.get<Banner[]>('/store/banners').then(setBanners).catch(() => {})
    api.get<HomeSection[]>('/store/home').then(setSections).catch(() => setSections([]))
  }, [])

  return (
    <>
      <Hero banners={banners} />

      {categories.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-8">
          <h2 className="mb-3 text-lg font-bold">Shop by Category</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {categories.map(c => (
              <Link key={c.id} to={`/shop?category=${c.slug}`} className="card flex w-28 shrink-0 flex-col items-center gap-2 p-3 text-center transition hover:border-brand-500 hover:shadow-md sm:w-36">
                <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-brand-50 text-3xl">
                  {c.imageUrl ? <img src={img(c.imageUrl)!} alt="" className="h-full w-full object-cover" /> : c.icon || c.name[0]}
                </div>
                <span className="text-xs font-semibold sm:text-sm">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {sections === null && <div className="py-20 text-center text-stone-400">Loading products…</div>}
      {sections?.map(s => (
        <section key={s.id} className="mx-auto max-w-7xl px-4 pt-10">
          <div className="mb-3 flex items-center justify-between border-b-2 border-brand-500/20 pb-2">
            <h2 className="text-lg font-bold sm:text-xl">{s.title}</h2>
            <Link to={s.categorySlug ? `/shop?category=${s.categorySlug}` : '/shop?featured=true'} className="text-sm font-semibold text-brand-500 hover:underline">View All →</Link>
          </div>
          <ProductGrid products={s.products} />
        </section>
      ))}
      {sections?.length === 0 && <div className="py-20 text-center text-stone-500">No products yet. Add some from the admin panel.</div>}
      <div className="h-10" />
    </>
  )
}
