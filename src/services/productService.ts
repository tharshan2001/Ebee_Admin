import type { Product } from '../types';
import api from './api';

export interface ProductResponse {
  id: string;
  name: string;
  sku: string;
  description: string | undefined;
  category: string;
  price: number;
  costPrice: number;
  quantityInStock: number;
  reorderLevel: number | undefined;
  isActive: boolean;
  imageUrls: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductRequest {
  name: string;
  sku: string;
  category: string;
  price: number;
  costPrice: number;
  quantityInStock: number;
  description?: string;
  reorderLevel?: number;
  images?: File[];
}

export interface UpdateProductRequest {
  name?: string;
  sku?: string;
  category?: string;
  price?: number;
  costPrice?: number;
  quantityInStock?: number;
  description?: string;
  reorderLevel?: number;
  images?: File[];
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T | null;
}

class ProductService {
  async getAllProducts(): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<ProductResponse[]>>('/products');
    return data.data ?? [];
  }

  async getActiveProducts(): Promise<ProductResponse[]> {
    const { data } = await api.get<ApiResponse<ProductResponse[]>>('/products/active');
    return data.data ?? [];
  }

  async getProductById(id: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/${id}`);
    return data.data!;
  }

  async getProductBySku(sku: string): Promise<ProductResponse> {
    const { data } = await api.get<ApiResponse<ProductResponse>>(`/products/sku/${sku}`);
    return data.data!;
  }

  async createProduct(request: CreateProductRequest): Promise<ProductResponse> {
    const formData = new FormData();
    formData.append('name', request.name);
    formData.append('sku', request.sku);
    formData.append('category', request.category);
    formData.append('price', String(request.price));
    formData.append('costPrice', String(request.costPrice));
    formData.append('quantityInStock', String(request.quantityInStock));

    if (request.description) formData.append('description', request.description);
    if (request.reorderLevel !== undefined) formData.append('reorderLevel', String(request.reorderLevel));

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    const { data } = await api.post<ApiResponse<ProductResponse>>('/products', formData);
    return data.data!;
  }

  async updateProduct(id: string, request: UpdateProductRequest): Promise<ProductResponse> {
    const formData = new FormData();

    if (request.name !== undefined) formData.append('name', request.name);
    if (request.sku !== undefined) formData.append('sku', request.sku);
    if (request.category !== undefined) formData.append('category', request.category);
    if (request.price !== undefined) formData.append('price', String(request.price));
    if (request.costPrice !== undefined) formData.append('costPrice', String(request.costPrice));
    if (request.quantityInStock !== undefined) formData.append('quantityInStock', String(request.quantityInStock));
    if (request.description !== undefined) formData.append('description', request.description);
    if (request.reorderLevel !== undefined) formData.append('reorderLevel', String(request.reorderLevel));

    if (request.images && request.images.length > 0) {
      request.images.forEach((image) => {
        formData.append('images', image);
      });
    }

    const { data } = await api.patch<ApiResponse<ProductResponse>>(`/products/${id}`, formData);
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
}

export const productService = new ProductService();
export default productService;
