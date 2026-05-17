import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, startWith } from 'rxjs/operators';
import {
  LucideAngularModule,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  Moon,
  LogOut,
  ChevronRight,
  ChevronDown,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { ThemeService } from '../../core/theme/theme.service';
import { APP_NAV_MENUS, type AppNavMenu, type AppNavItem } from './nav-items';
import { UiToastHostComponent } from '../../ui/toast/ui-toast-host.component';
import { UiProgressBarComponent } from '../../ui/progress-bar/ui-progress-bar.component';

interface BreadcrumbItem {
  label: string;
  url?: string;
}

const STORAGE_OPEN_MENUS = 'pms.sidebar.openMenus';
const STORAGE_COLLAPSED = 'pms.sidebar.collapsed';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideAngularModule,
    UiToastHostComponent,
    UiProgressBarComponent,
  ],
  templateUrl: './app-shell.component.html',
  styleUrl: './app-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly menus: readonly AppNavMenu[] = APP_NAV_MENUS;

  readonly iconClose = PanelLeftClose;
  readonly iconOpen = PanelLeftOpen;
  readonly iconSun = Sun;
  readonly iconMoon = Moon;
  readonly iconLogout = LogOut;
  readonly iconChev = ChevronRight;
  readonly iconChevDown = ChevronDown;

  readonly collapsed = signal(this.readCollapsed());
  readonly menuOpen = signal(false);
  readonly mobileNavOpen = signal(false);
  readonly openMenus = signal<Set<string>>(this.readOpenMenus());

  /** Last navigated URL — used to derive which menu contains the active page. */
  readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map((e) => (e as NavigationEnd).urlAfterRedirects),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  readonly breadcrumbs = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      startWith(null),
      map(() => this.buildBreadcrumbs()),
    ),
    { initialValue: [] as BreadcrumbItem[] },
  );

  readonly initials = computed(() => {
    const name = this.auth.fullName();
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('');
  });

  readonly roleLabel = computed(() => {
    const role = this.auth.role();
    if (!role) return '';
    return role
      .split('_')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');
  });

  constructor() {
    // Auto-expand the menu containing the active route whenever it changes.
    effect(() => {
      const url = this.currentUrl();
      const menu = this.findMenuByUrl(url);
      if (menu) {
        this.openMenus.update((set) => {
          if (set.has(menu.label)) return set;
          const next = new Set(set);
          next.add(menu.label);
          this.persistOpenMenus(next);
          return next;
        });
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Menu / sidebar interactions
  // ---------------------------------------------------------------------------
  toggleCollapsed(): void {
    const next = !this.collapsed();
    this.collapsed.set(next);
    try {
      localStorage.setItem(STORAGE_COLLAPSED, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  }

  toggleTheme(): void {
    this.theme.toggle();
  }

  toggleUserMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  closeUserMenu(): void {
    this.menuOpen.set(false);
  }

  toggleMobileNav(): void {
    this.mobileNavOpen.update((v) => !v);
  }

  closeMobileNav(): void {
    this.mobileNavOpen.set(false);
  }

  toggleMenu(menu: AppNavMenu): void {
    // When rail-collapsed, clicking a menu expands the sidebar first.
    if (this.collapsed()) {
      this.collapsed.set(false);
      try {
        localStorage.setItem(STORAGE_COLLAPSED, '0');
      } catch {
        /* ignore */
      }
    }
    this.openMenus.update((set) => {
      const next = new Set(set);
      if (next.has(menu.label)) next.delete(menu.label);
      else next.add(menu.label);
      this.persistOpenMenus(next);
      return next;
    });
  }

  isMenuOpen(menu: AppNavMenu): boolean {
    return this.openMenus().has(menu.label);
  }

  isMenuActive(menu: AppNavMenu): boolean {
    return this.findMenuByUrl(this.currentUrl())?.label === menu.label;
  }

  isItemVisible(item: AppNavItem): boolean {
    if (item.perm?.length) return this.auth.canAccess(item.perm);
    if (item.permAny?.length) return this.auth.canAccessAny(item.permAny);
    return true;
  }

  isMenuVisible(menu: AppNavMenu): boolean {
    if (menu.permAny?.length && !this.auth.canAccessAny(menu.permAny)) return false;
    return menu.children.some((c) => this.isItemVisible(c));
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.menuOpen.set(false);
    this.mobileNavOpen.set(false);
  }

  logout(): void {
    this.closeUserMenu();
    void this.auth.logout();
  }

  // ---------------------------------------------------------------------------
  // Persistence helpers
  // ---------------------------------------------------------------------------
  private readCollapsed(): boolean {
    try {
      return localStorage.getItem(STORAGE_COLLAPSED) === '1';
    } catch {
      return false;
    }
  }

  private readOpenMenus(): Set<string> {
    try {
      const raw = localStorage.getItem(STORAGE_OPEN_MENUS);
      if (!raw) return new Set(['Overview']);
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed.filter((s) => typeof s === 'string'));
    } catch {
      /* ignore */
    }
    return new Set(['Overview']);
  }

  private persistOpenMenus(set: Set<string>): void {
    try {
      localStorage.setItem(STORAGE_OPEN_MENUS, JSON.stringify(Array.from(set)));
    } catch {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------------------
  // Lookups
  // ---------------------------------------------------------------------------
  private findMenuByUrl(url: string): AppNavMenu | null {
    if (!url) return null;
    const path = url.split('?')[0]!.split('#')[0]!;
    const segments = path.split('/').filter(Boolean);
    if (!segments.length) return null;

    for (const menu of this.menus) {
      for (const item of menu.children) {
        const itemSegs = item.path.split('/').filter(Boolean);
        if (itemSegs.every((s, i) => segments[i] === s)) {
          return menu;
        }
      }
    }
    return null;
  }

  private buildBreadcrumbs(): BreadcrumbItem[] {
    const crumbs: BreadcrumbItem[] = [];
    let route: ActivatedRoute | null = this.route.root;
    let url = '';

    while (route) {
      const child: ActivatedRoute | null = route.firstChild;
      if (!child) break;

      const snap = child.snapshot;
      const segments = snap?.url ?? [];
      const segment = segments.map((s) => s?.path ?? '').filter(Boolean).join('/');
      if (segment) url += `/${segment}`;

      const title = snap?.data?.['title'];
      if (typeof title === 'string' && title.length) {
        crumbs.push({ label: title, url });
      }
      route = child;
    }

    return crumbs;
  }
}
