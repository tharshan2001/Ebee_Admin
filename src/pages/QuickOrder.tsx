import { useNavigate } from 'react-router-dom'
import { useTourStep } from '@/hooks/useTourStep'
import OrderForm from '@/components/order/OrderForm'

export default function QuickOrder() {
  useTourStep('/orders/quick')
  const navigate = useNavigate()

  return (
    <div className="h-full flex flex-col">
      <OrderForm mode="page" onBack={() => navigate(-1)} />
    </div>
  )
}
