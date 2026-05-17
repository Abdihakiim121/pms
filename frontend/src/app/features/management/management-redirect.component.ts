import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/**
 * Lands on the first Management child the user may open.
 *
 * Order: Users when `users:read` · else catalogue-first when only `roles:manage`
 * (`/management/tenant-document-types`, with Roles still in nav) · else dashboard.
 */
@Component({
  selector: 'app-management-redirect',
  standalone: true,
  template: '',
})
export class ManagementRedirectComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    if (this.auth.canAccess(['users:read'])) {
      void this.router.navigate(['/management/users']);
    } else if (this.auth.canAccess(['roles:manage'])) {
      void this.router.navigate(['/management/tenant-document-types']);
    } else {
      void this.router.navigate(['/dashboard']);
    }
  }
}
