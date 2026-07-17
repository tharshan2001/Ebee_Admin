import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import OrderForm from '@/components/order/OrderForm'

export default function CreateOrderPage() {
  const navigate = useNavigate()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <OrderForm
      mode="page"
      variant="pos"
      onBack={() => navigate('/orders')}
    />
  )
}
