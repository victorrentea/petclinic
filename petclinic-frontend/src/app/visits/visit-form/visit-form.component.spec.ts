import {ComponentFixture, TestBed, waitForAsync} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {MatDatepickerModule} from '@angular/material/datepicker';
import {MatMomentDateModule} from '@angular/material-moment-adapter';
import {VisitFormComponent} from './visit-form.component';
import {Visit} from '../visit';
import {Vet} from '../../vets/vet';
import {DesignSystemModule} from '../../design-system/design-system.module';

describe('VisitFormComponent', () => {
  let fixture: ComponentFixture<VisitFormComponent>;
  let component: VisitFormComponent;
  const vets = [{id: 2, firstName: 'Helen', lastName: 'Leary', specialties: []}] as Vet[];

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [VisitFormComponent],
      imports: [FormsModule, MatDatepickerModule, MatMomentDateModule, DesignSystemModule]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(VisitFormComponent);
    component = fixture.componentInstance;
    component.visit = {description: 'rabies shot'} as Visit;
    component.submitLabel = 'Add Visit';
    component.vets = vets;
    component.ngOnChanges();
    fixture.detectChanges();
  });

  function button(label: string): HTMLButtonElement {
    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    return buttons.find(b => b.textContent.trim() === label);
  }

  function vetChoices(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('#vet option'))
      .map((option: HTMLOptionElement) => option.textContent.trim());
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

  it('picks the vet with the design-system combo, offering none', () => {
    expect(fixture.nativeElement.querySelector('app-combo')).toBeTruthy();
    expect(vetChoices()).toEqual(['-- none --', 'Helen Leary']);
  });

  it('picks the vet with a plain select when told to, offering none', () => {
    component.plainVetSelect = true;
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-combo')).toBeNull();
    expect(fixture.nativeElement.querySelector('select#vet')).toBeTruthy();
    expect(vetChoices()).toEqual(['-- none --', 'Helen Leary']);
  });
});
