import api from './api';

export interface ProductResponse {
  id: string;
  name: string;
  itemCode: string;
  description: string | null;
  category: string;
  price: number;
  costPrice: number;
  isActive: boolean;
  imageUrls: string[];
  inventory: InventoryResponse | null;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryResponse {
  id: string;
  productId: string;
  productName: string;
  productItemCode: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  reorderLevel: number | null;
  isLowStock: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StockMovementResponse {
  id: string;
  productId: string;
  productName: string;
  productItemCode: string;
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE';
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
}

export interface UpdateProductRequest {
  name?: string;
  itemCode?: string;
  category?: string;
  price?: number;
  costPrice?: number;
  description?: string;
  images?: File[];
}

export interface StockAdjustRequest {
  productId: string;
  quantityChange: number;
  movementType: 'IN' | 'OUT' | 'ADJUSTMENT' | 'RETURN' | 'DAMAGE';
  notes?: string;
}

class ProductService {
  async getAllProducts(): Promise<ProductResponse[]> {
    // Fetch all products by iterating through all pages
    const allProducts: ProductResponse[] = [];
    let page = 0;
    const size = 100;
    let hasMore = true;

    while (hasMore) {
      const params = new URLSearchParams({ page: String(page), size: String(size) });
      const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>(`/products?${params}`);
      const pageData = data.data;
      if (!pageData?.content?.length) break;
      allProducts.push(...pageData.content);
      hasMore = !pageData.last;
      page++;
      // Safety limit to prevent infinite loops
      if (page > 100) break;
    }
    return allProducts;
  }

  async getAllProductsPaginated(params?: { page?: number; size?: number; sort?: string; search?: string }): Promise<PageResponse<ProductResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    if (params?.search) queryParams.set('search', params.search);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>(`/products${query ? '?' + query : ''}`);
    return data.data!;
  }

  async getActiveProducts(): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>('/products/active?page=0&size=10000');
    return data.data?.content ?? [];
  }

  async getActiveProductsPaginated(params?: { page?: number; size?: number; sort?: string }): Promise<PageResponse<ProductResponse>> {
    const queryParams = new URLSearchParams();
    if (params?.page !== undefined) queryParams.set('page', String(params.page));
    if (params?.size !== undefined) queryParams.set('size', String(params.size));
    if (params?.sort) queryParams.set('sort', params.sort);
    const query = queryParams.toString();
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>(`/products/active${query ? '?' + query : ''}`);
    return data.data!;
  }

  async searchProducts(search: string, size = 20): Promise<ProductResponse[]> {
    const params = new URLSearchParams({ search, size: String(size), page: '0' });
    const { data } = await api.get<ApiResponse<PageResponse<ProductResponse>>>(`/products?${params}`);
    return data.data?.content ?? [];
  }

  async searchProductsAdvanced(q: string): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<ProductResponse[]>>(`/products/search?q=${encodeURIComponent(q)}`);
    return data.data ?? [];
  }

  async getProductById(id: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/${id}`);
    return data.data!;
  }

  async getProductByItemCode(itemCode: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/item-code/${itemCode}`);
    return data.data!;
  }

  async createProduct(request: CreateProductRequest): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append('name', request.name);
    formData.append('itemCode', request.itemCode);
    formData.append('category', request.category);
    formData.append('price', String(request.price));
    formData.append('costPrice', String(request.costPrice));

    if (request.description) formData.append('description', request.description);

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    const { data } = await api.post<ApiResponse<ProductResponse>>('/products', formData);
    return data.data!;
  }

  async updateProduct(id: string, request: UpdateProductRequest): Promise<ProductResponse> {
    console.log(`[productService] updateProduct called - id: ${id}`, {
      name: request.name,
      itemCode: request.itemCode,
      category: request.category,
      price: request.price,
      costPrice: request.costPrice,
      description: request.description,
      imagesCount: request.images?.length ?? 0,
    });

    const formData = new FormData();

    if (request.name !== undefined) formData.append('name', request.name);
    if (request.itemCode !== undefined) formData.append('itemCode', request.itemCode);
    if (request.category !== undefined) formData.append('category', request.category);
    if (request.price !== undefined) formData.append('price', String(request.price));
    if (request.costPrice !== undefined) formData.append('costPrice', String(request.costPrice));
    if (request.description !== undefined) formData.append('description', request.description);

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    console.log(`[productService] Sending PATCH /products/${id}`, {
      formDataKeys: Array.from(formData.keys()),
      formDataHasImageFiles: request.images && request.images.length > 0,
    });

    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${id}`, formData);

    console.log(`[productService] updateProduct response - id: ${id}`, {
      success: data.success,
      message: data.message,
      productName: data.data?.name,
      imageUrls: data.data?.imageUrls,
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

  async deleteProduct(id: string): Promise<void> {
    await api.delete<ApiResponse<void>>(`/products/${id}`);
  }

  async activateProduct(id: string): Promise<ProductResponse> {
    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${id}/activate`);
    return data.data!;
  }

  async deactivateProduct(id: string): Promise<void> {
    await api.delete<ApiResponse<void>>(`/products/${id}`);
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

  async getLowStockInventories(): Promise<InventoryResponse[]> {
    const { data } = await api.get<ApiResponse<InventoryResponse[]>>('/inventory/low-stock');
    return data.data ?? [];
  }

  async adjustStock(request: StockAdjustRequest): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>('/inventory/adjust', request);
    return data.data!;
  }

  async getStockHistory(productId: string): Promise<StockMovementResponse[]> {
    const { data } = await api.get<ApiResponse<StockMovementResponse[]>>(`/inventory/product/${productId}/history`);
    return data.data ?? [];
  }

  async reserveStock(productId: string, quantity: number): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>(`/inventory/reserve?productId=${productId}&quantity=${quantity}`);
    return data.data!;
  }

  async releaseReservedStock(productId: string, quantity: number): Promise<InventoryResponse> {
    const { data } = await api.post<ApiResponse<InventoryResponse>>(`/inventory/release?productId=${productId}&quantity=${quantity}`);
    return data.data!;
  }
}

export const productService = new ProductService();
export default productService;
