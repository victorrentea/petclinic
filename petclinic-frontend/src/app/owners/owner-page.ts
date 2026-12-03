import { Owner } from './owner';

export interface OwnerPage {
  content: Owner[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

/** What the grid asks for — the same four keys as the /owners URL and GET /api/owners. */
export interface OwnerQuery {
  lastName: string;
  page: number;
  size: number;
  /** `name` or `city`, optionally followed by `,asc` or `,desc` */
  sort: string;
}

export const DEFAULT_OWNER_QUERY: OwnerQuery = {lastName: '', page: 0, size: 10, sort: 'name,asc'};
