import { Owner } from './owner';

export interface OwnerPage {
  content: Owner[];
  totalElements: number;
}

export type OwnerSort = 'name' | 'city';
export type SortDirection = 'asc' | 'desc';

/** One page request; `page` counts from 0, as the API does. */
export interface OwnerQuery {
  lastName?: string;
  page: number;
  size: number;
  sort: OwnerSort;
  direction: SortDirection;
}
