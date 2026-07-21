import { useState, useEffect } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from '@/lib/toast'
import { FileText, Wallet, Pencil, Clock, MapPin, Phone, Mail, ShoppingBag } from 'lucide-react'
import { ChevronRightIcon, UserIcon } from '@animateicons/react/lucide'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { customerService, type CustomerResponse } from '../services'

function buildTabs() {
  return [
    { key: 'basic', label: 'Metadata', icon: FileText },
    { key: 'financial', label: 'Financial', icon: Wallet },
  ]
}

export default function CustomerDetailPage() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [customer, setCustomer] = useState<CustomerResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchParams, setSearchParams] = useSearchParams()
  const activeTab = searchParams.get('tab') || 'basic'

  useEffect(() => {
    if (!id) return
    setLoading(true)
    customerService.getCustomerById(id)
      .then(setCustomer)
      .catch(() => {
        toast.error("Couldn't load customer")
        navigate('/customers', { replace: true })
      })
      .finally(() => setLoading(false))
  }, [id, navigate])

  const tabs = buildTabs()

  if (loading) {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center gap-3 mb-6 shrink-0">
          <Skeleton className="size-8 rounded-lg" />
          <div><Skeleton className="h-6 w-48" /><Skeleton className="h-3 w-24 mt-1" /></div>
        </div>
        <div className="flex-1 space-y-4"><Skeleton className="h-32 w-full rounded-lg" /><Skeleton className="h-48 w-full rounded-lg" /></div>
      </div>
    )
  }

  if (!customer) return null

  const addr = customer.address

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex items-center gap-1.5 text-sm">
          <button onClick={() => navigate('/customers')} className="text-muted-foreground hover:text-foreground transition-colors">
            <ChevronRightIcon size={14} className="rotate-180" />
          </button>
          <span className="text-foreground">{customer.firstName} {customer.lastName}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" className="h-8 gap-1 rounded-md" onClick={() => navigate(`/customers?mode=edit&customerId=${customer.id}`)}>
            <Pencil size={14} /> Edit
          </Button>
        </div>
      </div>

      <hr className="border-border mb-4" />

      {/* Record header */}
      <div className="flex items-start justify-between shrink-0 mb-4 py-3">
        <div className="flex items-start gap-5">
          <div className="flex size-20 items-center justify-center rounded-xl bg-gradient-to-br from-brand-green to-brand-green-deep text-white shadow-sm overflow-hidden shrink-0">
            <span className="text-lg font-bold">{customer.firstName[0]}{customer.lastName[0]}</span>
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl font-semibold text-foreground tracking-tight">{customer.firstName} {customer.lastName}</h1>
            <p className="text-xs text-muted-foreground font-medium">{customer.phoneNumber}</p>
          </div>
        </div>
        <Badge variant="outline" className={cn('text-[10px] px-2 py-0.5 font-medium', customer.outstandingBalance > 0 ? 'border-destructive/30 text-destructive' : 'border-brand-green/30 text-brand-green-deep')}>
          {customer.outstandingBalance > 0 ? 'Has Dues' : 'Cleared'}
        </Badge>
      </div>

      {/* Tabs */}
      <div className="flex shrink-0 border-t border-b border-border/50 mb-4 bg-card">
        {tabs.map(tab => {
          const isActive = activeTab === tab.key
          const Icon = tab.icon
          return (
            <button
              key={tab.key}
              onClick={() => setSearchParams({ tab: tab.key })}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-2 rounded-lg transition-colors',
                isActive ? 'text-brand-green-deep bg-brand-green/10' : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              )}
            >
              {Icon ? <Icon size={22} /> : <span className="text-sm font-medium">{tab.label}</span>}
            </button>
          )
        })}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 flex flex-col">
        {/* Basic Information */}
        {activeTab === 'basic' && (
          <div className="flex-1 overflow-y-auto pb-4">
            {/* Personal Information */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <UserIcon className="h-3 w-3" /> Personal Information
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Customer Code</dt>
              <dd className="text-sm text-foreground font-medium font-mono tracking-wider">{customer.customerCode}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">First Name</dt>
              <dd className="text-sm text-foreground font-medium">{customer.firstName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Last Name</dt>
              <dd className="text-sm text-foreground font-medium">{customer.lastName}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Phone</dt>
              <dd className="text-sm text-foreground font-medium">
                <a href={`tel:${customer.phoneNumber}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                  <Phone className="h-3 w-3" /> {customer.phoneNumber}
                </a>
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Email</dt>
              <dd className="text-sm text-foreground font-medium">
                {customer.email ? (
                  <a href={`mailto:${customer.email}`} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                    <Mail className="h-3 w-3" /> {customer.email}
                  </a>
                ) : <span className="text-muted-foreground/40 font-normal">—</span>}
              </dd>
            </dl>

            {addr && (
              <>
                <hr className="border-border mx-5" />
                <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
                  <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                    <MapPin className="h-3 w-3" /> Address
                  </dt>
                  <dt className="text-sm font-medium text-muted-foreground self-start pt-0.5">Address</dt>
                  <dd className="text-sm text-foreground font-medium">
                    <p>{[addr.street, addr.addressLine2].filter(Boolean).join(', ')}</p>
                    <p className="text-muted-foreground">{addr.city}{addr.district ? `, ${addr.district}` : ''}{addr.postalCode ? ` ${addr.postalCode}` : ''}{addr.country ? `, ${addr.country}` : ''}</p>
                  </dd>
                </dl>
              </>
            )}

            <hr className="border-border mx-5" />

            {/* Timestamps */}
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-4">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Clock className="h-3 w-3" /> Timestamps
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Created</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(customer.createdAt))}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Updated</dt>
              <dd className="text-sm text-foreground font-medium">{new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(customer.updatedAt))}</dd>
            </dl>
          </div>
        )}

        {/* Financial */}
        {activeTab === 'financial' && (
          <div className="flex-1 overflow-y-auto pb-4">
            <dl className="grid grid-cols-[180px_1fr] gap-x-6 gap-y-4 px-5 py-5">
              <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wider col-span-2 pb-1 flex items-center gap-2">
                <Wallet className="h-3 w-3" /> Financial Overview
              </dt>
              <dt className="text-sm font-medium text-muted-foreground self-center">Total Orders</dt>
              <dd className="text-sm text-foreground font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <ShoppingBag className="h-3 w-3 text-muted-foreground" /> {customer.totalOrders}
                </span>
              </dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Credit Limit</dt>
              <dd className="text-sm text-foreground font-medium tabular-nums">LKR {customer.creditLimit.toLocaleString(undefined, { minimumFractionDigits: 2 })}</dd>
              <dt className="text-sm font-medium text-muted-foreground self-center">Outstanding Balance</dt>
              <dd className={cn('text-sm font-semibold tabular-nums', customer.outstandingBalance > 0 ? 'text-destructive' : 'text-foreground')}>
                LKR {customer.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </dd>
            </dl>
          </div>
        )}
      </div>
    </div>
  )
}
