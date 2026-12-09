import {Component, EventEmitter, Input, Output, ChangeDetectionStrategy} from '@angular/core';
import {Visit} from '../visit';
import moment from 'moment';

/** The date + description form shared by New Visit and Edit Visit; the date lies in [birth, today + 1 year] (#40). */
@Component({
  selector: 'app-visit-form',
  templateUrl: './visit-form.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class VisitFormComponent {
  @Input() visit: Visit;
  @Input() submitLabel: string;
  /** yyyy-MM-dd, the earliest date a visit can have. */
  @Input() birthDate: string;
  @Output() submitted = new EventEmitter<Visit>();
  @Output() back = new EventEmitter<void>();
  readonly latestDate = moment().add(1, 'year').startOf('day');
}
