import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  LucideAngularModule,
  Building2,
  Users,
  Wallet,
  Wrench,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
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
export class DashboardComponent {
  readonly auth = inject(AuthService);

  readonly iconBranches = Building2;
  readonly iconTenants = Users;
  readonly iconPayments = Wallet;
  readonly iconMaintenance = Wrench;
  readonly iconArrow = ArrowUpRight;
  readonly iconShield = ShieldCheck;

  readonly firstName = computed(() => this.auth.fullName().split(' ')[0] ?? 'there');
  readonly permCount = computed(() => this.auth.permissions().length);
}
