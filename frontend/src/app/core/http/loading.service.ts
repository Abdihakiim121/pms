import { Injectable, computed, signal } from '@angular/core';

/**
 * Tracks in-flight HTTP requests for the global progress bar.
 *
 * The interceptor increments on every request start and decrements on
 * completion, so `isLoading()` is `true` while any tracked request is open.
 */
@Injectable({ providedIn: 'root' })
export class LoadingService {
  private readonly count = signal(0);
  readonly isLoading = computed(() => this.count() > 0);

  start(): void {
    this.count.update((n) => n + 1);
  }

  stop(): void {
    this.count.update((n) => Math.max(0, n - 1));
  }
}
