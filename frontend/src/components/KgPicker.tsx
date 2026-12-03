import { kgPlan, maxKg, type KgTier } from '../lib/kg'
import { useStore } from '../lib/store'
import { QtyPicker } from './CartDrawer'

export default function KgPicker({ tiers, kg, onChange, big }: { tiers: KgTier[]; kg: number; onChange: (n: number) => void; big?: boolean }) {
  const { money } = useStore()
  const { total, regular } = kgPlan(tiers, kg)
  const offers = tiers.filter(t => t.kg > 1 && t.price < t.kg * tiers[0].price)
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2"><QtyPicker qty={kg} max={maxKg(tiers)} onChange={n => onChange(Math.max(1, n))} /><span className="text-sm font-semibold">kg</span></div>
      {offers.length > 0 && <div className="text-xs text-leaf-700">Offer: {offers.map(t => `${t.kg}kg ${money(t.price)}`).join(' · ')}</div>}
      <div className="flex items-baseline gap-2">
        <span className={`${big ? 'text-2xl' : 'text-base'} font-bold text-brand-500`}>{money(total)}</span>
        {total < regular && <><span className="text-xs text-stone-400 line-through">{money(regular)}</span><span className="text-xs font-semibold text-leaf-700">Save {money(regular - total)}</span></>}
      </div>
    </div>
  )
}
