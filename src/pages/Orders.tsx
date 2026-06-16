import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { orderService, type OrderResponse, type OrderStatus, type CreateOrderRequest } from '../services/orderService';
import { agentService, type AgentResponse } from '../services/agentService';
import { customerService, type CustomerResponse } from '../services/customerService';
import { productService, type ProductResponse } from '../services/productService';
import { DiscountDetails } from '../components/DiscountDetails';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Card, CardContent } from '@/components/ui/card';
import { MetricCard } from '@/components/ui/metric-card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { SkeletonCard, SkeletonTable } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Search, ExternalLink, X, ChevronLeft, ChevronRight, ClipboardList, ClipboardCheck, ClipboardX, Clock, Truck, Check, Package, FileText, Users, User, ShoppingCart, TriangleAlert, Image, Loader2, Tag, Shield, TrendingDown, Percent, Banknote } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react'
import { staggerContainer, staggerItem } from '../lib/animation'

const STATUS_OPTIONS: { value: OrderStatus; label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }[] = [
  { value: 'PENDING', label: 'Pending', variant: 'warning' },
  { value: 'CONFIRMED', label: 'Confirmed', variant: 'info' },
  { value: 'PROCESSING', label: 'Processing', variant: 'info' },
  { value: 'SHIPPED', label: 'Shipped', variant: 'info' },
  { value: 'DELIVERED', label: 'Delivered', variant: 'success' },
  { value: 'CANCELLED', label: 'Cancelled', variant: 'error' },
  { value: 'FAILED', label: 'Failed', variant: 'error' },
  { value: 'RETURNED', label: 'Returned', variant: 'neutral' },
];

const ITEMS_PER_PAGE = 10

