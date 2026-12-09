import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
import { Sort } from '@angular/material/sort';
import { PageEvent } from '@angular/material/paginator';
import { Subscription } from 'rxjs';
import { map, switchMap, tap } from 'rxjs/operators';
import { OwnerService } from '../owner.service';
import { Owner } from '../owner';
import { OwnerPage, OwnerQuery, OwnerSort, SortDirection } from '../owner-page';
import { pageNumbers } from './page-numbers';

const DEFAULT_SIZE = 10;
const PAGE_SIZES = [5, 10, 20];

/** The URL is the grid's only state: every event navigates, and every URL change loads a page. */
@Component({
  selector: 'app-owner-list',
  templateUrl: './owner-list.component.html',
  styleUrls: ['./owner-list.component.css']
})
export class OwnerListComponent implements OnInit, OnDestroy {
  readonly pageSizes = PAGE_SIZES;
  errorMessage: string;
  lastName = '';
  owners: Owner[];
  totalElements = 0;
  query: OwnerQuery = toQuery(undefined);
  isOwnersDataReceived = false;
  private loading: Subscription;

  constructor(private router: Router, private route: ActivatedRoute, private ownerService: OwnerService) {
  }

  ngOnInit() {
    this.loading = this.route.queryParamMap.pipe(
      map(toQuery),
      tap(query => {
        this.query = query;
        this.lastName = query.lastName;
      }),
      switchMap(query => this.ownerService.searchOwners(query))
    ).subscribe(
      page => this.show(page),
      error => this.errorMessage = error as any);
  }

  ngOnDestroy() {
    this.loading?.unsubscribe();
  }

  onSelect(owner: Owner) {
    this.router.navigate(['/owners', owner.id]);
  }

  addOwner() {
    this.router.navigate(['/owners/add']);
  }

  searchByLastName(lastName: string) {
    this.navigate({ lastName: lastName || null, page: null });
  }

  onSortChange(sort: Sort) {
    const cleared = sort.direction === '';
    this.navigate({
      sort: cleared || sort.active === 'name' ? null : sort.active,
      direction: cleared || sort.direction === 'asc' ? null : sort.direction,
      page: null
    });
  }

  onPage(event: PageEvent) {
    if (event.pageSize !== this.query.size) {
      this.navigate({ size: event.pageSize === DEFAULT_SIZE ? null : event.pageSize, page: null });
    } else {
      this.navigate({ page: event.pageIndex === 0 ? null : event.pageIndex + 1 });
    }
  }

  petNames(owner: Owner): string {
    return (owner.pets ?? []).map(pet => pet.name).join(', ');
  }

  /** 1-based number of the last page. */
  get lastPage(): number {
    return Math.max(1, Math.ceil(this.totalElements / this.query.size));
  }

  get pagerNumbers(): (number | null)[] {
    return pageNumbers(this.query.page + 1, this.lastPage);
  }

  goToPage(page: number) {
    this.navigate({ page: page === 1 ? null : page });
  }

  private show(page: OwnerPage) {
    this.isOwnersDataReceived = true;
    if (page.content.length === 0 && page.totalElements > 0) {
      const lastPage = Math.ceil(page.totalElements / this.query.size);
      this.navigate({ page: lastPage }, true);
      return;
    }
    this.owners = page.content;
    this.totalElements = page.totalElements;
  }

  private navigate(queryParams: Params, replaceUrl = false) {
    this.router.navigate([], { relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl });
  }
}

function toQuery(params: ParamMap | undefined): OwnerQuery {
  const size = Number(params?.get('size'));
  const page = Number(params?.get('page'));
  return {
    lastName: params?.get('lastName') ?? '',
    page: Number.isInteger(page) && page > 1 ? page - 1 : 0,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_SIZE,
    sort: params?.get('sort') === 'city' ? 'city' : 'name' as OwnerSort,
    direction: params?.get('direction') === 'desc' ? 'desc' : 'asc' as SortDirection
  };
}
