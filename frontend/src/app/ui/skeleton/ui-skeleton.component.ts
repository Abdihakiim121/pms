import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'ui-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [style.width]="width" [style.height]="height" [style.borderRadius]="radius"></span>`,
  styles: [
    `
      :host {
        display: inline-block;
        width: 100%;
      }
      span {
        display: block;
        background: linear-gradient(
          90deg,
          var(--surface-alt) 0%,
          var(--line) 50%,
          var(--surface-alt) 100%
        );
        background-size: 200% 100%;
        animation: shimmer 1.4s linear infinite;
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
export class UiSkeletonComponent {
  @Input() width = '100%';
  @Input() height = '1rem';
  @Input() radius = '6px';
}
