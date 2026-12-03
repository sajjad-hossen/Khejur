import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, getCustomerToken, setCustomerToken } from './api'
import type { Order } from './types'

export interface Customer { name: string; phone: string; email: string }
export interface Session { token: string; customer: Customer }
interface AuthCtx { customer: Customer | null; orders: Order[]; signIn: (s: Session) => void; signOut: () => void; refresh: () => void }

const Ctx = createContext<AuthCtx | null>(null)
export const useAuth = () => useContext(Ctx)!

export function AuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const signOut = useCallback(() => { setCustomerToken(null); setCustomer(null); setOrders([]) }, [])
  const refresh = useCallback(() => {
    if (!getCustomerToken()) return
    api.get<{ customer: Customer; orders: Order[] }>('/account/me').then(r => { setCustomer(r.customer); setOrders(r.orders) })
      .catch(() => { if (!getCustomerToken()) signOut() })
  }, [signOut])
  useEffect(refresh, [refresh])
  const signIn = (s: Session) => { setCustomerToken(s.token); setCustomer(s.customer); refresh() }
  return <Ctx.Provider value={{ customer, orders, signIn, signOut, refresh }}>{children}</Ctx.Provider>
}
