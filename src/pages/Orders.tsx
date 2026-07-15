import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { orderService, type OrderResponse, type OrderStatus, type CreateOrderRequest, type PaymentMethod, type PaymentStatus, type RecordPaymentRequest } from '../services/orderService';
import { agentService, type AgentResponse } from '../services/agentService';
import { customerService, type CustomerResponse } from '../services/customerService';
import { reportService, type OrderSummary } from '../services/reportService';
import { productService, computeEffectivePrice, type ProductResponse } from '../services/productService';
import { comboService } from '@/services/comboService';
import type { ComboResponse } from '@/types/combo';
import { DiscountDetails } from '../components/DiscountDetails';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { MetricCard } from '@/components/ui/metric-card';
import { KpiSquircleIcon } from '@/components/dashboard/KpiSquircleIcon';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { SkeletonCard, SkeletonTable } from '@/components/ui/skeleton';
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { ClipboardList, ClipboardCheck, ClipboardX, Clock, Truck, Package, FileText, Tag, Shield, Loader2, Receipt, Filter, CircleAlert, Hash, CheckCircle, XCircle, Undo2 } from 'lucide-react'
import { PlusIcon, SearchIcon, ExternalLinkIcon, XIcon, ChevronLeftIcon, ChevronRightIcon, CheckIcon, UsersIcon, UserIcon, ShoppingCartIcon, TriangleAlertIcon, TrendingDownIcon, WalletIcon, PlayIcon } from '@animateicons/react/lucide';
import { cn } from '@/lib/utils';
import { downloadBlob } from '@/lib/download';
import { motion, useReducedMotion } from 'motion/react'
import { staggerContainer } from '../lib/animation'
import { useAuthStore } from '@/stores/authStore'
import { useTourStep } from '@/hooks/useTourStep'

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

const PAYMENT_STATUS_OPTIONS: { value: PaymentStatus; label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }[] = [
  { value: 'PAID', label: 'Paid', variant: 'success' },
  { value: 'PARTIALLY_PAID', label: 'Partial', variant: 'warning' },
  { value: 'UNPAID', label: 'Unpaid', variant: 'error' },
  { value: 'REFUNDED', label: 'Refunded', variant: 'neutral' },
];

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'COD',
  BANK_TRANSFER: 'Bank Transfer',
  CREDIT: 'Credit',
  CARD_PAYMENT: 'Card Payment',
};

const ITEMS_PER_PAGE = 10

const FULFILLMENT_STYLES: Record<OrderStatus, { icon: React.ComponentType<{ className?: string }>; bg: string; text: string; label: string }> = {
  PENDING:      { icon: Clock,          bg: '#FAEEDA', text: '#633806', label: 'Pending' },
  CONFIRMED:    { icon: CheckIcon,          bg: '#E0F2F1', text: '#004D40', label: 'Confirmed' },
  PROCESSING:   { icon: PlayIcon,           bg: '#F0EDFA', text: '#4A2C8A', label: 'Processing' },
  SHIPPED:      { icon: Truck,          bg: '#E6F1FB', text: '#0C447C', label: 'Shipped' },
  DELIVERED:    { icon: CheckCircle,    bg: '#EAF3DE', text: '#27500A', label: 'Delivered' },
  CANCELLED:    { icon: XCircle,        bg: '#FCEBEB', text: '#791F1F', label: 'Cancelled' },
  RETURNED:     { icon: Undo2,          bg: '#FCEBEB', text: '#791F1F', label: 'Returned' },
  FAILED:       { icon: TriangleAlertIcon,  bg: '#FCEBEB', text: '#791F1F', label: 'Failed' },
};

const FULFILLMENT_BADGE_VARIANT: Record<OrderStatus, "success" | "warning" | "error" | "info" | "neutral"> = {
  PENDING: 'warning',
  CONFIRMED: 'info',
  PROCESSING: 'info',
  SHIPPED: 'info',
  DELIVERED: 'success',
  CANCELLED: 'error',
  RETURNED: 'neutral',
  FAILED: 'error',
};

