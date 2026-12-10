import {fakeAsync, flush, TestBed, tick} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {provideRouter, Router} from '@angular/router';
import {RouterTestingHarness} from '@angular/router/testing';
import {of, Subject} from 'rxjs';

import {OwnerListComponent} from './owner-list.component';
import {OwnersModule} from '../owners.module';
import {OwnerService} from '../owner.service';
import {Owner} from '../owner';
import {OwnerPage, OwnerPageQuery} from '../owner-page';
import {DummyComponent} from '../../testing/dummy.component';
import Spy = jasmine.Spy;

describe('OwnerListComponent', () => {
  const george: Owner = {
    id: 1,
    firstName: 'George',
    lastName: 'Franklin',
    address: '110 W. Liberty St.',
    city: 'Madison',
    telephone: '6085551023',
    pets: []
  };

  function pageOf(content: Owner[], totals: Partial<OwnerPage> = {}): OwnerPage {
    return {content, totalElements: 52, totalPages: 6, number: 0, size: 10, ...totals};
  }

  const defaults: OwnerPageQuery = {lastName: '', page: 0, size: 10, sort: 'name', dir: 'asc'};

  let getOwnerPage: Spy;
  let harness: RouterTestingHarness;
  let router: Router;

  beforeEach(async () => {
    getOwnerPage = jasmine.createSpy('getOwnerPage').and.returnValue(of(pageOf([george])));
    TestBed.configureTestingModule({
      declarations: [DummyComponent],
      imports: [OwnersModule],
      providers: [
        {provide: OwnerService, useValue: {getOwnerPage}},
        provideRouter([
          {path: 'owners', component: OwnerListComponent},
          {path: 'owners/:id', component: DummyComponent}
        ])
      ]
    });
    harness = await RouterTestingHarness.create();
    router = TestBed.inject(Router);
  });

  async function open(url: string): Promise<OwnerListComponent> {
    const component = await harness.navigateByUrl(url, OwnerListComponent);
    harness.detectChanges();
    return component;
  }

  function el(): HTMLElement {
    return harness.routeNativeElement as HTMLElement;
  }

  function header(text: string): HTMLElement {
    return Array.from(el().querySelectorAll<HTMLElement>('#ownersTable thead th'))
      .find(th => th.textContent.trim() === text);
  }

  function searchBox(): HTMLInputElement {
    return el().querySelector('#lastName') as HTMLInputElement;
  }

  function type(text: string) {
    searchBox().value = text;
    searchBox().dispatchEvent(new Event('input'));
  }

  function pressEnter() {
    el().querySelector('#search-owner-form').dispatchEvent(new Event('submit'));
  }

  async function settle() {
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  function urlParams(): Record<string, string> {
    return router.parseUrl(router.url).queryParams;
  }

  function lastQuery(): OwnerPageQuery {
    return getOwnerPage.calls.mostRecent().args[0];
  }

  describe('query params drive the request', () => {
    it('with none, asks for page 0, size 10, name asc', async () => {
      await open('/owners');

      expect(getOwnerPage).toHaveBeenCalledOnceWith(defaults);
    });

    it('with all five, asks for exactly them', async () => {
      await open('/owners?lastName=Dav&page=2&size=20&sort=city&dir=desc');

      expect(lastQuery()).toEqual({lastName: 'Dav', page: 2, size: 20, sort: 'city', dir: 'desc'});
    });

    it('puts the searched text back in the search box', async () => {
      await open('/owners?lastName=Dav');
      await settle();

      expect((el().querySelector('#lastName') as HTMLInputElement).value).toBe('Dav');
    });
  });

  it('lists each owner\'s full name', async () => {
    await open('/owners');

    expect(el().querySelector('.ownerFullName').textContent.trim()).toBe('Franklin, George');
  });

  it('the paginator reads "1 – 10 of 52" on the default view', async () => {
    getOwnerPage.and.returnValue(of(pageOf(Array(10).fill(george))));
    await open('/owners');

    expect(el().querySelector('.mat-mdc-paginator-range-label').textContent.trim()).toBe('1 – 10 of 52');
  });

  describe('every action only navigates, and a new query goes back to page 0', () => {
    it('a search, on Enter', async () => {
      await open('/owners?page=3&sort=city');

      type('Dav');
      pressEnter();
      await settle();

      expect(urlParams()).toEqual({lastName: 'Dav', page: '0', sort: 'city'});
      expect(lastQuery()).toEqual({...defaults, lastName: 'Dav', sort: 'city'});
    });

    it('a search for nothing drops lastName from the URL', async () => {
      await open('/owners?lastName=Dav&page=3');

      type('');
      pressEnter();
      await settle();

      expect(urlParams()).toEqual({page: '0'});
    });
    it('a click on another sortable header sorts by it ascending', async () => {
      await open('/owners?page=3');

      header('City').click();
      await settle();

      expect(urlParams()).toEqual({page: '0', sort: 'city', dir: 'asc'});
    });

    it('a click on the active header reverses it', async () => {
      await open('/owners?page=3&sort=city&dir=asc');

      header('City').click();
      await settle();

      expect(urlParams()).toEqual({page: '0', sort: 'city', dir: 'desc'});
    });

    it('a third click on the active header never clears the sort', async () => {
      await open('/owners?sort=name&dir=desc');

      header('Name').click();
      await settle();

      expect(urlParams()).toEqual({page: '0', sort: 'name', dir: 'asc'});
    });

    it('a page size change', async () => {
      await open('/owners?page=3');

      harness.fixture.debugElement.query(By.css('mat-paginator'))
        .triggerEventHandler('page', {pageIndex: 1, previousPageIndex: 3, pageSize: 20, length: 52});
      await settle();

      expect(urlParams()).toEqual({page: '0', size: '20'});
    });

    it('a paginator move navigates to that page', async () => {
      await open('/owners?sort=city');

      (el().querySelector('button.mat-mdc-paginator-navigation-next') as HTMLElement).click();
      await settle();

      expect(urlParams()).toEqual({page: '1', sort: 'city'});
      expect(lastQuery()).toEqual({...defaults, page: 1, sort: 'city'});
    });
  });

  describe('searching without a button', () => {
    it('has no Find Owner button', async () => {
      await open('/owners');

      const buttons = Array.from(el().querySelectorAll('button')).map(b => b.textContent.trim());
      expect(buttons).not.toContain('Find Owner');
    });

    it('typing searches once the user pauses for 300 ms', fakeAsync(() => {
      harness.navigateByUrl('/owners?page=3');
      flush();
      harness.detectChanges();

      type('Da');
      tick(100);
      type('Dav');
      tick(299);
      expect(urlParams().lastName).toBeUndefined();

      tick(1);
      flush();
      expect(urlParams()).toEqual({lastName: 'Dav', page: '0'});
    }));

    it('leaving the box searches at once', async () => {
      await open('/owners?page=3');

      type('Dav');
      searchBox().dispatchEvent(new Event('blur'));
      await settle();

      expect(urlParams()).toEqual({lastName: 'Dav', page: '0'});
    });

    it('leaving the box unchanged keeps the page', async () => {
      await open('/owners?lastName=Dav&page=3');

      searchBox().dispatchEvent(new Event('blur'));
      await settle();

      expect(urlParams()).toEqual({lastName: 'Dav', page: '3'});
    });

    it('a search does not add a Back step per typed prefix', async () => {
      await open('/owners?page=3');
      const navigate = spyOn(router, 'navigate').and.callThrough();

      type('Dav');
      pressEnter();
      await settle();

      expect(navigate.calls.mostRecent().args[1].replaceUrl).toBeTrue();
    });
  });

  it('only Name and City headers are sortable', async () => {
    await open('/owners');

    const sortable = Array.from(el().querySelectorAll('#ownersTable thead th[mat-sort-header]'))
      .map(th => th.textContent.trim());
    expect(sortable).toEqual(['Name', 'City']);

    const navigate = spyOn(router, 'navigate').and.callThrough();
    header('Address').click();
    header('Telephone').click();
    header('Pets').click();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('the Name header explains its order', async () => {
    await open('/owners');

    expect(header('Name').title).toBe('Sorted by last name, then first name');
  });

  it('a newer query\'s response is never overwritten by an older one', async () => {
    const first = new Subject<OwnerPage>();
    const second = new Subject<OwnerPage>();
    getOwnerPage.and.returnValues(first, second);
    await open('/owners');
    await open('/owners?lastName=Dav');

    second.next(pageOf([george], {totalElements: 1, totalPages: 1}));
    first.next(pageOf([{...george, id: 2, lastName: 'Davis'}]));
    harness.detectChanges();

    const names = Array.from(el().querySelectorAll('.ownerFullName')).map(td => td.textContent.trim());
    expect(names).toEqual(['Franklin, George']);
  });

  it('a page past the end moves to the last page, replacing the history entry', async () => {
    getOwnerPage.and.callFake((query: OwnerPageQuery) => of(query.page >= 5
      ? pageOf([], {totalElements: 45, totalPages: 5, number: query.page})
      : pageOf([george], {totalElements: 45, totalPages: 5, number: query.page})));
    const navigate = spyOn(router, 'navigate').and.callThrough();

    await open('/owners?page=5&sort=city');
    await settle();

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining({
      queryParams: {page: 4}, queryParamsHandling: 'merge', replaceUrl: true}));
    expect(urlParams()).toEqual({page: '4', sort: 'city'});
    expect(el().querySelectorAll('.ownerFullName').length).toBe(1);
  });

  it('an empty page with no owners at all stays put', async () => {
    getOwnerPage.and.returnValue(of(pageOf([], {totalElements: 0, totalPages: 0})));
    const navigate = spyOn(router, 'navigate').and.callThrough();

    await open('/owners');

    expect(navigate).not.toHaveBeenCalled();
  });

  it('an empty result says what was searched, and shows no grid rows', async () => {
    getOwnerPage.and.returnValue(of(pageOf([], {totalElements: 0, totalPages: 0})));

    await open('/owners?lastName=Zzzz');

    expect(el().textContent).toContain('No owners with last name starting with Zzzz');
    expect(el().querySelectorAll('#ownersTable tbody tr').length).toBe(0);
  });

  it('keeps the Add Owner button when nothing matches', async () => {
    getOwnerPage.and.returnValue(of(pageOf([], {totalElements: 0, totalPages: 0})));

    await open('/owners?lastName=Zzzz');

    const buttons = Array.from(el().querySelectorAll('button')).map(b => b.textContent.trim());
    expect(buttons).toContain('Add Owner');
  });
});
