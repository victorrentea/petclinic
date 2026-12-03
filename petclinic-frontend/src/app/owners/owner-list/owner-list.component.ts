import {Component, OnDestroy, OnInit} from '@angular/core';
import {ActivatedRoute, ParamMap, Router} from '@angular/router';
import {PageEvent} from '@angular/material/paginator';
import {Sort, SortDirection} from '@angular/material/sort';
import {Subscription} from 'rxjs';
import {map, switchMap, tap} from 'rxjs/operators';
import {OwnerService} from '../owner.service';
import {Owner} from '../owner';
import {DEFAULT_OWNER_QUERY, OwnerPage, OwnerQuery} from '../owner-page';

/**
 * The URL is the grid's only state: the paginator, the sort headers and the search just
 * navigate, and every change of the query params fetches that page. So refresh, Back and a
 * shared link all show the same page.
 */
@Component({
  selector: 'app-owner-list',
  templateUrl: './owner-list.component.html',
  styleUrls: ['./owner-list.component.css']
})
export class OwnerListComponent implements OnInit, OnDestroy {
  lastName = '';
  query: OwnerQuery = DEFAULT_OWNER_QUERY;
  ownerPage: OwnerPage;
  private subscription: Subscription;

  constructor(private router: Router, private route: ActivatedRoute, private ownerService: OwnerService) {
  }

  ngOnInit() {
    // switchMap: only the latest query may answer, a slower earlier one is dropped
    this.subscription = this.route.queryParamMap.pipe(
      map(toQuery),
      tap(query => {
        this.query = query;
        this.lastName = query.lastName;
      }),
      switchMap(query => this.ownerService.getOwners(query))
    ).subscribe(page => this.ownerPage = page);
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  get sortActive(): string {
    return this.query.sort.split(',')[0];
  }

  get sortDirection(): SortDirection {
    return this.query.sort.split(',')[1] === 'desc' ? 'desc' : 'asc';
  }

  /** Page indexes to offer as buttons: first, last, current ± 1; null where pages are skipped. */
  get pageLinks(): (number | null)[] {
    const last = this.ownerPage.totalPages - 1;
    const current = this.query.page;
    const shown = [...new Set([0, current - 1, current, current + 1, last])]
      .filter(page => page >= 0 && page <= last)
      .sort((a, b) => a - b);
    const links: (number | null)[] = [];
    shown.forEach((page, i) => {
      if (i > 0 && page - shown[i - 1] > 1) {
        links.push(null);
      }
      links.push(page);
    });
    return links;
  }

  goToPage(page: number) {
    this.navigate({page});
  }

  onSelect(owner: Owner) {
    this.router.navigate(['/owners', owner.id]);
  }

  addOwner() {
    this.router.navigate(['/owners/add']);
  }

  searchByLastName(lastName: string) {
    this.navigate({lastName: lastName ?? '', page: 0});
  }

  sortBy(sort: Sort) {
    this.navigate({sort: `${sort.active},${sort.direction || 'asc'}`, page: 0});
  }

  turnPage(event: PageEvent) {
    const sizeChanged = event.pageSize !== this.query.size;
    this.navigate({page: sizeChanged ? 0 : event.pageIndex, size: event.pageSize});
  }

  private navigate(change: Partial<OwnerQuery>) {
    const next = {...this.query, ...change};
    // a default is left out of the URL (null drops the param), so /owners stays /owners
    const queryParams: {[key: string]: string | number | null} = {};
    for (const key of Object.keys(next) as (keyof OwnerQuery)[]) {
      queryParams[key] = next[key] === DEFAULT_OWNER_QUERY[key] ? null : next[key];
    }
    void this.router.navigate([], {relativeTo: this.route, queryParams});
  }
}

function toQuery(params: ParamMap): OwnerQuery {
  return {
    lastName: params.get('lastName') ?? DEFAULT_OWNER_QUERY.lastName,
    page: Number(params.get('page') ?? DEFAULT_OWNER_QUERY.page),
    size: Number(params.get('size') ?? DEFAULT_OWNER_QUERY.size),
    sort: params.get('sort') ?? DEFAULT_OWNER_QUERY.sort,
  };
}
