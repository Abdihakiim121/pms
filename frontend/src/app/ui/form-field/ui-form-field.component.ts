import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'ui-form-field',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (label) {
      <label [attr.for]="for">
        {{ label }}
        @if (required) {
          <span class="req" aria-hidden="true">*</span>
        }
      </label>
    }
    <div class="control">
      <ng-content />
    </div>
    @if (hint && !error) {
      <p class="hint">{{ hint }}</p>
    }
    @if (error) {
      <p class="error" role="alert">{{ error }}</p>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
      label {
        display: inline-block;
        font-size: 0.8rem;
        font-weight: 500;
        color: var(--text);
        margin-bottom: 0.35rem;
      }
      .req {
        color: #dc2626;
        margin-left: 2px;
      }
      .control ::ng-deep input,
      .control ::ng-deep select,
      .control ::ng-deep textarea {
        width: 100%;
        padding: 0.5rem 0.7rem;
        font: inherit;
        font-size: 0.9rem;
        color: var(--text);
        background: var(--surface);
        border: 1px solid var(--line-strong);
        border-radius: var(--radius);
        outline: none;
        transition:
          border-color 160ms ease,
          box-shadow 160ms ease;
      }
      .control ::ng-deep input::placeholder,
      .control ::ng-deep textarea::placeholder {
        color: var(--text-faint);
      }
      .control ::ng-deep input:focus,
      .control ::ng-deep select:focus,
      .control ::ng-deep textarea:focus {
        border-color: var(--brand-500);
        box-shadow: 0 0 0 3px rgb(37 99 235 / 0.18);
      }
      .control ::ng-deep input:disabled,
      .control ::ng-deep select:disabled,
      .control ::ng-deep textarea:disabled {
        background: var(--surface-alt);
        color: var(--text-subtle);
        cursor: not-allowed;
      }
      :host(.invalid) .control ::ng-deep input,
      :host(.invalid) .control ::ng-deep select,
      :host(.invalid) .control ::ng-deep textarea {
        border-color: #dc2626;
      }
      .hint {
        margin: 6px 0 0;
        font-size: 0.75rem;
        color: var(--text-subtle);
      }
      .error {
        margin: 6px 0 0;
        font-size: 0.75rem;
        color: #b91c1c;
      }
    `,
  ],
  host: {
    '[class.invalid]': '!!error',
  },
})
export class UiFormFieldComponent {
  @Input() label?: string;
  @Input() hint?: string;
  @Input() error?: string | null;
  @Input() for?: string;
  @Input() required = false;
}
