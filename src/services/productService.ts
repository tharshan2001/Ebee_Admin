import api from './api';
import { extractContent } from '../lib/pageResponse';

/** One stored photo of a product. The first by sortOrder is the main one. */
export interface ProductImage {
  id: string;
  imageUrl: string;
  imageName?: string | null;
  sortOrder: number;
}

export interface ProductSpecification {
  key: string;
  value: string;
  sortOrder: number;
}

export interface ProductResponse {
  id: string;
  name: string;
  itemCode: string;
  description: string | null;
  category: string;
  price: number;
  costPrice: number;
  isActive: boolean;
  discountType: string | null;
  discountValue: number | null;
  maxDiscountType: string | null;
  maxDiscountValue: number | null;
  /** The default discount runs only between these; open-ended when null. */
  discountStartsAt?: string | null;
  discountEndsAt?: string | null;
  effectivePrice: number | null;
  brand?: string | null;
  tags: string | null;
  imageUrls: string[];
  /** The same photos with their ids, in order. */
  images?: ProductImage[];
  inventory: InventoryResponse | null;
  specifications: ProductSpecification[];
  /** VAT rate charged on sales (null = no VAT). */
  taxRateId?: string | null;
  /** Unit stock is counted in (see the units list). */
  unitId?: string | null;
  /** VARIABLE = a header (no stock); its variations are the products sold. */
  productType?: 'SINGLE' | 'VARIABLE';
  subCategory?: string | null;
  alertQuantity?: number | null;
  shelfLifeDays?: number | null;
  weight?: number | null;
  notForSelling?: boolean;
  parentProductId?: string | null;
  variationName?: string | null;
  /** Batches must carry an expiry date; sold earliest-expiry first. */
  tracksExpiry?: boolean | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Mirrors the backend's Product.getEffectivePrice() logic. Used as a
 * fallback when the server doesn't return effectivePrice (e.g. when the
 * product has a discount configured but the running backend is the old
 * build that doesn't compute it).
 */
export function computeEffectivePrice(
  price: number,
  discountType: string | null,
  discountValue: number | null
): number {
  if (discountType == null || discountValue == null) return price;
  if (discountType === 'PERCENTAGE') {
    return Math.max(0, price * (1 - discountValue / 100));
  }
  if (discountType === 'FIXED') {
    return Math.max(0, price - discountValue);
  }
  return price;
}

/**
 * Computes the selling price after a custom per-order admin discount,
 * mirroring the backend's Product.getPriceWithDiscount() logic. Used as
 * a client-side preview in the order form.
 */
export function computePriceWithDiscount(
  price: number,
  discountType: string | null,
  discountValue: number | null
): number {
  return computeEffectivePrice(price, discountType, discountValue);
}

/**
 * Formats a discount description for display.
 */
export function formatDiscount(type: string | null, value: number | null): string {
  if (type == null || value == null) return 'No discount';
  if (type === 'PERCENTAGE') return `${value}% off`;
  if (type === 'FIXED') return `LKR ${value} off`;
  return 'No discount';
}

export interface InventoryResponse {
  id: string;
  productId: string;
  productName: string;
  productItemCode: string;
  unitId?: string | null;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderLevel: number | null;
  averageCost: number;
  isLowStock: boolean;
  warehouseLocation?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLayerResponse {
  id: string;
  inventoryId: string;
  quantity: number;
  remainingQuantity: number;
  unitCost: number;
  receivedAt: string;
}

export interface StockMovementResponse {
  id: string;
  productId: string;
  productName: string;
  productItemCode: string;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  reservedQuantityBefore?: number | null;
  reservedQuantityAfter?: number | null;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE' | 'PURCHASE' | 'RESERVE' | 'RELEASE';
  notes: string | null;
  createdById: string;
  createdByName: string;
  createdByEmail: string;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface CreateProductRequest {
  name: string;
  itemCode: string;
  category?: string;
  brand?: string | null;
  price?: number;
  costPrice?: number;
  description?: string;
  tags?: string | null;
  discountType?: string | null;
  discountValue?: number | null;
  maxDiscountType?: string | null;
  maxDiscountValue?: number | null;
  discountStartsAt?: string;
  discountEndsAt?: string;
  images?: File[];
  specifications?: ProductSpecification[];
  taxRateId?: string | null;
  tracksExpiry?: boolean;
  subCategory?: string | null;
  alertQuantity?: number | null;
  shelfLifeDays?: number | null;
  weight?: number | null;
  notForSelling?: boolean;
  /** VARIABLE creates a header whose variations are added afterwards. */
  productType?: 'SINGLE' | 'VARIABLE';
}

export interface UpdateProductRequest {
  name?: string;
  itemCode?: string;
  category?: string;
  brand?: string | null;
  price?: number;
  costPrice?: number;
  description?: string;
  tags?: string | null;
  discountType?: string | null;
  discountValue?: number | null;
  maxDiscountType?: string | null;
  maxDiscountValue?: number | null;
  discountStartsAt?: string;
  discountEndsAt?: string;
  images?: File[];
  removeImageUrls?: string[];
  specifications?: ProductSpecification[];
  taxRateId?: string | null;
  tracksExpiry?: boolean;
  subCategory?: string | null;
  alertQuantity?: number | null;
  shelfLifeDays?: number | null;
  weight?: number | null;
  notForSelling?: boolean;
}

export interface StockAdjustRequest {
  productId: string;
  quantityChange: number;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE' | 'PURCHASE';
  notes?: string;
  locationId?: string;
  unitCost?: number;
  lotNumber?: string;
  expiryDate?: string;
}


/** Axios config that reports how much of the request body has been sent, as a percentage. */
function uploadProgress(onProgress?: (percent: number) => void) {
  if (!onProgress) return undefined
  return { onUploadProgress: (e: { loaded: number; total?: number }) => { if (e.total) onProgress(Math.round((e.loaded / e.total) * 100)) } }
}

class ProductService {
  async getAllProducts(): Promise<ProductResponse[]> {
    const MAX_SIZE = 100;
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse> | ProductResponse[]>>(`/products?page=0&size=${MAX_SIZE}`);
    return extractContent(data.data);
  }

