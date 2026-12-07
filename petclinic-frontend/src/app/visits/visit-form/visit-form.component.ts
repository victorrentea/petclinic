import {Component, EventEmitter, Input, Output} from '@angular/core';
import * as moment from 'moment';
import {Visit} from '../visit';

/** The date + description form shared by New Visit and Edit Visit. */
@Component({
  selector: 'app-visit-form',
  templateUrl: './visit-form.component.html'
})
export class VisitFormComponent {
  @Input() visit: Visit;
  @Input() submitLabel: string;
  /** The earliest date a visit can have: a visit can't predate its pet. */
  @Input() petBirthDate: string;
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();

  /** The latest date a visit can be booked for. */
  readonly maxDate = moment().add(1, 'year').format('YYYY-MM-DD');
}