export default function Orders() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const mode = searchParams.get('mode');
  const orderIdParam = searchParams.get('orderId');

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewingOrder, setViewingOrder] = useState<OrderResponse | null>(null);
  const [orderAgent, setOrderAgent] = useState<AgentResponse | null>(null);
  const [orderCustomer, setOrderCustomer] = useState<CustomerResponse | null>(null);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => parseInt(searchParams.get('page') || '1'));
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [periodFilter, setPeriodFilter] = useState('');
  const [searchOrder, setSearchOrder] = useState('');
  
  const [agents, setAgents] = useState<AgentResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [allProducts, setAllProducts] = useState<ProductResponse[]>([]);
  const [orderConfirm, setOrderConfirm] = useState<{ action: 'status' | 'cancel'; orderId: string; status?: OrderStatus } | null>(null);

  const [formData, setFormData] = useState({
    agentCode: '',
    customerPhoneNumber: '',
    notes: '',
  });
  const [isDirectOrder, setIsDirectOrder] = useState(false);
  const [orderItems, setOrderItems] = useState<Array<{ productItemCode: string; quantity: number; discountType?: 'PERCENTAGE' | 'FIXED'; discountValue?: number; applyDiscount?: boolean }>>([]);
  const orderItemsRef = useRef(orderItems);
  useEffect(() => { orderItemsRef.current = orderItems; }, [orderItems]);
  const formDataRef = useRef(formData);
  useEffect(() => { formDataRef.current = formData; }, [formData]);
  const [submitting, setSubmitting] = useState(false);

  const [agentSearch, setAgentSearch] = useState('');
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [searchingAgents, setSearchingAgents] = useState(false);
  const [searchedAgents, setSearchedAgents] = useState<AgentResponse[]>([]);
  const agentRef = useRef<HTMLDivElement>(null);

  const [customers, setCustomers] = useState<CustomerResponse[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const [searchingCustomers, setSearchingCustomers] = useState(false);
  const [searchedCustomers, setSearchedCustomers] = useState<CustomerResponse[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const customerRef = useRef<HTMLDivElement>(null);

  const [productSearch, setProductSearch] = useState<string[]>([]);
  const [activeProductIndex, setActiveProductIndex] = useState<number | null>(null);
  const [searchingProducts, setSearchingProducts] = useState<Record<number, boolean>>({});
  const [searchedProducts, setSearchedProducts] = useState<Record<number, ProductResponse[]>>({});
  const productsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (agentRef.current && !agentRef.current.contains(e.target as Node)) {
        setShowAgentDropdown(false);
      }
      if (productsRef.current && !productsRef.current.contains(e.target as Node)) {
        setActiveProductIndex(null);
      }
      if (customerRef.current && !customerRef.current.contains(e.target as Node)) {
        setShowCustomerDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for agents
  useEffect(() => {
    const timer = setTimeout(() => {
      if (agentSearch.trim()) {
        setSearchingAgents(true);
        agentService.searchAgents(agentSearch.trim())
          .then(setSearchedAgents)
          .catch(() => setSearchedAgents([]))
          .finally(() => setSearchingAgents(false));
      } else {
        setSearchedAgents([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [agentSearch]);

  // Debounced search for customers
  useEffect(() => {
    const timer = setTimeout(() => {
      if (customerSearch.trim()) {
        setSearchingCustomers(true);
        customerService.searchCustomers(customerSearch.trim())
          .then(setSearchedCustomers)
          .catch(() => setSearchedCustomers([]))
          .finally(() => setSearchingCustomers(false));
      } else {
        setSearchedCustomers([]);
      }
    }, 300);
    return () => clearTimeout(timer);
    }, [customerSearch]);

  // Debounced search for products (per row)
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    productSearch.forEach((search, idx) => {
      const timer = setTimeout(() => {
        if (search.trim()) {
          setSearchingProducts(prev => ({ ...prev, [idx]: true }));
          productService.searchProductsAdvanced(search.trim())
            .then(results => setSearchedProducts(prev => ({ ...prev, [idx]: results })))
            .catch(() => setSearchedProducts(prev => ({ ...prev, [idx]: [] })))
            .finally(() => setSearchingProducts(prev => ({ ...prev, [idx]: false })));
        } else {
          setSearchedProducts(prev => ({ ...prev, [idx]: [] }));
        }
      }, 300);
      timers.push(timer);
    });
    return () => timers.forEach(clearTimeout);
  }, [productSearch]);

  const pageParam = searchParams.get('page') || '1';
  const statusParam = searchParams.get('status') || '';
  const sortParam = (searchParams.get('sort') as 'asc' | 'desc') || 'desc';

  const fetchOrders = useCallback(async (p: number, s: string, sort: string) => {
    try {
      setLoading(true);
      setCurrentPage(p);
      const res = await orderService.getAllOrdersPaginated({
        page: p - 1,
        size: ITEMS_PER_PAGE,
        status: s || undefined,
        sort: `createdAt,${sort}`,
      });
      setOrders(res.content);
      setTotalElements(res.totalElements);
      setTotalPagesState(res.totalPages);
    } catch (err) {
      console.error('Failed to load orders:', err);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders(parseInt(pageParam), statusParam, sortParam);
  }, [pageParam, statusParam, sortParam, fetchOrders]);

  useEffect(() => {
    if (!orderIdParam) return;
    orderService.getOrderById(orderIdParam)
      .then(order => setViewingOrder(order))
      .catch(() => toast.error('Order not found'));
  }, [orderIdParam]);

  useEffect(() => {
    if (!viewingOrder) {
      setOrderAgent(null);
      setOrderCustomer(null);
      return;
    }
    setOrderDetailLoading(true);
    Promise.all([
      viewingOrder.agentId ? agentService.getAgentById(viewingOrder.agentId) : Promise.resolve(null),
      viewingOrder.customerId ? customerService.getCustomerById(viewingOrder.customerId) : Promise.resolve(null),
      productService.getActiveProducts(),
    ]).then(([agent, customer, productsData]) => {
      setOrderAgent(agent);
      setOrderCustomer(customer);
      setAllProducts(productsData);
    }).catch(() => {}).finally(() => setOrderDetailLoading(false));
  }, [viewingOrder]);

  const closeModal = () => {
    setViewingOrder(null)
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.delete('mode')
      next.delete('orderId')
      return next
    }, { replace: true })
  }

  const openCreateModal = async () => {
    setFormData({ agentCode: '', customerPhoneNumber: '', notes: '' });
    setAgentSearch('');
    setCustomerSearch('');
    setSearchedAgents([]);
    setSearchedCustomers([]);
    setSelectedCustomerId(null);
    setIsDirectOrder(false);
    setOrderItems([]);
    setProductSearch([]);
    setActiveProductIndex(null);
    setSearchedProducts({});
    try {
      const [productsData, agentsData] = await Promise.all([
        productService.getActiveProducts(),
        agentService.getAllAgentsPaginated({ size: 100 }),
      ]);
      setProducts(productsData.filter(p => (p.inventory?.availableQuantity || 0) > 0));
      setAgents(agentsData.content);
    } catch (err) {
      console.error('Failed to load order form data:', err);
      toast.error('Failed to load order form data. Please try again.');
    }
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.set('mode', 'create')
      return next
    }, { replace: true })
  };

  const handleAddItem = () => {
    setOrderItems(prev => [...prev, { productItemCode: '', quantity: 1, applyDiscount: false }]);
    setProductSearch(prev => [...prev, '']);
  };

  const handleRemoveItem = (index: number) => {
    setOrderItems(prev => prev.filter((_, i) => i !== index));
    setProductSearch(prev => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: 'productItemCode' | 'quantity' | 'discountType' | 'discountValue' | 'applyDiscount', value: string | number | boolean | undefined) => {
    setOrderItems(prev => {
      const newItems = [...prev];
      newItems[index] = { ...newItems[index], [field]: value };
      return newItems;
    });
  };

  const filteredProducts = (search: string) => {
    if (!search.trim()) return products;
    const q = search.toLowerCase();
    return products.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.itemCode.toLowerCase().includes(q)
    );
  };

  const productsByCode = useMemo(() => {
    const map: Record<string, ProductResponse> = {};
    for (const p of products) map[p.itemCode] = p;
    return map;
  }, [products]);

  const productsById = useMemo(() => {
    const map: Record<string, ProductResponse> = {};
    for (const p of allProducts) map[p.id] = p;
    return map;
  }, [allProducts]);

  // Compute order summary (subtotal, discount, total) for the form preview.
  // Mirrors the backend logic in Product.getPriceWithDiscount().
  const orderSummary = useMemo(() => {
    let originalSubtotal = 0;
    let discountedSubtotal = 0;
    for (const item of orderItems) {
      if (!item.productItemCode || !item.quantity) continue;
      const p = productsByCode[item.productItemCode];
      if (!p) continue;
      const originalLine = p.price * item.quantity;
      originalSubtotal += originalLine;
      if (item.applyDiscount && item.discountType && item.discountValue) {
        const discounted = item.discountType === 'PERCENTAGE'
          ? p.price * (1 - item.discountValue / 100)
          : Math.max(0, p.price - item.discountValue);
        discountedSubtotal += discounted * item.quantity;
      } else {
        discountedSubtotal += originalLine;
      }
    }
    return {
      originalSubtotal,
      discountedSubtotal,
      totalSavings: originalSubtotal - discountedSubtotal,
    };
  }, [orderItems, productsByCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentItems = orderItemsRef.current;
    const currentFormData = formDataRef.current;
    const isDirect = isDirectOrder;
    if (!isDirect && !currentFormData.agentCode) {
      toast.error('Please select an agent');
      return;
    }
    if (!currentFormData.customerPhoneNumber.trim()) {
      toast.error('Please enter a customer phone number');
      return;
    }
    if (!/^0\d{9}$/.test(currentFormData.customerPhoneNumber.trim())) {
      toast.error('Phone number must be 10 digits starting with 0');
      return;
    }
    if (currentItems.length === 0) {
      toast.error('Please add at least one product');
      return;
    }
    if (!isDirect) {
      if (!currentFormData.agentCode) {
        toast.error('Please select an agent');
        return;
      }
    }
    const validItems = currentItems.filter(i => i.productItemCode && i.quantity > 0);
    if (validItems.length === 0) {
      toast.error('Please add at least one valid product');
      return;
    }

    // Build request items with optional discount fields
    const requestItems = validItems.map(i => {
      if (i.applyDiscount && i.discountType && i.discountValue != null && i.discountValue > 0) {
        return {
          productItemCode: i.productItemCode,
          quantity: i.quantity,
          discountType: i.discountType,
          discountValue: i.discountValue,
        };
      }
      return {
        productItemCode: i.productItemCode,
        quantity: i.quantity,
      };
    });

    try {
      setSubmitting(true);
      const request: CreateOrderRequest = {
        ...(isDirect ? {} : { agentCode: currentFormData.agentCode }),
        customerPhoneNumber: currentFormData.customerPhoneNumber.trim(),
        notes: currentFormData.notes || undefined,
        items: requestItems,
      };
      await orderService.createOrder(request);
      closeModal();
      fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
      toast.success('Order created');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = (orderId: string, status: OrderStatus) => {
    setOrderConfirm({ action: 'status', orderId, status });
  };

  const handleCancelOrder = (orderId: string) => {
    setOrderConfirm({ action: 'cancel', orderId });
  };

  const handleOrderConfirm = async () => {
    if (!orderConfirm) return;
    try {
      if (orderConfirm.action === 'status' && orderConfirm.status) {
        await orderService.updateOrderStatus(orderConfirm.orderId, orderConfirm.status);
        setViewingOrder(prev => prev ? { ...prev, status: orderConfirm.status! } : null);
        fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
        toast.success(`Order status updated to ${orderConfirm.status}`);
      } else if (orderConfirm.action === 'cancel') {
        await orderService.cancelOrder(orderConfirm.orderId);
        setViewingOrder(prev => prev ? { ...prev, status: 'CANCELLED' as OrderStatus } : null);
        fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
        toast.success('Order cancelled');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Failed to update order');
    } finally {
      setOrderConfirm(null);
    }
  };

  const getStatusVariant = (status: string): "success" | "warning" | "error" | "info" | "neutral" => {
    if (status === 'FAILED' || status === 'FAILED_PERMANENT') return 'error';
    const s = STATUS_OPTIONS.find(o => o.value === status);
    return s?.variant || 'neutral';
  };

  const filteredOrders = orders.filter(o => {
    if (searchOrder.trim()) {
      const q = searchOrder.trim().toLowerCase()
      const matches =
        o.orderNumber.toLowerCase().includes(q) ||
        (o.customerName ?? '').toLowerCase().includes(q) ||
        (o.customerPhone ?? '').toLowerCase().includes(q) ||
        (o.agentName ?? '').toLowerCase().includes(q)
      if (!matches) return false;
    }
    if (periodFilter) {
      const now = Date.now()
      const created = new Date(o.createdAt).getTime()
      const ms = {
        '1m': 30 * 24 * 60 * 60 * 1000,
        '3m': 90 * 24 * 60 * 60 * 1000,
        '6m': 180 * 24 * 60 * 60 * 1000,
        '12m': 365 * 24 * 60 * 60 * 1000,
        '3y': 3 * 365 * 24 * 60 * 60 * 1000,
        '5y': 5 * 365 * 24 * 60 * 60 * 1000,
      }[periodFilter] || 0
      if (created < now - ms) return false;
    }
    return true;
  });

  const getPageNumbers = () => {
    const pages: (number | string)[] = []
    if (totalPagesState <= 7) {
      for (let i = 1; i <= totalPagesState; i++) pages.push(i)
    } else {
      pages.push(1)
      if (currentPage > 3) pages.push('...')
      const start = Math.max(2, currentPage - 1)
      const end = Math.min(totalPagesState - 1, currentPage + 1)
      for (let i = start; i <= end; i++) pages.push(i)
      if (currentPage < totalPagesState - 2) pages.push('...')
      pages.push(totalPagesState)
    }
    return pages
  }

  const orderStats = [
    { label: 'Total', count: totalElements, icon: ClipboardList, color: 'text-blue-600', bg: 'bg-blue-500/60' },
    { label: 'Pending', count: orders.filter(o => o.status === 'PENDING').length, icon: Clock, color: 'text-yellow-600', bg: 'bg-yellow-600/60' },
    { label: 'Processing', count: orders.filter(o => o.status === 'PROCESSING').length, icon: Truck, color: 'text-purple-600', bg: 'bg-purple-600/60' },
    { label: 'Delivered', count: orders.filter(o => o.status === 'DELIVERED').length, icon: ClipboardCheck, color: 'text-emerald-600', bg: 'bg-emerald-600/60' },
    { label: 'Failed', count: orders.filter(o => o.deliveryStatus === 'FAILED' || o.deliveryStatus === 'FAILED_PERMANENT').length, icon: TriangleAlert, color: 'text-red-600', bg: 'bg-red-600/60' },
    { label: 'Cancelled', count: orders.filter(o => o.status === 'CANCELLED' || o.status === 'RETURNED').length, icon: ClipboardX, color: 'text-destructive', bg: 'bg-destructive/60' },
  ]

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
      </div>
      <SkeletonTable rows={10} />
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      {/* Header */}
      <div className="shrink-0 pb-6 space-y-4 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search orders..."
              value={searchOrder}
              onChange={(e) => setSearchOrder(e.target.value)}
              className="pl-8 h-8 text-sm"
            />
          </div>
          <Select value={searchParams.get('status') || ''} onValueChange={(v) => {
            const value = v ?? '';
            setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              if (value) next.set('status', value);
              else next.delete('status');
              next.set('page', '1');
              return next;
            }, { replace: true });
          }}>
            <SelectTrigger className="w-[140px] h-8 text-xs">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Statuses</SelectItem>
              {STATUS_OPTIONS.map(s => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={searchParams.get('sort') || 'desc'} onValueChange={(v) => {
            const value = v ?? 'desc';
            setSortOrder(value as 'asc' | 'desc');
            setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              if (value !== 'desc') next.set('sort', value);
              else next.delete('sort');
              next.set('page', '1');
              return next;
            }, { replace: true });
          }}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="desc">Newest First</SelectItem>
              <SelectItem value="asc">Oldest First</SelectItem>
            </SelectContent>
          </Select>
          <Select value={periodFilter} onValueChange={(v) => setPeriodFilter(v ?? '')}>
            <SelectTrigger className="w-[130px] h-8 text-xs">
              <SelectValue placeholder="All Time" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Time</SelectItem>
              <SelectItem value="1m">1 Month</SelectItem>
              <SelectItem value="3m">3 Months</SelectItem>
              <SelectItem value="6m">6 Months</SelectItem>
              <SelectItem value="12m">12 Months</SelectItem>
              <SelectItem value="3y">3 Years</SelectItem>
              <SelectItem value="5y">5 Years</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={openCreateModal} size="sm" className="gap-1.5 h-8 ml-auto">
            <Plus className="h-3.5 w-3.5" /> Create Order
          </Button>
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          {orderStats.map(s => (
            <motion.div key={s.label}>
              <MetricCard icon={s.icon} iconColor={`${s.bg} ${s.color}`} label={s.label} value={s.count} size="sm" />
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Order list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {filteredOrders.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="No orders found" />
        ) : (
          <Card className="border-0 overflow-visible"><CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Order #</TableHead>
                  <TableHead>Agent</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right w-[60px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {filteredOrders.map(order => (
                  <tr key={order.id} className="border-b border-hairline-soft transition-colors hover:bg-gray-50 has-aria-expanded:bg-gray-50/30 data-[state=selected]:bg-gray-50/50 group">
                    <TableCell>
                      <span className="font-mono text-xs font-medium tabular-nums">{order.orderNumber}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs">{order.agentName || 'Direct Order'}</span>
                      {order.agentCode && <p className="text-[11px] text-muted-foreground">{order.agentCode}</p>}
                    </TableCell>
                    <TableCell>
                      {order.customerName ? (
                        <>
                          <span className="text-xs">{order.customerName}</span>
                          {order.customerPhone && (
                            <p className="text-[11px] text-muted-foreground tabular-nums">{order.customerPhone}</p>
                          )}
                        </>
                      ) : order.customerPhone ? (
                        <span className="text-xs tabular-nums">{order.customerPhone}</span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-xs">{order.items.length}</span>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums text-xs">
                      LKR {order.totalAmount.toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(order.deliveryStatus === 'FAILED' || order.deliveryStatus === 'FAILED_PERMANENT' ? order.deliveryStatus : order.status)} className="text-[11px] px-2 py-0.5 font-normal">
                        {order.deliveryStatus === 'FAILED' || order.deliveryStatus === 'FAILED_PERMANENT' ? order.deliveryStatus : order.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs tabular-nums">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end opacity-70 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon-sm" onClick={() => { setViewingOrder(order); setSearchParams(prev => { const next = new URLSearchParams(prev); next.set('mode', 'view'); next.set('orderId', order.id); return next }) }}>
                          <ExternalLink className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </tr>
                ))}
              </tbody>
            </Table>
          </CardContent></Card>
        )}
      </div>

      {/* Pagination */}
      {totalElements > 0 && (
        <div className="shrink-0 border-t border-border py-3 flex items-center justify-between text-sm text-muted-foreground">
          <p className="text-sm text-muted-foreground">
            Showing {(currentPage - 1) * ITEMS_PER_PAGE + 1}&ndash;{Math.min(currentPage * ITEMS_PER_PAGE, totalElements)} of {totalElements} orders
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => {
                setSearchParams(prev => {
                  const next = new URLSearchParams(prev);
                  next.set('page', String(currentPage - 1));
                  return next;
                }, { replace: true });
              }}
              className="h-8"
            >
              <ChevronLeft className="size-4" /> Previous
            </Button>
            {getPageNumbers().map((p, i) =>
              typeof p === 'string' ? (
                <span key={`ellipsis-${i}`} className="px-1 text-muted-foreground">...</span>
              ) : (
                <Button
                  key={p}
                  variant={p === currentPage ? 'default' : 'outline'}
                  size="sm"
                  className="min-w-9 h-8 text-xs"
                  onClick={() => {
                    setSearchParams(prev => {
                      const next = new URLSearchParams(prev);
                      next.set('page', String(p));
                      return next;
                    }, { replace: true });
                  }}
                >
                  {p}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPagesState}
              onClick={() => {
                setSearchParams(prev => {
                  const next = new URLSearchParams(prev);
                  next.set('page', String(currentPage + 1));
                  return next;
                }, { replace: true });
              }}
              className="h-8"
            >
              Next <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Create Order Dialog */}
      <Dialog open={mode === 'create'} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <DialogTitle className="text-base">Create Order</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Select an agent, customer, and products</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Order Information */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList className="h-4 w-4 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Order Information</span>
                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Direct Order</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDirectOrder}
                    onClick={() => { setIsDirectOrder(!isDirectOrder); setFormData({ ...formData, agentCode: '' }); setAgentSearch(''); }}
                    className={cn(
                      'relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors',
                      isDirectOrder ? 'bg-brand-green' : 'bg-input'
                    )}
                  >
                    <span className={cn('pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm ring-0 transition-transform', isDirectOrder ? 'translate-x-4' : 'translate-x-0')} />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {isDirectOrder ? (
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Agent</Label>
                    <div className="flex h-8 items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 text-xs text-muted-foreground">
                      No agent — direct order
                    </div>
                  </div>
                ) : (
                  <div ref={agentRef}>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Agent *</Label>
                    <div className="relative">
                      <Input
                        value={agentSearch}
                        onChange={(e) => { setAgentSearch(e.target.value); setShowAgentDropdown(true); }}
                        onFocus={() => setShowAgentDropdown(true)}
                        placeholder="Search by code, name, phone, or email..."
                        className="h-8 text-sm pr-8"
                      />
                      {formData.agentCode && !agentSearch && (
                        <p className="text-xs text-muted-foreground mt-1">Selected: {formData.agentCode}</p>
                      )}
                      {showAgentDropdown && (
                        <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                          {searchingAgents ? (
                            <div className="p-4 flex items-center justify-center">
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                              <span className="ml-2 text-xs text-muted-foreground">Searching agents...</span>
                            </div>
                          ) : searchedAgents.length === 0 && agentSearch.trim() ? (
                            <EmptyState icon={Users} title="No agents found" size="sm" />
                          ) : searchedAgents.length === 0 && !agentSearch.trim() ? (
                            <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search agents...</p>
                          ) : searchedAgents.map(a => (
                            <button
                              key={a.id}
                              type="button"
                              className={cn(
                                'w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent',
                                formData.agentCode === a.agentCode && 'bg-accent'
                              )}
                              onClick={() => {
                                setFormData({ ...formData, agentCode: a.agentCode });
                                setAgentSearch(`${a.agentCode} - ${a.fullName}`);
                                setShowAgentDropdown(false);
                              }}
                            >
                              <span className="font-medium">{a.agentCode}</span>
                              <span className="text-muted-foreground">- {a.fullName}</span>
                              {formData.agentCode === a.agentCode && <Check className="h-3 w-3 ml-auto text-primary" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={customerRef}>
                  <Label className="text-xs text-muted-foreground mb-1.5 block">Customer *</Label>
                  <div className="relative">
                    <Input
                      value={customerSearch}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomerSearch(val);
                        if (selectedCustomerId) setSelectedCustomerId(null);
                        setFormData({ ...formData, customerPhoneNumber: val });
                        setShowCustomerDropdown(true);
                      }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      placeholder="Search by name or phone..."
                      className="h-8 text-sm pr-8"
                    />
                    {selectedCustomerId && !customerSearch && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Selected: {customers.find(c => c.id === selectedCustomerId)?.firstName}{' '}
                        {customers.find(c => c.id === selectedCustomerId)?.lastName} (
                        {customers.find(c => c.id === selectedCustomerId)?.phoneNumber})
                      </p>
                    )}
                    {showCustomerDropdown && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                        {searchingCustomers ? (
                          <div className="p-4 flex items-center justify-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-xs text-muted-foreground">Searching customers...</span>
                          </div>
                        ) : searchedCustomers.length === 0 && customerSearch.trim() ? (
                          <EmptyState icon={User} title="No customers found" size="sm" />
                        ) : searchedCustomers.length === 0 && !customerSearch.trim() ? (
                          <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search customers...</p>
                        ) : searchedCustomers.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            className={cn(
                              'w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent',
                              selectedCustomerId === c.id && 'bg-accent'
                            )}
                            onClick={() => {
                              setFormData({ ...formData, customerPhoneNumber: c.phoneNumber });
                              setCustomerSearch(`${c.firstName} ${c.lastName} (${c.phoneNumber})`);
                              setSelectedCustomerId(c.id);
                              setShowCustomerDropdown(false);
                            }}
                          >
                            <span className="font-medium">{c.firstName} {c.lastName}</span>
                            <span className="text-muted-foreground">- {c.phoneNumber}</span>
                            {selectedCustomerId === c.id && <Check className="h-3 w-3 ml-auto text-primary" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <Separator />

            {/* Products */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Products</span>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Add Product
                </Button>
              </div>
              <div ref={productsRef} className="space-y-2">
                {orderItems.map((item, idx) => {
                  const selectedProduct = item.productItemCode ? productsByCode[item.productItemCode] : undefined;
                  const hasMaxDiscount = selectedProduct?.maxDiscountType != null && selectedProduct?.maxDiscountValue != null;
                  return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex gap-2 items-start">
                      <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center mt-0.5">
                        {selectedProduct && selectedProduct.imageUrls.length > 0 ? (
                          <img src={selectedProduct.imageUrls[0]} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-3.5 h-3.5 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="flex-1 relative">
                        <Input
                          value={productSearch[idx] || ''}
                          onChange={(e) => {
                            setProductSearch(prev => {
                              const next = [...prev];
                              next[idx] = e.target.value;
                              return next;
                            });
                            setActiveProductIndex(idx);
                          }}
                          onFocus={() => setActiveProductIndex(idx)}
                          placeholder="Search product by name or item code..."
                          className="h-8 text-sm pr-8"
                        />
                        {activeProductIndex === idx && (
                          <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-40 overflow-y-auto">
                            {searchingProducts[idx] ? (
                              <div className="p-4 flex items-center justify-center">
                                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                                <span className="ml-2 text-xs text-muted-foreground">Searching products...</span>
                              </div>
                            ) : (searchedProducts[idx]?.length || 0) === 0 && (productSearch[idx] || '').trim() ? (
                              <EmptyState icon={Package} title="No products found" size="sm" />
                            ) : (searchedProducts[idx]?.length || 0) === 0 && !(productSearch[idx] || '').trim() ? (
                              <p className="p-4 text-center text-xs text-muted-foreground">Start typing to search products...</p>
                            ) : (searchedProducts[idx] || []).map(p => (
                              <button
                                key={p.id}
                                type="button"
                                className={cn(
                                  'w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent',
                                  item.productItemCode === p.itemCode && 'bg-accent'
                                )}
                                onClick={() => {
                                  handleItemChange(idx, 'productItemCode', p.itemCode);
                                  setProductSearch(prev => {
                                    const next = [...prev];
                                    next[idx] = `${p.name} (${p.itemCode})`;
                                    return next;
                                  });
                                  setActiveProductIndex(null);
                                }}
                              >
                                <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                  {p.imageUrls.length > 0 ? (
                                    <img src={p.imageUrls[0]} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <Package className="w-3.5 h-3.5 text-muted-foreground/40" />
                                  )}
                                </div>
                                <span className="font-medium truncate">{p.name}</span>
                                <span className="text-muted-foreground shrink-0">({p.itemCode})</span>
                                <span className="text-muted-foreground ml-auto shrink-0 tabular-nums">Stock: {p.inventory?.availableQuantity || 0}</span>
                                {item.productItemCode === p.itemCode && <Check className="h-3 w-3 ml-1 text-primary shrink-0" />}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <Input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value) || 1)}
                        className="w-20 h-8 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-destructive hover:text-destructive/80 mt-1.5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {selectedProduct && (
                      <div className="ml-9 mt-2 space-y-2">
                        {/* Discount toggle row */}
                        <div className="flex items-center gap-2 flex-wrap">
                          <label className={cn(
                            'inline-flex items-center gap-2 px-2.5 py-1 rounded-md border cursor-pointer transition-colors',
                            item.applyDiscount
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
                              : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50'
                          )}>
                            <input
                              type="checkbox"
                              checked={item.applyDiscount ?? false}
                              onChange={(e) => {
                                handleItemChange(idx, 'applyDiscount', e.target.checked);
                                if (e.target.checked && !item.discountType) {
                                  handleItemChange(idx, 'discountType', selectedProduct.maxDiscountType || 'PERCENTAGE');
                                }
                              }}
                              className="rounded"
                            />
                            <Tag className="h-3 w-3" />
                            <span className="text-xs font-medium">
                              {item.applyDiscount ? 'Discount applied' : 'Apply admin discount'}
                            </span>
                          </label>
                          {hasMaxDiscount && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5">
                              <Shield className="h-2.5 w-2.5" /> Cap: up to {selectedProduct.maxDiscountType === 'PERCENTAGE' ? `${selectedProduct.maxDiscountValue}%` : `LKR ${selectedProduct.maxDiscountValue.toLocaleString()}`}
                            </span>
                          )}
                        </div>

                        {/* Discount editor + preview */}
                        {item.applyDiscount && (() => {
                          const currentType = item.discountType || 'PERCENTAGE';
                          const productCapType = selectedProduct.maxDiscountType;
                          const productCapValue = selectedProduct.maxDiscountValue;
                          const typeMismatch = hasMaxDiscount && currentType !== productCapType;
                          const isPercent = currentType === 'PERCENTAGE';
                          const inputMax = isPercent
                            ? (productCapValue ?? 100)
                            : productCapValue;
                          const placeholder = hasMaxDiscount
                            ? (isPercent
                              ? `0 – ${productCapValue}`
                              : `0 – ${productCapValue.toLocaleString()}`)
                            : (isPercent ? '0 – 100' : 'amount in LKR');
                          return (
                            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.04] p-3 space-y-2.5">
                              {/* Type segmented control */}
                              <div className="inline-flex items-center gap-0.5 p-0.5 rounded-md border border-emerald-500/20 bg-emerald-500/[0.04]">
                                <button
                                  type="button"
                                  onClick={() => handleItemChange(idx, 'discountType', 'PERCENTAGE')}
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-all',
                                    isPercent
                                      ? 'bg-emerald-500 text-white shadow-sm'
                                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                                  )}
                                >
                                  <Percent className="h-3 w-3" /> Percent
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleItemChange(idx, 'discountType', 'FIXED')}
                                  className={cn(
                                    'inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-all',
                                    !isPercent
                                      ? 'bg-emerald-500 text-white shadow-sm'
                                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/40'
                                  )}
                                >
                                  <Banknote className="h-3 w-3" /> Fixed LKR
                                </button>
                              </div>

                              {/* Value input + max hint */}
                              <div className="flex items-center gap-2 flex-wrap">
                                <div className="relative w-40">
                                  {!isPercent && (
                                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted-foreground pointer-events-none">
                                      LKR
                                    </span>
                                  )}
                                  <Input
                                    type="number"
                                    min="0"
                                    step={isPercent ? '1' : '0.01'}
                                    max={inputMax ?? undefined}
                                    value={item.discountValue ?? ''}
                                    onChange={(e) => handleItemChange(idx, 'discountValue', parseFloat(e.target.value) || 0)}
                                    placeholder={placeholder}
                                    className={cn('h-8 text-sm tabular-nums', !isPercent && 'pl-10 pr-2', isPercent && 'pr-7')}
                                  />
                                  {isPercent && (
                                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted-foreground pointer-events-none">
                                      %
                                    </span>
                                  )}
                                </div>
                                {hasMaxDiscount && (
                                  <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1">
                                    <Shield className="h-2.5 w-2.5" />
                                    max {productCapType === 'PERCENTAGE' ? `${productCapValue}%` : `LKR ${productCapValue.toLocaleString()}`}
                                  </span>
                                )}
                              </div>

                              {/* Type mismatch warning */}
                              {typeMismatch && (
                                <p className="text-[11px] text-amber-700 inline-flex items-center gap-1">
                                  <TriangleAlert className="h-3 w-3" />
                                  Type mismatch: product cap is {productCapType} but you selected {currentType}. Switch type to {productCapType} or the order will be rejected.
                                </p>
                              )}

                              {/* Preview */}
                              {item.discountValue && item.discountValue > 0 ? (() => {
                                const discountedPrice = isPercent
                                  ? selectedProduct.price * (1 - item.discountValue / 100)
                                  : Math.max(0, selectedProduct.price - item.discountValue);
                                const lineTotal = discountedPrice * item.quantity;
                                const lineSavings = (selectedProduct.price - discountedPrice) * item.quantity;
                                const fmt = (n: number) => n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                                return (
                                  <div className="rounded-md border border-emerald-500/20 bg-white/60 p-2.5">
                                    <div className="grid grid-cols-2 gap-3">
                                      <div>
                                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Unit price</p>
                                        <div className="flex items-baseline gap-1.5 tabular-nums">
                                          <span className="text-[11px] text-muted-foreground/60 line-through">
                                            LKR {fmt(selectedProduct.price)}
                                          </span>
                                          <span className="text-sm font-semibold text-emerald-700">
                                            LKR {fmt(discountedPrice)}
                                          </span>
                                        </div>
                                      </div>
                                      <div className="text-right">
                                        <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Line total (qty {item.quantity})</p>
                                        <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                                          LKR {fmt(lineTotal)}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="mt-1.5 pt-1.5 border-t border-emerald-500/15 flex items-center justify-between text-[10px]">
                                      <span className="text-muted-foreground">
                                        {isPercent ? `${item.discountValue}% off` : `LKR ${fmt(item.discountValue)} off`} per unit
                                      </span>
                                      <span className="text-emerald-700 font-semibold tabular-nums inline-flex items-center gap-0.5">
                                        <TrendingDown className="h-2.5 w-2.5" />
                                        saves LKR {fmt(lineSavings)}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })() : (
                                <p className="text-[11px] text-muted-foreground italic">
                                  Enter a value above to see the live preview
                                </p>
                              )}
                            </div>
                          );
                        })()}

                        {!hasMaxDiscount && item.applyDiscount && (
                          <p className="text-[11px] text-amber-700 inline-flex items-center gap-1">
                            <TriangleAlert className="h-3 w-3" /> No discount cap is set for this product. The order will be rejected unless a cap is configured.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
                {orderItems.length === 0 && (
                  <p className="text-xs text-muted-foreground py-2">Click "Add Product" to add items</p>
                )}
              </div>
            </section>

            {/* Order Summary */}
            {orderItems.some(i => i.productItemCode && i.quantity) && (
              <>
                <Separator />
                <section>
                  <div className="flex items-center gap-2 mb-2">
                    <ShoppingCart className="h-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Order Summary</span>
                  </div>
                  <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Subtotal (before discounts)</span>
                      <span className={`tabular-nums ${orderSummary.totalSavings > 0 ? 'line-through text-muted-foreground/60' : 'font-medium'}`}>
                        LKR {orderSummary.originalSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                    {orderSummary.totalSavings > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span className="inline-flex items-center gap-1">
                          <TrendingDown className="h-3 w-3" /> Total savings
                        </span>
                        <span className="tabular-nums font-semibold">
                          − LKR {orderSummary.totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    )}
                    <Separator className="my-1.5" />
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">
                        {orderSummary.totalSavings > 0 ? 'Total (after discount)' : 'Total'}
                      </span>
                      <span
                        className={cn(
                          'font-bold tabular-nums',
                          orderSummary.totalSavings > 0 ? 'text-emerald-700' : 'text-foreground'
                        )}
                      >
                        LKR {orderSummary.discountedSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                </section>
              </>
            )}

            <Separator />

            {/* Notes */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Notes</span>
              </div>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                placeholder="Optional notes..."
                className="text-sm"
              />
            </section>

            <div className="flex items-center justify-end gap-3 border-t border-border -mx-6 -mb-5 mt-5 px-6 py-4">
              <Button type="button" variant="ghost" onClick={closeModal} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="min-w-[120px]">
                {submitting ? 'Creating…' : 'Create Order'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Order Dialog */}
      <Dialog open={mode === 'view' && !!viewingOrder} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-3 border-b border-border">
            <div>
              <DialogTitle className="text-base">Order {viewingOrder?.orderNumber}</DialogTitle>
              {viewingOrder && (
                <p className="text-xs text-muted-foreground mt-0.5">{new Date(viewingOrder.createdAt).toLocaleString()}</p>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <X className="h-4 w-4" />
            </Button>
          </div>

          {viewingOrder && (
            <div className="px-6 py-4 space-y-4 max-h-[70vh] overflow-y-auto">

              {/* Order Info */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Order Info</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <Badge variant={getStatusVariant(viewingOrder.status)} className="text-[11px] px-2 py-0.5 font-normal">
                      {viewingOrder.status}
                    </Badge>
                  </div>
                  {(() => {
                    const totalOriginal = viewingOrder.items.reduce((sum, item) => {
                      const viewProduct = productsById[item.productId];
                      // Prefer server-reported discount; fall back to
                      // product.price for older backends.
                      const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0;
                      const productOriginalPrice = viewProduct?.price;
                      const computedDiscount = !serverHasDiscount && productOriginalPrice != null && item.unitPrice < productOriginalPrice;
                      const originalUnit = productOriginalPrice ?? item.unitPrice;
                      return sum + (serverHasDiscount || computedDiscount ? originalUnit : item.unitPrice) * item.quantity;
                    }, 0);
                    const totalSavings = totalOriginal - viewingOrder.totalAmount;
                    return totalSavings > 0 ? (
                      <>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Subtotal (before discount):</span>
                          <span className="text-muted-foreground/60 line-through text-right tabular-nums">
                            LKR {totalOriginal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="flex justify-between text-emerald-700">
                          <span className="inline-flex items-center gap-1">
                            <TrendingDown className="h-3 w-3" /> Total Savings
                          </span>
                          <span className="font-semibold text-right tabular-nums">
                            − LKR {totalSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                        <div className="col-span-2 border-t border-border my-1" />
                        <div className="flex justify-between col-span-2">
                          <span className="text-muted-foreground font-medium">Total (after discount):</span>
                          <span className="font-bold text-emerald-700 text-right text-sm tabular-nums">
                            LKR {viewingOrder.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between col-span-2">
                        <span className="text-muted-foreground font-medium">Total:</span>
                        <span className="font-bold text-right text-sm tabular-nums">
                          LKR {viewingOrder.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    );
                  })()}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Source:</span>
                    <span className="font-medium text-right">{viewingOrder.orderSource === 'DIRECT' ? 'Direct Order' : 'Agent Order'}</span>
                  </div>
                  {viewingOrder.deliveryStatus === 'FAILED' || viewingOrder.deliveryStatus === 'FAILED_PERMANENT' ? (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Delivery:</span>
                      <Badge variant="error" className="text-[11px] px-2 py-0.5 font-normal">{viewingOrder.deliveryStatus}</Badge>
                    </div>
                  ) : null}
                  {viewingOrder.notes && (
                    <div className="col-span-2">
                      <span className="text-muted-foreground">Notes:</span>
                      <p className="mt-0.5 text-xs">{viewingOrder.notes}</p>
                    </div>
                  )}
                </div>
                 <div className="mt-3 space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">Items ({viewingOrder.items.length})</p>
                  {viewingOrder.items.map((item, idx) => {
                    const viewProduct = allProducts.length > 0 ? productsById[item.productId] : undefined;
                    // Prefer the discount fields returned by the new backend.
                    // Fall back to computing from unitPrice vs product.price for
                    // older backends that don't return discountType/discountValue.
                    const serverHasDiscount = item.discountType != null && item.discountValue != null && item.discountValue > 0;
                    const productOriginalPrice = viewProduct?.price;
                    const computedDiscount = !serverHasDiscount && productOriginalPrice != null && item.unitPrice < productOriginalPrice;
                    const effectiveOriginalUnit = serverHasDiscount && viewProduct?.price
                      ? viewProduct.price
                      : (productOriginalPrice ?? item.unitPrice);
                    const hasDiscount = serverHasDiscount || computedDiscount;
                    const effectiveDiscountType = serverHasDiscount
                      ? item.discountType
                      : (computedDiscount ? 'PERCENTAGE' : null);
                    const effectiveDiscountValue = serverHasDiscount
                      ? item.discountValue
                      : (computedDiscount && productOriginalPrice
                        ? Math.round((1 - item.unitPrice / productOriginalPrice) * 10000) / 100
                        : 0);
                    const originalSubtotal = effectiveOriginalUnit * item.quantity;
                    const itemSavings = originalSubtotal - item.subtotal;
                    return (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-lg border px-3 py-2.5',
                        hasDiscount
                          ? 'border-emerald-500/30 bg-emerald-500/[0.06]'
                          : 'border-border bg-muted/30'
                      )}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-9 h-9 rounded-md overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                            {viewProduct && viewProduct.imageUrls.length > 0 ? (
                              <img src={viewProduct.imageUrls[0]} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-4 h-4 text-muted-foreground/40" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <p className="text-xs font-medium truncate">{item.productName}</p>
                              {hasDiscount && (
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/40 text-emerald-700 bg-emerald-500/10"
                                >
                                  <Tag className="h-2.5 w-2.5 mr-0.5" /> Discounted
                                </Badge>
                              )}
                            </div>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {item.productItemCode} · qty {item.quantity}
                            </p>
                          </div>
                        </div>
                        <DiscountDetails
                          compact
                          price={originalSubtotal}
                          discountType={effectiveDiscountType}
                          discountValue={effectiveDiscountType === 'FIXED' ? effectiveDiscountValue * item.quantity : effectiveDiscountValue}
                          className="justify-end"
                        />
                      </div>
                      {hasDiscount && (
                        <div className="mt-2 ml-12 grid grid-cols-3 gap-2 text-[11px]">
                          <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-1.5">
                            <p className="text-emerald-700/80 text-[10px] uppercase tracking-wider">Discount</p>
                            <p className="font-semibold text-emerald-700 tabular-nums">
                              {effectiveDiscountType === 'PERCENTAGE'
                                ? `${effectiveDiscountValue}% off`
                                : `LKR ${effectiveDiscountValue} off`}
                              {computedDiscount && <span className="text-muted-foreground font-normal"> (est.)</span>}
                            </p>
                          </div>
                          <div className="rounded-md bg-muted/40 border border-border px-2 py-1.5">
                            <p className="text-muted-foreground text-[10px] uppercase tracking-wider">Unit Price</p>
                            <p className="font-medium tabular-nums">
                              <span className="text-muted-foreground/60 line-through mr-1">
                                {effectiveOriginalUnit.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                              <span className="text-foreground">
                                {item.unitPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </p>
                          </div>
                          <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 px-2 py-1.5">
                            <p className="text-emerald-700/80 text-[10px] uppercase tracking-wider">You Save</p>
                            <p className="font-semibold text-emerald-700 tabular-nums inline-flex items-center gap-1">
                              <TrendingDown className="h-2.5 w-2.5" />
                              LKR {itemSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </section>

              <Separator />

              {/* Agent Info */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <Users className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Agent Info</span>
                </div>
                {orderDetailLoading ? (
                  <SkeletonTable rows={3} />
                ) : orderAgent ? (
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Name:</span>
                      <span className="font-medium text-right">{orderAgent.fullName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Code:</span>
                      <span className="font-medium text-right">{orderAgent.agentCode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Email:</span>
                      <span className="text-right">{orderAgent.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium text-right tabular-nums">{orderAgent.phoneNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">District:</span>
                      <span className="font-medium text-right">{orderAgent.district}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Commission Rate:</span>
                      <span className="font-medium text-right tabular-nums">{orderAgent.commissionRate}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bank:</span>
                      <span className="text-right">{orderAgent.bankName}{orderAgent.bankAccountNumber ? ` / ${orderAgent.bankAccountNumber}` : ''}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge variant="outline" className={orderAgent.isActive ? 'text-brand-green-deep border-brand-green/30 text-[11px]' : 'text-muted-foreground border-gray-300 text-[11px]'}>
                        {orderAgent.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                  </div>
                ) : viewingOrder.orderSource === 'DIRECT' ? (
                  <div className="flex h-8 items-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 px-3 text-xs text-muted-foreground">
                    No agent — direct order
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">{viewingOrder.agentName}</p>
                )}
              </section>

              <Separator />

              {/* Customer Info */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Customer Info</span>
                </div>
                {orderDetailLoading ? (
                  <SkeletonTable rows={3} />
                ) : orderCustomer ? (
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Name:</span>
                      <span className="font-medium text-right">{orderCustomer.firstName} {orderCustomer.lastName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Phone:</span>
                      <span className="font-medium text-right tabular-nums">{orderCustomer.phoneNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Email:</span>
                      <span className="text-right">{orderCustomer.email || '-'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Total Orders:</span>
                      <span className="font-medium text-right tabular-nums">{orderCustomer.totalOrders}</span>
                    </div>
                    {orderCustomer.address && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Address:</span>
                        <p className="mt-0.5 text-right">{[orderCustomer.address.street, orderCustomer.address.city, orderCustomer.address.district].filter(Boolean).join(', ') || '-'}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {viewingOrder.customerName || viewingOrder.customerPhone
                      ? 'Customer data not found'
                      : 'No customer associated'}
                  </p>
                )}
              </section>

              <Separator />

              {/* Actions */}
              <div className="flex gap-2 flex-wrap pt-1">
                {viewingOrder.status === 'PENDING' && (
                  <>
                    <Button size="sm" variant="default" onClick={() => handleStatusChange(viewingOrder.id, 'CONFIRMED')}>
                      Confirm
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => handleCancelOrder(viewingOrder.id)}>
                      Cancel
                    </Button>
                  </>
                )}
                {viewingOrder.status === 'CONFIRMED' && (
                  <Button size="sm" variant="outline" onClick={() => handleStatusChange(viewingOrder.id, 'PROCESSING')}>
                    Start Processing
                  </Button>
                )}
                {viewingOrder.status === 'PROCESSING' && (
                  <Button size="sm" variant="outline" onClick={() => handleStatusChange(viewingOrder.id, 'SHIPPED')}>
                    Mark Shipped
                  </Button>
                )}

              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!orderConfirm} onOpenChange={(open) => { if (!open) setOrderConfirm(null); }}>
        {orderConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm Status Change'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Are you sure you want to cancel this order?'
                  : `Change order status to ${orderConfirm.status}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={orderConfirm.action === 'cancel' ? 'destructive' : 'default'} onClick={handleOrderConfirm}>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
