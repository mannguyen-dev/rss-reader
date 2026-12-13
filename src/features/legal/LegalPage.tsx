import { t, lang } from '../../core/i18n';
import { formatDate } from '../../core/i18n/format';
import { CONTACT_EMAIL, ISSUES_URL } from '../../core/config';
import { DOCS, UPDATED, type Block } from './content';

function BlockView({ block }: { block: Block }) {
  if ('p' in block) return <p>{block.p}</p>;
  return (
    <ul>
      {block.list.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

/** Trang Chính sách quyền riêng tư / Điều khoản sử dụng: đọc được không cần tài khoản, cả khi offline. */
export function LegalPage({ doc }: { doc: 'privacy' | 'terms' }) {
  const d = DOCS[doc][lang.value];
  return (
    <article class="legal">
      <nav class="chips legal-tabs" aria-label={t('legal.nav')}>
        <a class="chip" href="/privacy" aria-current={doc === 'privacy' ? 'page' : undefined}>
          {DOCS.privacy[lang.value].title}
        </a>
        <a class="chip" href="/terms" aria-current={doc === 'terms' ? 'page' : undefined}>
          {DOCS.terms[lang.value].title}
        </a>
      </nav>
      <h1>{d.title}</h1>
      <p class="legal-updated">{t('legal.updated', { date: formatDate(Date.parse(UPDATED)) })}</p>
      <p class="legal-intro">{d.intro}</p>
      {d.sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          {s.blocks.map((b, i) => (
            <BlockView key={i} block={b} />
          ))}
        </section>
      ))}
      <section>
        <h2>{t('legal.contact')}</h2>
        <p>
          {CONTACT_EMAIL ? (
            <>
              {t('legal.contactEmail')} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
            </>
          ) : (
            <>
              {t('legal.contactIssues')}{' '}
              <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            </>
          )}
        </p>
      </section>
    </article>
  );
}

export const PrivacyPage = () => <LegalPage doc="privacy" />;
export const TermsPage = () => <LegalPage doc="terms" />;

/** Hai liên kết nhỏ, dùng ở Cài đặt, màn chào mừng và màn đăng nhập. */
export function LegalLinks() {
  return (
    <span class="legal-links">
      <a href="/privacy">{t('legal.privacy')}</a>
      <span aria-hidden="true"> · </span>
      <a href="/terms">{t('legal.terms')}</a>
    </span>
  );
}
