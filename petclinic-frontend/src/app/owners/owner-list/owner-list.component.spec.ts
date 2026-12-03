import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {NoopAnimationsModule} from '@angular/platform-browser/animations';
import {ActivatedRoute, convertToParamMap, ParamMap, Router} from '@angular/router';
import {RouterTestingModule} from '@angular/router/testing';
import {BehaviorSubject, of, Subject} from 'rxjs';

import {OwnerListComponent} from './owner-list.component';
import {OwnerService} from '../owner.service';
import {Owner} from '../owner';
import {OwnerPage} from '../owner-page';
import {OwnersModule} from '../owners.module';
import Spy = jasmine.Spy;

describe('OwnerListComponent', () => {
  let fixture: ComponentFixture<OwnerListComponent>;
  let component: OwnerListComponent;
  let queryParams: BehaviorSubject<ParamMap>;
  let getOwners: Spy;
  let navigate: Spy;

  const george: Owner = {
    id: 1, firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.',
    city: 'Madison', telephone: '6085551023', pets: []
  };
  const pageOf = (owners: Owner[], totalElements = owners.length): OwnerPage =>
    ({content: owners, totalElements, totalPages: Math.ceil(totalElements / 10), number: 0, size: 10});

  beforeEach(waitForAsync(() => {
    queryParams = new BehaviorSubject(convertToParamMap({}));
    getOwners = jasmine.createSpy('getOwners').and.returnValue(of(pageOf([george], 25)));
    TestBed.configureTestingModule({
      imports: [OwnersModule, RouterTestingModule, NoopAnimationsModule],
      providers: [
        {provide: OwnerService, useValue: {getOwners}},
        {provide: ActivatedRoute, useValue: {queryParamMap: queryParams}},
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(OwnerListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  const text = (css: string) => fixture.debugElement.query(By.css(css))?.nativeElement.textContent.trim();

  it('asks for the first 10 owners by name when the URL says nothing', () => {
    expect(getOwners).toHaveBeenCalledWith({lastName: '', page: 0, size: 10, sort: 'name,asc'});
  });

  it('asks for the page the URL names', () => {
    queryParams.next(convertToParamMap({lastName: 'Fr', page: '2', size: '5', sort: 'city,desc'}));

    expect(getOwners).toHaveBeenCalledWith({lastName: 'Fr', page: 2, size: 5, sort: 'city,desc'});
    expect(component.lastName).toBe('Fr');
  });

  it('lists the owners of the page and marks its page button', () => {
    expect(text('.ownerFullName')).toBe('George Franklin');
    expect(text('[aria-current="page"]')).toBe('1');
    expect(fixture.debugElement.queryAll(By.css('.owners-page-numbers > *'))
      .map(b => b.nativeElement.textContent.trim())).toEqual(['1', '2', '3']);
  });

  it('‹ is disabled on the first page, › on the last', () => {
    const arrow = (label: string) => fixture.debugElement.query(By.css(`[aria-label="${label}"]`)).nativeElement;
    expect(arrow('Previous page').disabled).toBeTrue();
    expect(arrow('Next page').disabled).toBeFalse();

    queryParams.next(convertToParamMap({page: '2'}));
    fixture.detectChanges();

    expect(arrow('Previous page').disabled).toBeFalse();
    expect(arrow('Next page').disabled).toBeTrue();
  });

  it('says "No owners found", hides the paginator and keeps "Add Owner" on an empty result', () => {
    getOwners.and.returnValue(of(pageOf([])));
    queryParams.next(convertToParamMap({lastName: 'Zzzz'}));
    fixture.detectChanges();

    expect(text('#noOwnersFound')).toBe('No owners found');
    expect(fixture.debugElement.query(By.css('mat-paginator'))).toBeNull();
    expect(fixture.debugElement.queryAll(By.css('button')).map(b => b.nativeElement.textContent.trim()))
      .toContain('Add Owner');
  });

  it('a search goes back to the first page, keeping size and sort', () => {
    queryParams.next(convertToParamMap({page: '3', size: '5', sort: 'city,desc'}));

    component.searchByLastName('Potter');

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining(
      {queryParams: {lastName: 'Potter', page: null, size: 5, sort: 'city,desc'}}));
  });

  it('a new sort goes back to the first page', () => {
    queryParams.next(convertToParamMap({page: '1'}));

    component.sortBy({active: 'city', direction: 'desc'});

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining(
      {queryParams: {lastName: null, page: null, size: null, sort: 'city,desc'}}));
  });

  it('a new page size goes back to the first page', () => {
    queryParams.next(convertToParamMap({page: '1'}));

    component.turnPage({pageIndex: 1, pageSize: 20, length: 25});

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining(
      {queryParams: {lastName: null, page: null, size: 20, sort: null}}));
  });

  it('the next page keeps the rest of the query', () => {
    queryParams.next(convertToParamMap({lastName: 'Pot', sort: 'city,asc'}));

    component.turnPage({pageIndex: 1, previousPageIndex: 0, pageSize: 10, length: 25});

    expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining(
      {queryParams: {lastName: 'Pot', page: 1, size: null, sort: 'city,asc'}}));
  });

  it('a query that answers late is dropped once a newer one is sent', () => {
    const slow = new Subject<OwnerPage>();
    getOwners.and.returnValues(slow, of(pageOf([george])));
    queryParams.next(convertToParamMap({lastName: 'D'}));
    queryParams.next(convertToParamMap({lastName: 'Franklin'}));

    slow.next(pageOf([{...george, id: 2, lastName: 'Davis'}]));

    expect(component.ownerPage.content).toEqual([george]);
  });

  describe('page buttons', () => {
    const onPage = (page: number, totalPages: number) => {
      component.ownerPage = {...pageOf([george]), totalPages};
      component.query = {...component.query, page};
      return component.pageLinks;
    };

    it('show every page when there are few', () => expect(onPage(0, 3)).toEqual([0, 1, 2]));
    it('on the first page: first, next, gap, last', () => expect(onPage(0, 10)).toEqual([0, 1, null, 9]));
    it('in the middle: first, gap, previous, current, next, gap, last', () =>
      expect(onPage(5, 10)).toEqual([0, null, 4, 5, 6, null, 9]));
    it('on the last page: first, gap, previous, last', () => expect(onPage(9, 10)).toEqual([0, null, 8, 9]));
    it('no gap when only neighbours are left out', () => expect(onPage(2, 5)).toEqual([0, 1, 2, 3, 4]));

    it('a click on a page keeps the rest of the query', () => {
      queryParams.next(convertToParamMap({sort: 'city,asc'}));

      component.goToPage(4);

      expect(navigate).toHaveBeenCalledWith([], jasmine.objectContaining(
        {queryParams: {lastName: null, page: 4, size: null, sort: 'city,asc'}}));
    });
  });
});
