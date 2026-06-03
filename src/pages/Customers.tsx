import { useState, useEffect, useMemo } from 'react';
import { toast } from 'sonner';
import { customerService, type CustomerResponse, type CustomerRequest, type CustomerUpdateRequest } from '../services/customerService';
import { orderService, type OrderResponse, type OrderStatus } from '../services/orderService';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Search, Plus, ChevronLeft, ChevronRight, Users, Phone, Mail, ExternalLink, X, User, MapPin, Pencil, ShoppingCart } from 'lucide-react';

const STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  CONFIRMED: 'bg-blue-100 text-blue-800',
  PROCESSING: 'bg-purple-100 text-purple-800',
  SHIPPED: 'bg-indigo-100 text-indigo-800',
  DELIVERED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-red-100 text-red-800',
  RETURNED: 'bg-gray-100 text-gray-800',
};

const ITEMS_PER_PAGE = 10;

export default function Customers() {
  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerResponse | null>(null);
  const [viewingCustomer, setViewingCustomer] = useState<CustomerResponse | null>(null);
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState<CustomerRequest>({
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: '',
    address: { street: '', city: '', district: '', postalCode: '' },
  });

  const [customerOrders, setCustomerOrders] = useState<OrderResponse[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersPage, setOrdersPage] = useState(1);
  const ORDERS_PER_PAGE = 5;

  useEffect(() => {
    fetchCustomers();
  }, []);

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

  const openCreateModal = () => {
    setEditingCustomer(null);
    setFormData({ firstName: '', lastName: '', phoneNumber: '', email: '', address: { street: '', city: '', district: '', postalCode: '' } });
    setShowModal(true);
  };

  const openEditModal = (customer: CustomerResponse) => {
    setEditingCustomer(customer);
    setFormData({
      firstName: customer.firstName,
      lastName: customer.lastName,
      phoneNumber: customer.phoneNumber,
      email: customer.email || '',
      address: customer.address ? { ...customer.address } : { street: '', city: '', district: '', postalCode: '' },
    });
    setViewingCustomer(null);
    setShowModal(true);
  };

  const fetchCustomerOrders = async (customerId: string) => {
    try {
      setOrdersLoading(true);
      setOrdersPage(1);
      const data = await orderService.getOrdersByCustomerId(customerId);
      setCustomerOrders(data);
    } catch (err) {
      console.error('Failed to load customer orders:', err);
      setCustomerOrders([]);
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleViewCustomer = (customer: CustomerResponse) => {
    setViewingCustomer(customer);
    fetchCustomerOrders(customer.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.phoneNumber.trim()) return;

    try {
      setSubmitting(true);
      if (editingCustomer) {
        const updateData: CustomerUpdateRequest = {
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email?.trim() || undefined,
          address: {
            street: formData.address?.street?.trim() || undefined,
            city: formData.address?.city?.trim() || undefined,
            district: formData.address?.district?.trim() || undefined,
            postalCode: formData.address?.postalCode?.trim() || undefined,
          },
        };
        const updated = await customerService.updateCustomer(editingCustomer.id, updateData);
        setCustomers(prev => prev.map(c => c.id === updated.id ? updated : c));
        toast.success(`${updated.firstName} ${updated.lastName} updated`);
      } else {
        await customerService.createCustomer({
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email?.trim() || undefined,
          address: {
            street: formData.address?.street?.trim() || undefined,
            city: formData.address?.city?.trim() || undefined,
            district: formData.address?.district?.trim() || undefined,
            postalCode: formData.address?.postalCode?.trim() || undefined,
          },
        });
        toast.success('Customer created');
      }
      setShowModal(false);
      fetchCustomers();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to save customer', { style: { width: '420px' } });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.toLowerCase();
    return customers.filter(
      c =>
        c.firstName.toLowerCase().includes(q) ||
        c.lastName.toLowerCase().includes(q) ||
        c.phoneNumber.includes(q) ||
        (c.email?.toLowerCase().includes(q) ?? false)
    );
  }, [customers, search]);

  const totalPages = Math.ceil(filteredCustomers.length / ITEMS_PER_PAGE);
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  if (loading) return <div className="flex justify-center p-8 text-muted-foreground">Loading customers...</div>;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="shrink-0 pb-4 space-y-4 bg-background">
        <div className="flex items-center justify-between">
          <Button onClick={openCreateModal} className="ml-auto" size="sm">
            <Plus /> Add Customer
          </Button>
        </div>

        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, phone, or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1); }}
              className="pl-10"
            />
          </div>
        </div>

        <div className="flex gap-2">
          <Card>
            <CardContent className="p-3 flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Total Customers</p>
                <p className="text-lg font-bold">{customers.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0">
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCustomers.length === 0 ? (
                  <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      No customers found
                    </TableCell>
                  </TableRow>
                ) : paginatedCustomers.map((customer) => (
                  <TableRow key={customer.id} className="group hover:bg-muted/50">
                    <TableCell className="font-medium text-foreground">
                      {customer.firstName} {customer.lastName}
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Phone className="w-3 h-3" />
                        {customer.phoneNumber}
                      </span>
                    </TableCell>
                    <TableCell>
                      {customer.email ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <Mail className="w-3 h-3" />
                          {customer.email}
                        </span>
                      ) : (
                        <span className="text-muted-foreground/50">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <button onClick={() => handleViewCustomer(customer)} className="text-primary hover:text-primary/80">
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {!loading && totalPages > 1 && (
        <div className="shrink-0 bg-background pt-3 pb-1 flex items-center justify-between text-sm text-muted-foreground">
          <p>
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;
            {Math.min(currentPage * ITEMS_PER_PAGE, filteredCustomers.length)} of {filteredCustomers.length}
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline" size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="size-4" /> Previous
            </Button>
            {(() => {
              const pages: (number | string)[] = [];
              if (totalPages <= 5) {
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
              return pages.map((page, i) =>
                typeof page === 'string' ? (
                  <span key={`e${i}`} className="px-1">...</span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? 'default' : 'outline'}
                    size="sm" className="min-w-9"
                    onClick={() => setCurrentPage(page)}
                  >
                    {page}
                  </Button>
                )
              );
            })()}
            <Button
              variant="outline" size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* View Customer Dialog */}
      <Dialog open={!!viewingCustomer} onOpenChange={(open) => { if (!open) setViewingCustomer(null); }}>
        <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">{viewingCustomer?.firstName} {viewingCustomer?.lastName}</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">{viewingCustomer?.phoneNumber}</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setViewingCustomer(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {viewingCustomer && (
            <div className="px-6 py-4 space-y-3 max-h-[65vh] overflow-y-auto">
              {/* Contact Information */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Contact Information</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Full Name</p>
                    <p className="text-sm font-medium">{viewingCustomer.firstName} {viewingCustomer.lastName}</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Phone</p>
                    <p className="text-sm font-medium tabular-nums">{viewingCustomer.phoneNumber}</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Email</p>
                    <p className="text-sm font-medium truncate">{viewingCustomer.email || '—'}</p>
                  </div>
                  <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                    <p className="text-[10px] text-muted-foreground mb-0.5">Orders</p>
                    <p className="text-sm font-medium">{viewingCustomer.totalOrders}</p>
                  </div>
                </div>
              </section>

              {viewingCustomer.address && (
                <>
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Address</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                        <p className="text-[10px] text-muted-foreground mb-0.5">Street</p>
                        <p className="text-sm font-medium">{viewingCustomer.address.street || '—'}</p>
                      </div>
                      <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                        <p className="text-[10px] text-muted-foreground mb-0.5">City</p>
                        <p className="text-sm font-medium">{viewingCustomer.address.city || '—'}</p>
                      </div>
                      <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                        <p className="text-[10px] text-muted-foreground mb-0.5">District</p>
                        <p className="text-sm font-medium">{viewingCustomer.address.district || '—'}</p>
                      </div>
                      <div className="bg-muted/30 rounded-lg px-3 py-2.5">
                        <p className="text-[10px] text-muted-foreground mb-0.5">Postal Code</p>
                        <p className="text-sm font-medium">{viewingCustomer.address.postalCode || '—'}</p>
                      </div>
                    </div>
                  </section>
                </>
              )}

              <Separator />
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <ShoppingCart className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Orders</span>
                </div>
                {ordersLoading ? (
                  <p className="text-xs text-muted-foreground py-2">Loading orders...</p>
                ) : customerOrders.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">No orders yet</p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      {customerOrders.slice(0, ordersPage * ORDERS_PER_PAGE).map((order) => (
                        <div key={order.id} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-muted/50">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-mono font-medium truncate">{order.orderNumber}</p>
                            <p className="text-[11px] text-muted-foreground">LKR {order.totalAmount.toLocaleString()}</p>
                          </div>
                          <Badge className={`${STATUS_COLORS[order.status]} text-[10px] px-1.5 py-0 font-medium`}>
                            {order.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                    {customerOrders.length > ORDERS_PER_PAGE && (
                      <div className="flex items-center justify-between pt-2">
                        <p className="text-[11px] text-muted-foreground">
                          Showing {Math.min(ordersPage * ORDERS_PER_PAGE, customerOrders.length)} of {customerOrders.length}
                        </p>
                        <div className="flex gap-1">
                          <Button
                            variant="outline" size="sm" className="h-6 text-[11px] px-2"
                            disabled={ordersPage === 1}
                            onClick={() => setOrdersPage(p => p - 1)}
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline" size="sm" className="h-6 text-[11px] px-2"
                            disabled={ordersPage * ORDERS_PER_PAGE >= customerOrders.length}
                            onClick={() => setOrdersPage(p => p + 1)}
                          >
                            <ChevronRight className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>

              <div className="flex gap-2 pt-1">
                <Button size="sm" variant="outline" onClick={() => openEditModal(viewingCustomer)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create/Edit Customer Dialog */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <DialogTitle className="text-base">{editingCustomer ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setShowModal(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">First Name *</Label>
                <Input
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  required
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Last Name *</Label>
                <Input
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  required
                  className="h-8 text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Phone Number *</Label>
              <Input
                value={formData.phoneNumber}
                onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                placeholder="+94111111111"
                required
                className="h-8 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">Email</Label>
              <Input
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="customer@example.com"
                className="h-8 text-sm"
              />
            </div>

            <Separator />

            <div>
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Address</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Street</Label>
                  <Input
                    value={formData.address?.street || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, street: e.target.value } })}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">City</Label>
                  <Input
                    value={formData.address?.city || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, city: e.target.value } })}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">District</Label>
                  <Input
                    value={formData.address?.district || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, district: e.target.value } })}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Postal Code</Label>
                  <Input
                    value={formData.address?.postalCode || ''}
                    onChange={(e) => setFormData({ ...formData, address: { ...formData.address!, postalCode: e.target.value } })}
                    className="h-8 text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border -mx-6 -mb-4 mt-5 px-6 py-3">
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowModal(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Saving...' : editingCustomer ? 'Update Customer' : 'Create Customer'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
