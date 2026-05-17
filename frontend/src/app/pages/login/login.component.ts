import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  LucideAngularModule,
  AlertCircle,
  Eye,
  EyeOff,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../ui/spinner/ui-spinner.component';
import { UiProgressBarComponent } from '../../ui/progress-bar/ui-progress-bar.component';
import { UiToastHostComponent } from '../../ui/toast/ui-toast-host.component';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
    UiProgressBarComponent,
    UiToastHostComponent,
  ],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly iconAlert = AlertCircle;
  readonly iconEye = Eye;
  readonly iconEyeOff = EyeOff;

  readonly error = signal<string | null>(null);
  readonly loading = signal(false);
  readonly showPw = signal(false);

  readonly form = this.fb.group({
    email: this.fb.control('', [Validators.required, Validators.email]),
    password: this.fb.control('', [
      Validators.required,
      Validators.minLength(8),
    ]),
  });

  readonly emailError = computed(() => this.fieldError('email'));
  readonly passwordError = computed(() => this.fieldError('password'));

  private fieldError(name: 'email' | 'password'): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'This field is required.';
    if (c.errors?.['email']) return 'Enter a valid email address.';
    if (c.errors?.['minlength']) return 'Must be at least 8 characters.';
    return 'Invalid value.';
  }

  toggleShowPw(): void {
    this.showPw.update((v) => !v);
  }

  async submit(): Promise<void> {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();
    try {
      await this.auth.login(email, password);
      const tree = this.router.parseUrl(this.router.url);
      const next = tree.queryParams['returnUrl'];
      await this.router.navigateByUrl(
        typeof next === 'string' && next.startsWith('/') ? next : '/dashboard',
      );
    } catch (e: unknown) {
      const msg =
        e instanceof HttpErrorResponse
          ? (typeof e.error?.message === 'string'
              ? e.error.message
              : 'Sign-in failed')
          : 'Sign-in failed';
      this.error.set(msg);
    } finally {
      this.loading.set(false);
    }
  }
}
