import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { LucideAngularModule, X } from 'lucide-angular';

@Component({
  selector: 'ui-dialog',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header>
      <div class="text">
        @if (title) {
          <h2>{{ title }}</h2>
        }
        @if (subtitle) {
          <p>{{ subtitle }}</p>
        }
      </div>
      <button
        type="button"
        class="close"
        (click)="dismiss.emit()"
        aria-label="Close dialog"
      >
        <lucide-icon [name]="iconX" size="18" />
      </button>
    </header>
    <div class="body">
      <ng-content />
    </div>
    <footer>
      <ng-content select="[dialog-footer]" />
    </footer>
  `,
  styles: [
    `
      :host {
        display: block;
        background: var(--surface);
        border: 1px solid var(--line);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-2);
        width: min(560px, calc(100vw - 2rem));
        max-height: calc(100vh - 2rem);
        overflow: hidden;
        display: grid;
        grid-template-rows: auto 1fr auto;
      }
      header {
        display: flex;
        gap: 1rem;
        align-items: flex-start;
        justify-content: space-between;
        padding: 1rem 1.25rem;
        border-bottom: 1px solid var(--line);
      }
      h2 {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
        color: var(--text);
      }
      header p {
        margin: 2px 0 0;
        font-size: 0.85rem;
        color: var(--text-subtle);
      }
      .close {
        background: transparent;
        border: none;
        color: var(--text-subtle);
        cursor: pointer;
        padding: 4px;
        border-radius: var(--radius-sm);
      }
      .close:hover {
        background: var(--surface-alt);
        color: var(--text);
      }
      .body {
        padding: 1.25rem;
        overflow-y: auto;
      }
      footer {
        padding: 0.85rem 1.25rem;
        border-top: 1px solid var(--line);
        display: flex;
        justify-content: flex-end;
        gap: 0.5rem;
        background: var(--surface-alt);
      }
      footer:empty {
        display: none;
      }
    `,
  ],
})
export class UiDialogComponent {
  @Input() title?: string;
  @Input() subtitle?: string;
  @Output() dismiss = new EventEmitter<void>();

  readonly iconX = X;
}
