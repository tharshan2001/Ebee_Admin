import { Navigate, useSearchParams } from 'react-router-dom'

/** The shop used to be one page with tabs. Old links, like /online-shop?tab=banners, land on the matching page. */
const PAGES: Record<string, string> = {
  vouchers: '/online-shop/vouchers',
  banners: '/online-shop/banners',
  reviews: '/online-shop/reviews',
}

export default function OnlineShop() {
  const [params] = useSearchParams()
  return <Navigate to={PAGES[params.get('tab') ?? ''] ?? '/online-shop/delivery-fees'} replace />
}
