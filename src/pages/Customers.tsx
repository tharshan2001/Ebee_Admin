import { saveCustomerTerms } from '@/services/customerTerms'
import { pricingService, type PriceGroup } from '@/services/pricingService'
import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { customerService, type CustomerResponse, type CustomerRequest, type CustomerUpdateRequest } from '../services/customerService';
import { orderService, type OrderResponse, type OrderStatus } from '../services/orderService';
import { Button } from '@/components/ui/button';
import { KpiStrip } from '@/components/ui/kpi-strip';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { SkeletonStat, SkeletonTable } from '@/components/ui/skeleton';
import { Check, Pencil } from 'lucide-react'
import { ImportButton } from '@/components/import/ImportButton'
import { SearchIcon, PlusIcon, ChevronLeftIcon, ChevronRightIcon, UsersIcon, PhoneIcon, MailIcon, ExternalLinkIcon, XIcon, UserIcon, MapPinIcon, ShoppingCartIcon, UserCheckIcon, UserXIcon, ShoppingBagIcon, WalletIcon } from '@animateicons/react/lucide';
import { useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'
import { useTourStep } from '@/hooks/useTourStep'

const STATUS_VARIANTS: Record<OrderStatus, "success" | "warning" | "error" | "info" | "neutral"> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'error',
  RETURNED: 'neutral',
  RETURN_EXCHANGE: 'warning',
  FAILED: 'error',
};

const ITEMS_PER_PAGE = 10;

const DISTRICTS = [
  { value: 'Jaffna', label: 'Jaffna (JF)' },
  { value: 'Kilinochchi', label: 'Kilinochchi (KN)' },
  { value: 'Mannar', label: 'Mannar (MN)' },
  { value: 'Mullaitivu', label: 'Mullaitivu (ML)' },
  { value: 'Vavuniya', label: 'Vavuniya (VN)' },
  { value: 'Trincomalee', label: 'Trincomalee (TM)' },
  { value: 'Batticaloa', label: 'Batticaloa (BC)' },
  { value: 'Ampara', label: 'Ampara (AP)' },
]

