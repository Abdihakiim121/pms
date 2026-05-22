import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Bell, LucideAngularModule, RotateCw } from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiCardComponent } from '../../ui/card/ui-card.component';
import { UiEmptyComponent } from '../../ui/empty/ui-empty.component';
import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { UiSkeletonComponent } from '../../ui/skeleton/ui-skeleton.component';
import { UiToolbarComponent } from '../../ui/toolbar/ui-toolbar.component';
import { BranchesApiService, type BranchDto } from '../branches/branches-api.service';
import {
  NotificationsApiService,
  type NotificationDeliveryStatus,
  type NotificationLogDto,
  type NotificationType,
} from './notifications-api.service';

@Component({
  selector: 'app-notifications-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
    UiEmptyComponent,
    UiSkeletonComponent,
    UiToolbarComponent,
  ],
  templateUrl: './notifications-page.component.html',
  styleUrl: './notifications-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPageComponent implements OnInit {
  private readonly api = inject(NotificationsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly auth = inject(AuthService);

  readonly iconBell = Bell;
  readonly iconReload = RotateCw;

  readonly allRows = signal<NotificationLogDto[]>([]);
  readonly loading = signal(false);
  readonly branches = signal<BranchDto[]>([]);

  readonly branchFilter = this.fb.control<number | 'all'>('all');
  readonly typeFilter = this.fb.control<NotificationType | 'all'>('all');
  readonly statusFilter = this.fb.control<NotificationDeliveryStatus | 'all'>('all');

  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly rows = computed(() => {
    let items = this.allRows();
    const t = this.typeFilter.value;
    const s = this.statusFilter.value;
    if (t !== 'all') items = items.filter((i) => i.type === t);
    if (s !== 'all') items = items.filter((i) => i.status === s);
    return items;
  });

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (b) => this.branches.set(b) });
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    const branchId = this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;
    this.api.logs(branchId).subscribe({
      next: (items) => {
        this.allRows.set(items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onBranchFilterChange(value: string): void {
    if (value === 'all') this.branchFilter.setValue('all');
    else this.branchFilter.setValue(Number(value));
    this.load();
  }

  typeTone(t: NotificationType): 'brand' | 'info' {
    return t === 'EMAIL' ? 'brand' : 'info';
  }

  statusTone(s: NotificationDeliveryStatus): 'success' | 'danger' | 'neutral' {
    switch (s) {
      case 'SUCCESS': return 'success';
      case 'FAILED': return 'danger';
      default: return 'neutral';
    }
  }

  preview(message: string): string {
    return message.length > 80 ? message.slice(0, 80) + '…' : message;
  }

  formatDate(d: string): string {
    if (!d) return '—';
    return new Date(d).toLocaleString(undefined, {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  }
}
