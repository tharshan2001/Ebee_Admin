import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { OrderResponse } from '@/services/orderService'
import type { CustomerResponse } from '@/services/customerService'
import type { AgentResponse } from '@/services/agentService'
import type { DriverResponse } from '@/services/driverService'
import { formatDate, formatDateTime } from './format'

const linkClass = 'font-medium text-emerald-700 hover:underline'

const AVAILABILITY: Record<string, string> = {
  AVAILABLE: 'Available', ON_TRIP: 'On a trip', OFFLINE: 'Offline', SUSPENDED: 'Suspended',
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5 py-3 border-t border-border first:border-0 first:pt-0 last:pb-0">
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {children}
    </div>
  )
}

interface Props {
  order: OrderResponse
  customer: CustomerResponse | null
  agent: AgentResponse | null
  driver: DriverResponse | null
}

export default function OrderPeopleCard({ order, customer, agent, driver }: Props) {
  const phone = order.customerPhone || customer?.phoneNumber
  const address = customer?.address
  const street = [address?.street, address?.addressLine2].filter(Boolean).join(', ')
  const town = [address?.city, [address?.district, address?.postalCode].filter(Boolean).join(' '), address?.country].filter(Boolean).join(', ')
  const driverName = driver ? `${driver.firstName} ${driver.lastName}` : order.deliveryAssignedToName
  const proof = [
    { label: 'View photo', url: order.deliveryPhotoUrl },
    { label: 'View signature', url: order.deliverySignatureUrl },
  ].filter(p => p.url)

  return (
    <section className="rounded-xl border border-border bg-card p-4 text-sm break-words">
      <Section title="Customer">
        {customer ? <Link to={`/customers/${customer.id}`} className={linkClass}>{order.customerName}</Link> : <p>{order.customerName || '—'}</p>}
        {phone && <p><a href={`tel:${phone}`} className="hover:underline">{phone}</a></p>}
        {customer?.email && <p><a href={`mailto:${customer.email}`} className="hover:underline">{customer.email}</a></p>}
        {street && <p className="text-muted-foreground">{street}</p>}
        {town && <p className="text-muted-foreground">{town}</p>}
        {order.notes && (
          <div className="!mt-2 rounded-lg bg-amber-500/10 px-3 py-2" data-testid="order-note">
            <span className="font-semibold">Note: </span>
            <span className="whitespace-pre-wrap">{order.notes}</span>
          </div>
        )}
      </Section>

      <Section title="Delivery">
        {driverName ? <p>{driverName}</p> : <p className="text-muted-foreground">No driver assigned yet</p>}
        {driver && (
          <p className="text-xs text-muted-foreground">
            <a href={`tel:${driver.userPhone}`} className="hover:underline">{driver.userPhone}</a>
            {` · licence ${driver.licenseNumber} · ${AVAILABILITY[driver.availability] ?? driver.availability}`}
          </p>
        )}
        {driver?.userEmail && <p className="text-xs"><a href={`mailto:${driver.userEmail}`} className="text-muted-foreground hover:underline">{driver.userEmail}</a></p>}
        {order.deliveryScheduledDate && <p>Scheduled {formatDate(order.deliveryScheduledDate)}</p>}
        {!!order.failedDeliveryAttempts && <p className="font-medium text-destructive">Failed attempts: {order.failedDeliveryAttempts}</p>}
        {order.deliveryNotes && <p className="text-muted-foreground">{order.deliveryNotes}</p>}
        {order.deliveredAt && <p>Delivered {formatDateTime(order.deliveredAt)}</p>}
        {proof.length > 0 && (
          <p className="flex gap-3">
            {proof.map(p => <a key={p.label} href={p.url!} target="_blank" rel="noopener noreferrer" className={linkClass}>{p.label}</a>)}
          </p>
        )}
        {order.driverNotes && <p className="text-muted-foreground">Driver: {order.driverNotes}</p>}
      </Section>

      <Section title="Agent">
        {!order.agentId ? (
          <p className="text-muted-foreground">Direct order, no agent</p>
        ) : (
          <>
            {agent ? <Link to={`/agents/${agent.id}`} className={linkClass}>{agent.fullName}</Link> : <p>{order.agentName}</p>}
            {agent && (
              <>
                <p className="text-xs text-muted-foreground">
                  {[agent.agentCode, `${agent.effectiveCommissionRate ?? agent.commissionRate}% commission`, agent.district].filter(Boolean).join(' · ')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {agent.phoneNumber && <a href={`tel:${agent.phoneNumber}`} className="hover:underline">{agent.phoneNumber}</a>}
                  {agent.phoneNumber && agent.email && ' · '}
                  {agent.email && <a href={`mailto:${agent.email}`} className="hover:underline">{agent.email}</a>}
                </p>
              </>
            )}
          </>
        )}
      </Section>
    </section>
  )
}
