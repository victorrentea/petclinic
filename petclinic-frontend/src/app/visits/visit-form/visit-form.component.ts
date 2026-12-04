import {Component, EventEmitter, Input, OnChanges, Output} from '@angular/core';
import * as moment from 'moment';
import {Visit} from '../visit';
import {Pet} from '../../pets/pet';

/** The date + description form shared by New Visit and Edit Visit. */
@Component({
  selector: 'app-visit-form',
  templateUrl: './visit-form.component.html'
})
export class VisitFormComponent implements OnChanges {
  @Input() visit: Visit;
  /** Bounds the date: a visit can't predate the pet. */
  @Input() pet: Pet;
  @Input() submitLabel: string;
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();

  readonly latestDate = moment().add(1, 'year');
  earliestDate: moment.Moment | null = null;

  ngOnChanges(): void {
    this.earliestDate = this.pet?.birthDate ? moment(this.pet.birthDate) : null;
  }
}
