import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { LucideAngularModule, Pencil, RotateCw, Tags, Trash2 } from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { openUiConfirm } from '../../ui/dialog/ui-confirm.component';
import { UiDialogComponent } from '../../ui/dialog/ui-dialog.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
  UiDialogService,
} from '../../ui/dialog/ui-dialog.service';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../ui/spinner/ui-spinner.component';
import { UiEmptyComponent } from '../../ui/empty/ui-empty.component';
import { UiToastService } from '../../ui/toast/ui-toast.service';

import type { PropertyDto } from './properties-api.service';
import {
  PropertyUnitSlotsApiService,
  type PropertyUnitSlotDto,
} from '../units/property-unit-slots-api.service';

export interface PropertyUnitLabelsDialogData {
  property: PropertyDto;
}

@Component({
  selector: 'app-property-unit-labels-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LucideAngularModule,
    UiDialogComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
    UiBadgeComponent,
    UiEmptyComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="'Unit labels · ' + data.property.name"
      [subtitle]="
        canEdit()
          ? 'Define how units are named on this property (e.g. A1, B2). Inactive labels stay in the list but are hidden when assigning new units.'
          : 'Labels defined for this property. Ask a property manager to add or change them.'
      "
      (dismiss)="close()"
    >
      <div class="toolbar">
        <button
          ui-button
          variant="secondary"
          type="button"
          (click)="load()"
          [disabled]="loading() || mutating()"
        >
          <lucide-icon icon-left [name]="iconReload" size="16" />
          Refresh
        </button>
      </div>

      @if (canEdit()) {
        <div class="add-panel">
          <form class="add-row" (ngSubmit)="submitSingleAdd()" novalidate>
            <ui-form-field label="New label" [error]="addFieldError()">
              <input
                type="text"
                [formControl]="addSingleControl"
                placeholder="e.g. C4, Penthouse"
                maxlength="50"
                autocomplete="off"
                [disabled]="mutating()"
              />
            </ui-form-field>
            <button
              ui-button
              variant="primary"
              type="submit"
              [disabled]="
                mutating() || addSingleControl.invalid || !(addSingleControl.value || '').trim()
              "
            >
              @if (mutating()) {
                <ui-spinner [size]="16" />
              }
              Add
            </button>
          </form>

          <ui-form-field
            label="Bulk add (one label per line)"
            hint="Duplicates and labels that already exist are skipped."
          >
            <textarea
              rows="4"
              [formControl]="bulkControl"
              placeholder="A1&#10;A2&#10;B1"
              [disabled]="mutating()"
            ></textarea>
          </ui-form-field>
          <div class="bulk-actions">
            <button
              ui-button
              variant="secondary"
              type="button"
              (click)="bulkAdd()"
              [disabled]="mutating() || !bulkLines().length"
            >
              Create missing labels
            </button>
          </div>
        </div>
      }

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Label</th>
              <th class="narrow">Order</th>
              <th class="narrow">Active</th>
              <th>Assignment</th>
              @if (canEdit()) {
                <th class="actions-col">Actions</th>
              }
            </tr>
          </thead>
          <tbody>
            @if (loading()) {
              <tr>
                <td [attr.colspan]="canEdit() ? 5 : 4">
                  <div class="loading-row">
                    <ui-spinner [size]="20" />
                    Loading…
                  </div>
                </td>
              </tr>
            } @else if (slots().length === 0) {
              <tr>
                <td [attr.colspan]="canEdit() ? 5 : 4">
                  <ui-empty
                    [icon]="iconTags"
                    title="No labels yet"
                    [description]="
                      canEdit()
                        ? 'Add a label above, or use bulk add to paste a block list.'
                        : 'No labels have been configured for this property.'
                    "
                  />
                </td>
              </tr>
            } @else {
              @for (s of slots(); track s.id) {
                <tr [class.muted-row]="!s.isActive">
                  <td>
                    @if (editingId() === s.id) {
                      <div class="edit-label">
                        <input
                          type="text"
                          [value]="editDraft()"
                          (input)="onEditDraft($event)"
                          maxlength="50"
                          [disabled]="mutating()"
                        />
                        <button
                          ui-button
                          variant="primary"
                          size="sm"
                          type="button"
                          (click)="saveLabel(s)"
                          [disabled]="mutating() || !editDraft().trim()"
                        >
                          Save
                        </button>
                        <button
                          ui-button
                          variant="ghost"
                          size="sm"
                          type="button"
                          (click)="cancelEdit()"
                          [disabled]="mutating()"
                        >
                          Cancel
                        </button>
                      </div>
                    } @else {
                      <span class="label-text">{{ s.label }}</span>
                    }
                  </td>
                  <td class="narrow">
                    <input
                      class="num-input"
                      type="number"
                      [value]="s.sortOrder"
                      (change)="onSortChange(s, $event)"
                      [disabled]="mutating() || !canEdit()"
                      step="1"
                    />
                  </td>
                  <td class="narrow">
                    <input
                      type="checkbox"
                      [checked]="s.isActive"
                      (change)="onToggleActive(s, $any($event.target).checked)"
                      [disabled]="mutating() || !canEdit()"
                      [attr.aria-label]="'Active: ' + s.label"
                    />
                  </td>
                  <td>
                    @if (s.assignedToUnitId != null) {
                      <ui-badge tone="neutral">Unit #{{ s.assignedToUnitId }}</ui-badge>
                    } @else {
                      <ui-badge tone="success">Free</ui-badge>
                    }
                  </td>
                  @if (canEdit()) {
                    <td class="actions-col">
                      @if (editingId() !== s.id) {
                        <button
                          ui-button
                          variant="ghost"
                          size="sm"
                          type="button"
                          (click)="startEdit(s)"
                          [disabled]="mutating()"
                          aria-label="Rename label"
                        >
                          <lucide-icon icon-left [name]="iconPencil" size="14" />
                          Rename
                        </button>
                        <button
                          ui-button
                          variant="ghost"
                          size="sm"
                          type="button"
                          class="danger"
                          (click)="removeSlot(s)"
                          [disabled]="mutating() || s.assignedToUnitId != null"
                          [attr.title]="
                            s.assignedToUnitId != null
                              ? 'Remove or reassign the unit before deleting this label.'
                              : 'Delete this label'
                          "
                          aria-label="Delete label"
                        >
                          <lucide-icon icon-left [name]="iconTrash" size="14" />
                          Delete
                        </button>
                      }
                    </td>
                  }
                </tr>
              }
            }
          </tbody>
        </table>
      </div>

      <div dialog-footer style="display:contents;">
        <button ui-button variant="secondary" type="button" (click)="close()">
          Close
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [
    `
      .toolbar {
        margin-bottom: 0.75rem;
      }
      .add-panel {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        margin-bottom: 1rem;
        padding: 0.85rem 1rem;
        background: var(--surface-alt);
        border: 1px solid var(--line);
        border-radius: var(--radius);
      }
      .add-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.75rem;
        align-items: flex-end;
      }
      .add-row ui-form-field {
        flex: 1 1 220px;
        min-width: 0;
      }
      .bulk-actions {
        display: flex;
        justify-content: flex-end;
      }
      .table-wrap {
        overflow-x: auto;
        max-height: min(52vh, 420px);
        overflow-y: auto;
        border: 1px solid var(--line);
        border-radius: var(--radius);
      }
      table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.88rem;
      }
      th,
      td {
        text-align: left;
        padding: 0.65rem 0.85rem;
        border-bottom: 1px solid var(--line);
        vertical-align: middle;
      }
      th {
        font-weight: 600;
        color: var(--text-subtle);
        background: var(--surface-alt);
        font-size: 0.72rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        position: sticky;
        top: 0;
        z-index: 1;
      }
      tbody tr:last-child td {
        border-bottom: none;
      }
      .narrow {
        width: 1%;
        white-space: nowrap;
      }
      .num-input {
        width: 4.5rem;
        padding: 0.35rem 0.45rem;
        border: 1px solid var(--line-strong);
        border-radius: var(--radius);
        background: var(--surface);
        color: var(--text);
      }
      .label-text {
        font-weight: 500;
      }
      .edit-label {
        display: flex;
        flex-wrap: wrap;
        gap: 0.4rem;
        align-items: center;
      }
      .edit-label input {
        flex: 1 1 140px;
        min-width: 0;
        padding: 0.4rem 0.5rem;
        border: 1px solid var(--line-strong);
        border-radius: var(--radius);
      }
      .actions-col {
        width: 1%;
        white-space: nowrap;
      }
      .actions-col button + button {
        margin-left: 2px;
      }
      .actions-col button.danger {
        color: #b91c1c;
      }
      .muted-row {
        opacity: 0.72;
      }
      .loading-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 1rem;
        color: var(--text-subtle);
      }
      textarea {
        width: 100%;
        min-height: 88px;
        padding: 0.5rem 0.65rem;
        border: 1px solid var(--line-strong);
        border-radius: var(--radius);
        background: var(--surface);
        color: var(--text);
        font-family: inherit;
        font-size: 0.88rem;
        resize: vertical;
      }
    `,
  ],
})
export class PropertyUnitLabelsDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly slotsApi = inject(PropertyUnitSlotsApiService);
  private readonly dialogHost = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  private readonly auth = inject(AuthService);

  readonly iconReload = RotateCw;
  readonly iconPencil = Pencil;
  readonly iconTrash = Trash2;
  readonly iconTags = Tags;

  readonly slots = signal<PropertyUnitSlotDto[]>([]);
  readonly loading = signal(true);
  readonly mutating = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly editDraft = signal('');

  readonly canEdit = computed(() => this.auth.canAccess(['units:write']));

  readonly addSingleControl = this.fb.control('', [
    Validators.required,
    Validators.minLength(1),
    Validators.maxLength(50),
  ]);

  readonly bulkControl = this.fb.control('');

  readonly bulkLines = computed(() => {
    const raw = this.bulkControl.value ?? '';
    return raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && l.length <= 50);
  });

  constructor(
    @Inject(UI_DIALOG_REF)
    private readonly dialogRef: UiDialogRef<void>,
    @Inject(UI_DIALOG_DATA) public readonly data: PropertyUnitLabelsDialogData,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  addFieldError(): string | null {
    const c = this.addSingleControl;
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Enter a label.';
    if (c.errors?.['maxlength']) return 'At most 50 characters.';
    return null;
  }

  load(onComplete?: () => void): void {
    this.loading.set(true);
    this.slotsApi.list(this.data.property.id).subscribe({
      next: (rows) => {
        this.slots.set(rows);
        this.loading.set(false);
        onComplete?.();
      },
      error: () => {
        this.slots.set([]);
        this.loading.set(false);
        onComplete?.();
      },
    });
  }

  close(): void {
    this.dialogRef.close();
  }

  submitSingleAdd(): void {
    if (!this.canEdit()) return;
    const label = this.addSingleControl.value?.trim() ?? '';
    if (!label.length) {
      this.addSingleControl.markAsTouched();
      return;
    }
    this.mutating.set(true);
    this.slotsApi.create(this.data.property.id, { label }).subscribe({
      next: () => {
        this.addSingleControl.reset('');
        this.toast.success('Label added', `"${label}" is available for units.`);
        this.load(() => this.mutating.set(false));
      },
      error: () => this.mutating.set(false),
    });
  }

  bulkAdd(): void {
    if (!this.canEdit()) return;
    const labels = this.bulkLines();
    if (!labels.length) {
      this.toast.warning('Bulk add', 'Paste at least one non-empty line.');
      return;
    }
    this.mutating.set(true);
    this.slotsApi.bulk(this.data.property.id, { labels }).subscribe({
      next: (res) => {
        this.bulkControl.setValue('');
        this.toast.success(
          'Bulk labels',
          res.created
            ? `Created ${res.created} new label(s). Duplicates were skipped.`
            : 'No new labels — they may already exist.',
        );
        this.load(() => this.mutating.set(false));
      },
      error: () => this.mutating.set(false),
    });
  }

  onSortChange(s: PropertyUnitSlotDto, ev: Event): void {
    if (!this.canEdit()) return;
    const v = Number((ev.target as HTMLInputElement).value);
    if (!Number.isFinite(v) || v === Number(s.sortOrder)) return;
    this.mutating.set(true);
    this.slotsApi.update(this.data.property.id, s.id, { sortOrder: v }).subscribe({
      next: () => {
        this.slots.update((rows) =>
          rows.map((r) => (r.id === s.id ? { ...r, sortOrder: v } : r)),
        );
        this.toast.success('Order updated', 'Display order saved.');
        this.mutating.set(false);
      },
      error: () => this.mutating.set(false),
    });
  }

  onToggleActive(s: PropertyUnitSlotDto, checked: boolean): void {
    if (!this.canEdit()) return;
    if (checked === s.isActive) return;
    this.mutating.set(true);
    this.slotsApi.update(this.data.property.id, s.id, { isActive: checked }).subscribe({
      next: () => {
        this.slots.update((rows) =>
          rows.map((r) => (r.id === s.id ? { ...r, isActive: checked } : r)),
        );
        this.mutating.set(false);
      },
      error: () => {
        this.load(() => this.mutating.set(false));
      },
    });
  }

  startEdit(s: PropertyUnitSlotDto): void {
    this.editingId.set(s.id);
    this.editDraft.set(s.label);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editDraft.set('');
  }

  onEditDraft(ev: Event): void {
    this.editDraft.set((ev.target as HTMLInputElement).value);
  }

  saveLabel(s: PropertyUnitSlotDto): void {
    const label = this.editDraft().trim().slice(0, 50);
    if (!label.length) return;
    if (label === s.label) {
      this.cancelEdit();
      return;
    }
    this.mutating.set(true);
    this.slotsApi.update(this.data.property.id, s.id, { label }).subscribe({
      next: () => {
        this.toast.success('Label updated', `"${label}"`);
        this.cancelEdit();
        this.load(() => this.mutating.set(false));
      },
      error: () => this.mutating.set(false),
    });
  }

  async removeSlot(s: PropertyUnitSlotDto): Promise<void> {
    if (s.assignedToUnitId != null) return;
    const ok = await openUiConfirm(this.dialogHost, {
      title: 'Delete label',
      message: `Remove "${s.label}" from this property? This cannot be undone.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    this.mutating.set(true);
    this.slotsApi.remove(this.data.property.id, s.id).subscribe({
      next: () => {
        this.toast.success('Label removed', s.label);
        this.load(() => this.mutating.set(false));
      },
      error: () => this.mutating.set(false),
    });
  }
}
