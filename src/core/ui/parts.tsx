import type { ComponentChildren } from 'preact';
import { Icon, type IconName } from './Icon';

export function PageHeader({ title, sub, actions }: { title: string; sub?: string; actions?: ComponentChildren }) {
  return (
    <header class="page-header">
      <div class="page-title">
        {sub && <span class="page-sub">{sub}</span>}
        <h1>{title}</h1>
      </div>
      {actions && <div class="page-actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ComponentChildren }) {
  return (
    <section class="empty">
      <span class="empty-icon">
        <Icon name={icon} size={40} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {children && <div class="empty-actions">{children}</div>}
    </section>
  );
}
