import type { Product } from './types'

// Any product with a 1kg variant is sold by the kilogram: 1kg steps, with "3kg Pack"-style variants applied automatically as offers.
const MAX_KG = 1000

export interface KgTier { variantId: number; kg: number; price: number; stock: number }

export function kgTiers(p: Product): KgTier[] | null {
  const tiers = p.variants.flatMap(v => {
    const m = /^(\d+)\s*kg(\s*pack)?$/i.exec(v.label.trim())
    return m && v.inStock ? [{ variantId: v.id, kg: Number(m[1]), price: v.effectivePrice, stock: v.stock }] : []
  }).sort((a, b) => a.kg - b.kg)
  return tiers[0]?.kg === 1 ? tiers : null
}

/** Cheapest way to make up each weight from the packs in stock. */
function solve(tiers: KgTier[]) {
  const cost: number[] = [0, ...Array(MAX_KG).fill(Infinity)]
  const used = tiers.map(() => Array<number>(MAX_KG + 1).fill(0))
  tiers.forEach((t, i) => {
    const prev = cost.slice()
    for (let w = t.kg; w <= MAX_KG; w++)
      for (let c = 1; c <= t.stock && c * t.kg <= w; c++) {
        const x = prev[w - c * t.kg] + c * t.price
        if (x < cost[w]) { cost[w] = x; used[i][w] = c }
      }
  })
  return { cost, used }
}

const cache = new WeakMap<KgTier[], ReturnType<typeof solve>>()
const solved = (tiers: KgTier[]) => cache.get(tiers) ?? cache.set(tiers, solve(tiers)).get(tiers)!

export function maxKg(tiers: KgTier[]) {
  const i = solved(tiers).cost.indexOf(Infinity)
  return i < 0 ? MAX_KG : i - 1
}

export function kgPlan(tiers: KgTier[], kg: number) {
  const { cost, used } = solved(tiers)
  const items: { variantId: number; quantity: number }[] = []
  for (let i = tiers.length - 1, w = kg; i >= 0; i--) {
    const c = used[i][w]
    if (c) { items.push({ variantId: tiers[i].variantId, quantity: c }); w -= c * tiers[i].kg }
  }
  return { total: cost[kg], regular: kg * tiers[0].price, items }
}
