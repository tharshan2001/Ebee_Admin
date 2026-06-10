import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { customerService, type CustomerResponse, type CustomerRequest, type CustomerUpdateRequest } from '../services/customerService';
import { orderService, type OrderResponse, type OrderStatus } from '../services/orderService';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Search, Plus, ChevronLeft, ChevronRight, Users, Phone, Mail, ExternalLink, X, User, MapPin, Pencil, ShoppingCart, UserCheck, UserX } from 'lucide-react';
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'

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
      toast.error(err.response?.data?.message || 'Failed to save customer');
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

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading customers...</div>;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 w-3.5 h-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by name, phone, or email..."
              className="w-full pl-8 h-8 text-sm"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setCurrentPage(1) }}
            />
          </div>
          <Button
            onClick={openCreateModal}
            className="ml-auto"
          >
            <Plus className="h-4 w-4" />
            Add Customer
          </Button>
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-3 gap-4">
          <motion.div variants={staggerItem}><Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-surface p-2">
                <Users className="h-5 w-5 text-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Customers</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{customers.length}</p>
              </div>
            </CardContent>
          </Card></motion.div>
          <motion.div variants={staggerItem}><Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2">
                <UserCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">With Orders</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{totalWithOrders}</p>
              </div>
            </CardContent>
          </Card></motion.div>
          <motion.div variants={staggerItem}><Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="rounded-lg bg-destructive/10 p-2">
                <UserX className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">No Orders</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{totalNoOrders}</p>
              </div>
            </CardContent>
          </Card></motion.div>
        </motion.div>
      </div>

      {/* Table area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        <Card className="border-0 overflow-visible">
            <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Orders</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <motion.tbody variants={staggerContainer} initial="hidden" animate="visible" className="[&_tr:last-child]:border-0">
                {paginatedCustomers.length === 0 ? (
                  <motion.tr variants={staggerItem}>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      No customers found
                    </TableCell>
                  </motion.tr>
                ) : (
                  paginatedCustomers.map((customer) => (
                    <motion.tr key={customer.id} variants={staggerItem}>
                      <TableCell className="pl-4 sm:pl-6 lg:pl-8">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="bg-brand-green/20 text-brand-green-deep text-xs font-medium">
                              {customer.firstName?.[0] || customer.lastName?.[0] || '?'}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-foreground">{customer.firstName} {customer.lastName}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1">
                          <Phone className="w-3 h-3 text-muted-foreground" />
                          {customer.phoneNumber}
                        </span>
                      </TableCell>
                      <TableCell>
                        {customer.email ? (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="w-3 h-3 text-muted-foreground" />
                            {customer.email}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/50">—</span>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums text-foreground">
                        {customer.totalOrders}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon-sm" onClick={() => handleViewCustomer(customer)}>
                          <ExternalLink className="size-3.5" />
                        </Button>
                      </TableCell>
                    </motion.tr>
                  ))
                )}
              </motion.tbody>
            </Table>
          </CardContent>
        </Card>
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
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-4" /> Previous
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
                  onClick={() => setCurrentPage(page)}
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
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* View Customer Dialog */}
      <Dialog open={!!viewingCustomer} onOpenChange={(open) => { if (!open) setViewingCustomer(null); }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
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
            <div className="px-6 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              {/* Contact Information */}
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Contact Information</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">First Name:</span>
                    <span className="font-medium text-right">{viewingCustomer.firstName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Last Name:</span>
                    <span className="font-medium text-right">{viewingCustomer.lastName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="font-medium text-right">{viewingCustomer.phoneNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Email:</span>
                    <span className="font-medium text-right">{viewingCustomer.email || '—'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Orders:</span>
                    <span className="font-medium text-right">{viewingCustomer.totalOrders}</span>
                  </div>
                </div>
              </section>

              {viewingCustomer.address && (
                <>
                  <Separator />

                  {/* Address */}
                  <section>
                    <div className="flex items-center gap-2 mb-2">
                      <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Address</span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Street:</span>
                        <span className="font-medium text-right">{viewingCustomer.address.street || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">City:</span>
                        <span className="font-medium text-right">{viewingCustomer.address.city || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">District:</span>
                        <span className="font-medium text-right">{viewingCustomer.address.district || '—'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Postal Code:</span>
                        <span className="font-medium text-right">{viewingCustomer.address.postalCode || '—'}</span>
                      </div>
                    </div>
                  </section>
                </>
              )}

              <Separator />

              {/* Orders */}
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
                  <Select value={formData.address?.district || ''} onValueChange={(value) => setFormData({ ...formData, address: { ...formData.address!, district: value } })}>
                    <SelectTrigger className="h-8 text-sm">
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