export default function Customers() {
  useTourStep('/customers')
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const search = searchParams.get('search') || ''
  const currentPage = parseInt(searchParams.get('page') || '1', 10)
  const mode = searchParams.get('mode')
  const customerId = searchParams.get('customerId')

  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [creditLimit, setCreditLimit] = useState('');
  const [priceGroupId, setPriceGroupId] = useState('');
  const [priceGroups, setPriceGroups] = useState<PriceGroup[]>([]);
  useEffect(() => {
    pricingService.listGroups().then(groups => setPriceGroups(groups.filter(g => g.active))).catch(() => {});
  }, []);

  const [formData, setFormData] = useState<CustomerRequest>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    phoneNumber2: '',
    email: '',
    address: { street: '', addressLine2: '', city: '', district: '', postalCode: '', country: '' },
  });

  const [customerOrders, setCustomerOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const ORDERS_PER_PAGE = 5;
  const [phone2Enabled, setPhone2Enabled] = useState(false);
  const [originalEmail, setOriginalEmail] = useState<string | null>(null);

  const updateSearchParams = useCallback((updates: Record<string, string | undefined>) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      for (const [key, value] of Object.entries(updates)) {
        if (value === undefined || value === '') {
          next.delete(key)
        } else {
          next.set(key, value)
        }
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  const buildListParams = () => {
    const p = new URLSearchParams()
    if (search) p.set('search', search)
    if (currentPage > 1) p.set('page', String(currentPage))
    return p.toString()
  }

  const closeModal = () => { navigate(`/customers?${buildListParams()}`) }

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const data = await customerService.getAllCustomers();
      setCustomers(data);
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomerOrders = async (id: string) => {
    try {
      setOrdersLoading(true);
      setOrdersPage(1);
      const data = await orderService.getOrdersByCustomerId(id);
      setCustomerOrders(data);
    } catch (err) {
      console.error('Failed to load customer orders:', err);
      setCustomerOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const data = await customerService.getAllCustomers();
        if (!cancelled) setCustomers(data);
      } catch (err) {
        if (!cancelled) console.error('Failed to load customers:', err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!customerId || !mode || mode === 'create') return;
    let cancelled = false;
    customerService.getCustomerById(customerId).then(customer => {
      if (cancelled) return;
      setSelectedCustomer(customer)
      if (mode === 'view') fetchCustomerOrders(customer.id)
      if (mode === 'edit') {
        setFormData({
          firstName: customer.firstName,
          lastName: customer.lastName,
          phoneNumber: customer.phoneNumber,
          phoneNumber2: customer.phoneNumber2 || '',
          email: customer.email || '',
          bookNo: customer.bookNo || '',
          vatNumber: customer.vatNumber || '',
          address: customer.address ? { ...customer.address, street: customer.address.street ?? '', addressLine2: customer.address.addressLine2 ?? '', city: customer.address.city ?? '', district: customer.address.district ?? '', postalCode: customer.address.postalCode ?? '', country: customer.address.country ?? '' } : { street: '', addressLine2: '', city: '', district: '', postalCode: '', country: '' },
        })
        setPhone2Enabled(!!customer.phoneNumber2)
        setOriginalEmail(customer.email)
        setCreditLimit(String(customer.creditLimit ?? ''))
        setPriceGroupId(customer.priceGroupId ?? '')
      }
    }).catch(() => {
      if (cancelled) return;
      setSelectedCustomer(null)
      toast.error("Couldn't find customer")
    })
    return () => { cancelled = true; };
  }, [customerId, mode])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.phoneNumber.trim()) return;
    if (!/^0\d{9}$/.test(formData.phoneNumber.trim())) {
      toast.error('Phone must be 10 digits');
      return;
    }
    // Unticked means no second number; "" removes one saved earlier.
    const phone2 = phone2Enabled ? formData.phoneNumber2?.trim() || '' : '';
    if (phone2Enabled && !/^0\d{9}$/.test(phone2)) {
      toast.error('Phone 2 must be 10 digits');
      return;
    }
    if (formData.email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      toast.error('Invalid email format');
      return;
    }
    if (!formData.address?.district?.trim()) {
      toast.error('District is required');
      return;
    }

    const limit = creditLimit.trim() ? Number(creditLimit) : undefined;
    if (limit !== undefined && !(limit >= 0)) {
      toast.error('Credit limit must be 0 or more');
      return;
    }

    try {
      setSubmitting(true);
      if (mode === 'edit' && selectedCustomer) {
        const currentEmail = formData.email?.trim() || '';
        const wasEmailModified = currentEmail !== (originalEmail || '');
        const updateData: CustomerUpdateRequest = {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phoneNumber: formData.phoneNumber.trim(),
          phoneNumber2: phone2,
          email: wasEmailModified ? currentEmail : undefined,
          clearEmail: wasEmailModified && currentEmail === '' ? true : undefined,
          bookNo: formData.bookNo?.trim() || '',
          vatNumber: formData.vatNumber?.trim() || '',
          address: {
            street: formData.address?.street?.trim() || '',
            addressLine2: formData.address?.addressLine2?.trim() || undefined,
            city: formData.address?.city?.trim() || '',
            district: formData.address?.district?.trim() || '',
            postalCode: formData.address?.postalCode?.trim() || '',
            country: formData.address?.country?.trim() || undefined,
          },
        };
        const updated = await customerService.updateCustomer(selectedCustomer.id, updateData);
        const failed = await saveCustomerTerms(updated.id, {
          creditLimit: limit !== undefined && limit !== selectedCustomer.creditLimit ? limit : undefined,
          priceGroupId: priceGroupId !== (selectedCustomer.priceGroupId ?? '') ? priceGroupId || null : undefined,
        });
        if (failed) toast.error(failed);
        else toast.success(`${updated.firstName} ${updated.lastName} updated`);
      } else {
        const created = await customerService.createCustomer({
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phoneNumber: formData.phoneNumber.trim(),
          phoneNumber2: phone2,
          email: formData.email?.trim() || undefined,
          bookNo: formData.bookNo?.trim() || undefined,
          vatNumber: formData.vatNumber?.trim() || undefined,
          address: {
            street: formData.address?.street?.trim() || '',
            addressLine2: formData.address?.addressLine2?.trim() || undefined,
            city: formData.address?.city?.trim() || '',
            district: formData.address?.district?.trim() || '',
            postalCode: formData.address?.postalCode?.trim() || '',
            country: formData.address?.country?.trim() || undefined,
          },
        });
        const failed = await saveCustomerTerms(created.id, { creditLimit: limit || undefined, priceGroupId: priceGroupId || undefined });
        if (failed) toast.error(`Customer created. ${failed}`);
        else toast.success('Customer created');
      }
      closeModal();
      fetchCustomers();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } }
      toast.error(axiosErr.response?.data?.message || 'Failed to save customer');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCustomers = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.firstName.toLowerCase().includes(q) ||
      c.lastName.toLowerCase().includes(q) ||
      c.phoneNumber.includes(q) ||
      (c.phoneNumber2?.includes(q) ?? false) ||
      c.customerCode.toLowerCase().includes(q) ||
      (c.email?.toLowerCase().includes(q) ?? false)
    );
  });

  const totalPages = Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const totalWithOrders = customers.filter(c => c.totalOrders > 0).length;
  const totalNoOrders = customers.filter(c => c.totalOrders === 0).length;

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('...');
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      for (let i = start; i <= end; i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push('...');
      pages.push(totalPages);
    }
    return pages;
  };

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <SkeletonStat /><SkeletonStat /><SkeletonStat />
      </div>
      <SkeletonTable rows={8} />
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div data-tour="customers-search" className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by name, phone, code, or email..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => updateSearchParams({ search: e.target.value, page: '1' }) }
              data-testid="customer-search-input"
            />
          </div>
          <ImportButton type="customers" className="ml-auto h-9" />
          <Button
            onClick={() => { setPhone2Enabled(false); setCreditLimit(''); setPriceGroupId(''); setFormData({ firstName: '', lastName: '', phoneNumber: '', phoneNumber2: '', email: '', bookNo: '', vatNumber: '', address: { street: '', addressLine2: '', city: '', district: '', postalCode: '', country: '' } }); navigate(`/customers?mode=create&${buildListParams()}`) }}
            data-testid="add-customer-button"
          >
            <PlusIcon className="h-4 w-4" />
            Add Customer
          </Button>
        </div>

        {/* Stats */}
        <KpiStrip items={[
          { label: 'Total Customers', value: customers.length, icon: UsersIcon, tone: 'info' },
          { label: 'With Orders', value: totalWithOrders, icon: UserCheckIcon, tone: 'success' },
          { label: 'No Orders', value: totalNoOrders, icon: UserXIcon, tone: 'warning' },
        ]} />
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <div className="overflow-hidden rounded-xl border border-border/50">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Customer Name</TableHead>
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Code</TableHead>
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Book No</TableHead>
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Phone</TableHead>
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Email</TableHead>
                <TableHead className="px-6 bg-transparent text-xs font-medium uppercase tracking-wider text-muted-foreground">Orders</TableHead>
                <TableHead className="px-6 bg-transparent" />
              </TableRow>
            </TableHeader>
            <TableBody className="[&_tr:last-child]:border-0">
              {paginatedCustomers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="px-6 py-8 text-center">
                    <EmptyState icon={UsersIcon} title="No customers found" size="sm" className="py-0" />
                  </TableCell>
                </TableRow>
              ) : (
                paginatedCustomers.map((customer) => (
                  <TableRow key={customer.id} className="group">
                    <TableCell className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-brand-green/20 text-brand-green-deep text-xs font-medium">
                            {customer.firstName?.[0] || customer.lastName?.[0] || '?'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm">{customer.firstName} {customer.lastName}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <span className="font-mono text-xs text-muted-foreground">{customer.customerCode}</span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <span className="font-mono text-xs text-muted-foreground">{customer.bookNo ?? '—'}</span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 text-sm">
                        <PhoneIcon className="w-3 h-3 text-muted-foreground" />
                        {customer.phoneNumber}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {customer.email ? (
                        <span className="inline-flex items-center gap-1 text-sm">
                          <MailIcon className="w-3 h-3 text-muted-foreground" />
                          {customer.email}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 tabular-nums text-sm">
                      {customer.totalOrders}
                    </TableCell>
                    <TableCell className="px-6 py-4" data-tour="customers-actions">
                      <Button variant="ghost" size="icon" className="size-7" onClick={() => navigate(`/customers/${customer.id}`)}>
                        <ExternalLinkIcon className="size-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Pagination */}
      {filteredCustomers.length > 0 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, filteredCustomers.length)} of {filteredCustomers.length} customers
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={currentPage === 1}
              onClick={() => updateSearchParams({ page: String(Math.max(1, currentPage - 1)) })}
            >
              <ChevronLeftIcon className="size-4" /> Previous
            </Button>
            {getPageNumbers().map((page, i) =>
              typeof page === 'string' ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
              ) : (
                <Button
                  key={page}
                  variant={page === currentPage ? 'default' : 'outline'}
                  size="sm"
                  className="min-w-9 h-8 text-xs"
                  onClick={() => updateSearchParams({ page: String(page) })}
                >
                  {page}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-8"
              disabled={currentPage === totalPages}
              onClick={() => updateSearchParams({ page: String(Math.min(totalPages, currentPage + 1)) })}
            >
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* View Customer Dialog */}
      <Dialog open={mode === 'view' && !!selectedCustomer} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-lg font-semibold">{selectedCustomer?.firstName} {selectedCustomer?.lastName}</DialogTitle>
              <p className="text-sm text-muted-foreground mt-0.5">{selectedCustomer?.phoneNumber}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>

          {selectedCustomer && (
            <div className="px-6 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* Contact Information */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Contact Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">First Name:</span>
                    <span className="font-medium text-right">{selectedCustomer.firstName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Name:</span>
                    <span className="font-medium text-right">{selectedCustomer.lastName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="font-medium text-right">{selectedCustomer.phoneNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone 2:</span>
                    <span className="font-medium text-right">{selectedCustomer.phoneNumber2 || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="font-medium text-right">{selectedCustomer.email || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Orders:</span>
                    <span className="font-medium text-right">{selectedCustomer.totalOrders}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Credit Limit:</span>
                    <span className="font-medium text-right tabular-nums">
                      LKR {selectedCustomer.creditLimit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Outstanding Balance:</span>
                    <span className={cn(
                      'font-medium text-right tabular-nums',
                      selectedCustomer.outstandingBalance > 0 ? 'text-destructive' : ''
                    )}>
                      LKR {selectedCustomer.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </section>

              {selectedCustomer.address && (
                <>
                  <Separator />

                  {/* Address */}
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <MapPinIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Address</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Street:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.street || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Address Line 2:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.addressLine2 || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">City:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.city || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">District:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.district || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Postal Code:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.postalCode || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Country:</span>
                        <span className="font-medium text-right">{selectedCustomer.address.country || '—'}</span>
                      </div>
                    </div>
                  </section>
                </>
              )}

              <Separator />

              {/* Orders */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Orders</span>
                </div>
                {ordersLoading ? (
                  <div className="py-4"><SkeletonTable rows={4} /></div>
                ) : customerOrders.length === 0 ? (
                  <EmptyState icon={ShoppingBagIcon} title="No orders yet" size="sm" className="py-2" />
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {customerOrders.slice(0, ordersPage * ORDERS_PER_PAGE).map((order) => (
                          <div key={order.id} className="flex items-center justify-between py-2 px-2 rounded hover:bg-muted/50">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-mono font-medium truncate">{order.orderNumber}</p>
                              <p className="text-sm text-muted-foreground">
                              LKR {order.totalAmount.toLocaleString()}
                              {order.outstandingBalance > 0 && (
                                <span className="text-destructive ml-2">
                                  · Due: LKR {order.outstandingBalance.toLocaleString()}
                                </span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={
                              order.paymentStatus === 'PAID' ? 'success' :
                              order.paymentStatus === 'PARTIALLY_PAID' ? 'warning' :
                              order.paymentStatus === 'UNPAID' ? 'error' : 'neutral'
                            } className="text-xs px-1.5 py-0 font-medium">
                              {order.paymentStatus === 'PARTIALLY_PAID' ? 'Partial' : order.paymentStatus}
                            </Badge>
                            <Badge variant={STATUS_VARIANTS[order.status]} className="text-xs px-1.5 py-0 font-medium">
                              {order.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                    {customerOrders.length > ORDERS_PER_PAGE && (
                      <div className="flex items-center justify-between pt-2">
                        <p className="text-sm text-muted-foreground">
                          Showing {Math.min(ordersPage * ORDERS_PER_PAGE, customerOrders.length)} of {customerOrders.length}
                        </p>
                        <div className="flex gap-1">
                          <Button
                            variant="outline" size="sm" className="h-6 text-xs px-2"
                            disabled={ordersPage === 1}
                            onClick={() => setOrdersPage(p => p - 1)}
                          >
                            <ChevronLeftIcon className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline" size="sm" className="h-6 text-xs px-2"
                            disabled={ordersPage * ORDERS_PER_PAGE >= customerOrders.length}
                            onClick={() => setOrdersPage(p => p + 1)}
                          >
                            <ChevronRightIcon className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>

              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => navigate(`/customers?mode=edit&customerId=${selectedCustomer.id}&${buildListParams()}`)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create/Edit Customer Dialog */}
      <Dialog open={mode === 'create' || mode === 'edit'} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-lg font-semibold">{mode === 'edit' ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-sm text-muted-foreground">First Name *</Label>
                <Input
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  required
                  className="h-8 text-sm"
                  data-testid="customer-first-name"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm text-muted-foreground">Last Name *</Label>
                <Input
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  required
                  className="h-8 text-sm"
                  data-testid="customer-last-name"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="flex h-5 items-center text-sm text-muted-foreground">Phone Number *</Label>
                <Input
                  value={formData.phoneNumber}
                  onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                  placeholder="0712345678"
                  required
                  className="h-8 text-sm"
                  data-testid="customer-phone"
                />
              </div>
              <div className="space-y-1.5">
                <label className="flex h-5 w-fit cursor-pointer select-none items-center gap-2 text-sm font-medium text-muted-foreground">
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={phone2Enabled}
                    onChange={(e) => setPhone2Enabled(e.target.checked)}
                    data-testid="customer-phone-2-toggle"
                  />
                  <span className="flex size-4 items-center justify-center rounded-[5px] border border-border bg-background text-transparent shadow-xs transition-all peer-checked:border-brand-green peer-checked:bg-brand-green peer-checked:text-black peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1">
                    <Check className="size-3" strokeWidth={3.5} />
                  </span>
                  Phone Number 2
                </label>
                <Input
                  value={phone2Enabled ? formData.phoneNumber2 || '' : ''}
                  onChange={(e) => setFormData({ ...formData, phoneNumber2: e.target.value })}
                  placeholder={phone2Enabled ? '0212345678' : 'Tick to add'}
                  disabled={!phone2Enabled}
                  aria-label="Phone Number 2"
                  className="h-8 text-sm"
                  data-testid="customer-phone-2"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm text-muted-foreground">Email (optional)</Label>
              <Input
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="customer@example.com"
                className="h-8 text-sm"
                data-testid="customer-email"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="customer-book-no" className="text-sm text-muted-foreground">Book No</Label>
                <Input id="customer-book-no" value={formData.bookNo || ''} onChange={(e) => setFormData({ ...formData, bookNo: e.target.value })} className="h-8 text-sm" data-testid="customer-book-no" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customer-vat" className="text-sm text-muted-foreground">VAT Number</Label>
                <Input id="customer-vat" value={formData.vatNumber || ''} onChange={(e) => setFormData({ ...formData, vatNumber: e.target.value })} className="h-8 text-sm" data-testid="customer-vat-number" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customer-limit" className="text-sm text-muted-foreground">Credit Limit (LKR)</Label>
                <Input id="customer-limit" type="number" min="0" step="0.01" value={creditLimit} onChange={(e) => setCreditLimit(e.target.value)} placeholder="0" className="h-8 text-sm" data-testid="customer-credit-limit" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="customer-price-group" className="text-sm text-muted-foreground">Price Group</Label>
                <select id="customer-price-group" value={priceGroupId} onChange={(e) => setPriceGroupId(e.target.value)} data-testid="customer-price-group"
                  className="h-8 w-full rounded-md border border-input bg-background px-2 text-sm">
                  <option value="">Normal prices</option>
                  {priceGroups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                  {priceGroupId && !priceGroups.some(g => g.id === priceGroupId) && <option value={priceGroupId}>Current group (inactive)</option>}
                </select>
              </div>
            </div>

            <Separator />

            <div>
              <div className="flex items-center gap-2 mb-3">
                <MapPinIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Address</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">Street</Label>
                  <Input
                    value={formData.address?.street || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, street: e.target.value } })}
                    className="h-8 text-sm"
                    data-testid="customer-street"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">Address Line 2</Label>
                  <Input
                    value={formData.address?.addressLine2 || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, addressLine2: e.target.value } })}
                    className="h-8 text-sm"
                    data-testid="customer-address-line2"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">City</Label>
                  <Input
                    value={formData.address?.city || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, city: e.target.value } })}
                    className="h-8 text-sm"
                    data-testid="customer-city"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">District *</Label>
                  <Select value={formData.address?.district || ''} onValueChange={(value) => setFormData({ ...formData, address: { ...formData.address!, district: value ?? '' } })}>
                    <SelectTrigger className="h-8 text-sm" data-testid="customer-district">
                      <SelectValue placeholder="Select District" />
                    </SelectTrigger>
                    <SelectContent>
                      {DISTRICTS.map(d => (
                        <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">Postal Code</Label>
                  <Input
                    value={formData.address?.postalCode || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, postalCode: e.target.value } })}
                    className="h-8 text-sm"
                    data-testid="customer-postal-code"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm text-muted-foreground">Country</Label>
                  <Input
                    value={formData.address?.country || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, country: e.target.value } })}
                    className="h-8 text-sm"
                    data-testid="customer-country"
                    placeholder="Sri Lanka"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border -mx-6 -mb-4 mt-5 px-6 py-3">
              <Button type="button" variant="ghost" size="sm" onClick={closeModal} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting} data-testid="customer-submit">
                {submitting ? 'Saving...' : mode === 'edit' ? 'Update Customer' : 'Create Customer'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
