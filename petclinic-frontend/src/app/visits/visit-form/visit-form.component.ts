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
  /** The earliest date a visit can have (#40); yyyy-MM-dd. */
  @Input() petBirthDate: string;
  /** The latest date a visit can have (#40): one year from today. */
  readonly maxDate = moment().add(1, 'years').format('YYYY-MM-DD');
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();
}
