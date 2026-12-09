import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, convertToParamMap, Params, Router } from '@angular/router';
import { RouterTestingModule } from '@angular/router/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject, Observable, of, Subject } from 'rxjs';

import { OwnerListComponent } from './owner-list.component';
import { OwnerService } from '../owner.service';
import { Owner } from '../owner';
import { OwnerPage, OwnerQuery } from '../owner-page';
import { OwnersModule } from '../owners.module';
import Spy = jasmine.Spy;

class OwnerServiceStub {
  searchOwners(query: OwnerQuery): Observable<OwnerPage> {
    return of();
  }
}

describe('OwnerListComponent', () => {
  let fixture: ComponentFixture<OwnerListComponent>;
  let component: OwnerListComponent;
  let queryParams: BehaviorSubject<Params>;
  let searchOwners: Spy;
  let navigate: Spy;

  const testOwner: Owner = {
    id: 1, firstName: 'George', lastName: 'Franklin', address: '110 W. Liberty St.',
    city: 'Madison', telephone: '6085551023', pets: []
  };
  const onePage: OwnerPage = { content: [testOwner], totalElements: 26 };

  beforeEach(() => {
    queryParams = new BehaviorSubject<Params>({});
    TestBed.configureTestingModule({
      schemas: [NO_ERRORS_SCHEMA],
      imports: [OwnersModule, RouterTestingModule, NoopAnimationsModule],
      providers: [
        { provide: OwnerService, useClass: OwnerServiceStub },
        {
          provide: ActivatedRoute,
          useValue: { queryParamMap: new Observable(s => queryParams.subscribe(p => s.next(convertToParamMap(p)))) }
        }
      ]
    });
    fixture = TestBed.createComponent(OwnerListComponent);
    component = fixture.componentInstance;
    searchOwners = spyOn(TestBed.inject(OwnerService), 'searchOwners').and.returnValue(of(onePage));
    navigate = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
  });

  function lastNavigation(): { params: Params; extras: any } {
    const [, extras] = navigate.calls.mostRecent().args;
    return { params: extras.queryParams, extras };
  }

  it('loads the default page when the URL carries no parameters', () => {
    fixture.detectChanges();

    expect(searchOwners).toHaveBeenCalledWith({ lastName: '', page: 0, size: 10, sort: 'name', direction: 'asc' });
  });

  it('shows each owner as "Last, First", the way the grid sorts', () => {
    fixture.detectChanges();

    const name = fixture.debugElement.query(By.css('.ownerFullName')).nativeElement as HTMLElement;
    expect(name.innerText).toBe('Franklin, George');
  });

  it('shows a dash in every cell that has no value', () => {
    const bare: Owner = {
      id: 2, firstName: 'Ada', lastName: 'Lovelace', address: '', city: '', telephone: null, pets: []
    };
    searchOwners.and.returnValue(of({ content: [bare], totalElements: 1 }));
    fixture.detectChanges();

    const cells = Array.from(fixture.debugElement.nativeElement.querySelectorAll('tbody td') as NodeListOf<HTMLElement>)
      .map(td => td.innerText.trim());
    expect(cells).toEqual(['Lovelace, Ada', '-', '-', '-', '-']);
  });

  it('turns the URL page, counting from 1, into an API page counting from 0', () => {
    queryParams.next({ lastName: 'Pot', sort: 'city', direction: 'desc', page: '2', size: '20' });
    fixture.detectChanges();

    expect(searchOwners).toHaveBeenCalledWith({ lastName: 'Pot', page: 1, size: 20, sort: 'city', direction: 'desc' });
    expect(component.lastName).toBe('Pot');
  });

  it('a sort change goes back to page 1', () => {
    queryParams.next({ page: '3' });
    fixture.detectChanges();

    component.onSortChange({ active: 'city', direction: 'asc' });

    expect(lastNavigation().params).toEqual({ sort: 'city', direction: null, page: null });
    expect(lastNavigation().extras.queryParamsHandling).toBe('merge');
  });

  it('clearing the sort returns to Name ascending', () => {
    fixture.detectChanges();

    component.onSortChange({ active: 'city', direction: '' });

    expect(lastNavigation().params).toEqual({ sort: null, direction: null, page: null });
  });

  it('a page size change goes back to page 1', () => {
    queryParams.next({ page: '3' });
    fixture.detectChanges();

    component.onPage({ pageIndex: 2, pageSize: 5, previousPageIndex: 2, length: 26 });

    expect(lastNavigation().params).toEqual({ size: 5, page: null });
  });

  it('paging keeps the sort and the filter, and writes a page counting from 1', () => {
    queryParams.next({ lastName: 'Pot', sort: 'city' });
    fixture.detectChanges();

    component.onPage({ pageIndex: 1, pageSize: 10, previousPageIndex: 0, length: 26 });

    expect(lastNavigation().params).toEqual({ page: 2 });
    expect(lastNavigation().extras.queryParamsHandling).toBe('merge');
  });

  it('a search goes back to page 1', () => {
    queryParams.next({ page: '2' });
    fixture.detectChanges();

    component.searchByLastName('Pot');

    expect(lastNavigation().params).toEqual({ lastName: 'Pot', page: null });
  });

  it('an empty page while owners still match jumps to the last page, without a Back entry', () => {
    searchOwners.and.returnValue(of({ content: [], totalElements: 12 }));
    queryParams.next({ page: '4', size: '5' });
    fixture.detectChanges();

    expect(lastNavigation().params).toEqual({ page: 3 });
    expect(lastNavigation().extras.replaceUrl).toBeTrue();
  });

  it('drops the answer to a request the user has since superseded', () => {
    const slow = new Subject<OwnerPage>();
    searchOwners.and.returnValues(slow, of(onePage));
    fixture.detectChanges();

    queryParams.next({ sort: 'city' });
    slow.next({ content: [{ ...testOwner, id: 2 }], totalElements: 1 });

    expect(component.owners).toEqual([testOwner]);
  });
});
