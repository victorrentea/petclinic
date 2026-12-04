import {Component, EventEmitter, Input, OnChanges, Output, ChangeDetectionStrategy} from '@angular/core';
import {Visit} from '../visit';
import {Vet} from '../../vets/vet';

/** The date + description + vet form shared by New Visit and Edit Visit. */
@Component({
  selector: 'app-visit-form',
  templateUrl: './visit-form.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class VisitFormComponent implements OnChanges {
  @Input() visit: Visit;
  @Input() submitLabel: string;
  @Input() vets: Vet[] = [];
  /** Edit Visit picks the vet with a plain <select>; New Visit with the design-system combo. */
  @Input() plainVetSelect = false;
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();

  vetOptions: {id: number, name: string}[] = [];

  ngOnChanges(): void {
    this.vetOptions = this.vets.map(vet => ({id: vet.id, name: `${vet.firstName} ${vet.lastName}`}));
  }
}
