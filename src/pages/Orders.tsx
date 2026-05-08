import { useState, useEffect } from 'react';
import { orderService, type OrderResponse, type OrderStatus, type CreateOrderRequest } from '../services/orderService';
import { agentService, type AgentResponse } from '../services/agentService';
import { productService, type ProductResponse } from '../services/productService';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Plus, Search, Eye, X, CheckCircle, XCircle, Package } from 'lucide-react';
import { cn } from '../lib/utils';

const STATUS_OPTIONS: { value: OrderStatus; label: string; color: string }[] = [
  { value: 'PENDING', label: 'Pending', color: 'bg-yellow-100 text-yellow-800' },
  { value: 'CONFIRMED', label: 'Confirmed', color: 'bg-blue-100 text-blue-800' },
  { value: 'PROCESSING', label: 'Processing', color: 'bg-purple-100 text-purple-800' },
  { value: 'SHIPPED', label: 'Shipped', color: 'bg-indigo-100 text-indigo-800' },
  { value: 'DELIVERED', label: 'Delivered', color: 'bg-green-100 text-green-800' },
  { value: 'CANCELLED', label: 'Cancelled', color: 'bg-red-100 text-red-800' },
  { value: 'RETURNED', label: 'Returned', color: 'bg-gray-100 text-gray-800' },
];

