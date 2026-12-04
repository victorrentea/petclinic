import {Component} from '@angular/core';
import {ComponentFixture, fakeAsync, TestBed, tick} from '@angular/core/testing';
import {DesignSystemModule} from './design-system.module';

@Component({
  template: `<span [appTip]="text">anchor</span>`
})
class HostComponent {
  text = 'Full text';
}

describe('TipDirective', () => {
  let fixture: ComponentFixture<HostComponent>;

  const anchor = () => fixture.nativeElement.querySelector('span') as HTMLElement;
  const bubble = () => document.querySelector('.app-tip') as HTMLElement | null;
  const isShown = () => !!bubble() && !bubble().hidden;

  beforeEach(() => {
    TestBed.configureTestingModule({imports: [DesignSystemModule], declarations: [HostComponent]});
    fixture = TestBed.createComponent(HostComponent);
  });

  afterEach(() => fixture.destroy());

  it('shows the text after the hover delay', fakeAsync(() => {
    fixture.detectChanges();

    anchor().dispatchEvent(new MouseEvent('mouseenter'));
    tick(100);
    expect(isShown()).toBeFalse();

    tick(50);
    expect(isShown()).toBeTrue();
    expect(bubble().textContent).toBe('Full text');
  }));

  it('shows nothing for an empty text', fakeAsync(() => {
    fixture.componentInstance.text = '';
    fixture.detectChanges();

    anchor().dispatchEvent(new MouseEvent('mouseenter'));
    tick(150);

    expect(isShown()).toBeFalse();
  }));

  it('hides on mouseleave', fakeAsync(() => {
    fixture.detectChanges();
    anchor().dispatchEvent(new MouseEvent('mouseenter'));
    tick(150);

    anchor().dispatchEvent(new MouseEvent('mouseleave'));

    expect(isShown()).toBeFalse();
  }));
});
