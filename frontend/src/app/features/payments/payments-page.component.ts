import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  AlertTriangle,
  Download,
  LucideAngularModule,
  RotateCw,
  Wallet,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiCardComponent } from '../../ui/card/ui-card.component';
import { UiEmptyComponent } from '../../ui/empty/ui-empty.component';
import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { UiPaginationComponent } from '../../ui/pagination/ui-pagination.component';
import { UiSkeletonComponent } from '../../ui/skeleton/ui-skeleton.component';
import { UiToolbarComponent } from '../../ui/toolbar/ui-toolbar.component';
import { UiDialogService } from '../../ui/dialog/ui-dialog.service';
import { UiToastService } from '../../ui/toast/ui-toast.service';
import { BranchesApiService, type BranchDto } from '../branches/branches-api.service';
import {
  PaymentsApiService,
  type PaymentDto,
  type PaymentScheduleDto,
  type PaymentScheduleStatus,
} from './payments-api.service';
import {
  RecordPaymentDialogComponent,
} from './record-payment-dialog.component';

type TabKey = 'all' | 'overdue';

const STATUS_OPTIONS: readonly { value: PaymentScheduleStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PARTIAL', label: 'Partial' },
  { value: 'PAID', label: 'Paid' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'WAIVED', label: 'Waived' },
];

@Component({
  selector: 'app-payments-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
    UiEmptyComponent,
    UiPaginationComponent,
    UiSkeletonComponent,
    UiToolbarComponent,
  ],
  templateUrl: './payments-page.component.html',
  styleUrl: './payments-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsPageComponent implements OnInit {
  private readonly api = inject(PaymentsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly auth = inject(AuthService);

  readonly iconReload = RotateCw;
  readonly iconWallet = Wallet;
  readonly iconDownload = Download;
  readonly iconAlert = AlertTriangle;

  readonly statusOptions = STATUS_OPTIONS;
  readonly activeTab = signal<TabKey>('all');

  readonly rows = signal<PaymentScheduleDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(20);
  readonly loading = signal(false);
  readonly downloading = signal<number | null>(null);

  readonly branches = signal<BranchDto[]>([]);

  readonly branchFilter = this.fb.control<number | 'all'>('all');
  readonly statusFilter = this.fb.control<PaymentScheduleStatus | 'all'>('all');
  readonly monthFilter = this.fb.control('');

  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());
  readonly canWrite = computed(() => this.auth.canAccess(['payments:write']));

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (b) => this.branches.set(b) });
    }
    this.load();
  }

  setTab(tab: TabKey): void {
    this.activeTab.set(tab);
    this.load(true);
  }

  load(resetPage = false): void {
    if (resetPage) this.pageIndex.set(1);
    this.loading.set(true);

    if (this.activeTab() === 'overdue') {
      const branchId = this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;
      this.api.listOverdue(branchId).subscribe({
        next: (items) => {
          this.rows.set(items);
          this.total.set(items.length);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    } else {
      const branchId = this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;
      const status = this.statusFilter.value === 'all' ? undefined : this.statusFilter.value;
      const month = this.monthFilter.value.trim() || undefined;
      this.api.listSchedules({
        page: this.pageIndex(),
        limit: this.pageSize(),
        branchId,
        status,
        month,
      }).subscribe({
        next: (res) => {
          this.rows.set(res.data);
          this.total.set(res.total);
          this.pageIndex.set(res.page);
          this.pageSize.set(res.limit);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    }
  }

  onPageChange(page: number): void {
    this.pageIndex.set(page);
    this.load();
  }

  onFilterChange(): void {
    this.load(true);
  }

  onBranchFilterChange(value: string): void {
    if (value === 'all') this.branchFilter.setValue('all');
    else this.branchFilter.setValue(Number(value));
    this.load(true);
  }

  openRecordPayment(schedule: PaymentScheduleDto): void {
    const ref = this.dialog.open<RecordPaymentDialogComponent, PaymentDto>(
      RecordPaymentDialogComponent,
      { data: { schedule }, width: '480px' },
    );
    ref.afterClosed$.subscribe((payment) => {
      if (payment) {
        this.toast.success('Payment recorded', `Receipt #${payment.receiptNumber}`);
        this.load();
      }
    });
  }

  downloadReceipt(payment: PaymentScheduleDto): void {
    const firstPaymentId = (payment as any).payments?.[0]?.id ?? payment.id;
    this.downloading.set(payment.id);
    this.api.downloadReceipt(firstPaymentId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt-${firstPaymentId}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        this.downloading.set(null);
      },
      error: () => {
        this.toast.error('Download failed', 'Could not retrieve the receipt PDF.');
        this.downloading.set(null);
      },
    });
  }

  balance(s: PaymentScheduleDto): number {
    return Number(s.amountDue) - Number(s.amountPaid);
  }

  statusTone(s: PaymentScheduleStatus): 'success' | 'warning' | 'danger' | 'neutral' | 'info' {
    switch (s) {
      case 'PAID': return 'success';
      case 'OVERDUE': return 'danger';
      case 'PARTIAL': return 'warning';
      case 'WAIVED': return 'neutral';
      default: return 'info';
    }
  }

  statusLabel(s: PaymentScheduleStatus): string {
    return STATUS_OPTIONS.find((x) => x.value === s)?.label ?? s;
  }

  tenantName(s: PaymentScheduleDto): string {
    return s.tenant?.fullName ?? s.lease?.tenant?.fullName ?? '—';
  }

  unitLabel(s: PaymentScheduleDto): string {
    const u = s.lease?.unit;
    if (!u) return s.unitNumber ?? '—';
    return s.propertyName ? `${s.propertyName} · ${u.unitNumber}` : u.unitNumber;
  }

  fmt(v: string | number): string {
    const n = Number(v);
    if (!Number.isFinite(n)) return String(v);
    return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  }

  canRecordPayment(s: PaymentScheduleDto): boolean {
    return this.canWrite() && (s.status === 'PENDING' || s.status === 'PARTIAL' || s.status === 'OVERDUE');
  }

  canDownload(s: PaymentScheduleDto): boolean {
    return s.status === 'PAID' || s.status === 'PARTIAL';
  }
}
