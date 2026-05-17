import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';
import { UiToastService } from '../../ui/toast/ui-toast.service';
import { UiDialogService } from '../../ui/dialog/ui-dialog.service';
import { openUiConfirm } from '../../ui/dialog/ui-confirm.component';
import { LucideAngularModule, Upload, FileText, Trash2 } from 'lucide-angular';

import {
  TenantsApiService,
  type TenantStoredDocumentDto,
  type TenantDocumentTypeDto,
  tenantDocumentPublicUrl,
} from './tenants-api.service';

@Component({
  selector: 'app-tenant-documents-panel',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LucideAngularModule,
    UiButtonComponent,
    UiFormFieldComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="docs" aria-label="Tenant documents">
      <h4 class="docs-heading">Documents</h4>
      <p class="docs-lead">
        Each button uploads <strong>one file</strong> for that document type
        (types are defined in the database). Files follow paths from
        <strong>system_settings</strong> (subdirectory + public URL prefix) and
        are served under your API&apos;s static <code>/uploads</code> route.
      </p>

      @if (canManageDocuments()) {
        <ui-form-field
          class="col-2 doc-notes-field"
          label="Notes for the next upload (optional)"
          hint="Stored with the file record (e.g. reference number)."
        >
          <input
            type="text"
            [formControl]="uploadNotes"
            placeholder="e.g. Passport no. A1234567"
            autocomplete="off"
          />
        </ui-form-field>
      }

      <input
        #docFileInput
        type="file"
        class="doc-file-input"
        accept=".pdf,.png,.jpg,.jpeg,.webp,image/*,application/pdf"
        (change)="onDocumentFileSelected(docFileInput)"
      />

      <div class="type-buttons" role="group" aria-label="Add document by type">
        @for (dt of documentTypes(); track dt.id) {
          <button
            ui-button
            variant="secondary"
            size="sm"
            type="button"
            (click)="pickDocumentType(dt.id, docFileInput)"
            [disabled]="
              !canManageDocuments() || parentBusy() || uploading()
            "
          >
            <lucide-icon icon-left [name]="iconUpload" size="14" />
            Add {{ dt.name }}
          </button>
        } @empty {
          <p class="doc-empty">No document types configured in the database.</p>
        }
      </div>

      @if (!canManageDocuments()) {
        <p class="doc-readonly-hint">
          You can view and download files here. Uploading or removing documents
          requires tenant edit access (your role may be view-only).
        </p>
      }

      <ul class="doc-list">
        @for (d of documents(); track d.id) {
          <li class="doc-row">
            <span class="doc-icon" aria-hidden="true">
              <lucide-icon [name]="iconFile" size="16" />
            </span>
            <div class="doc-meta">
              <a
                class="doc-link"
                [href]="documentHref(d.storedRelativePath)"
                target="_blank"
                rel="noopener noreferrer"
              >
                {{ d.originalFileName }}
              </a>
              <span class="doc-sub">
                {{ d.documentType?.name ?? 'Document' }}
                @if (d.notes) {
                  · {{ d.notes }}
                }
                · {{ formatDocWhen(d.createdAt) }}
              </span>
            </div>
            @if (canManageDocuments()) {
              <button
                ui-button
                variant="ghost"
                size="sm"
                type="button"
                class="doc-delete"
                (click)="removeDocument(d)"
                [disabled]="uploading()"
                aria-label="Remove document"
              >
                <lucide-icon [name]="iconTrash" size="14" />
              </button>
            }
          </li>
        } @empty {
          <li class="doc-empty">No files uploaded for this tenant yet.</li>
        }
      </ul>
    </section>
  `,
  styles: [
    `
      .docs {
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid var(--line);
      }
      .docs-heading {
        margin: 0 0 0.35rem;
        font-size: 0.95rem;
        font-weight: 600;
        color: var(--text);
      }
      .docs-lead {
        margin: 0 0 0.85rem;
        font-size: 0.8rem;
        color: var(--text-muted);
        line-height: 1.45;
      }
      .docs-lead code {
        font-size: 0.72rem;
      }
      .doc-notes-field {
        margin-bottom: 0.65rem;
      }
      .type-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
        margin-bottom: 0.85rem;
      }
      .doc-file-input {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      .doc-list {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .doc-row {
        display: flex;
        align-items: flex-start;
        gap: 0.5rem;
        padding: 0.45rem 0;
        border-bottom: 1px solid var(--line);
      }
      .doc-row:last-child {
        border-bottom: none;
      }
      .doc-icon {
        color: var(--text-subtle);
        margin-top: 2px;
      }
      .doc-meta {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1;
      }
      .doc-link {
        font-size: 0.88rem;
        font-weight: 500;
        color: var(--brand-600);
        text-decoration: none;
        word-break: break-all;
      }
      .doc-link:hover {
        text-decoration: underline;
      }
      .doc-sub {
        font-size: 0.72rem;
        color: var(--text-subtle);
      }
      .doc-empty {
        font-size: 0.85rem;
        color: var(--text-muted);
        padding: 0.35rem 0;
      }
      .doc-readonly-hint {
        margin: 0 0 0.75rem;
        font-size: 0.78rem;
        color: var(--text-muted);
        line-height: 1.45;
      }
      .doc-delete {
        color: #b91c1c;
        flex-shrink: 0;
      }
    `,
  ],
})
export class TenantDocumentsPanelComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TenantsApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(UiToastService);
  private readonly dialog = inject(UiDialogService);

  /** Tenant whose documents are shown. */
  readonly tenantId = input.required<number>();
  /** When true, disables uploads (e.g. parent form is saving). */
  readonly parentBusy = input(false);

  readonly iconUpload = Upload;
  readonly iconFile = FileText;
  readonly iconTrash = Trash2;

  readonly uploading = signal(false);
  readonly documentTypes = signal<TenantDocumentTypeDto[]>([]);
  readonly documents = signal<TenantStoredDocumentDto[]>([]);
  readonly pendingDocumentTypeId = signal<number | null>(null);

  readonly uploadNotes = this.fb.control('');

  readonly canManageDocuments = computed(() =>
    this.auth.canAccess(['tenants:write']),
  );

  ngOnInit(): void {
    this.api.listDocumentTypes().subscribe({
      next: (types) => this.documentTypes.set(types),
    });
    this.refreshDocuments();
  }

  refreshDocuments(): void {
    const id = this.tenantId();
    this.api.listTenantDocuments(id).subscribe({
      next: (rows) => this.documents.set(rows),
    });
  }

  pickDocumentType(typeId: number, fileInput: HTMLInputElement): void {
    this.pendingDocumentTypeId.set(typeId);
    fileInput.click();
  }

  documentHref(relativePath: string): string {
    return tenantDocumentPublicUrl(relativePath);
  }

  formatDocWhen(iso: string): string {
    try {
      return new Date(iso).toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  }

  onDocumentFileSelected(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    const typeId = this.pendingDocumentTypeId();
    this.pendingDocumentTypeId.set(null);
    const tenantId = this.tenantId();
    if (!file || typeId == null) return;
    if (!this.canManageDocuments()) return;
    if (file.size > 10 * 1024 * 1024) {
      this.toast.warning('File too large', 'Maximum size is 10 MB.');
      return;
    }
    this.uploading.set(true);
    const notes = this.uploadNotes.value?.trim() || undefined;
    this.api.uploadTenantDocument(tenantId, file, typeId, notes).subscribe({
      next: () => {
        this.toast.success('Document uploaded', file.name);
        this.uploadNotes.reset('', { emitEvent: false });
        this.refreshDocuments();
        this.uploading.set(false);
      },
      error: () => this.uploading.set(false),
    });
  }

  async removeDocument(doc: TenantStoredDocumentDto): Promise<void> {
    const tenantId = this.tenantId();
    const ok = await openUiConfirm(this.dialog, {
      title: 'Remove document',
      message: `Remove “${doc.originalFileName}” from this tenant? The file will be deleted from disk.`,
      confirmText: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    this.uploading.set(true);
    this.api.removeTenantDocument(tenantId, doc.id).subscribe({
      next: () => {
        this.toast.success('Document removed', doc.originalFileName);
        this.refreshDocuments();
        this.uploading.set(false);
      },
      error: () => this.uploading.set(false),
    });
  }
}
