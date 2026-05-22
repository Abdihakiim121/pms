import {
  ChangeDetectionStrategy,
  Component,
  computed,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { startWith } from 'rxjs';

import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';

import {
  generateBlockUnitLabels,
  parseBlockLetters,
  parseUnitLabels,
} from './parse-unit-labels';

@Component({
  selector: 'app-unit-labels-input',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UiFormFieldComponent,
    UiButtonComponent,
    UiBadgeComponent,
  ],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => UnitLabelsInputComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="unit-labels-input">
      <ui-form-field
        [label]="label()"
        [hint]="hint()"
        [required]="required()"
      >
        <textarea
          [formControl]="textControl"
          [rows]="rows()"
          [placeholder]="placeholder()"
          [attr.aria-label]="label()"
        ></textarea>
      </ui-form-field>

      @if (showGenerator()) {
        <details class="generator">
          <summary>Quick setup — generate A1, A2, B1, B2…</summary>
          <div class="generator-body">
            <div class="generator-grid">
              <ui-form-field
                label="Blocks"
                hint="Letters or names for each wing/floor, e.g. A, B, C"
              >
                <input
                  type="text"
                  [formControl]="blocksControl"
                  placeholder="A, B, C"
                  autocomplete="off"
                />
              </ui-form-field>
              <ui-form-field
                label="Units per block"
                hint="How many numbered units in each block"
              >
                <input
                  type="number"
                  [formControl]="unitsPerBlockControl"
                  min="1"
                  max="99"
                  placeholder="2"
                  inputmode="numeric"
                />
              </ui-form-field>
            </div>
            <div class="generator-actions">
              @if (generatedPreview().length) {
                <span class="generator-preview">
                  Preview: {{ generatedPreview().join(', ') }}
                </span>
              }
              <button
                ui-button
                variant="secondary"
                size="sm"
                type="button"
                (click)="applyGenerated()"
                [disabled]="!generatedPreview().length || disabled()"
              >
                Generate into field
              </button>
            </div>
          </div>
        </details>
      }

      @if (parsedLabels().length) {
        <div class="preview" aria-live="polite">
          <p class="preview-heading">
            {{ parsedLabels().length }} unit{{ parsedLabels().length === 1 ? '' : 's' }} ready
          </p>
          <div class="preview-chips">
            @for (label of previewSlice(); track label) {
              <ui-badge tone="neutral">{{ label }}</ui-badge>
            }
            @if (parsedLabels().length > previewLimit) {
              <ui-badge tone="neutral">+{{ parsedLabels().length - previewLimit }} more</ui-badge>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .unit-labels-input {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      textarea {
        width: 100%;
        min-height: 88px;
        resize: vertical;
        font-family: inherit;
      }
      .generator {
        border: 1px solid var(--line);
        border-radius: var(--radius);
        background: var(--surface-alt);
      }
      .generator summary {
        cursor: pointer;
        padding: 0.65rem 0.85rem;
        font-size: 0.82rem;
        font-weight: 500;
        color: var(--text);
        user-select: none;
      }
      .generator-body {
        padding: 0 0.85rem 0.85rem;
        display: flex;
        flex-direction: column;
        gap: 0.65rem;
      }
      .generator-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.65rem;
      }
      @media (max-width: 540px) {
        .generator-grid {
          grid-template-columns: 1fr;
        }
      }
      .generator-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
        align-items: center;
        justify-content: space-between;
      }
      .generator-preview {
        font-size: 0.78rem;
        color: var(--text-subtle);
        flex: 1 1 180px;
      }
      .preview {
        padding: 0.65rem 0.75rem;
        border: 1px dashed var(--line-strong);
        border-radius: var(--radius);
        background: var(--surface);
      }
      .preview-heading {
        margin: 0 0 0.45rem;
        font-size: 0.78rem;
        font-weight: 600;
        color: var(--text-subtle);
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      .preview-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
      }
    `,
  ],
})
export class UnitLabelsInputComponent implements ControlValueAccessor {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly label = input('Unit labels');
  readonly hint = input(
    'One unit per line, or separate with commas. Ranges like A1-A4 work too.',
  );
  readonly placeholder = input('A1\nA2\nB1\nB2');
  readonly rows = input(4);
  readonly required = input(false);
  readonly showGenerator = input(true);

  readonly previewLimit = 12;

  readonly textControl = this.fb.control('');
  readonly blocksControl = this.fb.control('A, B');
  readonly unitsPerBlockControl = this.fb.control(2);

  private readonly textValue = toSignal(
    this.textControl.valueChanges.pipe(startWith(this.textControl.value)),
    { initialValue: '' },
  );
  private readonly blocksValue = toSignal(
    this.blocksControl.valueChanges.pipe(startWith(this.blocksControl.value)),
    { initialValue: 'A, B' },
  );
  private readonly unitsPerBlockValue = toSignal(
    this.unitsPerBlockControl.valueChanges.pipe(startWith(this.unitsPerBlockControl.value)),
    { initialValue: 2 },
  );

  readonly parsedLabels = computed(() => parseUnitLabels(this.textValue()));
  readonly previewSlice = computed(() =>
    this.parsedLabels().slice(0, this.previewLimit),
  );

  readonly generatedPreview = computed(() => {
    const blocks = parseBlockLetters(this.blocksValue());
    const count = this.unitsPerBlockValue();
    if (!blocks.length || count < 1) return [];
    return generateBlockUnitLabels(blocks, count);
  });

  readonly disabled = signal(false);

  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};

  constructor() {
    this.textControl.valueChanges.subscribe((value) => {
      this.onChange(value);
    });
    this.textControl.statusChanges.subscribe(() => {
      if (this.textControl.touched) this.onTouched();
    });
  }

  writeValue(value: string | null): void {
    this.textControl.setValue(value ?? '', { emitEvent: false });
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
    if (isDisabled) {
      this.textControl.disable({ emitEvent: false });
      this.blocksControl.disable({ emitEvent: false });
      this.unitsPerBlockControl.disable({ emitEvent: false });
    } else {
      this.textControl.enable({ emitEvent: false });
      this.blocksControl.enable({ emitEvent: false });
      this.unitsPerBlockControl.enable({ emitEvent: false });
    }
  }

  applyGenerated(): void {
    const labels = this.generatedPreview();
    if (!labels.length || this.disabled()) return;
    const merged = parseUnitLabels([this.textControl.value, labels.join('\n')].join('\n'));
    this.textControl.setValue(merged.join('\n'));
    this.textControl.markAsDirty();
    this.textControl.markAsTouched();
  }

  /** Exposed for parent forms that need the parsed list on submit. */
  labels(): string[] {
    return this.parsedLabels();
  }
}
