import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { toast } from '@/lib/toast';
import { orderService, type OrderResponse, type OrderStatus, type CreateOrderRequest, type PaymentMethod, type PaymentStatus, type RefundChoice } from '../services/orderService';
import { agentService, type AgentResponse } from '../services/agentService';
import { customerService, type CustomerResponse } from '../services/customerService';
import { reportService, type OrderSummary } from '../services/reportService';
import { productService, computeEffectivePrice, type ProductResponse } from '../services/productService';
import { comboService } from '@/services/comboService';
import type { ComboResponse } from '@/types/combo';
import OrderForm from '@/components/order/OrderForm';
import RefundChoiceField from '@/components/orders/RefundChoiceField';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { SkeletonCard, SkeletonTable } from '@/components/ui/skeleton';
import { DataTable } from '@/components/ui/data-table';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Clock, Truck, Filter, CircleAlert, Hash, CheckCircle, XCircle, Undo2 } from 'lucide-react'
import { PlusIcon, SearchIcon, ExternalLinkIcon, XIcon, ChevronLeftIcon, ChevronRightIcon, CheckIcon, ShoppingCartIcon, TriangleAlertIcon, PlayIcon } from '@animateicons/react/lucide';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore'
import { DownloadButtons } from '@/components/DownloadButtons'
import { useTourStep } from '@/hooks/useTourStep'
import { useOrderFeed, type OrderStatusChangedEvent } from '@/hooks/useOrderFeed'

const STATUS_OPTIONS: { value: OrderStatus; label: string; variant: "success" | "warning" | "error" | "info" | "neutral" }[] = [
  { value: 'PENDING', label: 'Pending', variant: 'warning' },
  { value: 'CONFIRMED', label: 'Confirmed', variant: 'info' },
  { value: 'PROCESSING', label: 'Processing', variant: 'info' },
  { value: 'SHIPPED', label: 'Shipped', variant: 'info' },
  { value: 'DELIVERED', label: 'Delivered', variant: 'success' },
  { value: 'CANCELLED', label: 'Cancelled', variant: 'error' },
  { value: 'FAILED', label: 'Failed', variant: 'error' },
  { value: 'RETURNED', label: 'Returned', variant: 'neutral' },
  { value: 'RETURN_EXCHANGE', label: 'Return Exchange', variant: 'warning' },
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
  CHEQUE: 'Cheque',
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
  RETURN_EXCHANGE: { icon: Undo2,        bg: '#FEF3C7', text: '#92400E', label: 'Return Exchange' },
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
  RETURN_EXCHANGE: 'warning',
  FAILED: 'error',
};