export default function Orders() {
  useTourStep('/orders')
  const [searchParams, setSearchParams] = useSearchParams();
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
  
  const [aggregateStats, setAggregateStats] = useState<OrderSummary | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [outOfStockCount, setOutOfStockCount] = useState(0);
  const [allProducts, setAllProducts] = useState<ProductResponse[]>([]);
  const [orderConfirm, setOrderConfirm] = useState<{ action: 'status' | 'cancel' | 'return'; orderId: string; status?: OrderStatus } | null>(null);

  const [formData, setFormData] = useState({
    agentCode: '',
    customerPhoneNumber: '',
    paymentMethod: '' as PaymentMethod | '',
    paidAmount: '',
    notes: '',
  });
  const [isDirectOrder, setIsDirectOrder] = useState(false);
  const [orderItems, setOrderItems] = useState<Array<{ productItemCode: string; quantity: number; discountType?: 'PERCENTAGE' | 'FIXED'; discountValue?: number; applyDiscount?: boolean; comboId?: string; comboName?: string; hasFreeProductRule?: boolean; freeProductPrice?: number; comboPrice?: number; applyFreeProductAsDiscount?: boolean }>>([]);
  const orderItemsRef = useRef(orderItems);
  useEffect(() => { orderItemsRef.current = orderItems; }, [orderItems]);
  const formDataRef = useRef(formData);
  useEffect(() => { formDataRef.current = formData; }, [formData]);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [showNotes, setShowNotes] = useState(!!formData.notes);
  const currentUser = useAuthStore(s => s.user);
  const isAdmin = currentUser?.role === 'ADMIN' || currentUser?.role === 'SUPER_ADMIN';

  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [recordPaymentAmount, setRecordPaymentAmount] = useState('');
  const [recordPaymentMethod, setRecordPaymentMethod] = useState<PaymentMethod>('CASH');
  const [recordingPayment, setRecordingPayment] = useState(false);

  const [agentSearch, setAgentSearch] = useState('');
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [searchingAgents, setSearchingAgents] = useState(false);
  const [searchedAgents, setSearchedAgents] = useState<AgentResponse[]>([]);
  const agentRef = useRef<HTMLDivElement>(null);

  const [customers] = useState<CustomerResponse[]>([]);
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

  // Combo search
  const [itemMode, setItemMode] = useState<'product' | 'combo'>('product');
  const [comboSearch, setComboSearch] = useState('');
  const [searchingCombos, setSearchingCombos] = useState(false);
  const [searchedCombos, setSearchedCombos] = useState<ComboResponse[]>([]);
  const [showComboDropdown, setShowComboDropdown] = useState(false);
  const comboSearchIdRef = useRef(0);
  const comboRef = useRef<HTMLDivElement>(null);

  const fetchOrdersIdRef = useRef(0);
  const orderDetailLoadingRef = useRef<string | null>(null);
  const agentSearchIdRef = useRef(0);
  const customerSearchIdRef = useRef(0);
  const productSearchIdRef = useRef(0);
  const hasUnsavedCreateChanges = useMemo(() => {
    return !!(agentSearch || customerSearch || formData.paymentMethod || formData.notes || orderItems.some(i => i.productItemCode));
  }, [agentSearch, customerSearch, formData.paymentMethod, formData.notes, orderItems]);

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
      if (comboRef.current && !comboRef.current.contains(e.target as Node)) {
        setShowComboDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced search for agents
  useEffect(() => {
    const searchId = ++agentSearchIdRef.current;
    const timer = setTimeout(() => {
      if (agentSearch.trim()) {
        setSearchingAgents(true);
        agentService.searchAgents(agentSearch.trim())
          .then(results => {
            if (searchId !== agentSearchIdRef.current) return;
            setSearchedAgents(results);
          })
          .catch(() => {
            if (searchId === agentSearchIdRef.current) {
              setSearchedAgents([]);
              toast.error('Agent search failed');
            }
          })
          .finally(() => {
            if (searchId === agentSearchIdRef.current) setSearchingAgents(false);
          });
      } else {
        setSearchedAgents([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [agentSearch]);

  // Debounced search for customers
  useEffect(() => {
    const searchId = ++customerSearchIdRef.current;
    const timer = setTimeout(() => {
      if (customerSearch.trim()) {
        setSearchingCustomers(true);
        customerService.searchCustomers(customerSearch.trim())
          .then(results => {
            if (searchId !== customerSearchIdRef.current) return;
            setSearchedCustomers(results);
          })
          .catch(() => {
            if (searchId === customerSearchIdRef.current) {
              setSearchedCustomers([]);
              toast.error('Customer search failed');
            }
          })
          .finally(() => {
            if (searchId === customerSearchIdRef.current) setSearchingCustomers(false);
          });
      } else {
        setSearchedCustomers([]);
      }
    }, 300);
    return () => clearTimeout(timer);
    }, [customerSearch]);

  // Debounced search for products (per row)
  useEffect(() => {
    const batchId = ++productSearchIdRef.current;
    const timers: ReturnType<typeof setTimeout>[] = [];
    productSearch.forEach((search, idx) => {
      const timer = setTimeout(() => {
        if (search.trim()) {
          setSearchingProducts(prev => ({ ...prev, [idx]: true }));
          productService.searchProductsAdvanced(search.trim())
            .then(results => {
              if (batchId !== productSearchIdRef.current) return;
              setSearchedProducts(prev => ({ ...prev, [idx]: results }));
            })
            .catch(() => {
              if (batchId === productSearchIdRef.current) {
                setSearchedProducts(prev => ({ ...prev, [idx]: [] }));
                toast.error('Product search failed');
              }
            })
            .finally(() => {
              if (batchId === productSearchIdRef.current) {
                setSearchingProducts(prev => ({ ...prev, [idx]: false }));
              }
            });
        } else {
          setSearchedProducts(prev => ({ ...prev, [idx]: [] }));
        }
      }, 300);
      timers.push(timer);
    });
    return () => timers.forEach(clearTimeout);
  }, [productSearch]);

  // Debounced search for combos
  useEffect(() => {
    const searchId = ++comboSearchIdRef.current;
    const timer = setTimeout(() => {
      if (comboSearch.trim()) {
        setSearchingCombos(true);
        comboService.getActiveCombos(0, 20)
          .then(data => {
            if (searchId !== comboSearchIdRef.current) return;
            const q = comboSearch.trim().toLowerCase();
            setSearchedCombos(data.content.filter(c => c.name.toLowerCase().includes(q)));
          })
          .catch(() => { if (searchId === comboSearchIdRef.current) setSearchedCombos([]); })
          .finally(() => { if (searchId === comboSearchIdRef.current) setSearchingCombos(false); });
      } else {
        setSearchedCombos([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [comboSearch]);

  const handleAddCombo = (combo: ComboResponse) => {
    const hasFreeRule = combo.rule?.ruleType === 'FREE_PRODUCT';
    const newItems = combo.items.map(ci => ({
      productItemCode: ci.productItemCode,
      quantity: ci.quantity,
      comboId: combo.id,
      comboName: combo.name,
      hasFreeProductRule: hasFreeRule,
      freeProductPrice: hasFreeRule ? (combo.rule?.freeProductPrice ?? 0) : undefined,
      comboPrice: combo.comboPrice,
    }));
    setOrderItems(prev => [...prev, ...newItems]);
    setProductSearch(prev => [...prev, ...newItems.map(() => '')]);
    setComboSearch('');
    setShowComboDropdown(false);
    toast.success(`${combo.name} added (${newItems.length} items)`);
  };

  const pageParam = searchParams.get('page') || '1';
  const statusParam = searchParams.get('status') || '';
  const sortParam = (searchParams.get('sort') as 'asc' | 'desc') || 'desc';

  const fetchOrders = useCallback(async (p: number, s: string, sort: string) => {
    const fetchId = ++fetchOrdersIdRef.current;
    try {
      setLoading(true);
      setCurrentPage(p);
      const res = await orderService.getAllOrdersPaginated({
        page: p - 1,
        size: ITEMS_PER_PAGE,
        status: s || undefined,
        sort: `createdAt,${sort}`,
      });
      if (fetchId !== fetchOrdersIdRef.current) return;
      setOrders(res.content);
      setTotalElements(res.totalElements);
      setTotalPagesState(res.totalPages);
    } catch (err) {
      if (fetchId !== fetchOrdersIdRef.current) return;
      console.error('Failed to load orders:', err);
      toast.error('Could not load orders.');
    } finally {
      if (fetchId === fetchOrdersIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders(parseInt(pageParam), statusParam, sortParam); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pageParam, statusParam, sortParam, fetchOrders])

  useEffect(() => {
    let cancelled = false;
    reportService.getOrderSummary(periodFilter || undefined).then(r => {
      if (!cancelled) setAggregateStats(r);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [statusParam, periodFilter]);

  useEffect(() => {
    if (!orderIdParam) return;
    let cancelled = false;
    orderService.getOrderById(orderIdParam)
      .then(order => { if (!cancelled) setViewingOrder(order); })
      .catch(() => { if (!cancelled) toast.error('Order not found'); });
    return () => { cancelled = true; };
  }, [orderIdParam]);

  useEffect(() => {
    if (!viewingOrder) return;
    const orderId = viewingOrder.id;
    orderDetailLoadingRef.current = orderId;
    setOrderAgent(null);
    setOrderCustomer(null);
    setAllProducts([]);
    Promise.resolve().then(() => {
      if (orderDetailLoadingRef.current === orderId) {
        setOrderDetailLoading(true);
      }
    });
    const loadAgent = viewingOrder.agentId
      ? agentService.getAgentById(viewingOrder.agentId).then(a => { if (orderDetailLoadingRef.current === orderId) setOrderAgent(a); }).catch(() => {})
      : Promise.resolve();
    const loadCustomer = viewingOrder.customerId
      ? customerService.getCustomerById(viewingOrder.customerId).then(c => { if (orderDetailLoadingRef.current === orderId) setOrderCustomer(c); }).catch(() => {})
      : Promise.resolve();
    productService.getActiveProducts().then(p => { if (orderDetailLoadingRef.current === orderId) setAllProducts(p); }).catch(() => {});
    Promise.all([loadAgent, loadCustomer]).finally(() => {
      if (orderDetailLoadingRef.current === orderId) {
        setOrderDetailLoading(false);
      }
    });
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
    setFormData({ agentCode: '', customerPhoneNumber: '', paymentMethod: '', paidAmount: '', notes: '' });
    setAgentSearch('');
    setCustomerSearch('');
    setSearchedAgents([]);
    setSearchedCustomers([]);
    setSelectedCustomerId(null);
    setIsDirectOrder(false);
    setOrderItems([]);
    setFieldErrors({});
    setShowNotes(false);
    setProductSearch([]);
    setActiveProductIndex(null);
    setSearchedProducts({});
    try {
      const productsData = await productService.getActiveProducts();
      setProducts(productsData.filter(p => (p.inventory?.availableQuantity || 0) > 0));
      setOutOfStockCount(productsData.filter(p => (p.inventory?.availableQuantity || 0) === 0).length);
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
  // Mirrors the backend logic in Product.getPriceWithDiscount():
  // the product's own (catalog) discount is applied first via
  // computeEffectivePrice, then any per-order admin discount layers on top.
  const orderSummary = useMemo(() => {
    let originalSubtotal = 0;
    let discountedSubtotal = 0;
    const countedCombos = new Set<string>();
    for (const item of orderItems) {
      if (!item.productItemCode || !item.quantity) continue;
      if (item.comboId) {
        if (countedCombos.has(item.comboId)) continue;
        countedCombos.add(item.comboId);
        const basePrice = item.comboPrice ?? 0;
        const deduction = item.applyFreeProductAsDiscount ? (item.freeProductPrice ?? 0) : 0;
        originalSubtotal += basePrice;
        discountedSubtotal += Math.max(0, basePrice - deduction);
      } else {
        const p = productsByCode[item.productItemCode];
        if (!p) continue;
        const originalLine = p.price * item.quantity;
        originalSubtotal += originalLine;
        const effectiveBase = computeEffectivePrice(p.price, p.discountType, p.discountValue);
        if (item.applyDiscount && item.discountType && item.discountValue) {
          const discounted = item.discountType === 'PERCENTAGE'
            ? effectiveBase * (1 - item.discountValue / 100)
            : Math.max(0, effectiveBase - item.discountValue);
          discountedSubtotal += discounted * item.quantity;
        } else {
          discountedSubtotal += effectiveBase * item.quantity;
        }
      }
    }
    return {
      originalSubtotal,
      discountedSubtotal,
      totalSavings: originalSubtotal - discountedSubtotal,
    };
  }, [orderItems, productsByCode]);

  const clearFieldError = (field: string) => {
    setFieldErrors(prev => ({ ...prev, [field]: '' }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const currentItems = orderItemsRef.current;
    const currentFormData = formDataRef.current;
    const isDirect = isDirectOrder;
    const errors: Record<string, string> = {};

    if (!isDirect && !currentFormData.agentCode) {
      errors.agent = 'Please select an agent';
    }
    if (!currentFormData.paymentMethod) {
      errors.paymentMethod = 'Please select a payment method';
    }
    if (!currentFormData.customerPhoneNumber.trim()) {
      errors.customerPhone = 'Please enter a customer phone number';
    } else if (!/^0\d{9}$/.test(currentFormData.customerPhoneNumber.trim())) {
      errors.customerPhone = 'Phone number must be 10 digits starting with 0';
    }
    if (currentItems.length === 0) {
      errors.products = 'Please add at least one product';
    }
    const validItems = currentItems.filter(i => i.productItemCode && i.quantity > 0);
    if (validItems.length === 0 && !errors.products) {
      errors.products = 'Please add at least one valid product';
    }

    // Client-side stock validation
    for (const item of validItems) {
        if (item.comboId) continue;
        let product: ProductResponse | undefined = productsByCode[item.productItemCode];
      if (!product) {
        for (const results of Object.values(searchedProducts)) {
          product = results.find(p => p.itemCode === item.productItemCode);
          if (product) break;
        }
      }
      if (!product) continue;
      const available = product.inventory?.availableQuantity ?? 0;
      if (item.quantity > available) {
        errors.products = `Only ${available} &ldquo;${product.name}&rdquo; in stock`;
        break;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      toast.error('Please fix the errors highlighted below');
      return;
    }
    setFieldErrors({});

    // Build request items with optional discount fields
    // Build request items with optional discount fields and comboId
    const requestItems: CreateOrderRequest['items'] = validItems.map(i => ({
      productItemCode: i.productItemCode,
      quantity: i.quantity,
      ...(i.comboId ? { comboId: i.comboId } : {}),
      ...(i.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
      ...(i.applyDiscount && i.discountType && i.discountValue != null && i.discountValue > 0
        ? { discountType: i.discountType, discountValue: i.discountValue }
        : {}),
    }));

    try {
      setSubmitting(true);
      const request: CreateOrderRequest = {
        ...(isDirect ? {} : { agentCode: currentFormData.agentCode }),
        customerPhoneNumber: currentFormData.customerPhoneNumber.trim(),
        paymentMethod: currentFormData.paymentMethod as PaymentMethod,
        ...(currentFormData.paymentMethod === 'CREDIT' && currentFormData.paidAmount ? { paidAmount: parseFloat(currentFormData.paidAmount) } : {}),
        notes: currentFormData.notes || undefined,
        items: requestItems,
      };
      await orderService.createOrder(request);
      closeModal();
      await fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
      toast.success('Order created');
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to create order';
      toast.error(message);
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

  const handleReturnOrder = (orderId: string) => {
    setOrderConfirm({ action: 'return', orderId });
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
        const updated = await orderService.cancelOrder(orderConfirm.orderId);
        setViewingOrder(updated);
        fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
        toast.success('Order cancelled');
      } else if (orderConfirm.action === 'return') {
        const updated = await orderService.returnOrder(orderConfirm.orderId);
        setViewingOrder(updated);
        fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
        toast.success('Order returned');
      }
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update order';
      toast.error(message);
    } finally {
      setOrderConfirm(null);
    }
  };

  const handleDownloadInvoice = async (orderId: string) => {
    try {
      const blob = await orderService.downloadInvoice(orderId);
      downloadBlob(blob, `invoice-${orderId}.pdf`);
      toast.success('Invoice downloaded');
    } catch {
      toast.error('Could not download invoice.');
    }
  };

  const handleDownloadReceipt = async (orderId: string) => {
    try {
      const blob = await orderService.downloadReceipt(orderId);
      downloadBlob(blob, `receipt-${orderId}.pdf`);
      toast.success('Receipt downloaded');
    } catch {
      toast.error('Could not download receipt.');
    }
  };

  const handleDownloadShippingLabel = async (orderId: string) => {
    try {
      const blob = await orderService.downloadShippingLabel(orderId);
      downloadBlob(blob, `shipping-label-${orderId}.pdf`);
      toast.success('Shipping label downloaded');
    } catch {
      toast.error('Could not download shipping label.');
    }
  };

  const handleRecordPayment = async () => {
    if (!viewingOrder) return;
    const amount = parseFloat(recordPaymentAmount);
    if (!recordPaymentAmount || amount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }
    if (amount > viewingOrder.outstandingBalance) {
      toast.error('Payment amount cannot exceed the outstanding balance');
      return;
    }
    try {
      setRecordingPayment(true);
      const data: RecordPaymentRequest = {
        amount,
        paymentMethod: recordPaymentMethod,
      };
      const updated = await orderService.recordPayment(viewingOrder.id, data);
      setViewingOrder(updated);
      setRecordPaymentOpen(false);
      setRecordPaymentAmount('');
      setRecordPaymentMethod('CASH');
      toast.success('Payment recorded successfully');
      await fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to record payment';
      toast.error(message);
    } finally {
      setRecordingPayment(false);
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
      const created = new Date(o.createdAt).getTime()
      const now = Date.now() // eslint-disable-line react-hooks/purity
      const ms = {
        '1m': 30 * 24 * 60 * 60 * 1000,
        '3m': 90 * 24 * 60 * 60 * 1000,
        '6m': 180 * 24 * 60 * 60 * 1000,
        '12m': 365 * 24 * 60 * 60 * 1000,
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
    { label: 'Total', count: aggregateStats?.totalOrders ?? totalElements, icon: () => <KpiSquircleIcon icon={ClipboardList} gradient="from-blue-400 to-blue-600" size="sm" /> },
    { label: 'Pending', count: aggregateStats?.pendingCount ?? orders.filter(o => o.status === 'PENDING').length, icon: () => <KpiSquircleIcon icon={Clock} gradient="from-yellow-400 to-amber-500" size="sm" /> },
    { label: 'Delivered', count: aggregateStats?.deliveredCount ?? orders.filter(o => o.status === 'DELIVERED').length, icon: () => <KpiSquircleIcon icon={ClipboardCheck} gradient="from-emerald-400 to-emerald-600" size="sm" /> },
    { label: 'Cancelled', count: (aggregateStats ? aggregateStats.cancelledCount + aggregateStats.returnedCount : orders.filter(o => o.status === 'CANCELLED' || o.status === 'RETURNED').length), icon: () => <KpiSquircleIcon icon={ClipboardX} gradient="from-red-400 to-red-600" size="sm" /> },
  ]

  if (loading) return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        <SkeletonCard /><SkeletonCard /><SkeletonCard /><SkeletonCard />
      </div>
      <SkeletonTable rows={10} />
    </div>
  );

  return (
    <div className="flex flex-col h-full overflow-hidden p-6">
      {/* Header */}
      <div className="shrink-0 pb-6 space-y-4 border-b border-border">
        <div data-tour="orders-filters" className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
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
          <Popover>
              <PopoverTrigger render={<Button variant="outline" size="sm" className="h-8 gap-1.5"><Filter className="h-3.5 w-3.5" />Filters</Button>} />
              <PopoverContent align="end" className="w-56 p-3 space-y-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Sort By</p>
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
                  <SelectTrigger className="w-full h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="desc">Newest First</SelectItem>
                    <SelectItem value="asc">Oldest First</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1.5">Period</p>
                <Select value={periodFilter} onValueChange={(v) => setPeriodFilter(v ?? '')}>
                  <SelectTrigger className="w-full h-8 text-xs">
                    <SelectValue placeholder="All Time" />
                  </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">All Time</SelectItem>
                      <SelectItem value="1m">1 Month</SelectItem>
                      <SelectItem value="3m">3 Months</SelectItem>
                      <SelectItem value="6m">6 Months</SelectItem>
                      <SelectItem value="12m">12 Months</SelectItem>
                    </SelectContent>
                </Select>
              </div>
            </PopoverContent>
          </Popover>
          {(searchParams.get('sort') && searchParams.get('sort') !== 'desc') || periodFilter ? (
            <span className="size-1.5 rounded-full bg-primary ml-[-6px] mt-[-6px] shrink-0" />
          ) : null}
          <Button onClick={openCreateModal} size="sm" className="gap-1.5 h-8 ml-auto" data-testid="create-order-button">
            <PlusIcon className="h-3.5 w-3.5" /> Create Order
          </Button>
        </div>

        {/* Stats */}
        <motion.div variants={staggerContainer} initial="hidden" animate="visible" className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          {orderStats.map(s => (
            <motion.div key={s.label}>
              <MetricCard icon={s.icon} variant="squircle" label={s.label} value={s.count} size="sm" />
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Order list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {filteredOrders.length === 0 ? (
          (searchOrder || periodFilter || searchParams.get('status'))
            ? <EmptyState icon={SearchIcon} title="No orders match your filter" description="Try adjusting your search or filter criteria" />
            : <EmptyState icon={ShoppingCartIcon} title="No orders yet" description="Create your first order to get started" />
        ) : (
          <div data-tour="orders-status" className="overflow-hidden rounded-xl border border-border/50">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Order #</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Customer</TableHead>
                  <TableHead className="px-6 bg-transparent text-right text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Total</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Payment</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Status</TableHead>
                  <TableHead className="px-6 bg-transparent text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Date</TableHead>
                  <TableHead data-tour="orders-actions" className="px-6 bg-transparent text-right w-[80px] text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <tbody className="[&_tr:last-child]:border-0">
                {filteredOrders.map(order => (
                  <TableRow key={order.id} className="group">
                    <TableCell className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 text-xs tabular-nums"><Hash className="h-3 w-3 text-muted-foreground shrink-0" />{order.orderNumber}</span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      {order.customerName ? (
                        <>
                          <span className="text-sm font-medium">{order.customerName}</span>
                          {order.customerPhone && (
                            <p className="text-xs text-muted-foreground tabular-nums">{order.customerPhone}</p>
                          )}
                        </>
                      ) : order.customerPhone ? (
                        <span className="text-sm font-medium tabular-nums">{order.customerPhone}</span>
                      ) : (
                        <span className="text-sm text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="px-6 py-4 text-right font-medium tabular-nums text-sm">
                      LKR {order.totalAmount.toLocaleString()}
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={PAYMENT_STATUS_OPTIONS.find(p => p.value === order.paymentStatus)?.variant || 'neutral'} className="text-xs px-2 py-0.5 font-normal">
                          {order.paymentStatus}
                        </Badge>
                        {order.paymentStatus === 'PARTIALLY_PAID' && order.outstandingBalance > 0 && (
                          <span className="text-xs text-muted-foreground tabular-nums">LKR {order.outstandingBalance.toLocaleString()} due</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div className="flex items-center gap-1.5">
                        {(() => { const s = FULFILLMENT_STYLES[order.status]; const Icon = s.icon; return (
                          <Badge variant={FULFILLMENT_BADGE_VARIANT[order.status]} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 font-normal">
                            <Icon className="h-3 w-3" />
                            {s.label}
                          </Badge>
                        ); })()}
                        {(order.deliveryStatus === 'FAILED' || order.deliveryStatus === 'FAILED_PERMANENT') && (
                          <Tooltip>
                            <TooltipTrigger>
                              <CircleAlert className="h-3.5 w-3.5 text-red-500 shrink-0" />
                            </TooltipTrigger>
                            <TooltipContent>Delivery {order.deliveryStatus === 'FAILED_PERMANENT' ? 'permanently failed' : 'failed'}</TooltipContent>
                          </Tooltip>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <span className="text-xs tabular-nums">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </span>
                    </TableCell>
                    <TableCell className="px-6 py-4">
                      <div className="flex items-center justify-end gap-2 opacity-70 group-hover:opacity-100 transition-opacity">
                        {order.status === 'PENDING' && (
                          <>
                            <div className="flex flex-col items-center gap-0.5">
                              <Button size="icon-sm" onClick={() => { setViewingOrder(order); handleStatusChange(order.id, 'CONFIRMED') }} data-testid="row-confirm-button">
                                <CheckIcon className="size-3.5" />
                              </Button>
                              <span className="text-[9px] text-muted-foreground">Confirm</span>
                            </div>
                            <div className="flex flex-col items-center gap-0.5">
                              <Button size="icon-sm" variant="destructive" onClick={() => { setViewingOrder(order); handleCancelOrder(order.id) }} data-testid="row-cancel-button">
                                <XIcon className="size-3.5" />
                              </Button>
                              <span className="text-[9px] text-muted-foreground">Cancel</span>
                            </div>
                          </>
                        )}
                        {order.status === 'CONFIRMED' && (
                          <div className="flex flex-col items-center gap-0.5">
                            <Button size="icon-sm" variant="outline" onClick={() => { setViewingOrder(order); handleStatusChange(order.id, 'PROCESSING') }} data-testid="row-process-button">
                              <PlayIcon className="size-3.5" />
                            </Button>
                            <span className="text-[9px] text-muted-foreground">Process</span>
                          </div>
                        )}
                        {order.status === 'PROCESSING' && (
                          <div className="flex flex-col items-center gap-0.5">
                            <Button size="icon-sm" variant="outline" onClick={() => { setViewingOrder(order); handleStatusChange(order.id, 'SHIPPED') }} data-testid="row-ship-button">
                              <Truck className="size-3.5" />
                            </Button>
                            <span className="text-[9px] text-muted-foreground">Ship</span>
                          </div>
                        )}
                        <div className="flex flex-col items-center gap-0.5">
                          <Button variant="ghost" size="icon-sm" onClick={() => { setViewingOrder(order); setSearchParams(prev => { const next = new URLSearchParams(prev); next.set('mode', 'view'); next.set('orderId', order.id); return next }) }} data-testid="view-order-button">
                            <ExternalLinkIcon className="size-3.5" />
                          </Button>
                          <span className="text-[9px] text-muted-foreground">View</span>
                        </div>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </tbody>
            </Table>
          </div>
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
              <ChevronLeftIcon className="size-4" /> Previous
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
              Next <ChevronRightIcon className="size-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Create Order Dialog */}
      <Dialog open={mode === 'create'} onOpenChange={(open) => { if (!open) { if (hasUnsavedCreateChanges) { if (window.confirm('You have unsaved changes. Are you sure you want to close?')) closeModal(); } else { closeModal(); } } }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <DialogTitle className="text-base">Create Order</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Select an agent, customer, and products</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => { if (hasUnsavedCreateChanges) { if (window.confirm('You have unsaved changes. Are you sure you want to close?')) closeModal(); } else { closeModal(); } }}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
            {/* Order Information */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Information</span>
                <div className="ml-auto flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Direct Order</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isDirectOrder}
                    data-testid="direct-order-toggle"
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
                    <Label htmlFor="agent-search" className="text-xs text-muted-foreground mb-1.5 block">Agent *</Label>
                    <div className="relative">
                      <Input
                        id="agent-search"
                        value={agentSearch}
                        onChange={(e) => { clearFieldError('agent'); setAgentSearch(e.target.value); setShowAgentDropdown(true); }}
                        onFocus={() => setShowAgentDropdown(true)}
                        placeholder="Search by code, name, phone, or email..."
                        className={cn("h-8 text-sm pr-8", fieldErrors.agent && 'border-destructive')}
                        data-testid="agent-search-input"
                        aria-invalid={!!fieldErrors.agent}
                        aria-describedby={fieldErrors.agent ? 'agent-error' : undefined}
                      />
                      {formData.agentCode && !agentSearch && (
                        <p className="text-xs text-muted-foreground mt-1">Selected: {formData.agentCode}</p>
                      )}
                      {fieldErrors.agent && <p id="agent-error" className="text-xs text-destructive mt-1" role="alert">{fieldErrors.agent}</p>}
                      {showAgentDropdown && (
                        <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                          {searchingAgents ? (
                            <div className="p-4 flex items-center justify-center">
                              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                              <span className="ml-2 text-xs text-muted-foreground">Searching agents...</span>
                            </div>
                          ) : searchedAgents.length === 0 && agentSearch.trim() ? (
                            <EmptyState icon={UsersIcon} title="No agents found" size="sm" />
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
                              {formData.agentCode === a.agentCode && <CheckIcon className="h-3 w-3 ml-auto text-primary" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={customerRef}>
                  <Label htmlFor="customer-search" className="text-xs text-muted-foreground mb-1.5 block">Customer *</Label>
                  <div className="relative">
                    <Input
                      id="customer-search"
                      value={customerSearch}
                      onChange={(e) => {
                        const val = e.target.value;
                        clearFieldError('customerPhone');
                        setCustomerSearch(val);
                        if (selectedCustomerId) setSelectedCustomerId(null);
                        setFormData({ ...formData, customerPhoneNumber: val });
                        setShowCustomerDropdown(true);
                      }}
                      onFocus={() => setShowCustomerDropdown(true)}
                      placeholder="Search by name or phone..."
                      className={cn("h-8 text-sm pr-8", fieldErrors.customerPhone && 'border-destructive')}
                      data-testid="customer-search-input"
                      aria-invalid={!!fieldErrors.customerPhone}
                      aria-describedby={fieldErrors.customerPhone ? 'customer-error' : undefined}
                    />
                    {selectedCustomerId && !customerSearch && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Selected: {customers.find(c => c.id === selectedCustomerId)?.firstName}{' '}
                        {customers.find(c => c.id === selectedCustomerId)?.lastName} (
                        {customers.find(c => c.id === selectedCustomerId)?.phoneNumber})
                      </p>
                    )}
                    {fieldErrors.customerPhone && <p id="customer-error" className="text-xs text-destructive mt-1" role="alert">{fieldErrors.customerPhone}</p>}
                    {showCustomerDropdown && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                        {searchingCustomers ? (
                          <div className="p-4 flex items-center justify-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                            <span className="ml-2 text-xs text-muted-foreground">Searching customers...</span>
                          </div>
                        ) : searchedCustomers.length === 0 && customerSearch.trim() ? (
                          <EmptyState icon={UserIcon} title="No customers found" size="sm" />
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
                            {selectedCustomerId === c.id && <CheckIcon className="h-3 w-3 ml-auto text-primary" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Payment Method */}
            <section>
              <div className="flex items-center gap-2 mb-3">
                <WalletIcon className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Method</span>
              </div>
              <div className={`grid ${formData.paymentMethod === 'CREDIT' ? 'grid-cols-2' : 'grid-cols-1'} gap-3`}>
                <div>
                  <Label htmlFor="payment-method" className="text-xs text-muted-foreground mb-1.5 block">Payment Method *</Label>
                  <Select
                    value={formData.paymentMethod}
                    onValueChange={(v) => { clearFieldError('paymentMethod'); setFormData({ ...formData, paymentMethod: v as PaymentMethod }); }}
                  >
                    <SelectTrigger id="payment-method" className={cn("h-8 text-sm", fieldErrors.paymentMethod && 'border-destructive')} data-testid="payment-method-select" aria-invalid={!!fieldErrors.paymentMethod}>
                      <SelectValue placeholder="Select payment method" />
                    </SelectTrigger>
                    <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="COD">COD</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
                  <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                  <SelectItem value="CREDIT">Credit</SelectItem>
                    </SelectContent>
                  </Select>
                  {fieldErrors.paymentMethod && <p className="text-xs text-destructive mt-1" role="alert">{fieldErrors.paymentMethod}</p>}
                </div>
                {formData.paymentMethod === 'CREDIT' && (
                  <div>
                    <Label className="text-xs text-muted-foreground mb-1.5 block">Paid Amount (optional)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.paidAmount}
                      onChange={(e) => setFormData({ ...formData, paidAmount: e.target.value })}
                      placeholder="Enter upfront payment"
                      className="h-8 text-sm"
                      data-testid="paid-amount-input"
                    />
                  </div>
                )}
              </div>
            </section>

            <Separator />

            {/* Products */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Items</span>
                  <div className="flex items-center bg-muted rounded-lg p-0.5 ml-2">
                    <button
                      type="button"
                      onClick={() => setItemMode('product')}
                      className={cn('px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors', itemMode === 'product' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}
                    >
                      Products
                    </button>
                    <button
                      type="button"
                      onClick={() => setItemMode('combo')}
                      className={cn('px-2.5 py-1 text-[10px] font-medium rounded-md transition-colors', itemMode === 'combo' ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground')}
                    >
                      Combos
                    </button>
                  </div>
                </div>
                {itemMode === 'product' ? (
                  <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className="h-7 text-xs gap-1" data-testid="add-product-button">
                    <PlusIcon className="h-3.5 w-3.5" /> Add Product
                  </Button>
                ) : (
                  <div ref={comboRef} className="relative w-48">
                    <Input
                      value={comboSearch}
                      onChange={(e) => { setComboSearch(e.target.value); setShowComboDropdown(true) }}
                      onFocus={() => setShowComboDropdown(true)}
                      placeholder="Search combo..."
                      className="h-7 text-xs"
                    />
                    {showComboDropdown && (
                      <div className="absolute z-50 top-full mt-1 w-full bg-popover border border-border rounded-lg shadow-md max-h-48 overflow-y-auto">
                        {searchingCombos ? (
                          <div className="p-3 flex items-center justify-center"><Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /></div>
                        ) : searchedCombos.length === 0 && comboSearch.trim() ? (
                          <p className="p-3 text-center text-xs text-muted-foreground">No combos found</p>
                        ) : searchedCombos.length === 0 && !comboSearch.trim() ? (
                          <p className="p-3 text-center text-xs text-muted-foreground">Type to search combos...</p>
                        ) : searchedCombos.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            className="w-full flex items-center gap-2 px-2.5 py-2 text-xs text-left hover:bg-accent"
                            onClick={() => handleAddCombo(c)}
                          >
                            <div className="flex-1 min-w-0">
                              <span className="font-medium truncate block">{c.name}</span>
                              <span className="text-[10px] text-muted-foreground">{c.items.length} items &middot; LKR {c.comboPrice.toLocaleString()}</span>
                            </div>
                            {c.rule && (
                              <Badge variant="outline" className="text-[9px] shrink-0">
                                {c.rule.ruleType === 'FREE_PRODUCT' ? 'Free' : 'Discount'}
                              </Badge>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              {outOfStockCount > 0 && (
                <p className="text-xs text-muted-foreground mb-2">{outOfStockCount} product(s) out of stock</p>
              )}
              {fieldErrors.products && <p className="text-xs text-destructive mb-2" role="alert">{fieldErrors.products}</p>}
              <div ref={productsRef} className="space-y-2">
                {orderItems.map((item, idx) => {
                  const selectedProduct = item.productItemCode ? productsByCode[item.productItemCode] : undefined;
                  const hasMaxDiscount = selectedProduct?.maxDiscountType != null && selectedProduct?.maxDiscountValue != null;
                  return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex gap-2 items-start">
                      <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center mt-0.5">
                        {selectedProduct && selectedProduct.imageUrls.length > 0 ? (
                          <img src={selectedProduct.imageUrls[0]} alt={selectedProduct.name} className="w-full h-full object-cover" />
                        ) : (
                          <Package className="w-3.5 h-3.5 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="flex-1 relative">
                        {item.comboName && (
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="text-[9px] border-blue-300 text-blue-700 bg-blue-50">{item.comboName}</Badge>
                            {item.hasFreeProductRule && idx === orderItems.findIndex(oi => oi.comboId === item.comboId) && (
                              <button
                                type="button"
                                onClick={() => {
                                  const newVal = !item.applyFreeProductAsDiscount;
                                  setOrderItems(prev => prev.map(oi =>
                                    oi.comboId === item.comboId ? { ...oi, applyFreeProductAsDiscount: newVal } : oi
                                  ));
                                }}
                                className={cn(
                                  'text-[9px] px-1.5 py-0.5 rounded-md border transition-colors',
                                  item.applyFreeProductAsDiscount
                                    ? 'border-amber-300 text-amber-700 bg-amber-50'
                                    : 'border-border text-muted-foreground hover:text-foreground'
                                )}
                              >
                                {item.applyFreeProductAsDiscount ? `Deduct LKR ${(item.freeProductPrice ?? 0).toLocaleString()}` : 'Use free product'}
                              </button>
                            )}
                          </div>
                        )}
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
                          disabled={!!item.comboId}
                          data-testid={`product-search-${idx}`}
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
                                  'w-full flex flex-col gap-0.5 px-2.5 py-2 text-xs text-left hover:bg-accent',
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
                                <div className="flex items-center gap-2 w-full">
                                  <div className="w-7 h-7 rounded overflow-hidden shrink-0 bg-muted flex items-center justify-center">
                                    {p.imageUrls.length > 0 ? (
                                      <img src={p.imageUrls[0]} alt={p.name} className="w-full h-full object-cover" />
                                    ) : (
                                      <Package className="w-3.5 h-3.5 text-muted-foreground/40" />
                                    )}
                                  </div>
                                  <span className="font-medium truncate">{p.name}</span>
                                  <span className="text-muted-foreground shrink-0">({p.itemCode})</span>
                                  <span className="text-muted-foreground ml-auto shrink-0 tabular-nums">Stock: {p.inventory?.availableQuantity || 0}</span>
                                  {item.productItemCode === p.itemCode && <CheckIcon className="h-3 w-3 ml-1 text-primary shrink-0" />}
                                </div>
                                {p.specifications && p.specifications.length > 0 && (
                                  <div className="flex gap-2 flex-wrap ml-9">
                                    {p.specifications
                                      .sort((a, b) => a.sortOrder - b.sortOrder)
                                      .slice(0, 3)
                                      .map((s, i) => (
                                        <span key={i} className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                          {s.key}: {s.value}
                                        </span>
                                      ))}
                                    {p.specifications.length > 3 && (
                                      <span className="text-[10px] text-muted-foreground">+{p.specifications.length - 3} more</span>
                                    )}
                                  </div>
                                )}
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
                        data-testid={`product-quantity-${idx}`}
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-destructive hover:text-destructive/80 mt-2"
                      >
                        <XIcon className="w-4 h-4" />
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
                              data-testid={`apply-discount-${idx}`}
                            />
                            <Tag className="h-3 w-3" />
                            <span className="text-xs font-medium">
                              {item.applyDiscount ? 'Discount applied' : 'Apply admin discount'}
                            </span>
                          </label>
                          {hasMaxDiscount && (
                            <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 bg-amber-500/10 border border-amber-500/20 rounded-full px-2 py-0.5">
                              <Shield className="h-2.5 w-2.5" /> Cap: up to {selectedProduct.maxDiscountValue}{selectedProduct.maxDiscountType === 'PERCENTAGE' ? '%' : ' LKR'}
                            </span>
                          )}
                        </div>

                        {/* Discount editor + preview */}
                        {item.applyDiscount && (
                          <div className="grid grid-cols-[1fr_auto] gap-3 rounded-md border border-emerald-500/20 bg-emerald-500/[0.03] px-3 py-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Select
                                value={item.discountType || 'PERCENTAGE'}
                                onValueChange={(v) => handleItemChange(idx, 'discountType', v as 'PERCENTAGE' | 'FIXED')}
                              >
                                <SelectTrigger className="h-7 w-[100px] text-xs" data-testid={`discount-type-${idx}`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="PERCENTAGE">Percent</SelectItem>
                                  <SelectItem value="FIXED">Fixed LKR</SelectItem>
                                </SelectContent>
                              </Select>
                              <Input
                                type="number"
                                min="0"
                                step={item.discountType === 'PERCENTAGE' ? '1' : '0.01'}
                                max={selectedProduct.maxDiscountValue ?? (item.discountType === 'PERCENTAGE' ? 100 : undefined)}
                                value={item.discountValue ?? ''}
                                onChange={(e) => handleItemChange(idx, 'discountValue', parseFloat(e.target.value) || 0)}
                                placeholder={hasMaxDiscount
                                  ? `0 – ${selectedProduct.maxDiscountValue}${selectedProduct.maxDiscountType === 'PERCENTAGE' ? '%' : ''}`
                                  : (item.discountType === 'PERCENTAGE' ? '0–100%' : 'amount')}
                                className="w-24 h-7 text-xs"
                                data-testid={`discount-value-${idx}`}
                              />
                              {hasMaxDiscount && (
                                <span className="text-[10px] text-muted-foreground">
                                  max {selectedProduct.maxDiscountValue}{selectedProduct.maxDiscountType === 'PERCENTAGE' ? '%' : ' LKR'}
                                </span>
                              )}
                            </div>
                            {item.discountType && item.discountValue ? (() => {
                              // Apply the product's own (catalog) discount first
                              // (computeEffectivePrice), then the per-order admin
                              // discount on top -- mirrors Product.getPriceWithDiscount().
                              const effectiveBase = computeEffectivePrice(
                                selectedProduct.price,
                                selectedProduct.discountType,
                                selectedProduct.discountValue
                              );
                              const discountedPrice = item.discountType === 'PERCENTAGE'
                                ? effectiveBase * (1 - item.discountValue / 100)
                                : Math.max(0, effectiveBase - item.discountValue);
                              const lineTotal = discountedPrice * item.quantity;
                              return (
                                <div className="text-right tabular-nums leading-tight shrink-0">
                                  <p className="text-[10px] text-muted-foreground">Unit after discount</p>
                                  <p className="text-sm font-semibold text-emerald-700">
                                    LKR {discountedPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground">
                                    Line: LKR {lineTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                  </p>
                                </div>
                              );
                            })() : (
                              <p className="text-[10px] text-muted-foreground self-center text-right shrink-0">
                                Enter a value to preview
                              </p>
                            )}
                          </div>
                        )}

                        {!hasMaxDiscount && item.applyDiscount && (
                          <p className="text-xs text-amber-700 inline-flex items-center gap-1">
                            <TriangleAlertIcon className="h-3 w-3" /> No discount cap is set for this product. The order will be rejected unless a cap is configured.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                  );
                })}
                {orderItems.length === 0 && (
                  <p className="text-xs text-muted-foreground py-2">Click {'\u201C'}Add Product{'\u201D'} to add items</p>
                )}
              </div>
            </section>

            {/* Order Summary */}
            {orderItems.some(i => i.productItemCode && i.quantity) && (
              <>
                <Separator />
                <section>
                  <div className="flex items-center gap-2 mb-2">
                    <ShoppingCartIcon className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Summary</span>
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
                          <TrendingDownIcon className="h-3 w-3" /> Total savings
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
              <button type="button" onClick={() => setShowNotes(!showNotes)} className="flex items-center gap-2 w-full text-left">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Notes</span>
                {!showNotes && <span className="text-xs text-muted-foreground ml-auto">+ Add note</span>}
              </button>
              {showNotes && (
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                  placeholder="Optional notes..."
                  className="text-sm mt-3"
                />
              )}
            </section>

            <div className="flex items-center justify-end gap-3 border-t border-border -mx-6 -mb-5 mt-5 px-6 py-4">
              <Button type="button" variant="ghost" onClick={closeModal} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting} className="min-w-[120px]" data-testid="create-order-submit">
                {submitting ? 'Creating…' : 'Create Order'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Order Dialog */}
      <Dialog open={mode === 'view' && !!viewingOrder} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-3xl p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <DialogTitle className="text-base">Order {viewingOrder?.orderNumber}</DialogTitle>
              {viewingOrder && (
                <p className="text-xs text-muted-foreground mt-0.5">{new Date(viewingOrder.createdAt).toLocaleString()}</p>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>

          {viewingOrder && (
            <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">

              {/* Order Info */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <ClipboardList className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Order Info</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    {(() => { const s = FULFILLMENT_STYLES[viewingOrder.status]; const Icon = s.icon; return (
                      <Badge variant={FULFILLMENT_BADGE_VARIANT[viewingOrder.status]} className="inline-flex items-center gap-1 text-xs px-2 py-0.5 font-normal">
                        <Icon className="h-3 w-3" />
                        {s.label}
                      </Badge>
                    ); })()}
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
                            <TrendingDownIcon className="h-3 w-3" /> Total Savings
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
                      <Badge variant="error" className="text-xs px-2 py-0.5 font-normal">{viewingOrder.deliveryStatus}</Badge>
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
                              <img src={viewProduct.imageUrls[0]} alt={viewProduct.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-4 h-4 text-muted-foreground/40" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <p className="text-xs font-medium truncate">{item.productName}</p>
                              {item.comboName && (
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-blue-300 text-blue-700 bg-blue-50"
                                >
                                  {item.comboName}
                                </Badge>
                              )}
                              {item.comboName && item.unitPrice != null && item.originalUnitPrice != null && item.unitPrice < item.originalUnitPrice && !item.isFreeProduct && (
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-amber-300 text-amber-700 bg-amber-50"
                                >
                                  Free product deducted
                                </Badge>
                              )}
                              {item.isFreeProduct && (
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-300 text-emerald-700 bg-emerald-50"
                                >
                                  Free
                                </Badge>
                              )}
                              {hasDiscount && (
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px] px-1.5 py-0 h-4 font-normal border-emerald-500/40 text-emerald-700 bg-emerald-500/10"
                                >
                                  <Tag className="h-2.5 w-2.5 mr-0.5" /> Discounted
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {item.productItemCode} · qty {item.quantity}
                            </p>
                            {viewProduct?.specifications && viewProduct.specifications.length > 0 && (
                              <div className="flex gap-1.5 flex-wrap mt-1">
                                {viewProduct.specifications
                                  .sort((a, b) => a.sortOrder - b.sortOrder)
                                  .slice(0, 3)
                                  .map((s, i) => (
                                    <span key={i} className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                      {s.key}: {s.value}
                                    </span>
                                  ))}
                                {viewProduct.specifications.length > 3 && (
                                  <span className="text-[10px] text-muted-foreground">+{viewProduct.specifications.length - 3}</span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                        <DiscountDetails
                          compact
                          price={originalSubtotal}
                          discountType={effectiveDiscountType}
                           discountValue={effectiveDiscountType === 'FIXED' ? effectiveDiscountValue! * item.quantity : effectiveDiscountValue}
                          className="justify-end"
                        />
                      </div>
                      {hasDiscount && (
                        <div className="mt-2 ml-12 grid grid-cols-3 gap-2 text-xs">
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
                              <TrendingDownIcon className="h-2.5 w-2.5" />
                              LKR {itemSavings.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </p>
                          </div>
                          {item.costPrice != null && (
                            <>
                              <div className="rounded-md bg-orange-500/10 border border-orange-500/20 px-2 py-1.5">
                                <p className="text-orange-700/80 text-[10px] uppercase tracking-wider">Cost</p>
                                <p className="font-medium tabular-nums text-orange-700">
                                  LKR {item.costPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </div>
                              <div className="rounded-md bg-blue-500/10 border border-blue-500/20 px-2 py-1.5">
                                <p className="text-blue-700/80 text-[10px] uppercase tracking-wider">Margin</p>
                                <p className="font-semibold tabular-nums text-blue-700">
                                  LKR {(item.subtotal - item.costPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    );
                  })}
                </div>
              </section>

              {/* Payment Info */}
              <section>
                <div className="flex items-center gap-2 mb-3">
                  <WalletIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Payment Info</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Method:</span>
                    <span className="font-medium text-right" data-testid="payment-method-value">{PAYMENT_METHOD_LABELS[viewingOrder.paymentMethod ?? ''] || viewingOrder.paymentMethod || '-'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Status:</span>
                    <Badge variant="outline" className={cn(
                      "text-xs px-2 py-0.5 font-normal",
                      viewingOrder.paymentStatus === 'PAID' && 'border-emerald-200 text-emerald-700',
                      viewingOrder.paymentStatus === 'PARTIALLY_PAID' && 'border-amber-200 text-amber-700',
                      viewingOrder.paymentStatus === 'UNPAID' && 'border-red-200 text-red-700',
                    )} data-testid="payment-status-value">
                      {viewingOrder.paymentStatus}
                    </Badge>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Paid Amount:</span>
                    <span className="font-medium text-right tabular-nums" data-testid="paid-amount-value">
                      LKR {viewingOrder.paidAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total:</span>
                    <span className="font-medium text-right tabular-nums">
                      LKR {viewingOrder.totalAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  {viewingOrder.outstandingBalance > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Outstanding:</span>
                        <span className="font-medium text-right tabular-nums text-destructive" data-testid="outstanding-balance-value">
                          LKR {viewingOrder.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                  {viewingOrder.paidAt && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Paid At:</span>
                      <span className="text-right tabular-nums">{new Date(viewingOrder.paidAt).toLocaleString()}</span>
                    </div>
                  )}
                </div>
              </section>

              <Separator />

              {/* Agent Info */}
              <details className="group">
                <summary className="flex items-center gap-2 mb-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                  <UsersIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Agent Info</span>
                  {orderAgent && <span className="text-xs text-muted-foreground ml-auto">{orderAgent.fullName}</span>}
                  <ChevronRightIcon className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
                </summary>
                {orderDetailLoading && !orderAgent && viewingOrder.agentId ? (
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
                      <span className="font-medium text-right tabular-nums">{(orderAgent.effectiveCommissionRate ?? orderAgent.commissionRate)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Bank:</span>
                      <span className="text-right">{orderAgent.bankName}{orderAgent.bankAccountNumber ? ` / ${orderAgent.bankAccountNumber}` : ''}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Status:</span>
                      <Badge variant="outline" className={orderAgent.isActive ? 'text-brand-green-deep border-brand-green/30 text-xs' : 'text-muted-foreground border-gray-300 text-xs'}>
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
              </details>

              <Separator />

              {/* Customer Info */}
              <details className="group">
                <summary className="flex items-center gap-2 mb-3 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Customer Info</span>
                  {orderCustomer && <span className="text-xs text-muted-foreground ml-auto">{orderCustomer.firstName} {orderCustomer.lastName}</span>}
                  <ChevronRightIcon className="h-3.5 w-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
                </summary>
                {orderDetailLoading && !orderCustomer && viewingOrder.customerId ? (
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
              </details>

              <Separator />

              {/* Actions */}
              <div className="flex gap-2 flex-wrap pt-1">
                {viewingOrder.status === 'PENDING' && (
                  <>
                    <Button size="sm" variant="default" onClick={() => handleStatusChange(viewingOrder.id, 'CONFIRMED')} data-testid="order-confirm-button">
                      Confirm
                    </Button>
                    <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => handleCancelOrder(viewingOrder.id)} data-testid="order-cancel-button">
                      Cancel
                    </Button>
                  </>
                )}
                {viewingOrder.status === 'CONFIRMED' && (
                  <Button size="sm" variant="default" onClick={() => handleStatusChange(viewingOrder.id, 'PROCESSING')} data-testid="order-processing-button">
                    Start Processing
                  </Button>
                )}
                {viewingOrder.status === 'PROCESSING' && (
                  <Button size="sm" variant="default" onClick={() => handleStatusChange(viewingOrder.id, 'SHIPPED')} data-testid="order-ship-button">
                    Mark Shipped
                  </Button>
                )}

                {isAdmin && viewingOrder.status === 'DELIVERED' && (
                  <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => handleReturnOrder(viewingOrder.id)} data-testid="order-return-button">
                    Return
                  </Button>
                )}

                {/* Documents dropdown */}
                {viewingOrder.status !== 'PENDING' && viewingOrder.status !== 'CANCELLED' && (
                  <DropdownMenu>
                    <DropdownMenuTrigger>
                      <Button size="sm" variant="outline">
                        <FileText className="size-3.5" /> Documents
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => handleDownloadInvoice(viewingOrder.id)}>
                        <FileText className="size-3.5" /> Invoice
                      </DropdownMenuItem>
                      {['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(viewingOrder.status) && (
                        <DropdownMenuItem onClick={() => handleDownloadReceipt(viewingOrder.id)}>
                          <Receipt className="size-3.5" /> Receipt
                        </DropdownMenuItem>
                      )}
                      {['SHIPPED', 'DELIVERED'].includes(viewingOrder.status) && (
                        <DropdownMenuItem onClick={() => handleDownloadShippingLabel(viewingOrder.id)}>
                          <Truck className="size-3.5" /> Label
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {isAdmin && viewingOrder.paymentStatus !== 'PAID' && viewingOrder.status !== 'CANCELLED' && viewingOrder.status !== 'RETURNED' && (
                  <Button size="sm" variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100 hover:text-indigo-800" data-testid="record-payment-button" onClick={() => { setRecordPaymentOpen(true); setRecordPaymentAmount(''); setRecordPaymentMethod('CASH'); }}>
                    <WalletIcon className="size-3.5" /> Record Payment
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog */}
      <Dialog open={recordPaymentOpen} onOpenChange={(open) => { if (!open) setRecordPaymentOpen(false); }}>
        <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <DialogTitle className="text-base">Record Payment</DialogTitle>
              {viewingOrder && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  Outstanding: LKR {viewingOrder.outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              )}
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={() => setRecordPaymentOpen(false)}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <div className="px-6 py-5 space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Payment Method</Label>
              <Select
                value={recordPaymentMethod}
                onValueChange={(v) => setRecordPaymentMethod(v as PaymentMethod)}
              >
                <SelectTrigger className="h-9 text-sm" data-testid="record-payment-method-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="COD">COD</SelectItem>
                  <SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>

                  <SelectItem value="CARD_PAYMENT">Card Payment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs text-muted-foreground mb-1.5 block">Amount *</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={recordPaymentAmount}
                onChange={(e) => setRecordPaymentAmount(e.target.value)}
                placeholder="Enter payment amount"
                className={cn("h-9 text-sm", recordPaymentAmount && (() => {
                  const amt = parseFloat(recordPaymentAmount);
                  return amt > 0 && viewingOrder && amt > viewingOrder.outstandingBalance ? 'border-destructive' : '';
                })())}
                data-testid="record-payment-amount-input"
              />
              {(() => {
                const amt = parseFloat(recordPaymentAmount);
                if (recordPaymentAmount && amt > 0 && viewingOrder && amt > viewingOrder.outstandingBalance) {
                  return (
                    <p className="text-xs text-destructive mt-1">
                      Amount exceeds outstanding balance of LKR {viewingOrder.outstandingBalance.toLocaleString()}
                    </p>
                  );
                }
                return null;
              })()}
            </div>
          </div>
          <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-4">
            <Button variant="ghost" onClick={() => setRecordPaymentOpen(false)} disabled={recordingPayment}>
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={recordingPayment} className="min-w-[120px]" data-testid="record-payment-submit">
              {recordingPayment ? 'Recording…' : 'Record Payment'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!orderConfirm} onOpenChange={(open) => { if (!open) setOrderConfirm(null); }}>
        {orderConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' :
                 orderConfirm.action === 'return' ? 'Return Order' : 'Confirm Status Change'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Are you sure you want to cancel this order?'
                  : orderConfirm.action === 'return'
                  ? 'Are you sure you want to return this order? A refund will be processed.'
                  : `Change order status to ${orderConfirm.status}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={orderConfirm.action === 'cancel' || orderConfirm.action === 'return' ? 'destructive' : 'default'} onClick={handleOrderConfirm} data-testid="order-confirm-status">
                {orderConfirm.action === 'cancel' ? 'Cancel Order' :
                 orderConfirm.action === 'return' ? 'Return Order' : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
