import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  LucideAngularModule,
  Building2,
  Users,
  Wallet,
  Wrench,
  ArrowUpRight,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-angular';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../core/auth/auth.service';
import { PropertiesApiService } from '../../features/properties/properties-api.service';
import { TenantsApiService } from '../../features/tenants/tenants-api.service';
import { LeasesApiService } from '../../features/leases/leases-api.service';
import { PaymentsApiService } from '../../features/payments/payments-api.service';
import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { UiCardComponent } from '../../ui/card/ui-card.component';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    LucideAngularModule,
    UiPageHeaderComponent,
    UiCardComponent,
    UiBadgeComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly propertiesApi = inject(PropertiesApiService);
  private readonly tenantsApi = inject(TenantsApiService);
  private readonly leasesApi = inject(LeasesApiService);
  private readonly paymentsApi = inject(PaymentsApiService);

  readonly iconProperties = Building2;
  readonly iconTenants = Users;
  readonly iconLeases = Wallet;
  readonly iconOverdue = Wrench;
  readonly iconArrow = ArrowUpRight;
  readonly iconShield = ShieldCheck;
  readonly iconAlert = AlertTriangle;

  readonly firstName = computed(() => this.auth.fullName().split(' ')[0] ?? 'there');
  readonly permCount = computed(() => this.auth.permissions().length);

  readonly loading = signal(true);
  readonly totalProperties = signal<number | null>(null);
  readonly totalTenants = signal<number | null>(null);
  readonly activeLeases = signal<number | null>(null);
  readonly overdueCount = signal<number | null>(null);

  ngOnInit(): void {
    forkJoin({
      properties: this.propertiesApi.list(1, 1),
      tenants: this.tenantsApi.list(1, 1),
      leases: this.leasesApi.list(1, 1, undefined, 'ACTIVE'),
      overdue: this.paymentsApi.listOverdue(),
    }).subscribe({
      next: ({ properties, tenants, leases, overdue }) => {
        this.totalProperties.set(properties.total);
        this.totalTenants.set(tenants.total);
        this.activeLeases.set(leases.total);
        this.overdueCount.set(overdue.length);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
