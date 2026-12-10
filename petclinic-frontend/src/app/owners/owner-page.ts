import { Owner } from './owner';

export interface OwnerPage {
  content: Owner[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export type OwnerSortKey = 'name' | 'city';
export type SortDirection = 'asc' | 'desc';

/** The query params of GET /api/owners, and of the Owners screen's URL. */
export interface OwnerPageQuery {
  lastName: string;
  page: number;
  size: number;
  sort: OwnerSortKey;
  dir: SortDirection;
}
