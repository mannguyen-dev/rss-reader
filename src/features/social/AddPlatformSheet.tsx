import { useState } from 'preact/hooks';
import { useLocation } from 'preact-iso';
import { t, type MessageKey } from '../../core/i18n';
import type { Platform } from '../../core/db/schema';
import type { AddResult } from '../../core/feed/service';
import { ADD_PLATFORMS, HN_SECTIONS, buildPlatformUrl, type HnSection, type RedditSort } from '../../core/feed/social';
import { Segmented } from '../../core/ui/parts';
import { Sheet } from '../../core/ui/Sheet';
import { showToast } from '../../core/ui/toast';
import { FeedsPage } from '../feeds/FeedsPage';
import { addResultError } from '../feeds/parts';
import { addChosen, addFromInput } from '../feeds/store';
import { PLATFORM_ICONS } from './icons';
import { PLATFORM_NAMES } from './parts';

/** Tiền tố hiện trước ô nhập, và chữ trên ô của từng nền tảng. */
const PREFIX: Partial<Record<Platform, string>> = { reddit: 'r/', mastodon: '@', bluesky: '@', medium: '@' };
const SAMPLE: Record<Platform, string> = {
  reddit: 'webdev', youtube: 'youtube.com/@kenh', mastodon: 'ten@mastodon.social', bluesky: 'ten.bsky.social',
  medium: 'ten', substack: 'tenbantin', wordpress: 'blog.example.com', blogger: 'tenblog', tumblr: 'tenblog',
  github: 'preactjs/preact', hackernews: '', dev: '@ten, #webdev'
};
const REDDIT_SORTS: readonly RedditSort[] = ['hot', 'new', 'top'];

function AddPlatformSheet() {
  const { route } = useLocation();
  const [platform, setPlatform] = useState<Platform>('reddit');
  const [value, setValue] = useState('');
  const [sort, setSort] = useState<RedditSort>('hot');
  const [section, setSection] = useState<HnSection>('front');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const built = buildPlatformUrl(platform, value, { redditSort: sort, hnSection: section });
  const invalid = !built && !!value.trim();

  const pick = (p: Platform) => {
    setPlatform(p);
    setValue('');
    setError(undefined);
  };

  const finish = (r: AddResult) => {
    if (r.type === 'added') {
      showToast(t('add.added', { title: r.feed.title, n: r.newArticles }));
      route('/feeds');
    } else if (r.type === 'exists') {
      showToast(t('add.exists', { title: r.feed.title }));
      route(`/feeds/${r.feed.id}`);
    } else if (r.type === 'choose') {
      // Trang kênh có nhiều feed: lấy feed đầu tiên (kênh YouTube chỉ có một).
      void addChosen(r.candidates[0]!.url).then(finish);
    } else {
      setError(addResultError(r));
    }
  };

  const submit = async (e?: Event) => {
    e?.preventDefault();
    if (!built || busy) return;
    setBusy(true);
    setError(undefined);
    try {
      finish(built.discover ? await addFromInput(built.url) : await addChosen(built.url));
    } finally {
      setBusy(false);
    }
  };

  const hn = platform === 'hackernews';
  return (
    <Sheet title={t('social.addTitle')} onClose={() => route('/feeds/add')}>
      <form class="stack-m" onSubmit={submit}>
        <div class="stack-s">
          <span class="label" id="platform-label">
            {t('social.pickPlatform')}
          </span>
          <div class="platform-grid" role="group" aria-labelledby="platform-label">
            {ADD_PLATFORMS.map((p) => (
              <button key={p} type="button" class="platform-btn" aria-pressed={platform === p} onClick={() => pick(p)}>
                <span class={`platform-mark p-${p}`} aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d={PLATFORM_ICONS[p]} />
                  </svg>
                </span>
                <span class="platform-name">{PLATFORM_NAMES[p]}</span>
                <span class="platform-kind">{t(`social.kind.${p}` as MessageKey)}</span>
              </button>
            ))}
          </div>
          <span class="field-ok">{t('social.allPublic')}</span>
        </div>

        {hn ? (
          <div class="stack-s">
            <span class="label">{t('social.field.hackernews')}</span>
            <Segmented
              label={t('social.field.hackernews')}
              value={section}
              options={HN_SECTIONS.map((s) => [s, t(`social.hn.${s}` as MessageKey)] as [HnSection, string])}
              onChange={setSection}
            />
          </div>
        ) : (
          <div class="stack-s">
            <label for="handle" class="label">
              {t(`social.field.${platform}` as MessageKey)}
            </label>
            <div class={`prefix-input${invalid ? ' is-invalid' : ''}`}>
              {PREFIX[platform] && <span aria-hidden="true">{PREFIX[platform]}</span>}
              <input
                id="handle"
                type="text"
                autoCapitalize="off"
                autoComplete="off"
                spellcheck={false}
                maxLength={200}
                placeholder={SAMPLE[platform]}
                value={value}
                aria-invalid={invalid}
                aria-describedby="handle-hint"
                onInput={(e) => {
                  setValue(e.currentTarget.value);
                  setError(undefined);
                }}
              />
            </div>
            <span id="handle-hint" class={invalid || error ? 'field-error' : 'field-hint'} role={error ? 'alert' : undefined}>
              {error ?? (invalid ? t('social.invalid') : t(`social.hint.${platform}` as MessageKey))}
            </span>
          </div>
        )}

        {platform === 'reddit' && (
          <div class="stack-s">
            <span class="label">{t('social.sort')}</span>
            <Segmented label={t('social.sort')} value={sort} options={REDDIT_SORTS.map((s) => [s, t(`social.reddit.${s}` as MessageKey)] as [RedditSort, string])} onChange={setSort} />
          </div>
        )}

        <div class="url-preview" aria-live="polite">
          <span>{built?.discover ? t('social.urlPage') : t('social.urlWill')}</span>
          <code>{built?.url ?? '—'}</code>
        </div>

        <button type="submit" class="btn btn-primary btn-block" disabled={!built || busy} aria-busy={busy}>
          {busy ? t('add.searching') : t('social.addThis')}
        </button>
      </form>
    </Sheet>
  );
}

/** /feeds/add/platform: thêm nguồn theo nền tảng, nằm trên danh sách nguồn. */
export function AddPlatformPage() {
  return (
    <>
      <FeedsPage />
      <AddPlatformSheet />
    </>
  );
}
