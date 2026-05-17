import { Injectable, Injector, Type, inject } from '@angular/core';
import { Overlay, OverlayRef, OverlayConfig } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { NavigationStart, Router } from '@angular/router';
import { Subject, filter } from 'rxjs';

export interface UiDialogRef<R = unknown> {
  close(result?: R): void;
  readonly afterClosed$: Subject<R | undefined>;
}

export interface UiDialogOpenOptions<D = unknown> {
  data?: D;
  panelClass?: string | string[];
  /** Close when the backdrop is clicked. Default true. */
  closeOnBackdropClick?: boolean;
  /** Close when ESC is pressed. Default true. */
  closeOnEscape?: boolean;
  /** Width passed to the overlay. */
  width?: string;
}

export const UI_DIALOG_DATA = Symbol('UI_DIALOG_DATA');
export const UI_DIALOG_REF = Symbol('UI_DIALOG_REF');

@Injectable({ providedIn: 'root' })
export class UiDialogService {
  private readonly overlay = inject(Overlay);
  private readonly parentInjector = inject(Injector);
  private readonly router = inject(Router);

  /**
   * Tracks every dialog currently attached to the overlay container so we
   * can dismiss them as a group on session end / navigation. Without this,
   * an open form dialog survives `router.navigate(['/login'])` and ends up
   * floating over a layout it has no relationship to.
   */
  private readonly openDialogs = new Set<UiDialogRef<unknown>>();

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationStart => e instanceof NavigationStart))
      .subscribe(() => this.closeAll());
  }

  open<C, R = unknown, D = unknown>(
    component: Type<C>,
    options: UiDialogOpenOptions<D> = {},
  ): UiDialogRef<R> {
    const config = new OverlayConfig({
      hasBackdrop: true,
      backdropClass: 'ui-dialog-backdrop',
      panelClass: options.panelClass ?? 'ui-dialog-panel',
      width: options.width,
      scrollStrategy: this.overlay.scrollStrategies.block(),
      positionStrategy: this.overlay
        .position()
        .global()
        .centerHorizontally()
        .centerVertically(),
    });

    const overlayRef: OverlayRef = this.overlay.create(config);
    const afterClosed$ = new Subject<R | undefined>();

    const dialogRef: UiDialogRef<R> = {
      afterClosed$,
      close: (result?: R) => {
        if (!overlayRef.hasAttached()) return;
        overlayRef.detach();
        overlayRef.dispose();
        this.openDialogs.delete(dialogRef as UiDialogRef<unknown>);
        afterClosed$.next(result);
        afterClosed$.complete();
      },
    };

    this.openDialogs.add(dialogRef as UiDialogRef<unknown>);

    const injector = Injector.create({
      parent: this.parentInjector,
      providers: [
        { provide: UI_DIALOG_REF, useValue: dialogRef },
        { provide: UI_DIALOG_DATA, useValue: options.data ?? null },
      ],
    });

    const portal = new ComponentPortal(component, null, injector);
    overlayRef.attach(portal);

    if (options.closeOnBackdropClick !== false) {
      overlayRef.backdropClick().subscribe(() => dialogRef.close());
    }
    if (options.closeOnEscape !== false) {
      overlayRef.keydownEvents().subscribe((e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          dialogRef.close();
        }
      });
    }

    return dialogRef;
  }

  /**
   * Force-close every open dialog. Used by the auth flow on 401 so the user
   * is never left with a stale form floating over /login.
   */
  closeAll(): void {
    if (!this.openDialogs.size) return;
    // Snapshot first — `close()` mutates the set.
    const refs = Array.from(this.openDialogs);
    this.openDialogs.clear();
    for (const ref of refs) {
      try {
        ref.close(undefined);
      } catch {
        /* swallow — overlay may already be torn down */
      }
    }
  }
}
