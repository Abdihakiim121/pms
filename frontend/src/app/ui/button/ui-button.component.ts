import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

export type UiButtonVariant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'success';
export type UiButtonSize = 'sm' | 'md' | 'lg' | 'icon';

@Component({
  selector: 'button[ui-button], a[ui-button]',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content select="[icon-left]" />
    <ng-content />
    <ng-content select="[icon-right]" />
  `,
  host: {
    '[attr.data-variant]': 'variant',
    '[attr.data-size]': 'size',
  },
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 0.45rem;
        font-weight: 500;
        font-size: 0.875rem;
        line-height: 1;
        border-radius: var(--radius);
        border: 1px solid transparent;
        cursor: pointer;
        text-decoration: none;
        white-space: nowrap;
        user-select: none;
        transition:
          background-color 160ms var(--ease, ease),
          border-color 160ms var(--ease, ease),
          color 160ms var(--ease, ease),
          box-shadow 160ms var(--ease, ease),
          transform 160ms var(--ease, ease);
      }
      :host:disabled,
      :host[aria-disabled='true'] {
        opacity: 0.55;
        cursor: not-allowed;
      }
      :host:active:not(:disabled) {
        transform: translateY(1px);
      }

      /* Sizes */
      :host[data-size='sm'] {
        padding: 0.35rem 0.7rem;
        font-size: 0.8rem;
      }
      :host[data-size='md'] {
        padding: 0.5rem 0.9rem;
      }
      :host[data-size='lg'] {
        padding: 0.7rem 1.1rem;
        font-size: 0.95rem;
      }
      :host[data-size='icon'] {
        padding: 0.4rem;
        width: 2.25rem;
        height: 2.25rem;
      }

      /* Variants */
      :host[data-variant='primary'] {
        background: var(--brand-500);
        color: #fff;
      }
      :host[data-variant='primary']:hover:not(:disabled) {
        background: var(--brand-600);
      }

      :host[data-variant='secondary'] {
        background: var(--surface);
        color: var(--text);
        border-color: var(--line-strong);
      }
      :host[data-variant='secondary']:hover:not(:disabled) {
        background: var(--surface-alt);
      }

      :host[data-variant='ghost'] {
        background: transparent;
        color: var(--text-muted);
      }
      :host[data-variant='ghost']:hover:not(:disabled) {
        background: var(--surface-alt);
        color: var(--text);
      }

      :host[data-variant='danger'] {
        background: #dc2626;
        color: #fff;
      }
      :host[data-variant='danger']:hover:not(:disabled) {
        background: #b91c1c;
      }

      :host[data-variant='success'] {
        background: #16a34a;
        color: #fff;
      }
      :host[data-variant='success']:hover:not(:disabled) {
        background: #15803d;
      }
    `,
  ],
})
export class UiButtonComponent {
  @Input() variant: UiButtonVariant = 'primary';
  @Input() size: UiButtonSize = 'md';
}
