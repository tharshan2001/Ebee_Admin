import type { NavigateFunction } from 'react-router-dom'
import { UserCheck, ChevronDown, Phone, Mail } from 'lucide-react'
import type { OrderResponse } from '../../services/orderService'
import type { AgentResponse } from '../../services/agentService'

interface OrderAgentTabProps {
  order: OrderResponse
  orderAgent: AgentResponse | null
  navigate: NavigateFunction
}

export default function OrderAgentTab({ order, orderAgent, navigate }: OrderAgentTabProps) {
  if (!order.agentId) {
    return (
      <div className="flex-1 overflow-y-auto pb-4">
        <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
          <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
            <UserCheck className="h-3 w-3" /> AGENT INFO
          </dt>
          <dt className="text-sm font-medium text-muted-foreground self-center">Assigned</dt>
          <dd className="text-sm text-muted-foreground/40 font-normal">This is a direct order — no agent assigned.</dd>
        </dl>
      </div>
    )
  }

  return (
    <div className="flex-1 overflow-y-auto pb-4">
      <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
        <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
          <UserCheck className="h-3 w-3" /> AGENT INFO
          <button
            onClick={() => orderAgent?.id && navigate(`/agents/${orderAgent.id}`)}
            className="ml-auto flex items-center gap-1 text-sm font-medium text-foreground hover:text-primary transition-colors"
          >
            {orderAgent?.fullName || order.agentName}
            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </dt>
        {orderAgent ? (
          <>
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
                  <a href={`tel:${orderAgent.phoneNumber}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                    <Phone className="h-3 w-3" /> {orderAgent.phoneNumber}
                  </a>
                </dd>
              </>
            )}
            {orderAgent.email && (
              <>
                <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
                <dd className="text-sm text-foreground font-medium">
                  <a href={`mailto:${orderAgent.email}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                    <Mail className="h-3 w-3" /> {orderAgent.email}
                  </a>
                </dd>
              </>
            )}
          </>
        ) : (
          <>
            <dt className="text-sm font-medium text-muted-foreground self-center">Name</dt>
            <dd className="text-sm text-foreground font-medium">{order.agentName || <span className="text-muted-foreground/40 font-normal">Loading...</span>}</dd>
          </>
        )}
      </dl>
    </div>
  )
}
