import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  computed,
  input,
} from '@angular/core';
import { LucideAngularModule, ChevronLeft, ChevronRight } from 'lucide-angular';

@Component({
  selector: 'ui-pagination',
  standalone: true,
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="info">
      Page <strong>{{ page() }}</strong> / {{ maxPage() }} · {{ total() }} total
    </span>
    <div class="controls">
      <button
        type="button"
        class="pg-btn"
        (click)="prev()"
        [disabled]="page() <= 1 || disabled"
        aria-label="Previous page"
      >
        <lucide-icon [name]="iconLeft" size="16" />
        Prev
      </button>
      <button
        type="button"
        class="pg-btn"
        (click)="next()"
        [disabled]="page() >= maxPage() || disabled"
        aria-label="Next page"
      >
        Next
        <lucide-icon [name]="iconRight" size="16" />
      </button>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        flex-wrap: wrap;
        padding-top: 0.85rem;
      }
      .info {
        color: var(--text-subtle);
        font-size: 0.85rem;
      }
      .info strong {
        color: var(--text);
        font-weight: 600;
      }
      .controls {
        display: flex;
        gap: 0.5rem;
      }
      .pg-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.4rem 0.75rem;
        background: var(--surface);
        border: 1px solid var(--line-strong);
        border-radius: var(--radius);
        font-size: 0.85rem;
        color: var(--text);
        cursor: pointer;
        transition: background 160ms ease;
      }
      .pg-btn:hover:not(:disabled) {
        background: var(--surface-alt);
      }
      .pg-btn:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }
    `,
  ],
})
export class UiPaginationComponent {
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly total = input.required<number>();

  readonly iconLeft = ChevronLeft;
  readonly iconRight = ChevronRight;

  @Input() disabled = false;
  @Output() pageChange = new EventEmitter<number>();

  readonly maxPage = computed(() =>
    Math.max(1, Math.ceil(this.total() / Math.max(this.pageSize(), 1))),
  );

  prev(): void {
    if (this.page() > 1) this.pageChange.emit(this.page() - 1);
  }
  next(): void {
    if (this.page() < this.maxPage()) this.pageChange.emit(this.page() + 1);
  }
}