export default function Orders() {
  const [orders, setOrders] = useState<OrderResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<OrderResponse | null>(null);
  const [searchOrder, setSearchOrder] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  
  const [agents, setAgents] = useState<AgentResponse[]>([]);
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [formData, setFormData] = useState({
    agentId: '',
    notes: '',
  });
  const [orderItems, setOrderItems] = useState<{ productId: string; quantity: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const data = await orderService.getAllOrders();
      setOrders(data);
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = async () => {
    setFormData({ agentId: '', notes: '' });
    setOrderItems([]);
    try {
      const [agentsData, productsData] = await Promise.all([
        agentService.getAllAgents(),
        productService.getActiveProducts(),
      ]);
      setAgents(agentsData);
      setProducts(productsData.filter(p => (p.inventory?.quantity || 0) > 0));
    } catch (err) {
      console.error('Failed to load agents/products:', err);
    }
    setShowModal(true);
  };

  const handleSearchOrder = async () => {
    if (!searchOrder.trim()) return;
    try {
      const order = await orderService.getOrderByNumber(searchOrder.trim());
      setViewingOrder(order);
    } catch (err) {
      alert('Order not found');
    }
  };

  const handleAddItem = () => {
    setOrderItems([...orderItems, { productId: '', quantity: 1 }]);
  };

  const handleRemoveItem = (index: number) => {
    setOrderItems(orderItems.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: 'productId' | 'quantity', value: string | number) => {
    const newItems = [...orderItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setOrderItems(newItems);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.agentId || orderItems.length === 0) {
      alert('Please select agent and at least one product');
      return;
    }
    const validItems = orderItems.filter(i => i.productId && i.quantity > 0);
    if (validItems.length === 0) {
      alert('Please add at least one valid product');
      return;
    }

    try {
      setSubmitting(true);
      const request: CreateOrderRequest = {
        agentId: formData.agentId,
        notes: formData.notes || undefined,
        items: validItems,
      };
      await orderService.createOrder(request);
      setShowModal(false);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to create order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (orderId: string, status: OrderStatus) => {
    if (!confirm(`Change status to ${status}?`)) return;
    try {
      await orderService.updateOrderStatus(orderId, status);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!confirm('Cancel this order?')) return;
    try {
      await orderService.cancelOrder(orderId);
      fetchOrders();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel order');
    }
  };

  const getStatusColor = (status: string) => {
    const s = STATUS_OPTIONS.find(o => o.value === status);
    return s?.color || 'bg-gray-100 text-gray-800';
  };

  const filteredOrders = orders.filter(o => {
    if (statusFilter && o.status !== statusFilter) return false;
    return true;
  });

  if (loading) return <div className="p-8 text-center">Loading orders...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
          <p className="text-gray-500 text-sm mt-1">{orders.length} orders</p>
        </div>
        <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="w-4 h-4 mr-2" />
          Create Order
        </Button>
      </div>

      <Card className="mb-6 p-4 bg-white border-gray-200">
        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by order number..."
              value={searchOrder}
              onChange={(e) => setSearchOrder(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchOrder()}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <Button onClick={handleSearchOrder} className="bg-gray-100 hover:bg-gray-200">
            Search
          </Button>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </Card>

      {/* Create Order Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <Card className="p-6 bg-white max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Create Order</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Agent *</label>
                <select
                  value={formData.agentId}
                  onChange={(e) => setFormData({ ...formData, agentId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  required
                >
                  <option value="">Select Agent</option>
                  {agents.filter(a => a.isActive).map(a => (
                    <option key={a.id} value={a.id}>
                      {a.agentCode} - {a.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  rows={2}
                  placeholder="Optional notes..."
                />
              </div>

              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="block text-sm font-medium text-gray-700">Products *</label>
                  <Button type="button" onClick={handleAddItem} className="text-sm bg-gray-100 hover:bg-gray-200">
                    <Plus className="w-4 h-4 mr-1" /> Add Product
                  </Button>
                </div>
                {orderItems.map((item, idx) => (
                  <div key={idx} className="flex gap-2 mb-2 items-center">
                    <select
                      value={item.productId}
                      onChange={(e) => handleItemChange(idx, 'productId', e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-md"
                    >
                      <option value="">Select Product</option>
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.sku}) - Stock: {p.inventory?.quantity || 0}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => handleItemChange(idx, 'quantity', parseInt(e.target.value) || 1)}
                      className="w-20"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="text-red-500 hover:text-red-700"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ))}
                {orderItems.length === 0 && (
                  <p className="text-gray-500 text-sm">Click "Add Product" to add items</p>
                )}
              </div>

              <Button
                type="submit"
                disabled={submitting}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                {submitting ? 'Creating...' : 'Create Order'}
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* View Order Modal */}
      {viewingOrder && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setViewingOrder(null)}>
          <Card className="p-6 bg-white max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="text-xl font-bold">Order {viewingOrder.orderNumber}</h2>
                <p className="text-sm text-gray-500">
                  {new Date(viewingOrder.createdAt).toLocaleString()}
                </p>
              </div>
              <button onClick={() => setViewingOrder(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Agent:</span>
                <span className="font-medium">{viewingOrder.agentCode} - {viewingOrder.agentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Status:</span>
                <span className={cn("px-2 py-0.5 rounded text-xs", getStatusColor(viewingOrder.status))}>
                  {viewingOrder.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Total:</span>
                <span className="font-bold text-lg">LKR {viewingOrder.totalAmount.toLocaleString()}</span>
              </div>
              {viewingOrder.notes && (
                <div>
                  <span className="text-gray-500">Notes:</span>
                  <p className="mt-1">{viewingOrder.notes}</p>
                </div>
              )}
            </div>

            <div className="mt-4 border-t pt-4">
              <h3 className="font-semibold mb-2">Items</h3>
              <div className="space-y-2">
                {viewingOrder.items.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-sm">
                    <div>
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-gray-500">{item.productSku} x {item.quantity}</p>
                    </div>
                    <p className="font-medium">LKR {item.subtotal.toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex gap-2 flex-wrap">
              {viewingOrder.status === 'PENDING' && (
                <>
                  <Button onClick={() => handleStatusChange(viewingOrder.id, 'CONFIRMED')} className="bg-blue-600 text-white">
                    Confirm
                  </Button>
                  <Button onClick={() => handleCancelOrder(viewingOrder.id)} className="bg-red-600 text-white">
                    Cancel
                  </Button>
                </>
              )}
              {viewingOrder.status === 'CONFIRMED' && (
                <Button onClick={() => handleStatusChange(viewingOrder.id, 'PROCESSING')} className="bg-purple-600 text-white">
                  Start Processing
                </Button>
              )}
              {viewingOrder.status === 'PROCESSING' && (
                <Button onClick={() => handleStatusChange(viewingOrder.id, 'SHIPPED')} className="bg-indigo-600 text-white">
                  Mark Shipped
                </Button>
              )}
              {viewingOrder.status === 'SHIPPED' && (
                <Button onClick={() => handleStatusChange(viewingOrder.id, 'DELIVERED')} className="bg-green-600 text-white">
                  Mark Delivered
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.map((order) => (
          <Card key={order.id} className="p-4 bg-white border-gray-200 hover:border-blue-500/50">
            <div className="flex items-center justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-3">
                  <p className="font-mono text-sm font-medium">{order.orderNumber}</p>
                  <span className={cn("px-2 py-0.5 rounded text-xs", getStatusColor(order.status))}>
                    {order.status}
                  </span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {order.agentCode} - {order.agentName}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-lg">LKR {order.totalAmount.toLocaleString()}</p>
                <p className="text-xs text-gray-500">{order.items.length} item(s)</p>
              </div>
              <Button
                onClick={() => setViewingOrder(order)}
                className="ml-4 bg-gray-100 hover:bg-gray-200"
              >
                <Eye className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {filteredOrders.length === 0 && !loading && (
        <div className="text-center text-gray-500 py-12">No orders found</div>
      )}
    </div>
  );
}