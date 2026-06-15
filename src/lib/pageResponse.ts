export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export function extractContent<T>(raw: T | T[] | PageResponse<T> | null | undefined): T[] {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw;
  const page = raw as PageResponse<T>;
  if (page && Array.isArray(page.content)) return page.content;
  return [];
}

export function toPageResponse<T>(raw: T | T[] | PageResponse<T> | null | undefined, defaultSize = 20): PageResponse<T> {
  if (raw == null) {
    return { content: [], pageNumber: 0, pageSize: defaultSize, totalElements: 0, totalPages: 0, first: true, last: true };
  }
  if (Array.isArray(raw)) {
    return {
      content: raw,
      pageNumber: 0,
      pageSize: raw.length,
      totalElements: raw.length,
      totalPages: raw.length > 0 ? 1 : 0,
      first: true,
      last: true,
    };
  }
  const page = raw as PageResponse<T>;
  if (page && Array.isArray(page.content)) return page;
  return { content: [], pageNumber: 0, pageSize: defaultSize, totalElements: 0, totalPages: 0, first: true, last: true };
}
