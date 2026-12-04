import {Component, OnDestroy, OnInit} from '@angular/core';
import {ActivatedRoute, ParamMap, Params, Router} from '@angular/router';
import {PageEvent} from '@angular/material/paginator';
import {Sort, SortDirection} from '@angular/material/sort';
import {Observable, of, Subscription} from 'rxjs';
import {catchError, map, switchMap, tap} from 'rxjs/operators';
import {OwnerPage, OwnerService} from '../owner.service';

const DEFAULT_SIZE = 10;
const DEFAULT_SORT = 'name,asc';

interface GridState {
  lastName: string;
  page: number;
  size: number;
  sort: string;
}

type LoadResult = {page: OwnerPage} | {error: unknown};

// The URL is the single source of truth: user actions only navigate, and every URL change reloads.
@Component({
  selector: 'app-owner-list',
  templateUrl: './owner-list.component.html',
  styleUrls: ['./owner-list.component.css']
})
export class OwnerListComponent implements OnInit, OnDestroy {
  readonly pageSizeOptions = [5, 10, 20];
  lastName = '';
  state: GridState = {lastName: '', page: 0, size: DEFAULT_SIZE, sort: DEFAULT_SORT};
  ownerPage: OwnerPage;
  errorMessage: string;
  private subscription: Subscription;

  constructor(private router: Router, private route: ActivatedRoute, private ownerService: OwnerService) {
  }

  get sortActive(): string {
    return this.state.sort.split(',')[0];
  }

  get sortDirection(): SortDirection {
    return this.state.sort.split(',')[1] as SortDirection;
  }

  ngOnInit() {
    this.subscription = this.route.queryParamMap.pipe(
      map(toGridState),
      tap(state => {
        this.state = state;
        this.lastName = state.lastName;
      }),
      switchMap(state => this.load(state))
    ).subscribe(result => {
      this.ownerPage = 'page' in result ? result.page : undefined;
      this.errorMessage = 'error' in result ? 'Could not load the owners. Please try again.' : undefined;
    });
  }

  ngOnDestroy() {
    this.subscription?.unsubscribe();
  }

  searchByLastName(lastName: string) {
    this.navigate({...this.state, lastName: lastName ?? '', page: 0});
  }

  onSortChange(sort: Sort) {
    this.navigate({...this.state, sort: `${sort.active},${sort.direction}`, page: 0});
  }

  onPage(event: PageEvent) {
    const sizeChanged = event.pageSize !== this.state.size;
    const page = sizeChanged ? Math.floor(this.state.page * this.state.size / event.pageSize) : event.pageIndex;
    this.navigate({...this.state, page, size: event.pageSize});
  }

  addOwner() {
    void this.router.navigate(['/owners/add']);
  }

  private load(state: GridState): Observable<LoadResult> {
    return this.ownerService.getOwners(state).pipe(
      map(page => ({page})),
      catchError(error => of({error}))
    );
  }

  private navigate(state: GridState) {
    void this.router.navigate([], {relativeTo: this.route, queryParams: withoutDefaults(state)});
  }
}

function toGridState(params: ParamMap): GridState {
  return {
    lastName: params.get('lastName') ?? '',
    page: Number(params.get('page') ?? 0),
    size: Number(params.get('size') ?? DEFAULT_SIZE),
    sort: params.get('sort') ?? DEFAULT_SORT,
  };
}

function withoutDefaults(state: GridState): Params {
  const params: Params = {};
  if (state.lastName) {
    params.lastName = state.lastName;
  }
  if (state.page !== 0) {
    params.page = state.page;
  }
  if (state.size !== DEFAULT_SIZE) {
    params.size = state.size;
  }
  if (state.sort !== DEFAULT_SORT) {
    params.sort = state.sort;
  }
  return params;
}
