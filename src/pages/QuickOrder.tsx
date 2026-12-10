import { useNavigate } from 'react-router-dom'
import { useTourStep } from '@/hooks/useTourStep'
import OrderForm from '@/components/order/OrderForm'
import { useAuthStore } from '@/stores/authStore'

export default function QuickOrder() {
  useTourStep('/orders/quick')
  const navigate = useNavigate()
  const role = useAuthStore(s => s.user?.role)

  return (
    <div className="h-full flex flex-col">
      <OrderForm mode="page" onBack={() => navigate(-1)} showDiscounts={role === 'ADMIN' || role === 'SUPER_ADMIN'} />
    </div>
  )
}
