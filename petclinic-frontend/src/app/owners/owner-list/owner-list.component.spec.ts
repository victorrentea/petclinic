import {ComponentFixture, TestBed} from '@angular/core/testing';
import {By} from '@angular/platform-browser';
import {ActivatedRoute, convertToParamMap, Params, Router} from '@angular/router';
import {RouterTestingModule} from '@angular/router/testing';
import {NoopAnimationsModule} from '@angular/platform-browser/animations';
import {BehaviorSubject, of, throwError} from 'rxjs';
import {map} from 'rxjs/operators';

import {OwnerListComponent} from './owner-list.component';
import {OwnerPage, OwnerService} from '../owner.service';
import {OwnersModule} from '../owners.module';
import {Owner} from '../owner';
import Spy = jasmine.Spy;

describe('OwnerListComponent', () => {
  let fixture: ComponentFixture<OwnerListComponent>;
  let component: OwnerListComponent;
  let queryParams: BehaviorSubject<Params>;
  let getOwners: Spy;
  let navigate: Spy;

  const george: Owner = {
    id: 1, firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.',
    city: 'Madison', telephone: '6085551023', pets: []
  };
  const pageOf = (owners: Owner[], totalElements = owners.length): OwnerPage =>
    ({content: owners, totalElements, page: 0, size: 10});

  beforeEach(() => {
    queryParams = new BehaviorSubject<Params>({});
    TestBed.configureTestingModule({
      imports: [OwnersModule, RouterTestingModule, NoopAnimationsModule],
      providers: [
        {provide: OwnerService, useValue: {getOwners: () => of(pageOf([]))}},
        {provide: ActivatedRoute, useValue: {queryParamMap: queryParams.pipe(map(convertToParamMap))}}
      ]
    });
    getOwners = spyOn(TestBed.inject(OwnerService), 'getOwners').and.returnValue(of(pageOf([george], 27)));
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(OwnerListComponent);
    component = fixture.componentInstance;
  });

  function openWith(params: Params) {
    queryParams.next(params);
    fixture.detectChanges();
  }

  function lastNavigatedQueryParams(): Params {
    return navigate.calls.mostRecent().args[1].queryParams;
  }

  it('requests the page described by the URL', () => {
    openWith({lastName: 'Fr', page: '2', size: '5', sort: 'city,desc'});

    expect(getOwners).toHaveBeenCalledWith({lastName: 'Fr', page: 2, size: 5, sort: 'city,desc'});
  });

  it('requests the defaults for a bare URL', () => {
    openWith({});

    expect(getOwners).toHaveBeenCalledWith({lastName: '', page: 0, size: 10, sort: 'name,asc'});
    expect(fixture.debugElement.query(By.css('.ownerFullName')).nativeElement.innerText).toBe('Franklin, George');
  });


  it('a search goes back to the first page, keeping size and sort', () => {
    openWith({page: '3', size: '5', sort: 'city,desc'});

    component.searchByLastName('Davis');

    expect(lastNavigatedQueryParams()).toEqual({lastName: 'Davis', size: 5, sort: 'city,desc'});
  });

  it('a sort change goes back to the first page', () => {
    openWith({page: '3'});

    component.onSortChange({active: 'city', direction: 'desc'});

    expect(lastNavigatedQueryParams()).toEqual({sort: 'city,desc'});
  });

  it('a size change keeps the first visible row on screen', () => {
    openWith({page: '3', size: '5'});

    component.onPage({pageIndex: 1, previousPageIndex: 3, pageSize: 10, length: 27});

    expect(lastNavigatedQueryParams()).toEqual({page: 1});
  });

  it('a page change keeps the other parameters', () => {
    openWith({lastName: 'Fr', size: '5'});

    component.onPage({pageIndex: 2, previousPageIndex: 0, pageSize: 5, length: 27});

    expect(lastNavigatedQueryParams()).toEqual({lastName: 'Fr', page: 2, size: 5});
  });

  it('leaves the defaults out of the URL', () => {
    openWith({page: '2', sort: 'city,asc'});

    component.onSortChange({active: 'name', direction: 'asc'});

    expect(lastNavigatedQueryParams()).toEqual({});
  });

  it('shows "no owners" and no paginator only on an empty result', () => {
    getOwners.and.returnValue(of(pageOf([])));

    openWith({lastName: 'Zzz'});

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('No owners with last name starting with "Zzz"');
    expect(fixture.debugElement.query(By.css('mat-paginator'))).toBeNull();
    expect(fixture.debugElement.query(By.css('.error-message'))).toBeNull();
  });

  it('shows the paginator when there are owners', () => {
    openWith({});

    expect(fixture.debugElement.query(By.css('mat-paginator'))).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('No owners');
  });

  it('shows an error, not "no owners", when loading fails', () => {
    getOwners.and.returnValue(throwError(() => new Error('boom')));

    openWith({});

    expect(fixture.debugElement.query(By.css('.error-message'))).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('No owners');
  });

  it('keeps listening to the URL after a failure', () => {
    getOwners.and.returnValue(throwError(() => new Error('boom')));
    openWith({});
    getOwners.and.returnValue(of(pageOf([george])));

    openWith({lastName: 'Fr'});

    expect(fixture.debugElement.query(By.css('.error-message'))).toBeNull();
    expect(fixture.debugElement.query(By.css('.ownerFullName'))).not.toBeNull();
  });
});
