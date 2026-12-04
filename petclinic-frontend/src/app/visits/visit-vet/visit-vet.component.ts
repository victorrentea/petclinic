import {Component, Input, ChangeDetectionStrategy} from '@angular/core';
import {Visit} from '../visit';

/** The vet who attended a visit, or "none": visits booked before vets were tracked never get one. */
@Component({
  selector: 'app-visit-vet',
  template: `
    <ng-container *ngIf="visit.vetId != null; else noVet">
      {{ visit.vetFirstName }} {{ visit.vetLastName }}
    </ng-container>
    <ng-template #noVet><span class="text-muted no-vet">none</span></ng-template>`,
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class VisitVetComponent {
  @Input() visit: Visit;
}
