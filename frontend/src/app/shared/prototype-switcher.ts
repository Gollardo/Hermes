import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { t } from '../i18n/i18n';
import { environment } from '../../environments/environment';

@Component({
  selector: 'app-prototype-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'key($event)' },
  template: `
    @if (dev) {
      <nav [attr.aria-label]="t('demo.prototype')">
        <button type="button" [attr.aria-label]="t('demo.prev')" (click)="step.emit(-1)">←</button>
        <span aria-live="polite"
          ><small>{{ t('demo.prototype') }}</small
          >{{ label() }}</span
        >
        <button type="button" [attr.aria-label]="t('demo.next')" (click)="step.emit(1)">→</button>
      </nav>
    }
  `,
  styles: `
    nav {
      position: fixed;
      bottom: max(9px, env(safe-area-inset-bottom));
      left: 50%;
      transform: translateX(-50%);
      z-index: 20;
      background: #162c25;
      color: white;
      display: flex;
      align-items: center;
      padding: 6px;
      border-radius: 32px;
      box-shadow: 0 6px 24px #0e201f38;
      max-width: 96vw;
    }
    button {
      min-width: 42px;
      min-height: 42px;
      padding: 0;
      border-radius: 50%;
      font-size: 20px;
      line-height: 1;
      background: #ffffff14;
      border-color: #ffffff20;
    }
    button:focus-visible {
      outline: 2px solid white;
      outline-offset: 1px;
    }
    span {
      font-size: 14px;
      line-height: 1.35;
      font-weight: 600;
      min-width: 174px;
      text-align: center;
      display: grid;
    }
    small {
      color: #c3d7c9;
      font-weight: 450;
      font-size: 11px;
    }
  `,
})
export class PrototypeSwitcher {
  readonly dev = !environment.production;
  readonly t = t;
  readonly label = input.required<string>();
  readonly step = output<number>();
  key(e: KeyboardEvent) {
    if (
      !this.dev ||
      document.querySelector('[role="dialog"]') ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.shiftKey ||
      (e.target as HTMLElement)?.closest(
        'input, textarea, select, [contenteditable], [role="dialog"]',
      )
    )
      return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      this.step.emit(e.key === 'ArrowRight' ? 1 : -1);
    }
  }
}
