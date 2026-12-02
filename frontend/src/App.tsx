import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Shop from './pages/Shop'
import ProductPage from './pages/ProductPage'
import Checkout from './pages/Checkout'
import { OrderSuccess, TrackOrder } from './pages/OrderPages'
import AdminLayout from './admin/AdminLayout'
import { Banners, Categories, Dashboard, HomeSections, Orders, Products, SettingsPage } from './admin/Pages'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order-success/:orderNumber" element={<OrderSuccess />} />
        <Route path="track-order" element={<TrackOrder />} />
        <Route path="*" element={<div className="py-24 text-center text-stone-500">Page not found.</div>} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<Orders />} />
        <Route path="products" element={<Products />} />
        <Route path="categories" element={<Categories />} />
        <Route path="banners" element={<Banners />} />
        <Route path="home-sections" element={<HomeSections />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  )
}
