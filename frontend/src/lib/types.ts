export interface Settings {
  storeName: string; tagline?: string; logoUrl?: string; announcementText?: string; hotline?: string; whatsAppNumber?: string
  footerAbout?: string; address?: string; currencySymbol: string
  bkashEnabled: boolean; bkashNumber?: string; bkashAccountType: string; codEnabled: boolean
  deliveryInsideDhaka: number; deliveryOutsideDhaka: number; freeDeliveryAbove: number; lowStockThreshold: number
  contactText?: string; returnPolicy?: string; refundPolicy?: string; privacyPolicy?: string
}
export interface Category { id: number; name: string; slug: string; icon?: string; imageUrl?: string; sortOrder: number; isActive: boolean; showInNav: boolean }
export interface Variant { id: number; label: string; price: number; discountPrice?: number | null; effectivePrice: number; stock: number; inStock: boolean }
export interface Product {
  id: number; name: string; slug: string; description?: string; origin?: string; imageUrl?: string
  categoryName: string; categorySlug: string; isFeatured: boolean; variants: Variant[]
}
export interface Banner { id: number; title: string; subtitle?: string; imageUrl?: string; buttonText?: string; linkUrl?: string; bgColor?: string; sortOrder: number; isActive: boolean }
export interface HomeSection { id: number; title: string; categorySlug?: string | null; products: Product[] }
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'
export type PaymentStatus = 'Unpaid' | 'VerificationPending' | 'Paid' | 'Rejected'
export interface Order {
  id: number; orderNumber: string; customerName: string; phone: string; deliveryArea: 'InsideDhaka' | 'OutsideDhaka'
  address: string; note?: string; subtotal: number; deliveryCharge: number; totalAmount: number
  orderStatus: OrderStatus; paymentStatus: PaymentStatus; paymentMethod: string; createdAt: string
  senderBkashNumber?: string; transactionId?: string
  items: { productName: string; variantLabel: string; unitPrice: number; quantity: number }[]
}

// admin-side shapes
export interface AdminVariant { id: number; label: string; price: number; discountPrice?: number | null; stockQuantity: number; isInStock: boolean; sortOrder: number }
export interface AdminProduct {
  id: number; name: string; slug: string; description?: string; origin?: string; imageUrl?: string
  categoryId: number; category?: Category; isFeatured: boolean; isActive: boolean; variants: AdminVariant[]
}
export interface AdminHomeSection { id: number; title: string; type: 'Featured' | 'Latest' | 'Category'; categoryId?: number | null; itemCount: number; sortOrder: number; isActive: boolean }
