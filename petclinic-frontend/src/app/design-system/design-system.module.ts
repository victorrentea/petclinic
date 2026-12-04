import {NgModule} from '@angular/core';
import {CommonModule} from '@angular/common';
import {ComboComponent} from './combo.component';
import {TipDirective} from './tip.directive';

/** The standardised widgets every screen is expected to use. */
@NgModule({
  imports: [CommonModule],
  declarations: [ComboComponent, TipDirective],
  exports: [ComboComponent, TipDirective]
})
export class DesignSystemModule {
}
