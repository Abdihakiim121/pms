import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { LucideAngularModule, Inbox } from 'lucide-angular';
import type { LucideIconData } from '../types';

@Component({
  selector: 'ui-empty',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="icon">
      <lucide-icon [name]="icon" size="28" strokeWidth="1.5" />
    </div>
    <h3>{{ title }}</h3>
    @if (description) {
      <p>{{ description }}</p>
    }
    <div class="cta"><ng-content /></div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: 3rem 1.5rem;
        color: var(--text-muted);
      }
      .icon {
        width: 56px;
        height: 56px;
        border-radius: 999px;
        background: var(--surface-alt);
        display: grid;
        place-items: center;
        color: var(--text-subtle);
        margin-bottom: 0.85rem;
      }
      h3 {
        margin: 0 0 4px;
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
      }
      p {
        margin: 0;
        font-size: 0.875rem;
        color: var(--text-muted);
        max-width: 44ch;
      }
      .cta {
        margin-top: 1rem;
        display: flex;
        gap: 0.5rem;
      }
      .cta:empty {
        display: none;
      }
    `,
  ],
})
export class UiEmptyComponent {
  @Input() title = 'Nothing here yet';
  @Input() description?: string;
  @Input() icon: LucideIconData = Inbox;
}
