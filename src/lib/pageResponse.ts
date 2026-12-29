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

/** The server returns at most this many rows a page. */
const MAX_PAGE = 200;

/** Every row of a paged list, for a count or a picker that has to cover them all. */
export async function fetchAllPages<T>(fetchPage: (page: number, size: number) => Promise<Pick<PageResponse<T>, 'content' | 'totalPages'>>): Promise<T[]> {
  const first = await fetchPage(0, MAX_PAGE);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => fetchPage(i + 1, MAX_PAGE)));
  return [first, ...rest].flatMap(p => p.content);
}
