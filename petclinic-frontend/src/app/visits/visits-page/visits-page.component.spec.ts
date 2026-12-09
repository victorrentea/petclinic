import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {NO_ERRORS_SCHEMA} from '@angular/core';
import {Observable, of} from 'rxjs';
import {RouterTestingModule} from '@angular/router/testing';
import {CommonModule} from '@angular/common';
import {By} from '@angular/platform-browser';

import {VisitsPageComponent} from './visits-page.component';
import {VisitService} from '../visit.service';
import {Visit} from '../visit';
import {VisitVetComponent} from '../visit-vet/visit-vet.component';

class VisitServiceStub {
  getVisits(): Observable<Visit[]> {
    return of();
  }
}

describe('VisitsPageComponent', () => {
  let component: VisitsPageComponent;
  let fixture: ComponentFixture<VisitsPageComponent>;
  let visitService: VisitServiceStub;

  const visits: Visit[] = [
    {
      id: 1, date: '2024-01-15', description: 'rabies shot', pet: null as any,
      petId: 7, petName: 'Leo', ownerId: 1, ownerFirstName: 'George', ownerLastName: 'Franklin',
      vetId: 2, vetFirstName: 'Helen', vetLastName: 'Leary',
    },
    {
      id: 2, date: '2025-06-04', description: 'checkup', pet: null as any,
      petId: 8, petName: 'Basil', ownerId: 2, ownerFirstName: 'Betty', ownerLastName: 'Davis',
    },
    {
      id: 3, date: '2023-09-10', description: 'spayed', pet: null as any,
      petId: 7, petName: 'Leo', ownerId: 1, ownerFirstName: 'George', ownerLastName: 'Franklin',
    },
  ];

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [VisitsPageComponent, VisitVetComponent],
      schemas: [NO_ERRORS_SCHEMA],
      imports: [CommonModule, RouterTestingModule],
      providers: [{provide: VisitService, useClass: VisitServiceStub}],
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(VisitsPageComponent);
    component = fixture.componentInstance;
    visitService = TestBed.inject(VisitService) as unknown as VisitServiceStub;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads and sorts visits descending by date', waitForAsync(() => {
    spyOn(visitService, 'getVisits').and.returnValue(of(visits));
    fixture.detectChanges();
    fixture.whenStable().then(() => {
      const dates = component.visits.map(v => v.date);
      expect(dates).toEqual(['2025-06-04', '2024-01-15', '2023-09-10']);
    });
  }));

  it('shows "No visits found." when service returns empty list', waitForAsync(() => {
    spyOn(visitService, 'getVisits').and.returnValue(of([]));
    fixture.detectChanges();
    fixture.whenStable().then(() => {
      fixture.detectChanges();
      const empty = fixture.debugElement.query(By.css('.no-visits'));
      expect(empty.nativeElement.textContent).toContain('No visits found.');
    });
  }));

  it('renders owner cell as a link to /owners/{ownerId}', waitForAsync(() => {
    spyOn(visitService, 'getVisits').and.returnValue(of(visits));
    fixture.detectChanges();
    fixture.whenStable().then(() => {
      fixture.detectChanges();
      const links = fixture.debugElement.queryAll(By.css('a.owner-link'));
      expect(links.length).toBe(visits.length);
      expect(links[0].attributes['ng-reflect-router-link'] || links[0].nativeElement.getAttribute('href'))
        .toContain('/owners/');
    });
  }));

  it('shows the vet of each visit, and "none" for a visit without one', waitForAsync(() => {
    spyOn(visitService, 'getVisits').and.returnValue(of(visits));
    fixture.detectChanges();
    fixture.whenStable().then(() => {
      fixture.detectChanges();
      const vetCells = fixture.debugElement.queryAll(By.css('td.visit-vet'))
        .map(cell => cell.nativeElement.textContent.trim());
      // sorted by date descending: checkup (no vet), rabies shot (Helen Leary), spayed (no vet)
      expect(vetCells).toEqual(['none', 'Helen Leary', 'none']);
    });
  }));
});
