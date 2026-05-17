import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'ui-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (title || subtitle) {
      <header>
        <div>
          @if (title) {
            <h3>{{ title }}</h3>
          }
          @if (subtitle) {
            <p>{{ subtitle }}</p>
          }
        </div>
        <ng-content select="[card-actions]" />
      </header>
    }
    <div class="body" [class.flush]="flush">
      <ng-content />
    </div>
    <ng-content select="[card-footer]" />
  `,
  styles: [
    `
      :host {
        display: block;
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-1);
        overflow: hidden;
      }
      header {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--line);
      }
      header h3 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text);
      }
      header p {
        margin: 2px 0 0;
        font-size: 0.8rem;
        color: var(--text-subtle);
      }
      .body {
        padding: 1.25rem;
      }
      .body.flush {
        padding: 0;
      }
    `,
  ],
})
export class UiCardComponent {
  @Input() title?: string;
  @Input() subtitle?: string;
  /** Remove default body padding (use when embedding a table). */
  @Input() flush = false;
}
