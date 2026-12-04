import {
  AfterViewInit, booleanAttribute, Directive, ElementRef, Input, NgZone, OnChanges, OnDestroy, OnInit
} from '@angular/core';

const SHOW_DELAY_MS = 150;
const GAP_PX = 10;
const VIEWPORT_MARGIN_PX = 8;
const STYLE_ID = 'app-tip-styles';
const BUBBLE_CLASS = 'app-tip';

const STYLES = `
.${BUBBLE_CLASS} {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 10000;
  pointer-events: none;
  max-width: 352px;
  white-space: normal;
  overflow-wrap: anywhere;
  background: rgba(20, 20, 22, 0.96);
  color: #fff;
  font-size: 18px;
  font-weight: 600;
  line-height: 1.25;
  padding: 10px 14px;
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, .35);
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 120ms ease, transform 120ms ease;
}
.${BUBBLE_CLASS}.visible {
  opacity: 1;
  transform: translateY(0);
}`;

/** The one bubble on the page, shared by every [appTip]. */
let bubble: HTMLDivElement | undefined;
let bubbleOwner: TipDirective | undefined;

function sharedBubble(): HTMLDivElement {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLES;
    document.head.appendChild(style);
  }
  if (!bubble || !bubble.isConnected) {
    bubble = document.createElement('div');
    bubble.className = BUBBLE_CLASS;
    bubble.setAttribute('role', 'tooltip');
    bubble.hidden = true;
    document.body.appendChild(bubble);
  }
  return bubble;
}

/**
 * Fast, styled tooltip: `<td [appTip]="text" appTipOnlyIfTruncated>`.
 * Use it instead of the native `title` attribute, which is slow and unstyleable.
 */
@Directive({selector: '[appTip]'})
export class TipDirective implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input('appTip') text: string | null | undefined;
  /** Shows the tip only while the host's own text is cut off (e.g. by an ellipsis). */
  @Input({transform: booleanAttribute}) appTipOnlyIfTruncated = false;

  private showTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly removeListeners: Array<() => void> = [];
  private ariaLabelSetByTip = false;
  private viewReady = false;

  constructor(private readonly host: ElementRef<HTMLElement>, private readonly zone: NgZone) {
  }

  ngOnInit(): void {
    this.zone.runOutsideAngular(() => {
      this.listen(this.element, 'mouseenter', () => this.scheduleShow());
      this.listen(this.element, 'focusin', () => this.scheduleShow());
      this.listen(this.element, 'mouseleave', () => this.hide());
      this.listen(this.element, 'focusout', () => this.hide());
      this.listen(this.element, 'touchstart', () => this.hide(), {passive: true});
    });
  }

  ngOnChanges(): void {
    if (this.viewReady) {
      this.syncAriaLabel();
    }
    if (bubbleOwner === this) {
      this.text ? this.render() : this.hide();
    }
  }

  ngAfterViewInit(): void {
    // only now is the host's own text rendered, telling whether it already has an accessible name
    this.viewReady = true;
    this.syncAriaLabel();
  }

  ngOnDestroy(): void {
    this.hide();
    this.removeListeners.forEach(remove => remove());
  }

  private get element(): HTMLElement {
    return this.host.nativeElement;
  }

  private scheduleShow(): void {
    clearTimeout(this.showTimer);
    this.showTimer = setTimeout(() => this.show(), SHOW_DELAY_MS);
  }

  private show(): void {
    if (!this.text || (this.appTipOnlyIfTruncated && !this.isTruncated())) {
      return;
    }
    if (bubbleOwner && bubbleOwner !== this) {
      bubbleOwner.hide();
    }
    bubbleOwner = this;
    this.render();
    this.listenWhileShown();
  }

  private render(): void {
    const tip = sharedBubble();
    tip.textContent = this.text ?? '';
    tip.classList.remove('visible');
    tip.hidden = false;
    this.position(tip);
    void tip.offsetWidth; // commits the hidden state, so the peek-in transition runs
    tip.classList.add('visible');
  }

  private position(tip: HTMLDivElement): void {
    const anchor = this.element.getBoundingClientRect();
    const {width, height} = tip.getBoundingClientRect();
    const fitsAbove = anchor.top - GAP_PX - height >= VIEWPORT_MARGIN_PX;
    const top = fitsAbove ? anchor.top - GAP_PX - height : anchor.bottom + GAP_PX;
    const centredLeft = anchor.left + anchor.width / 2 - width / 2;
    const maxLeft = window.innerWidth - width - VIEWPORT_MARGIN_PX;
    const left = Math.max(VIEWPORT_MARGIN_PX, Math.min(centredLeft, maxLeft));
    tip.style.top = `${Math.max(VIEWPORT_MARGIN_PX, top)}px`;
    tip.style.left = `${left}px`;
  }

  private hide(): void {
    clearTimeout(this.showTimer);
    if (bubbleOwner !== this) {
      return;
    }
    bubbleOwner = undefined;
    this.stopListeningWhileShown();
    if (bubble) {
      bubble.classList.remove('visible');
      bubble.hidden = true;
    }
  }

  private readonly onScroll = () => this.hide();
  private readonly onKeydown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      this.hide();
    }
  };

  private listenWhileShown(): void {
    this.zone.runOutsideAngular(() => {
      window.addEventListener('scroll', this.onScroll, true);
      document.addEventListener('keydown', this.onKeydown);
    });
  }

  private stopListeningWhileShown(): void {
    window.removeEventListener('scroll', this.onScroll, true);
    document.removeEventListener('keydown', this.onKeydown);
  }

  private isTruncated(): boolean {
    return this.element.scrollWidth > this.element.clientWidth;
  }

  private syncAriaLabel(): void {
    if (this.ariaLabelSetByTip) {
      this.element.removeAttribute('aria-label');
      this.ariaLabelSetByTip = false;
    }
    if (this.text && !this.hasAccessibleName()) {
      this.element.setAttribute('aria-label', this.text);
      this.ariaLabelSetByTip = true;
    }
  }

  private hasAccessibleName(): boolean {
    return this.element.hasAttribute('aria-label')
      || this.element.hasAttribute('aria-labelledby')
      || !!this.element.textContent?.trim();
  }

  private listen(target: EventTarget, type: string, handler: EventListener, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options);
    this.removeListeners.push(() => target.removeEventListener(type, handler, options));
  }
}
