/** What the office sets for the online shop: delivery fees, vouchers, banners and reviews. */
import api from './api'

export interface DeliveryRate { district: string; fee: number; minDays: number | null; maxDays: number | null }
export interface VoucherInput {
  code: string
  discountType: 'PERCENTAGE' | 'FIXED'
  discountValue: number
  minOrder: number | null
  maxUses: number | null
  startsAt: string | null
  endsAt: string | null
  active: boolean
}
export interface Voucher extends VoucherInput { id: string; uses: number }
export interface BannerInput {
  title: string
  link: string | null
  sortOrder: number
  active: boolean
  startsAt: string | null
  endsAt: string | null
  /** Set only when the banner opens hand-picked products. */
  productIds: string[]
}
export interface BannerProduct { id: string; name: string; itemCode: string }
export interface Banner extends Omit<BannerInput, 'productIds'> { id: string; imageUrl: string | null; products: BannerProduct[] }
export interface ShopReview {
  id: string
  productName: string
  itemCode: string
  customerName: string | null
  customerPhone: string
  rating: number
  comment: string | null
  hidden: boolean
  createdAt: string
}

const data = <T>(res: { data: { data: T } }) => res.data.data

export const shopSettingsService = {
  rates: async () => data<DeliveryRate[]>(await api.get('/checkout/delivery-rates')),
  saveRate: async ({ district, ...rate }: DeliveryRate) =>
    data<DeliveryRate>(await api.put(`/checkout/delivery-rates/${encodeURIComponent(district)}`, rate)),

  vouchers: async () => data<Voucher[]>(await api.get('/checkout/vouchers')),
  saveVoucher: async (voucher: VoucherInput, id?: string) =>
    data<Voucher>(id ? await api.put(`/checkout/vouchers/${id}`, voucher) : await api.post('/checkout/vouchers', voucher)),

  banners: async () => data<Banner[]>(await api.get('/shop-admin/banners')),
  saveBanner: async (banner: BannerInput, id?: string) =>
    data<Banner>(id ? await api.put(`/shop-admin/banners/${id}`, banner) : await api.post('/shop-admin/banners', banner)),
  bannerImage: async (id: string, image: File) => {
    const form = new FormData()
    form.append('image', image)
    return data<Banner>(await api.post(`/shop-admin/banners/${id}/image`, form))
  },
  removeBanner: async (id: string) => { await api.delete(`/shop-admin/banners/${id}`) },

  reviews: async (page: number) =>
    data<{ content: ShopReview[]; totalPages: number }>(await api.get('/shop-admin/reviews', { params: { page, size: 20 } })),
  hideReview: async (id: string, hidden: boolean) => {
    await api.put(`/shop-admin/reviews/${id}/hidden`, null, { params: { value: hidden } })
  },
}

/** The server's words for what went wrong, or ours. */
export const problemOf = (err: unknown, fallback: string) =>
  (err as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
