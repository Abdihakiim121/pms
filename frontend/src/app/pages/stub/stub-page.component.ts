import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs/operators';
import { Hammer } from 'lucide-angular';

import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { UiEmptyComponent } from '../../ui/empty/ui-empty.component';

@Component({
  selector: 'app-stub-page',
  standalone: true,
  imports: [UiPageHeaderComponent, UiEmptyComponent],
  templateUrl: './stub-page.component.html',
  styleUrl: './stub-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StubPageComponent {
  private readonly route = inject(ActivatedRoute);

  readonly hammerIcon = Hammer;

  readonly title = toSignal(
    this.route.data.pipe(map((d) => String(d['title'] ?? 'Page'))),
    { initialValue: 'Page' },
  );
}
