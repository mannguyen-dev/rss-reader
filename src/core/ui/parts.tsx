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

/** Nhóm nút chọn một (radio) dạng thanh phân đoạn. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} class="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="radio" aria-checked={value === id} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** Hàng công tắc bật/tắt (role=switch) có nhãn và dòng giải thích. */
export function Switch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} class="switch-row" onClick={() => onChange(!on)}>
      <span class="choice-text">
        <span class="choice-title">{label}</span>
        <span class="choice-meta">{hint}</span>
      </span>
      <span class="switch" aria-hidden="true">
        <span />
      </span>
    </button>
  );
}