export default function Orders() {
  useTourStep('/orders')
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get('mode');

  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(() => parseInt(searchParams.get('page') || '1'));
  const [totalElements, setTotalElements] = useState(0);
  const [totalPagesState, setTotalPagesState] = useState(1);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [periodFilter, setPeriodFilter] = useState('');
  const [searchOrderInput, setSearchOrderInput] = useState('');
  const [searchOrder, setSearchOrder] = useState('');
  
  const [aggregateStats, setAggregateStats] = useState<OrderSummary | null>(null);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [outOfStockCount, setOutOfStockCount] = useState(0);
  const [orderConfirm, setOrderConfirm] = useState<{ action: 'status' | 'cancel'; orderId: string; status?: OrderStatus } | null>(null);
  const [orderConfirming, setOrderConfirming] = useState(false);
  const [cancelRefundChoice, setCancelRefundChoice] = useState<RefundChoice>('REFUND');
  const [animatedOrderIds, setAnimatedOrderIds] = useState<Set<string>>(new Set());
  const [updatedOrderIds, setUpdatedOrderIds] = useState<Set<string>>(new Set());
  const animatedTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => () => {
    animatedTimersRef.current.forEach(t => clearTimeout(t));
    animatedTimersRef.current.clear();
  }, []);

  const [formData, setFormData] = useState({
    agentCode: '',
    customerPhoneNumber: '',
    paymentMethod: '' as PaymentMethod | '',
    paidAmount: '',
    chequeNumber: '',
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
              toast.error("Couldn't search agents");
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

  // Debounced search order filter
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchOrder(searchOrderInput);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchOrderInput]);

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
              toast.error("Couldn't search customers");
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
          productService.searchProductsAdvanced(search.trim(), true)
            .then(results => {
              if (batchId !== productSearchIdRef.current) return;
              setSearchedProducts(prev => ({ ...prev, [idx]: results }));
            })
            .catch(() => {
              if (batchId === productSearchIdRef.current) {
                setSearchedProducts(prev => ({ ...prev, [idx]: [] }));
                toast.error("Couldn't search products");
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
      toast.error("Couldn't load orders");
    } finally {
      if (fetchId === fetchOrdersIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchOrders(parseInt(pageParam), statusParam, sortParam); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pageParam, statusParam, sortParam, fetchOrders])

  useOrderFeed(useCallback((event: OrderStatusChangedEvent) => {
    if (event.created) {
      toast.info(`New order ${event.orderNumber}`);
      setAnimatedOrderIds(prev => {
        const next = new Set(prev);
        next.add(event.orderId);
        return next;
      });
      const tid = setTimeout(() => {
        setAnimatedOrderIds(prev => {
          const next = new Set(prev);
          next.delete(event.orderId);
          return next;
        });
        animatedTimersRef.current.delete(event.orderId);
      }, 2000);
      animatedTimersRef.current.set(event.orderId, tid);
      fetchOrders(currentPage, searchParams.get('status') || '', sortOrder);
      return;
    }
    setOrders(prev => {
      const idx = prev.findIndex(o => o.id === event.orderId);
      if (idx < 0) return prev;
      const next = [...prev];
      next[idx] = { ...next[idx], status: event.newStatus as OrderStatus };
      return next;
    });
    setUpdatedOrderIds(prev => {
      const next = new Set(prev);
      next.add(event.orderId);
      return next;
    });
    const tid = setTimeout(() => {
      setUpdatedOrderIds(prev => {
        const next = new Set(prev);
        next.delete(event.orderId);
        return next;
      });
      animatedTimersRef.current.delete(event.orderId);
    }, 1500);
    animatedTimersRef.current.set(event.orderId, tid);
    toast.info(`${event.orderNumber} → ${event.newStatus}`);
  }, [fetchOrders, currentPage, searchParams, sortOrder]));

  useEffect(() => {
    let cancelled = false;
    reportService.getOrderSummary('all').then(r => {
      if (!cancelled) setAggregateStats(r);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [statusParam]);

  const closeModal = () => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      next.delete('mode')
      return next
    }, { replace: true })
  }

  const openCreateModal = async () => {
    setFormData({ agentCode: '', customerPhoneNumber: '', paymentMethod: '', paidAmount: '', chequeNumber: '', notes: '' });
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
      toast.error("Couldn't load order form");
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
      toast.error('Fix errors highlighted below');
      return;
    }
    setFieldErrors({});

    // Build request items with optional discount fields
    // Build request items with optional discount fields and comboId
    // A combo is shown as one row per component here; send it once, as one combo.
    const seenCombos = new Set<string>();
    const requestItems: CreateOrderRequest['items'] = [];
    for (const i of validItems) {
      if (i.comboId) {
        if (seenCombos.has(i.comboId)) continue;
        seenCombos.add(i.comboId);
        requestItems.push({
          comboId: i.comboId,
          quantity: 1,
          ...(i.applyFreeProductAsDiscount ? { applyFreeProductAsDiscount: true } : {}),
        });
        continue;
      }
      requestItems.push({
        productItemCode: i.productItemCode,
        quantity: i.quantity,
        ...(i.applyDiscount && i.discountType && i.discountValue != null && i.discountValue > 0
          ? { discountType: i.discountType, discountValue: i.discountValue }
          : {}),
      });
    }

    try {
      setSubmitting(true);
      const request: CreateOrderRequest = {
        ...(isDirect ? {} : { agentCode: currentFormData.agentCode }),
        customerPhoneNumber: currentFormData.customerPhoneNumber.trim(),
        paymentMethod: currentFormData.paymentMethod as PaymentMethod,
        ...(currentFormData.paymentMethod === 'CREDIT' && currentFormData.paidAmount ? { paidAmount: parseFloat(currentFormData.paidAmount) } : {}),
        ...(currentFormData.paymentMethod === 'CHEQUE' && currentFormData.chequeNumber ? { chequeNumber: currentFormData.chequeNumber } : {}),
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
    setCancelRefundChoice('REFUND');
    setOrderConfirm({ action: 'cancel', orderId });
  };

  const handleOrderConfirm = async () => {
    if (!orderConfirm || orderConfirming) return;
    setOrderConfirming(true);
    try {
      if (orderConfirm.action === 'status' && orderConfirm.status) {
        await orderService.updateOrderStatus(orderConfirm.orderId, orderConfirm.status);
        setOrders(prev => prev.map(o =>
          o.id === orderConfirm.orderId ? { ...o, status: orderConfirm.status! } : o
        ));
        toast.success(`Status → ${orderConfirm.status}`);
      } else if (orderConfirm.action === 'cancel') {
        await orderService.cancelOrder(orderConfirm.orderId, cancelRefundChoice);
        setOrders(prev => prev.map(o =>
          o.id === orderConfirm.orderId ? { ...o, status: 'CANCELLED' as OrderStatus } : o
        ));
        toast.success('Order cancelled');
      }
      setOrderConfirm(null);
    } catch (err: unknown) {
      const message = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Failed to update order';
      toast.error(message);
    } finally {
      setOrderConfirming(false);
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

  // Each count matches what its tab shows when clicked.
  const statusTabs = [
    { label: 'All', value: '', count: aggregateStats?.totalOrders ?? totalElements },
    { label: 'Pending', value: 'PENDING', count: aggregateStats?.pendingCount ?? orders.filter(o => o.status === 'PENDING').length },
    { label: 'Delivered', value: 'DELIVERED', count: aggregateStats?.deliveredCount ?? orders.filter(o => o.status === 'DELIVERED').length },
    { label: 'Cancelled', value: 'CANCELLED', count: aggregateStats?.cancelledCount ?? orders.filter(o => o.status === 'CANCELLED').length },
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
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="shrink-0 pb-4 space-y-3">
        <div data-tour="orders-filters" className="flex items-center gap-3">
          <div className="relative max-w-xs">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search orders..."
              value={searchOrderInput}
              onChange={(e) => setSearchOrderInput(e.target.value)}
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
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="this_month">This Month</SelectItem>
                      <SelectItem value="this_quarter">This Quarter</SelectItem>
                      <SelectItem value="this_year">This Year</SelectItem>
                    </SelectContent>
                </Select>
              </div>
            </PopoverContent>
          </Popover>
          {(searchParams.get('sort') && searchParams.get('sort') !== 'desc') || periodFilter ? (
            <span className="size-1.5 rounded-full bg-primary ml-[-6px] mt-[-6px] shrink-0" />
          ) : null}
          {isAdmin && <DownloadButtons path="orders" params={{ status: statusParam }} className="ml-auto" />}
          <Button onClick={() => setSearchParams(prev => { const next = new URLSearchParams(prev); next.set('mode', 'create'); return next })} size="sm" className={`gap-1.5 h-8 ${isAdmin ? 'ml-2' : 'ml-auto'}`} data-testid="create-order-button">
            <PlusIcon className="h-3.5 w-3.5" /> Create Order
          </Button>
        </div>

        {/* Status tabs: the counts double as the most-used filters (they replace the big stat cards). */}
        <div role="group" aria-label="Filter orders by status" className="flex flex-wrap gap-1.5">
          {statusTabs.map(t => {
            const active = statusParam === t.value
            return (
              <button
                key={t.label}
                type="button"
                aria-pressed={active}
                onClick={() => setSearchParams(prev => {
                  const next = new URLSearchParams(prev)
                  if (t.value) next.set('status', t.value); else next.delete('status')
                  next.set('page', '1')
                  return next
                }, { replace: true })}
                className={cn(
                  'inline-flex items-center gap-2 h-8 px-3 rounded-lg border text-sm transition-colors',
                  active ? 'border-primary/40 bg-primary/8 text-primary font-medium' : 'border-border text-muted-foreground hover:text-foreground hover:bg-muted/50'
                )}
              >
                {t.label}
                <span className="tabular-nums text-xs text-foreground/70">{t.count}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Order list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {filteredOrders.length === 0 ? (
          (searchOrder || periodFilter || searchParams.get('status'))
            ? <EmptyState icon={SearchIcon} title="No orders match your filter" description="Try adjusting your search or filter criteria" />
            : <EmptyState icon={ShoppingCartIcon} title="No orders yet" description="Create your first order to get started" />
        ) : (
          <DataTable
            data-tour="orders-status"
            rows={filteredOrders}
            getRowKey={order => order.id}
            rowClassName={order => cn(
              'group',
              animatedOrderIds.has(order.id) && 'animate-row-enter animate-highlight-new',
              updatedOrderIds.has(order.id) && 'animate-highlight-update'
            )}
            columns={[
              {
                id: 'order', header: 'Order #',
                cell: order => (
                  <>
                    <span className="inline-flex items-center gap-1 text-xs tabular-nums"><Hash className="h-3 w-3 text-muted-foreground shrink-0" />{order.orderNumber}</span>
                  </>
                ),
              },
              {
                id: 'customer', header: 'Customer',
                cell: order => (
                  <>
                    {order.customerName ? (
                                            <>
                                              <span className="text-sm font-normal">{order.customerName}</span>
                                              {order.customerPhone && (
                                                <p className="text-xs text-muted-foreground tabular-nums">{order.customerPhone}</p>
                                              )}
                                            </>
                                          ) : order.customerPhone ? (
                                            <span className="text-sm font-normal tabular-nums">{order.customerPhone}</span>
                                          ) : (
                                            <span className="text-sm text-muted-foreground">—</span>
                                          )}
                  </>
                ),
              },
              {
                id: 'total', header: 'Total', align: 'right',
                cell: order => (
                  <>
                    LKR {order.totalAmount.toLocaleString()}
                  </>
                ),
              },
              {
                id: 'payment', header: 'Payment',
                cell: order => (
                  <>
                    <div className="flex items-center gap-1.5">
                                            <Badge variant={PAYMENT_STATUS_OPTIONS.find(p => p.value === order.paymentStatus)?.variant || 'neutral'} className="text-xs px-2 py-0.5 font-normal">
                                              {order.paymentStatus}
                                            </Badge>
                                            {order.paymentStatus === 'PARTIALLY_PAID' && order.outstandingBalance > 0 && (
                                              <span className="text-xs text-muted-foreground tabular-nums">LKR {order.outstandingBalance.toLocaleString()} due</span>
                                            )}
                                          </div>
                  </>
                ),
              },
              {
                id: 'status', header: 'Status',
                cell: order => (
                  <>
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
                  </>
                ),
              },
              {
                id: 'date', header: 'Date',
                cell: order => (
                  <>
                    <span className="text-xs tabular-nums">
                                            {new Date(order.createdAt).toLocaleDateString()}
                                          </span>
                  </>
                ),
              },
              {
                id: 'actions', header: 'Actions', align: 'right',
            width: 'w-[80px]',
            headProps: { 'data-tour': 'orders-actions' } as React.HTMLAttributes<HTMLTableCellElement>,
                cell: order => (
                  <>
                    <div className="flex items-center justify-end gap-2">
                                            {order.status === 'PENDING' && (
                                              <>
                                                <div className="flex flex-col items-center gap-0.5">
                                                  <Button size="icon-sm" aria-label={`Confirm order ${order.orderNumber}`} onClick={() => handleStatusChange(order.id, 'CONFIRMED')} data-testid="row-confirm-button">
                                                    <CheckIcon className="size-3.5" />
                                                  </Button>
                                                  <span className="text-xs text-muted-foreground">Confirm</span>
                                                </div>
                                                <div className="flex flex-col items-center gap-0.5">
                                                  <Button size="icon-sm" variant="destructive" aria-label={`Cancel order ${order.orderNumber}`} onClick={() => handleCancelOrder(order.id)} data-testid="row-cancel-button">
                                                    <XIcon className="size-3.5" />
                                                  </Button>
                                                  <span className="text-xs text-muted-foreground">Cancel</span>
                                                </div>
                                              </>
                                            )}
                                            {order.status === 'CONFIRMED' && (
                                              <div className="flex flex-col items-center gap-0.5">
                                                <Button size="icon-sm" variant="outline" aria-label={`Mark order ${order.orderNumber} as processing`} onClick={() => handleStatusChange(order.id, 'PROCESSING')} data-testid="row-process-button">
                                                  <PlayIcon className="size-3.5" />
                                                </Button>
                                                <span className="text-xs text-muted-foreground">Process</span>
                                              </div>
                                            )}
                                            {order.status === 'PROCESSING' && (
                                              <div className="flex flex-col items-center gap-0.5">
                                                <Button size="icon-sm" variant="outline" aria-label={`Mark order ${order.orderNumber} as shipped`} onClick={() => handleStatusChange(order.id, 'SHIPPED')} data-testid="row-ship-button">
                                                  <Truck className="size-3.5" />
                                                </Button>
                                                <span className="text-xs text-muted-foreground">Ship</span>
                                              </div>
                                            )}
                                            <div className="flex flex-col items-center gap-0.5">
                                              <Button variant="ghost" size="icon-sm" aria-label={`View order ${order.orderNumber}`} onClick={() => navigate(`/orders/${order.id}`)} data-testid="view-order-button">
                                                <ExternalLinkIcon className="size-3.5" />
                                              </Button>
                                              <span className="text-xs text-muted-foreground">View</span>
                                            </div>
                                          </div>
                  </>
                ),
              },
            ]}
          />
        )}
      </div>

      {/* Pagination */}
      {totalElements > 0 && (
        <div className="shrink-0 border-t border-border py-2.5 flex items-center justify-between text-sm text-muted-foreground">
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
      <Dialog open={mode === 'create'} onOpenChange={(open) => { if (!open) closeModal() }}>
        <DialogContent className="sm:max-w-[900px] max-h-[85vh] p-0 gap-0 overflow-hidden" showCloseButton={false}>
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div>
              <DialogTitle className="text-base">Create Order</DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">Select an agent, customer, and products</p>
            </div>
            <Button variant="ghost" size="icon" className="size-7" onClick={closeModal}>
              <XIcon className="h-4 w-4" />
            </Button>
          </div>
          <OrderForm
            mode="modal"
            onClose={closeModal}
            onCreate={async () => { closeModal(); await fetchOrders(currentPage, searchParams.get('status') || '', sortOrder); }}
            showDiscounts={isAdmin}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!orderConfirm} onOpenChange={(open) => { if (!open && !orderConfirming) setOrderConfirm(null); }}>
        {orderConfirm && (
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm Status Change'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {orderConfirm.action === 'cancel'
                  ? 'Cancel this order? This cannot be undone.'
                  : `Change order status to ${orderConfirm.status}?`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            {orderConfirm.action === 'cancel' && (orders.find(x => x.id === orderConfirm.orderId)?.paidAmount ?? 0) > 0 && (
              <RefundChoiceField value={cancelRefundChoice} onChange={setCancelRefundChoice} />
            )}
            <AlertDialogFooter>
              <AlertDialogCancel disabled={orderConfirming}>Cancel</AlertDialogCancel>
              <AlertDialogAction variant={orderConfirm.action === 'cancel' ? 'destructive' : 'default'} onClick={handleOrderConfirm} disabled={orderConfirming} data-testid="order-confirm-status">
                {orderConfirming ? 'Working…' : orderConfirm.action === 'cancel' ? 'Cancel Order' : 'Confirm'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        )}
      </AlertDialog>
    </div>
  );
}
