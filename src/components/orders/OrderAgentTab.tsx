import type { NavigateFunction } from 'react-router-dom'
import { UserCheck } from 'lucide-react'
import type { OrderResponse, AgentResponse } from '../../services/orderService'

interface OrderAgentTabProps {
  order: OrderResponse
  orderAgent: AgentResponse | null
  navigate: NavigateFunction
}

export default function OrderAgentTab({ order, orderAgent, navigate }: OrderAgentTabProps) {
  if (!order.agentId) {
    return (
      <div className="py-5">
        <div className="flex flex-col items-center justify-center py-12 text-center" role="status">
          <UserCheck className="h-8 w-8 text-muted-foreground/40 mb-2" />
          <p className="text-sm text-muted-foreground">This is a direct order — no agent assigned.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="py-5">
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4">
        <dt className="col-span-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider pb-1">
          Agent
        </dt>
        {orderAgent ? (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
            <dd className="text-sm text-foreground font-medium">
              <button onClick={() => navigate(`/agents/${orderAgent.id}`)} className="hover:text-primary transition-colors">
                {orderAgent.fullName}
              </button>
            </dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Code</dt>
            <dd className="text-sm text-foreground font-medium">{orderAgent.agentCode}</dd>
            <dt className="text-sm font-medium text-muted-foreground self-center">Commission</dt>
            <dd className="text-sm text-foreground font-medium">{orderAgent.effectiveCommissionRate ?? orderAgent.commissionRate}%</dd>
            {orderAgent.district && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">District</dt>
                <dd className="text-sm text-foreground font-medium">{orderAgent.district}</dd>
              </>
            )}
            {orderAgent.phoneNumber && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
                <dd className="text-sm text-foreground font-medium">
                  <a href={`tel:${orderAgent.phoneNumber}`} className="hover:text-primary transition-colors">
                    {orderAgent.phoneNumber}
                  </a>
                </dd>
              </>
            )}
            {orderAgent.email && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
                <dd className="text-sm text-foreground font-medium">
                  <a href={`mailto:${orderAgent.email}`} className="hover:text-primary transition-colors">
                    {orderAgent.email}
                  </a>
                </dd>
              </>
            )}
          </>
        ) : (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
            <dd className="text-sm text-foreground font-medium">{order.agentName || 'Loading...'}</dd>
          </>
        )}
      </dl>
    </div>
  )
}
