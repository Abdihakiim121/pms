import { Injectable, signal } from '@angular/core';

export type UiToastTone = 'success' | 'error' | 'info' | 'warning';

export interface UiToast {
  id: number;
  tone: UiToastTone;
  title: string;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class UiToastService {
  readonly toasts = signal<UiToast[]>([]);
  private seq = 0;

  show(toast: Omit<UiToast, 'id'>, durationMs = 4000): void {
    const id = ++this.seq;
    this.toasts.update((list) => [...list, { ...toast, id }]);
    if (durationMs > 0) {
      setTimeout(() => this.dismiss(id), durationMs);
    }
  }

  success(title: string, message?: string): void {
    this.show({ tone: 'success', title, message });
  }
  error(title: string, message?: string): void {
    this.show({ tone: 'error', title, message }, 6000);
  }
  info(title: string, message?: string): void {
    this.show({ tone: 'info', title, message });
  }
  warning(title: string, message?: string): void {
    this.show({ tone: 'warning', title, message });
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
