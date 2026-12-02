import {Component, EventEmitter, Input, Output} from '@angular/core';
import {Visit} from '../visit';
import * as moment from 'moment';

/** The date + description form shared by New Visit and Edit Visit. */
@Component({
  selector: 'app-visit-form',
  templateUrl: './visit-form.component.html'
})
export class VisitFormComponent {
  @Input() visit: Visit;
  @Input() submitLabel: string;
  /** The pet's birth date: a visit can't predate the pet (#40). */
  @Input() earliestDate: string;
  /** No booking more than a year ahead (#40); the backend enforces the same range. */
  readonly latestDate = moment().add(1, 'year').startOf('day');
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();
}
