import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LoadingService } from '../../core/http/loading.service';

/**
 * Thin animated progress bar pinned to the top of its host (z-index 999).
 * Driven by `LoadingService`: shows when any tracked HTTP request is in flight.
 *
 * Place once at the application root (e.g. inside `AppShellComponent`) — it is
 * position: fixed, so it floats above everything.
 */
@Component({
  selector: 'ui-progress-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar" [class.active]="loading.isLoading()" aria-hidden="true">
      <span class="track"></span>
    </div>
  `,
  styles: [
    `
      :host {
        display: contents;
      }
      .bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        z-index: 9999;
        background: transparent;
        pointer-events: none;
        opacity: 0;
        transition: opacity 200ms ease;
      }
      .bar.active {
        opacity: 1;
      }
      .track {
        display: block;
        height: 100%;
        width: 35%;
        border-radius: 0 999px 999px 0;
        background: linear-gradient(
          90deg,
          var(--brand-500),
          #60a5fa 50%,
          var(--brand-500) 100%
        );
        background-size: 200% 100%;
        animation: slide 1.1s ease-in-out infinite, shimmer 2.2s linear infinite;
        box-shadow: 0 0 12px rgb(37 99 235 / 0.55);
      }

      @keyframes slide {
        0% {
          transform: translateX(-100%);
          width: 25%;
        }
        50% {
          width: 55%;
        }
        100% {
          transform: translateX(280%);
          width: 25%;
        }
      }

      @keyframes shimmer {
        0% {
          background-position: 200% 0;
        }
        100% {
          background-position: -200% 0;
        }
      }
    `,
  ],
})
export class UiProgressBarComponent {
  readonly loading = inject(LoadingService);
}
