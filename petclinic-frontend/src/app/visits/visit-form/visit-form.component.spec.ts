import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {MatMomentDateModule} from '@angular/material-moment-adapter';
import {MAT_DATE_FORMATS} from '@angular/material/core';
import * as moment from 'moment';
import {VisitFormComponent} from './visit-form.component';
import {Visit} from '../visit';
import {MY_DATE_FORMATS} from '../visits.module';

describe('VisitFormComponent', () => {
  let fixture: ComponentFixture<VisitFormComponent>;
  let component: VisitFormComponent;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [VisitFormComponent],
      imports: [FormsModule, MatDatepickerModule, MatMomentDateModule],
      providers: [{provide: MAT_DATE_FORMATS, useValue: MY_DATE_FORMATS}]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(VisitFormComponent);
    component = fixture.componentInstance;
    component.visit = {description: 'rabies shot'} as Visit;
    component.submitLabel = 'Add Visit';
    component.petBirthDate = '2024-05-10';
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

  it('emits the form value when submitted', waitForAsync(() => {
    let submitted: Visit;
    component.submitted.subscribe((visit: Visit) => submitted = visit);

    fixture.whenStable().then(() => {
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      expect(submitted.description).toBe('rabies shot');
    });
  }));

  // Bug #40: a visit is dated between the pet's birth and one year from today.
  function typeDate(date: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector('input#date');
    input.value = date;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function errors(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.help-block'))
      .map((e: HTMLElement) => e.textContent.trim());
  }

  it('refuses a date before the pet was born', waitForAsync(() => {
    fixture.whenStable().then(() => {
      typeDate('0009/07/20');

      expect(errors()).toContain(`Date can't be before the pet's birth date (2024-05-10)`);
      expect(button('Add Visit').disabled).toBeTrue();
    });
  }));

  it('refuses a date more than a year ahead', waitForAsync(() => {
    fixture.whenStable().then(() => {
      typeDate(moment().add(1, 'year').add(1, 'day').format('YYYY/MM/DD'));

      expect(errors()).toContain(`Date can't be more than 1 year ahead (${component.maxDate})`);
      expect(button('Add Visit').disabled).toBeTrue();
    });
  }));

  it('accepts the pet\'s birth date and the date a year from today', waitForAsync(() => {
    fixture.whenStable().then(() => {
      typeDate('2024/05/10');
      expect(errors()).toEqual([]);

      typeDate(moment().add(1, 'year').format('YYYY/MM/DD'));
      expect(errors()).toEqual([]);
      expect(button('Add Visit').disabled).toBeFalse();
    });
  }));
});
