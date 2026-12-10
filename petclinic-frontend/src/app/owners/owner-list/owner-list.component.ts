import {ChangeDetectionStrategy, Component, DestroyRef, OnInit} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, ParamMap, Params, Router} from '@angular/router';
import {PageEvent} from '@angular/material/paginator';
import {Sort} from '@angular/material/sort';
import {Subject} from 'rxjs';
import {debounceTime, map, switchMap, tap} from 'rxjs/operators';
import {OwnerService} from '../owner.service';
import {Owner} from '../owner';
import {OwnerPage, OwnerPageQuery} from '../owner-page';

const PAGE_SIZES = [5, 10, 20];
const TYPING_PAUSE_MS = 300;

/** The URL is the only state: a missing or unknown value falls back to the server's default. */
function toOwnerPageQuery(params: ParamMap): OwnerPageQuery {
  const page = Number(params.get('page'));
  const size = Number(params.get('size'));
  return {
    lastName: params.get('lastName') ?? '',
    page: Number.isInteger(page) && page > 0 ? page : 0,
    size: PAGE_SIZES.includes(size) ? size : 10,
    sort: params.get('sort') === 'city' ? 'city' : 'name',
    dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
  };
}

@Component({
  selector: 'app-owner-list',
  templateUrl: './owner-list.component.html',
  styleUrls: ['./owner-list.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class OwnerListComponent implements OnInit {
  readonly pageSizeOptions = PAGE_SIZES;
  query: OwnerPageQuery;
  lastName = '';
  page: OwnerPage;
  readonly typing = new Subject<string>();

  constructor(private router: Router,
              private route: ActivatedRoute,
              private ownerService: OwnerService,
              private destroyRef: DestroyRef) {
  }

  // switchMap drops the answer to a query the URL has already moved past.
  ngOnInit() {
    this.route.queryParamMap.pipe(
      map(toOwnerPageQuery),
      tap(query => {
        this.query = query;
        this.lastName = query.lastName;
      }),
      switchMap(query => this.ownerService.getOwnerPage(query)),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(page => this.show(page));

    this.typing.pipe(
      debounceTime(TYPING_PAUSE_MS),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.search());
  }

  private show(page: OwnerPage) {
    const pastTheEnd = page.content.length === 0 && page.totalPages > 0 && this.query.page >= page.totalPages;
    if (pastTheEnd) {
      this.navigate({page: page.totalPages - 1}, true);
    } else {
      this.page = page;
    }
  }

  // Typing, Enter and blur all land here; an unchanged text keeps the page the user is on.
  // replaceUrl: Back should not replay every prefix typed on the way to a name.
  search() {
    const lastName = this.lastName ?? '';
    if (lastName === this.query.lastName) {
      return;
    }
    this.navigate({lastName: lastName || null, page: 0}, true);
  }

  sortBy(sort: Sort) {
    this.navigate({sort: sort.active, dir: sort.direction, page: 0});
  }

  turnPage(event: PageEvent) {
    if (event.pageSize !== this.query.size) {
      this.navigate({size: event.pageSize, page: 0});
    } else {
      this.navigate({page: event.pageIndex});
    }
  }

  // Fire and forget: the queryParamMap stream, not this promise, reacts to the new URL.
  private navigate(queryParams: Params, replaceUrl = false) {
    void this.router.navigate([], {relativeTo: this.route, queryParams, queryParamsHandling: 'merge', replaceUrl});
  }

  onSelect(owner: Owner) {
    this.router.navigate(['/owners', owner.id]);
  }

  addOwner() {
    this.router.navigate(['/owners/add']);
  }
}
