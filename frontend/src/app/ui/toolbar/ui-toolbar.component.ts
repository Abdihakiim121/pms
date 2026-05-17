import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ui-toolbar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="left"><ng-content select="[toolbar-left]" /></div>
    <div class="right"><ng-content select="[toolbar-right]" /></div>
  `,
  styles: [
    `
      :host {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        padding: 0.75rem 1rem;
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        flex-wrap: wrap;
      }
      .left,
      .right {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
    `,
  ],
})
export class UiToolbarComponent {}
