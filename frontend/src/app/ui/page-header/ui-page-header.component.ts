import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'ui-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="text">
      @if (eyebrow) {
        <p class="eyebrow">{{ eyebrow }}</p>
      }
      <h1>{{ title }}</h1>
      @if (subtitle) {
        <p class="subtitle">{{ subtitle }}</p>
      }
    </div>
    <div class="actions">
      <ng-content />
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: 1rem;
        flex-wrap: wrap;
        margin-bottom: 1.25rem;
      }
      .text {
        min-width: 0;
      }
      .eyebrow {
        margin: 0 0 4px;
        font-size: 0.75rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--text-subtle);
      }
      h1 {
        margin: 0;
        font-size: 1.5rem;
        font-weight: 600;
        line-height: 1.2;
        color: var(--text);
        letter-spacing: -0.01em;
      }
      .subtitle {
        margin: 6px 0 0;
        color: var(--text-muted);
        font-size: 0.9rem;
        max-width: 56ch;
      }
      .actions {
        display: flex;
        gap: 0.5rem;
        align-items: center;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class UiPageHeaderComponent {
  @Input() title = '';
  @Input() subtitle?: string;
  @Input() eyebrow?: string;
}
