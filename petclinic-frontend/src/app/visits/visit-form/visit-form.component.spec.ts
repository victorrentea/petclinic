import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {MatMomentDateModule} from '@angular/material-moment-adapter';
import {VisitFormComponent} from './visit-form.component';
import {Visit} from '../visit';
import {MY_DATE_FORMATS} from '../visits.module';
import {MAT_DATE_FORMATS} from '@angular/material/core';
import * as moment from 'moment';

describe('VisitFormComponent', () => {
  let fixture: ComponentFixture<VisitFormComponent>;
  let component: VisitFormComponent;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [VisitFormComponent],
      imports: [FormsModule, MatDatepickerModule, MatMomentDateModule],
      // the visits module's own date formats, so a typed date parses as it does in the app
      providers: [{provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS}]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(VisitFormComponent);
    component = fixture.componentInstance;
    component.visit = {description: 'rabies shot'} as Visit;
    component.submitLabel = 'Add Visit';
    fixture.detectChanges();
  });

  function button(label: string): HTMLButtonElement {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    return buttons.find(b => b.textContent.trim() === label);
  }

  it('labels its submit button as told', () => {
    expect(button('Add Visit')).toBeTruthy();
  });

  it('emits back when Back is clicked', () => {
    let backClicked = false;
    component.back.subscribe(() => backClicked = true);

    button('Back').click();

    expect(backClicked).toBeTrue();
  });

  describe('date range (#40): between the pet\'s birth and one year from today', () => {
    const isoInDays = (years: number, days: number) =>
      moment().add(years, 'years').add(days, 'days').format('YYYY-MM-DD');

    function typeDate(value: string): void {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('input#date');
      input.value = value;
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    }

    function errors(): string[] {
      return Array.from(fixture.nativeElement.querySelectorAll('.help-block'))
        .map((e: HTMLElement) => e.textContent.trim());
    }

    // ngModel registers its control asynchronously: type only once the form exists.
    beforeEach(waitForAsync(() => {
      component.petBirthDate = '2024-05-10';
      fixture.detectChanges();
      fixture.whenStable();
    }));

    it('refuses a date before the pet was born, as typed in the issue', () => {
      typeDate('0009/07/20');
      expect(errors()).toContain('Date cannot be before the pet\'s birth date (2024-05-10)');
      expect(button('Add Visit').disabled).toBeTrue();
    });

    it('refuses a date more than a year ahead', () => {
      typeDate(isoInDays(1, 1));
      expect(errors()).toContain('Date cannot be more than a year ahead');
      expect(button('Add Visit').disabled).toBeTrue();
    });

    it('accepts both ends of the range', () => {
      for (const date of ['2024-05-10', isoInDays(1, 0)]) {
        typeDate(date);
        expect(errors()).withContext(date).toEqual([]);
        expect(button('Add Visit').disabled).withContext(date).toBeFalse();
      }
    });
  });

  it('emits the form value when submitted', waitForAsync(() => {
    let submitted: Visit;
    component.submitted.subscribe((visit: Visit) => submitted = visit);

    fixture.whenStable().then(() => {
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      expect(submitted.description).toBe('rabies shot');
    });
  }));
});