  async getAllProductsPaginated(params?: { page?: number; size?: number; sort?: string; search?: string; category?: string; stock?: string }): Promise<PageResponse<ProductResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.search) queryParams.set('search', params.search);
    if (params?.category) queryParams.set('category', params.category);
    if (params?.stock) queryParams.set('stock', params.stock);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse> | ProductResponse[]>>(`/products${query ? '?' + query : ''}`);
    return data.data as PageResponse<ProductResponse>;
  }

  async getActiveProducts(): Promise<ProductResponse[]> {
    const MAX_SIZE = 100;
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse> | ProductResponse[]>>(`/products/active?page=0&size=${MAX_SIZE}`);
    return extractContent(data.data);
  }

  async getActiveProductsPaginated(params?: { page?: number; size?: number; sort?: string; category?: string; stock?: string }): Promise<PageResponse<ProductResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.category) queryParams.set('category', params.category);
    if (params?.stock) queryParams.set('stock', params.stock);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>(`/products/active${query ? '?' + query : ''}`);
    return data.data!;
  }

  async searchProducts(search: string, size = 20, forSale = false): Promise<ProductResponse[]> {
    const params = new URLSearchParams({ search, size: String(size), page: '0' });
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse> | ProductResponse[]>>(`/products?${params}`);
    return extractContent(data.data).filter(p => sellable(p, forSale));
  }

  async searchProductsAdvanced(q: string, forSale = false): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<ProductResponse[]>>(`/products/search?q=${encodeURIComponent(q)}`);
    return (data.data ?? []).filter(p => sellable(p, forSale));
  }

  async getProductById(id: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/${id}`);
    return data.data!;
  }

  async getProductByItemCode(itemCode: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/item-code/${itemCode}`);
    return data.data!;
  }

  async getProductStats(): Promise<{ total: number; active: number; lowStock: number }> {
    const { data } = await api.get<ApiResponse<{ total: number; active: number; lowStock: number }>>('/products/stats');
    return data.data!;
  }

  /** `onUploadProgress` receives 0 to 100 as the request body (the images) is sent. */
  async createProduct(request: CreateProductRequest, onUploadProgress?: (percent: number) => void): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append('name', request.name);
    formData.append('itemCode', request.itemCode);
    if (request.category !== undefined) formData.append('category', request.category);
    if (request.brand !== undefined) formData.append('brand', request.brand ?? '');
    if (request.price !== undefined) formData.append('price', String(request.price));
    if (request.costPrice !== undefined) formData.append('costPrice', String(request.costPrice));
    if (request.description) formData.append('description', request.description);
    if (request.tags !== undefined) formData.append('tags', request.tags ?? '');
    if (request.taxRateId) formData.append('taxRateId', request.taxRateId);
    if (request.tracksExpiry !== undefined) formData.append('tracksExpiry', String(request.tracksExpiry));
    if (request.subCategory !== undefined) formData.append('subCategory', request.subCategory ?? '');
    if (request.alertQuantity != null) formData.append('alertQuantity', String(request.alertQuantity));
    if (request.shelfLifeDays != null) formData.append('shelfLifeDays', String(request.shelfLifeDays));
    if (request.weight != null) formData.append('weight', String(request.weight));
    if (request.notForSelling !== undefined) formData.append('notForSelling', String(request.notForSelling));
    if (request.productType) formData.append('productType', request.productType);
    if (request.discountStartsAt) formData.append('discountStartsAt', request.discountStartsAt);
    if (request.discountEndsAt) formData.append('discountEndsAt', request.discountEndsAt);
    if (request.discountType !== undefined && request.discountType !== null) {
      formData.append('discountType', request.discountType);
    }
    if (request.discountValue !== undefined && request.discountValue !== null) {
      formData.append('discountValue', String(request.discountValue));
    }
    if (request.maxDiscountType !== undefined && request.maxDiscountType !== null) {
      formData.append('maxDiscountType', request.maxDiscountType);
    }
    if (request.maxDiscountValue !== undefined && request.maxDiscountValue !== null) {
      formData.append('maxDiscountValue', String(request.maxDiscountValue));
    }

    if (request.specifications && request.specifications.length > 0) {
      formData.append('specifications', JSON.stringify(request.specifications));
    }

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    const { data } = await api.post<ApiResponse<ProductResponse>>('/products', formData, uploadProgress(onUploadProgress));
    return data.data!;
  }

  async updateProduct(id: string, request: UpdateProductRequest, onUploadProgress?: (percent: number) => void): Promise<ProductResponse> {
    console.log(`[productService] updateProduct called - id: ${id}`, {
      name: request.name,
      itemCode: request.itemCode,
      category: request.category,
      price: request.price,
      costPrice: request.costPrice,
      description: request.description,
      maxDiscountType: request.maxDiscountType,
      maxDiscountValue: request.maxDiscountValue,
      imagesCount: request.images?.length ?? 0,
    });

    const formData = new FormData();

    if (request.name !== undefined) formData.append('name', request.name);
    if (request.itemCode !== undefined) formData.append('itemCode', request.itemCode);
    if (request.category !== undefined) formData.append('category', request.category);
    if (request.brand !== undefined) formData.append('brand', request.brand ?? '');
    if (request.price !== undefined) formData.append('price', String(request.price));
    if (request.costPrice !== undefined) formData.append('costPrice', String(request.costPrice));
    if (request.description !== undefined) formData.append('description', request.description);
    if (request.tags !== undefined) formData.append('tags', request.tags ?? '');
    // An empty value removes the VAT rate; leaving it out keeps the current one.
    if (request.taxRateId !== undefined) formData.append('taxRateId', request.taxRateId ?? '');
    if (request.tracksExpiry !== undefined) formData.append('tracksExpiry', String(request.tracksExpiry));
    if (request.subCategory !== undefined) formData.append('subCategory', request.subCategory ?? '');
    if (request.alertQuantity != null) formData.append('alertQuantity', String(request.alertQuantity));
    if (request.shelfLifeDays != null) formData.append('shelfLifeDays', String(request.shelfLifeDays));
    if (request.weight != null) formData.append('weight', String(request.weight));
    if (request.notForSelling !== undefined) formData.append('notForSelling', String(request.notForSelling));
    // Sent blank to clear a date.
    if (request.discountStartsAt !== undefined) formData.append('discountStartsAt', request.discountStartsAt);
    if (request.discountEndsAt !== undefined) formData.append('discountEndsAt', request.discountEndsAt);
    if (request.discountType !== undefined) {
      formData.append('discountType', request.discountType ?? '');
    }
    if (request.discountValue !== undefined) {
      formData.append('discountValue', request.discountValue != null ? String(request.discountValue) : '');
    }
    if (request.maxDiscountType !== undefined) {
      formData.append('maxDiscountType', request.maxDiscountType ?? '');
    }
    if (request.maxDiscountValue !== undefined) {
      formData.append('maxDiscountValue', request.maxDiscountValue != null ? String(request.maxDiscountValue) : '');
    }

    if (request.specifications && request.specifications.length > 0) {
      formData.append('specifications', JSON.stringify(request.specifications));
    }

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    if (request.removeImageUrls && request.removeImageUrls.length > 0) {
      request.removeImageUrls.forEach((url) => {
        formData.append('removeImageUrls', url);
      });
    }

    console.log(`[productService] Sending PATCH /products/${id}`, {
      formDataKeys: Array.from(formData.keys()),
      formDataHasImageFiles: request.images && request.images.length > 0,
    });

    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${id}`, formData, uploadProgress(onUploadProgress));

    console.log(`[productService] updateProduct response - id: ${id}`, {
      success: data.success,
      message: data.message,
      productName: data.data?.name,
      imageUrls: data.data?.imageUrls,
      maxDiscountType: data.data?.maxDiscountType,
      maxDiscountValue: data.data?.maxDiscountValue,
    });

    return data.data!;
  }

  async uploadImages(id: string, images: File[]): Promise<ProductResponse> {
    const formData = new FormData();
    images.forEach((image) => {
      formData.append('images', image);
    });

    const { data } = await api.post<ApiResponse<ProductResponse>>(`/products/${id}/images`, formData);
    return data.data!;
  }

  async deleteImage(productId: string, imageId: string): Promise<void> {
    await api.delete(`/products/${productId}/images/${imageId}`);
  }

  /** Swaps one photo for another, keeping its place. */
  async replaceImage(productId: string, imageId: string, image: File): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append('image', image);
    const { data } = await api.put<ApiResponse<ProductResponse>>(`/products/${productId}/images/${imageId}`, formData);
    return data.data!;
  }

  /** Moves a photo to the front so it is the main one. */
  async setMainImage(productId: string, imageId: string): Promise<ProductResponse> {
    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${productId}/images/${imageId}/main`);
    return data.data!;
  }

  async optimizeProductImages(after?: string, limit = 100): Promise<{ converted: number; unchanged: number; failed: number; next: string | null }> {
    const params: Record<string, string | number> = { limit };
    if (after) params.after = after;
    const { data } = await api.post<ApiResponse<{ converted: number; unchanged: number; failed: number; next: string | null }>>(
      '/products/images/optimize',
      null,
      { params }
    );
    return data.data!;
  }

  async deleteProduct(id: string): Promise<void> {
    await api.delete<ApiResponse<void>>(`/products/${id}`);
  }

  async activateProduct(id: string): Promise<ProductResponse> {
    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${id}/activate`);
    return data.data!;
  }

  async deactivateProduct(id: string): Promise<void> {
    await api.patch<ApiResponse<void>>(`/products/${id}/deactivate`);
  }

  async getInventoryByProduct(productId: string): Promise<InventoryResponse> {
    const { data } = await api.get<ApiResponse<InventoryResponse>>(`/inventory/product/${productId}`);
    return data.data!;
  }

  async getInventoryById(id: string): Promise<InventoryResponse> {
    const { data } = await api.get<ApiResponse<InventoryResponse>>(`/inventory/${id}`);
    return data.data!;
  }

  async getAllInventories(): Promise<InventoryResponse[]> {
    const { data } = await api.get<ApiResponse<InventoryResponse[]>>('/inventory');
    return data.data ?? [];
  }

  async searchStock(params: { search?: string; locationId?: string; page: number; size: number }): Promise<PageResponse<InventoryResponse>> {
    const { data } = await api.get<ApiResponse<PageResponse<InventoryResponse>>>('/inventory/page', { params });
    return data.data!;
  }

  async getLowStockInventories(): Promise<InventoryResponse[]> {
    const { data } = await api.get<ApiResponse<InventoryResponse[]>>('/inventory/low-stock');
    return data.data ?? [];
  }

  async adjustStock(request: StockAdjustRequest): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>('/inventory/adjust', request);
    return data.data!;
  }

  async getInventoryLayers(productId: string, page = 0, size = 10): Promise<PageResponse<InventoryLayerResponse>> {
    const { data } = await api.get<ApiResponse<PageResponse<InventoryLayerResponse>>>(`/inventory/product/${productId}/layers?page=${page}&size=${size}`);
    return data.data ?? { content: [], pageNumber: 0, pageSize: size, totalElements: 0, totalPages: 0, first: true, last: true };
  }

  async getStockHistory(productId: string, page = 0, size = 10): Promise<PageResponse<StockMovementResponse>> {
    const { data } = await api.get<ApiResponse<PageResponse<StockMovementResponse>>>(`/inventory/product/${productId}/history?page=${page}&size=${size}`);
    return data.data ?? { content: [], pageNumber: 0, pageSize: size, totalElements: 0, totalPages: 0, first: true, last: true };
  }

  async reserveStock(productId: string, quantity: number): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>(`/inventory/reserve?productId=${productId}&quantity=${quantity}`);
    return data.data!;
  }

  async releaseReservedStock(productId: string, quantity: number): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>(`/inventory/release?productId=${productId}&quantity=${quantity}`);
    return data.data!;
  }

  async downloadProductLabel(id: string): Promise<Blob> {
    const { data } = await api.get(`/products/${id}/label`, {
      responseType: 'blob',
    });
    return data;
  }
}

/** A variable product is only a header: pickers offer its variations instead. For sale, raw materials are hidden too. */
const sellable = (p: ProductResponse, forSale: boolean) => p.productType !== 'VARIABLE' && !(forSale && p.notForSelling);

export const productService = new ProductService();
export default productService;
