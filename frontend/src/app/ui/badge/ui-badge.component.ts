import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type UiBadgeTone =
  | 'neutral'
  | 'brand'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

@Component({
  selector: 'ui-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [attr.data-tone]="tone"><ng-content /></span>`,
  styles: [
    `
      :host {
        display: inline-flex;
      }
      span {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.15rem 0.55rem;
        border-radius: 999px;
        font-size: 0.72rem;
        font-weight: 600;
        line-height: 1.4;
        letter-spacing: 0.01em;
      }
      span[data-tone='neutral'] {
        background: var(--surface-alt);
        color: var(--text-muted);
        border: 1px solid var(--line);
      }
      span[data-tone='brand'] {
        background: rgba(37, 99, 235, 0.1);
        color: var(--brand-700);
      }
      span[data-tone='success'] {
        background: rgba(22, 163, 74, 0.12);
        color: #15803d;
      }
      span[data-tone='warning'] {
        background: rgba(217, 119, 6, 0.13);
        color: #b45309;
      }
      span[data-tone='danger'] {
        background: rgba(220, 38, 38, 0.1);
        color: #b91c1c;
      }
      span[data-tone='info'] {
        background: rgba(2, 132, 199, 0.1);
        color: #075985;
      }
    `,
  ],
})
export class UiBadgeComponent {
  @Input() tone: UiBadgeTone = 'neutral';
}
