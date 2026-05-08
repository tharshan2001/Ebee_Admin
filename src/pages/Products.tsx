import { useState, useEffect } from 'react';
import { productService, type ProductResponse, type InventoryResponse } from '../services/productService';
import { Button } from '../components/ui/button';
import { Card } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Pencil, Trash2, Eye, Search, ImagePlus, X, AlertCircle, Package, TrendingUp, TrendingDown, History, Plus, Minus } from 'lucide-react';

export default function Products() {
  const [products, setProducts] = useState<ProductResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingProduct, setEditingProduct] = useState<ProductResponse | null>(null);
  const [showActiveOnly, setShowActiveOnly] = useState(false);
  const [searchSku, setSearchSku] = useState('');
  const [viewingProduct, setViewingProduct] = useState<ProductResponse | null>(null);
  const [showStockModal, setShowStockModal] = useState(false);
  const [stockProduct, setStockProduct] = useState<ProductResponse | null>(null);
  const [stockHistory, setStockHistory] = useState<any[]>([]);
  const [stockLoading, setStockLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: '',
    price: '',
    costPrice: '',
    description: '',
  });
  const [images, setImages] = useState<File[]>([]);

  const [stockAdjust, setStockAdjust] = useState({
    quantity: '',
    movementType: 'IN' as 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE',
    notes: '',
  });

  useEffect(() => {
    const loadProducts = async () => {
      setLoading(true);
      try {
        const data = showActiveOnly
          ? await productService.getActiveProducts()
          : await productService.getAllProducts();
        setProducts(data);
      } catch (error) {
        console.error('Failed to load products:', error);
      } finally {
        setLoading(false);
      }
    };
    loadProducts();
  }, [showActiveOnly]);

  const openCreateModal = () => {
    setModalMode('create');
    setFormData({ name: '', sku: '', category: '', price: '', costPrice: '', description: '' });
    setImages([]);
    setShowModal(true);
  };

  const openEditModal = (product: ProductResponse) => {
    setModalMode('edit');
    setEditingProduct(product);
    setFormData({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: product.price.toString(),
      costPrice: product.costPrice.toString(),
      description: product.description || '',
    });
    setImages([]);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const productData: {
        name: string;
        sku: string;
        category: string;
        price: number;
        costPrice: number;
        description?: string;
        images?: File[];
      } = {
        name: formData.name.trim(),
        sku: formData.sku.trim(),
        category: formData.category.trim(),
        price: parseFloat(formData.price),
        costPrice: parseFloat(formData.costPrice),
      };
      
      if (formData.description && formData.description.trim() !== '') {
        productData.description = formData.description.trim();
      }
      
      if (images && images.length > 0) {
        productData.images = images;
      }

      console.log('[Products] Submitting product data:', productData);
      
      if (modalMode === 'edit' && editingProduct) {
        await productService.updateProduct(editingProduct.id, productData);
      } else {
        await productService.createProduct(productData);
      }

      setShowModal(false);
      setFormData({ name: '', sku: '', category: '', price: '', costPrice: '', description: '' });
      setImages([]);
      
      const data = showActiveOnly
        ? await productService.getActiveProducts()
        : await productService.getAllProducts();
      setProducts(data);
    } catch (error) {
      console.error('[Products] Failed to save product:', error);
      alert(`Failed to save product: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await productService.deleteProduct(id);
      const data = showActiveOnly
        ? await productService.getActiveProducts()
        : await productService.getAllProducts();
      setProducts(data);
    } catch (error) {
      console.error('Failed to delete product:', error);
    }
  };

  const handleSearchBySku = async () => {
    if (!searchSku) return;
    try {
      const product = await productService.getProductBySku(searchSku);
      setViewingProduct(product);
    } catch (error) {
      console.error('Product not found:', error);
      alert('Product not found');
    }
  };

  const handleViewProduct = async (id: string) => {
    try {
      const product = await productService.getProductById(id);
      setViewingProduct(product);
    } catch (error) {
      console.error('Failed to load product:', error);
    }
  };

  const openStockModal = async (product: ProductResponse) => {
    setStockProduct(product);
    setStockAdjust({ quantity: '', movementType: 'IN', notes: '' });
    setStockLoading(true);
    try {
      const history = await productService.getStockHistory(product.id);
      setStockHistory(history);
    } catch (error) {
      console.error('Failed to load stock history:', error);
      setStockHistory([]);
    } finally {
      setStockLoading(false);
    }
    setShowStockModal(true);
  };

  const handleStockAdjust = async () => {
    if (!stockProduct || !stockAdjust.quantity || parseInt(stockAdjust.quantity) <= 0) return;
    
    const qty = parseInt(stockAdjust.quantity);
    // For OUT/RETURN/DAMAGE, send negative to subtract
    const quantityChange = ['OUT', 'RETURN', 'DAMAGE'].includes(stockAdjust.movementType) ? -qty : qty;
    
    try {
      await productService.adjustStock({
        productId: stockProduct.id,
        quantityChange,
        movementType: stockAdjust.movementType,
        notes: stockAdjust.notes || undefined,
      });

      const updated = await productService.getProductById(stockProduct.id);
      setStockProduct(updated);
      const history = await productService.getStockHistory(stockProduct.id);
      setStockHistory(history);
      setStockAdjust({ quantity: '', movementType: 'IN', notes: '' });

      const data = showActiveOnly
        ? await productService.getActiveProducts()
        : await productService.getAllProducts();
      setProducts(data);
    } catch (error) {
      console.error('Failed to adjust stock:', error);
      alert(`Failed to adjust stock: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  if (loading) return <div className="text-gray-900 p-8">Loading...</div>;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Products</h1>
          <p className="text-gray-500 text-sm mt-1">{products.length} products found</p>
        </div>
        <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700 text-white">
          <ImagePlus className="w-4 h-4 mr-2" />
          Add Product
        </Button>
      </div>

      <Card className="mb-6 p-4 bg-white border-gray-200">
        <div className="flex gap-4 items-center">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search by SKU..."
              value={searchSku}
              onChange={(e) => setSearchSku(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearchBySku()}
              className="w-full pl-10 pr-4 py-2 bg-white border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <Button onClick={handleSearchBySku} className="bg-gray-100 hover:bg-gray-200 text-gray-700">
            Search
          </Button>
          <label className="flex items-center gap-2 text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showActiveOnly}
              onChange={(e) => setShowActiveOnly(e.target.checked)}
              className="rounded border-gray-300 bg-white text-blue-600"
            />
            <span className="text-sm">Active Only</span>
          </label>
        </div>
      </Card>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowModal(false)}>
          <Card className="p-6 bg-white border-gray-200 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold text-gray-900">
                {modalMode === 'edit' ? 'Edit Product' : 'Create Product'}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Name</label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">SKU</label>
                  <Input
                    value={formData.sku}
                    onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                    required
                    disabled={modalMode === 'edit'}
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Category</label>
                  <Input
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Price</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm text-gray-600 mb-2">Cost Price</label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.costPrice}
                    onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                    required
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm text-gray-600 mb-2">Description</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                    rows={3}
                    placeholder="Product description..."
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm text-gray-600 mb-2">
                  Images (max 10) {modalMode === 'edit' && '- Add more images'}
                </label>
                <Input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    const newFiles = Array.from(e.target.files || []);
                    if (images.length + newFiles.length <= 10) {
                      setImages([...images, ...newFiles]);
                    } else {
                      alert('Maximum 10 images allowed');
                    }
                  }}
                />
                {images.length > 0 && (
                  <div className="mt-2 text-sm text-gray-600">
                    {images.length} image(s) selected
                  </div>
                )}
              </div>
              <Button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white">
                {modalMode === 'edit' ? 'Update Product' : 'Create Product'}
              </Button>
            </form>
          </Card>
        </div>
      )}

      {viewingProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setViewingProduct(null)}>
          <Card className="p-6 bg-white border-gray-200 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold text-gray-900">{viewingProduct.name}</h2>
              <button onClick={() => setViewingProduct(null)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            {viewingProduct.imageUrls.length > 0 && (
              <div className="mb-4">
                <img
                  src={viewingProduct.imageUrls[0]}
                  alt={viewingProduct.name}
                  className="w-full h-64 object-cover rounded"
                />
                {viewingProduct.imageUrls.length > 1 && (
                  <div className="grid grid-cols-5 gap-2 mt-2">
                    {viewingProduct.imageUrls.map((url, idx) => (
                      <img key={idx} src={url} alt="" className="w-full h-16 object-cover rounded" />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2 text-sm">
              <p className="text-gray-600">SKU: <span className="text-gray-900">{viewingProduct.sku}</span></p>
              <p className="text-gray-600">Category: <span className="text-gray-900">{viewingProduct.category}</span></p>
              <p className="text-gray-600">Price: <span className="text-green-600 font-bold">${viewingProduct.price}</span></p>
              <p className="text-gray-600">Cost Price: <span className="text-gray-900">${viewingProduct.costPrice}</span></p>
              {viewingProduct.inventory && (
                <>
                  <p className="text-gray-600">Stock: <span className="text-gray-900">{viewingProduct.inventory.quantity}</span></p>
                  <p className="text-gray-600">Available: <span className="text-gray-900">{viewingProduct.inventory.availableQuantity}</span></p>
                  <p className="text-gray-600">Reserved: <span className="text-gray-900">{viewingProduct.inventory.reservedQuantity}</span></p>
                </>
              )}
              <p className="text-gray-600">
                Status: <span className={viewingProduct.isActive ? 'text-green-600' : 'text-red-500'}>
                  {viewingProduct.isActive ? 'Active' : 'Inactive'}
                </span>
              </p>
            </div>

            <div className="flex gap-2 mt-6">
              <Button onClick={() => { openEditModal(viewingProduct); setViewingProduct(null); }} className="bg-blue-600 hover:bg-blue-700 text-white">
                <Pencil className="w-4 h-4 mr-2" />
                Edit
              </Button>
              <Button onClick={() => { openStockModal(viewingProduct); setViewingProduct(null); }} className="bg-green-600 hover:bg-green-700 text-white">
                <Package className="w-4 h-4 mr-2" />
                Manage Stock
              </Button>
              <Button onClick={() => setViewingProduct(null)} className="bg-gray-100 hover:bg-gray-200 text-gray-700">
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}

      {showStockModal && stockProduct && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setShowStockModal(false)}>
          <Card className="p-6 bg-white border-gray-200 max-w-3xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-start mb-4">
              <h2 className="text-2xl font-bold text-gray-900">Stock: {stockProduct.name}</h2>
              <button onClick={() => setShowStockModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="bg-blue-50 p-4 rounded-lg text-center">
                <Package className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-blue-600">{stockProduct.inventory?.quantity || 0}</p>
                <p className="text-sm text-gray-600">Total Stock</p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg text-center">
                <TrendingUp className="w-8 h-8 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-green-600">{stockProduct.inventory?.availableQuantity || 0}</p>
                <p className="text-sm text-gray-600">Available</p>
              </div>
              <div className="bg-yellow-50 p-4 rounded-lg text-center">
                <TrendingDown className="w-8 h-8 text-yellow-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-yellow-600">{stockProduct.inventory?.reservedQuantity || 0}</p>
                <p className="text-sm text-gray-600">Reserved</p>
              </div>
              <div className={`p-4 rounded-lg text-center ${stockProduct.inventory?.isLowStock ? 'bg-red-50' : 'bg-gray-50'}`}>
                <AlertCircle className={`w-8 h-8 mx-auto mb-2 ${stockProduct.inventory?.isLowStock ? 'text-red-600' : 'text-gray-400'}`} />
                <p className={`text-2xl font-bold ${stockProduct.inventory?.isLowStock ? 'text-red-600' : 'text-gray-600'}`}>
                  {stockProduct.inventory?.isLowStock ? 'Low Stock' : 'OK'}
                </p>
                <p className="text-sm text-gray-600">Status</p>
              </div>
            </div>

            <div className="border-t pt-4 mb-4">
              <h3 className="font-semibold text-gray-900 mb-3">Adjust Stock</h3>
              <div className="grid grid-cols-4 gap-3">
                <select
                  value={stockAdjust.movementType}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, movementType: e.target.value as any })}
                  className="px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="IN">Stock In</option>
                  <option value="OUT">Stock Out</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                  <option value="RETURN">Return</option>
                  <option value="DAMAGE">Damaged</option>
                </select>
                <Input
                  type="number"
                  min="1"
                  placeholder="Quantity"
                  value={stockAdjust.quantity}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, quantity: e.target.value })}
                />
                <Input
                  placeholder="Notes (optional)"
                  value={stockAdjust.notes}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, notes: e.target.value })}
                />
                <Button onClick={handleStockAdjust} className="bg-green-600 hover:bg-green-700 text-white">
                  <Plus className="w-4 h-4 mr-2" />
                  Update
                </Button>
              </div>
            </div>

            <div className="border-t pt-4">
              <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                <History className="w-4 h-4 mr-2" />
                Stock History
              </h3>
              {stockLoading ? (
                <p className="text-gray-500">Loading history...</p>
              ) : stockHistory.length === 0 ? (
                <p className="text-gray-500">No stock history yet</p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {stockHistory.map((movement) => (
                    <div key={movement.id} className="flex items-center justify-between p-3 bg-gray-50 rounded text-sm">
                      <div>
                        <span className={`font-medium ${movement.quantityChange > 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {movement.quantityChange > 0 ? '+' : ''}{movement.quantityChange}
                        </span>
                        <span className="text-gray-600 ml-2">({movement.movementType})</span>
                        {movement.notes && <span className="text-gray-500 ml-2">- {movement.notes}</span>}
                      </div>
                      <div className="text-gray-500 text-right">
                        <p>{movement.createdByName}</p>
                        <p className="text-xs">{new Date(movement.createdAt).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      <div className="space-y-4">
        {products.map((product) => (
          <Card key={product.id} className="p-4 bg-white border-gray-200 hover:border-blue-500/50 transition-colors">
            <div className="flex gap-4 items-center">
              <div className="w-24 h-24 flex-shrink-0">
                {product.imageUrls.length > 0 ? (
                  <img
                    src={product.imageUrls[0]}
                    alt={product.name}
                    className="w-full h-full object-cover rounded cursor-pointer"
                    onClick={() => handleViewProduct(product.id)}
                  />
                ) : (
                  <div className="w-full h-full bg-gray-100 rounded flex items-center justify-center">
                    <AlertCircle className="w-8 h-8 text-gray-400" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-semibold text-gray-900 truncate">{product.name}</h3>
                <div className="flex items-center gap-4 mt-1">
                  <p className="text-gray-600 text-sm">SKU: {product.sku}</p>
                  <p className="text-gray-600 text-sm">Category: {product.category}</p>
                  <span className={`text-sm ${product.isActive ? 'text-green-600' : 'text-red-500'}`}>
                    {product.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <p className="text-green-600 font-bold text-lg">${product.price}</p>
                <p className="text-gray-600 text-sm">
                  Stock: {product.inventory?.quantity || 0}
                  {product.inventory?.isLowStock && <span className="text-red-500 ml-1">Low</span>}
                </p>
              </div>

              <div className="flex gap-2 flex-shrink-0">
                <Button
                  onClick={() => handleViewProduct(product.id)}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm px-3 py-2"
                >
                  <Eye className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => openStockModal(product)}
                  className="bg-green-600 hover:bg-green-700 text-white text-sm px-3 py-2"
                >
                  <Package className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => openEditModal(product)}
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm px-3 py-2"
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => handleDelete(product.id)}
                  className="bg-red-50 text-red-500 hover:bg-red-100 text-sm px-3 py-2"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {products.length === 0 && !loading && (
        <div className="text-center text-gray-500 py-12">
          No products found
        </div>
      )}
    </div>
  );
}