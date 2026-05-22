import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { BarChart2, LucideAngularModule, RotateCw } from 'lucide-angular';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiCardComponent } from '../../ui/card/ui-card.component';
import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { PropertiesApiService } from '../properties/properties-api.service';
import { TenantsApiService } from '../tenants/tenants-api.service';
import { LeasesApiService } from '../leases/leases-api.service';
import { PaymentsApiService } from '../payments/payments-api.service';
import { UnitsApiService } from '../units/units-api.service';

@Component({
  selector: 'app-reports-page',
  standalone: true,
  imports: [
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
  ],
  templateUrl: './reports-page.component.html',
  styleUrl: './reports-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportsPageComponent implements OnInit {
  private readonly propertiesApi = inject(PropertiesApiService);
  private readonly tenantsApi = inject(TenantsApiService);
  private readonly leasesApi = inject(LeasesApiService);
  private readonly paymentsApi = inject(PaymentsApiService);
  private readonly unitsApi = inject(UnitsApiService);
  readonly auth = inject(AuthService);

  readonly iconChart = BarChart2;
  readonly iconReload = RotateCw;

  readonly loading = signal(true);
  readonly totalProperties = signal<number | null>(null);
  readonly totalUnits = signal<number | null>(null);
  readonly activeLeases = signal<number | null>(null);
  readonly expiredLeases = signal<number | null>(null);
  readonly totalTenants = signal<number | null>(null);
  readonly overdueCount = signal<number | null>(null);
  readonly collectedThisMonth = signal<number | null>(null);

  readonly currentMonth = new Date().toISOString().slice(0, 7);
  readonly currentMonthLabel = new Date().toLocaleString(undefined, { month: 'long', year: 'numeric' });

  ngOnInit(): void {
    this.loadStats();
  }

  loadStats(): void {
    this.loading.set(true);
    forkJoin({
      properties: this.propertiesApi.list(1, 1),
      units: this.unitsApi.list(1, 1),
      activeLeases: this.leasesApi.list(1, 1, undefined, 'ACTIVE'),
      expiredLeases: this.leasesApi.list(1, 1, undefined, 'EXPIRED'),
      tenants: this.tenantsApi.list(1, 1),
      overdue: this.paymentsApi.listOverdue(),
      paidThisMonth: this.paymentsApi.listSchedules({ page: 1, limit: 100, status: 'PAID', month: this.currentMonth }),
    }).subscribe({
      next: ({ properties, units, activeLeases, expiredLeases, tenants, overdue, paidThisMonth }) => {
        this.totalProperties.set(properties.total);
        this.totalUnits.set(units.total);
        this.activeLeases.set(activeLeases.total);
        this.expiredLeases.set(expiredLeases.total);
        this.totalTenants.set(tenants.total);
        this.overdueCount.set(overdue.length);
        const collected = paidThisMonth.data.reduce(
          (sum, s) => sum + Number(s.amountPaid), 0,
        );
        this.collectedThisMonth.set(collected);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  fmt(v: number | null): string {
    if (v === null) return '—';
    return new Intl.NumberFormat(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);
  }

  fmtMoney(v: number | null): string {
    if (v === null) return '—';
    return new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
  }
}
