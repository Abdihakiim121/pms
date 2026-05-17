import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  LucideAngularModule,
  CheckCircle2,
  XCircle,
  Info,
  AlertTriangle,
  X,
} from 'lucide-angular';
import { UiToastService } from './ui-toast.service';

@Component({
  selector: 'ui-toast-host',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" aria-live="polite" aria-atomic="true">
      @for (t of toasts.toasts(); track t.id) {
        <div class="toast" [attr.data-tone]="t.tone" role="status">
          <div class="icon">
            @switch (t.tone) {
              @case ('success') {
                <lucide-icon [name]="iconSuccess" size="18" />
              }
              @case ('error') {
                <lucide-icon [name]="iconError" size="18" />
              }
              @case ('warning') {
                <lucide-icon [name]="iconWarning" size="18" />
              }
              @default {
                <lucide-icon [name]="iconInfo" size="18" />
              }
            }
          </div>
          <div class="body">
            <p class="title">{{ t.title }}</p>
            @if (t.message) {
              <p class="msg">{{ t.message }}</p>
            }
          </div>
          <button
            type="button"
            class="dismiss"
            (click)="toasts.dismiss(t.id)"
            aria-label="Dismiss notification"
          >
            <lucide-icon [name]="iconClose" size="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        position: fixed;
        top: 1rem;
        right: 1rem;
        z-index: 1100;
        pointer-events: none;
      }
      .stack {
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
      }
      .toast {
        pointer-events: auto;
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: flex-start;
        gap: 0.65rem;
        min-width: 280px;
        max-width: 360px;
        padding: 0.75rem 0.9rem;
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: var(--radius);
        box-shadow: var(--shadow-2);
        animation: slide-in 220ms var(--ease, cubic-bezier(0.2, 0.7, 0.2, 1));
      }
      @keyframes slide-in {
        from {
          opacity: 0;
          transform: translate(8px, -6px);
        }
        to {
          opacity: 1;
          transform: translate(0, 0);
        }
      }
      .icon {
        width: 26px;
        height: 26px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .toast[data-tone='success'] .icon {
        background: rgba(22, 163, 74, 0.14);
        color: #15803d;
      }
      .toast[data-tone='error'] .icon {
        background: rgba(220, 38, 38, 0.14);
        color: #b91c1c;
      }
      .toast[data-tone='warning'] .icon {
        background: rgba(217, 119, 6, 0.14);
        color: #b45309;
      }
      .toast[data-tone='info'] .icon {
        background: rgba(2, 132, 199, 0.14);
        color: #075985;
      }
      .title {
        margin: 0;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--text);
      }
      .msg {
        margin: 2px 0 0;
        font-size: 0.8rem;
        color: var(--text-muted);
      }
      .dismiss {
        background: transparent;
        border: none;
        padding: 2px;
        color: var(--text-subtle);
        cursor: pointer;
        border-radius: var(--radius-sm);
      }
      .dismiss:hover {
        color: var(--text);
        background: var(--surface-alt);
      }
    `,
  ],
})
export class UiToastHostComponent {
  readonly toasts = inject(UiToastService);
  readonly iconSuccess = CheckCircle2;
  readonly iconError = XCircle;
  readonly iconInfo = Info;
  readonly iconWarning = AlertTriangle;
  readonly iconClose = X;
}
