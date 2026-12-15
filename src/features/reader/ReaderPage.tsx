import { useEffect, useRef, useState } from 'preact/hooks';
import { useLocation, useRoute } from 'preact-iso';
import { t } from '../../core/i18n';
import { formatDate } from '../../core/i18n/format';
import { prefs } from '../../core/prefs';
import { Icon } from '../../core/ui/Icon';
import { EmptyState } from '../../core/ui/parts';
import { SafeHtml } from '../../core/ui/SafeHtml';
import { showToast } from '../../core/ui/toast';
import { feedById } from '../feeds/store';
import { redditCommentsFeed, redditUser } from '../../core/feed/social';
import { RedditComments } from '../social/RedditComments';
import { FeedAvatar } from '../feeds/parts';
import { ArticleCard } from '../articles/ArticleCard';
import { currentStream, hasMore, items } from '../articles/store';
import { DisplaySheet, readerVars } from './DisplaySheet';
import { AudioView } from '../player/AudioView';
import { VideoView } from '../player/VideoView';
import { noteArticleRead } from '../install/install';
import { ensureList, fetchFullText, fullText, neighbours, nextId, openArticle, readMinutes, reading, savePosition, setRead, toggleSaved } from './store';
import { needsFullText, usableFullHtml } from '../../core/feed/fulltext';
import { hideBroken } from '../../core/ui/img';
import { MiniPlayer } from '../player/MiniPlayer';
import { scrollPage, scrollRatio, scrollStep, scrollToRatio } from '../../core/ui/scroll';
import { exitFocus, focusMode, toggleFocus } from './focus';

function listHref(): string {
  const cur = currentStream.value;
  if (!cur) return '/';
  return cur.filter === cur.def.defaultFilter ? cur.def.href : `${cur.def.href}?filter=${cur.filter}`;
}

function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
}

/** Cột danh sách bên trái trên desktop (≥1200 px). */
function ListPane({ id }: { id: string }) {
  const ref = useRef<HTMLElement>(null);
  // Chuyển bài (j/k, Bài tiếp) thì cột danh sách cuộn theo để bài đang đọc luôn trong tầm nhìn.
  useEffect(() => {
    const pane = ref.current;
    const card = pane?.querySelector<HTMLElement>('.card-wrap[aria-current="true"]');
    if (!pane || !card || pane.offsetParent === null) return;
    const p = pane.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    if (c.top >= p.top && c.bottom <= p.bottom) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    pane.scrollBy({ top: c.top - p.top - (p.height - c.height) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [id, items.value.length]);
  return (
    <aside ref={ref} class="list-pane" aria-label={t('nav.articles')}>
      <div class="article-list">
        {items.value.map((it) => (
          <ArticleCard key={it.article.id} item={it} feed={feedById.value.get(it.article.feedId)} active={it.article.id === id} />
        ))}
      </div>
    </aside>
  );
}

async function share(title: string, url: string) {
  if (navigator.share) {
    try {
      await navigator.share({ title, url });
    } catch {
      // Người dùng huỷ chia sẻ: không cần báo.
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(t('reader.copied'));
  } catch {
    showToast(url);
  }
}

/** Bài chỉ có tóm tắt: nút tải toàn bài, trạng thái đang tải và lỗi. */
function FullTextBox() {
  const st = fullText.value;
  if (st.phase === 'loading') {
    return (
      <p class="notice fulltext-box" role="status" aria-live="polite">
        <span class="spin" aria-hidden="true">
          <Icon name="refresh" size={18} />
        </span>
        {t('reader.fullTextLoading')}
      </p>
    );
  }
  return (
    <div class="notice fulltext-box" role={st.phase === 'error' ? 'alert' : undefined}>
      <span>{st.phase === 'error' ? t(`reader.fullTextError.${st.error}`) : t('reader.summaryOnly')}</span>
      <button type="button" class="btn btn-primary btn-small" aria-keyshortcuts="t" onClick={() => void fetchFullText()}>
        <Icon name={st.phase === 'error' ? 'refresh' : 'download'} size={18} />
        {st.phase === 'error' ? t('common.retry') : t('reader.fullTextLoad')}
        <kbd class="kbd-hint" aria-hidden="true">
          T
        </kbd>
      </button>
    </div>
  );
}

type FocusBarProps = {
  status: string;
  onDisplay: () => void;
  saved: boolean;
  onSave: () => void;
  url: string | undefined;
  canNext: boolean;
  onNext: () => void;
};

/** Thanh công cụ của chế độ tập trung: hiện khi rê chuột lên mép trên hoặc bấm phím, tự ẩn sau 2 giây. */
function FocusBar({ status, onDisplay, saved, onSave, url, canNext, onNext }: FocusBarProps) {
  const [shown, setShown] = useState(true);
  const barRef = useRef<HTMLElement>(null);
  useEffect(() => {
    let timer = 0;
    const show = () => {
      setShown(true);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        // Đang trỏ chuột hoặc focus bàn phím trên thanh thì giữ nguyên.
        const bar = barRef.current;
        if (bar && (bar.matches(':hover') || bar.contains(document.activeElement))) show();
        else setShown(false);
      }, 2000);
    };
    const onMove = (e: MouseEvent) => {
      if (e.clientY < 72) show();
    };
    show();
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('keydown', show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('keydown', show);
    };
  }, []);
  return (
    <header ref={barRef} class={`focus-bar${shown ? ' is-shown' : ''}`} onFocusIn={() => setShown(true)}>
      <button type="button" class="btn btn-outline btn-small focus-exit" onClick={exitFocus}>
        <Icon name="unfocus" size={18} />
        {t('reader.focusExit')}
        <kbd>Esc</kbd>
      </button>
      <span class="focus-status">{status}</span>
      <button type="button" class="reader-aa" aria-label={`Aa, ${t('reader.display')}`} aria-haspopup="dialog" onClick={onDisplay}>
        Aa
      </button>
      <button type="button" class={`btn-icon${saved ? ' is-on' : ''}`} aria-label={saved ? t('article.unsave') : t('article.save')} aria-pressed={saved} onClick={onSave}>
        <Icon name="saved" />
      </button>
      {url && (
        <a class="btn-icon" href={url} target="_blank" rel="noopener noreferrer" aria-label={t('reader.open')}>
          <Icon name="external" />
        </a>
      )}
      <button type="button" class="btn btn-primary btn-small" disabled={!canNext} onClick={onNext}>
        {t('reader.next')}
        <Icon name="chevron" size={18} />
      </button>
    </header>
  );
}

export function ReaderPage() {
  const { params } = useRoute();
  const { route } = useLocation();
  const id = params.id ?? '';
  const [display, setDisplay] = useState(false);
  const [ratio, setRatio] = useState(0);
  const [minutes, setMinutes] = useState(1);
  const bodyRef = useRef<HTMLDivElement>(null);
  const restored = useRef<string>('');

  useEffect(() => {
    restored.current = '';
    scrollToRatio(0);
    setRatio(0);
    void openArticle(id);
    void ensureList();
    noteArticleRead();
    return () => void savePosition(id, scrollRatio());
  }, [id]);

  const item = reading.value;
  const article = item?.article;
  const ready = article?.id === id;

  // Khôi phục vị trí đọc lần trước, sau khi nội dung đã vẽ.
  useEffect(() => {
    if (!ready || restored.current === id) return;
    restored.current = id;
    setMinutes(readMinutes(bodyRef.current?.textContent ?? ''));
    const pos = item?.state?.position ?? 0;
    if (!item?.article.media && pos > 0.02 && pos < 0.98) {
      requestAnimationFrame(() => {
        scrollToRatio(pos);
      });
    }
  }, [ready, id]);

  // Toàn bài vừa tải xong: tính lại thời gian đọc.
  useEffect(() => {
    if (ready && article?.fullHtml) setMinutes(readMinutes(bodyRef.current?.textContent ?? ''));
  }, [ready, article?.fullHtml]);

  useEffect(() => {
    const onScroll = () => setRatio(scrollRatio());
    // Sự kiện scroll của phần tử không nổi bọt: nghe ở pha capture để bắt cả khung `.content` lẫn cả trang.
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => window.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  const nb = neighbours(id);
  const goNext = async () => {
    const n = await nextId(id);
    if (n) route(`/a/${n}`);
  };
  const goPrev = () => nb.prev && route(`/a/${nb.prev}`);
  const saved = !!item?.state?.saved;
  const onSave = async () => {
    const s = await toggleSaved();
    showToast(s ? t('article.saved') : t('article.unsaved'));
  };
  const onRead = async () => {
    const read = !item?.read;
    await setRead(read);
    showToast(read ? t('article.markedRead') : t('article.markedUnread'));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.key === 'j') void goNext();
      else if (e.key === 'k') goPrev();
      // u/n nằm ngay trên/dưới j: cuộn bài mà không rời tay khỏi j/k.
      else if (e.key === 'n') scrollStep(1);
      else if (e.key === 'u') scrollStep(-1);
      // Space như trình duyệt, nhưng không cướp Space khi đang đứng trên nút/liên kết (để còn bấm được).
      else if (e.key === ' ' && !(e.target as HTMLElement | null)?.closest?.('button, a, summary, [role="button"]')) scrollPage(e.shiftKey ? -1 : 1);
      else if (e.key === 's') void onSave();
      else if (e.key === 'm') void onRead();
      else if (e.key === 'f' || e.key === 'F') toggleFocus();
      // Chỉ khi màn đang hiện nút tải toàn bài (bài chỉ có tóm tắt, chưa đang tải).
      else if (e.key === 't' || e.key === 'T') {
        // Đọc bài từ store (không từ closure) để phím bấm ngay khi bài vừa hiện vẫn đúng bài.
        const cur = reading.value?.article;
        if (!cur || cur.id !== id || usableFullHtml(cur) || !needsFullText(cur) || fullText.value.phase === 'loading') return;
        void fetchFullText();
      }
      else if (e.key === 'Escape' && focusMode.value) exitFocus();
      else if (e.key === 'o' && article?.url) window.open(article.url, '_blank', 'noopener,noreferrer');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const p = prefs.value;
  const feed = article ? feedById.value.get(article.feedId) : undefined;
  const pct = Math.round(ratio * 100);
  const left = Math.max(0, Math.round(minutes * (1 - ratio)));
  const hasBody = !!article?.contentHtml && article.contentHtml.replace(/<[^>]+>/g, '').trim().length > (article.summary?.length ?? 0) * 0.8;
  const full = article ? usableFullHtml(article) : undefined;
  // Ảnh bìa chỉ khi phần thân đang hiển thị (toàn bài hoặc nội dung feed) chưa có ảnh, tránh lặp ảnh.
  const hero = article?.thumbUrl && !(full ?? article.contentHtml ?? '').includes('<img') ? article.thumbUrl : undefined;

  return (
    <div class="reader-layout">
      <ListPane id={id} />
      <div class="reader" style={readerVars(p.readerTheme, p.accent)} data-font={p.readerFont}>
        {focusMode.value && ready && article && (
          <FocusBar
            status={[feed?.title, !article.media ? t('reader.progress', { p: pct, m: left }) : '', nb.index >= 0 ? t('reader.position', { i: nb.index + 1, n: nb.total }) : ''].filter(Boolean).join(' · ')}
            onDisplay={() => setDisplay(true)}
            saved={saved}
            onSave={() => void onSave()}
            url={article.url}
            canNext={nb.index >= 0 && (!!nb.next || hasMore.value)}
            onNext={() => void goNext()}
          />
        )}
        <header class="reader-bar">
          <a class="btn-icon" href={listHref()} aria-label={t('reader.back')}>
            <Icon name="back" />
          </a>
          <span class="reader-hint">{t('reader.shortcuts')}</span>
          <span class="reader-spacer" />
          {ready && (
            <>
              <button type="button" class="btn-icon" aria-label={item?.read ? t('article.markUnread') : t('article.markRead')} aria-pressed={!item?.read} onClick={() => void onRead()}>
                <Icon name={item?.read ? 'unread' : 'check'} />
              </button>
              <button type="button" class="btn-icon reader-focus" aria-label={t('reader.focus')} title={`${t('reader.focus')} (F)`} onClick={toggleFocus}>
                <Icon name="focus" />
              </button>
              {/* Tên đọc được phải chứa chữ đang hiện (WCAG 2.5.3) */}
              <button type="button" class="reader-aa" aria-label={`${t('reader.displayShort', { name: t(`reader.theme.${p.readerTheme}`) })}, ${t('reader.display')}`} aria-haspopup="dialog" onClick={() => setDisplay(true)}>
                {t('reader.displayShort', { name: t(`reader.theme.${p.readerTheme}`) })}
              </button>
              <button type="button" class={`btn-icon${saved ? ' is-on' : ''}`} aria-label={saved ? t('article.unsave') : t('article.save')} aria-pressed={saved} onClick={() => void onSave()}>
                <Icon name="saved" />
              </button>
              {article?.url && (
                <button type="button" class="btn-icon" aria-label={t('reader.share')} onClick={() => void share(article.title, article.url!)}>
                  <Icon name="share" />
                </button>
              )}
            </>
          )}
        </header>
        {!article?.media && (
          <div class="reader-progress" role="progressbar" aria-label={t('reader.progressLabel')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
            <div style={{ width: `${pct}%` }} />
          </div>
        )}

        {item === null ? (
          <EmptyState icon="alert" title={t('reader.notFound')} text={t('reader.notFoundText')}>
            <a class="btn btn-primary" href={listHref()}>
              {t('reader.back')}
            </a>
          </EmptyState>
        ) : !ready || !article ? (
          <p class="list-status">{t('common.loading')}</p>
        ) : article.media?.type === 'audio' ? (
          <AudioView item={item!} {...(feed ? { feed } : {})} />
        ) : article.media ? (
          <VideoView item={item!} {...(feed ? { feed } : {})} />
        ) : (
          <article class="reader-article" style={{ fontSize: `${p.fontSize + (focusMode.value ? 2 : 0)}px` }}>
            <div class="reader-meta">
              {feed && <FeedAvatar feed={feed} size={20} />}
              {feed && <a href={`/s/feed/${feed.id}`}>{feed.title}</a>}
              <span>
                · {formatDate(article.publishedAt)} · {t('reader.minutes', { n: minutes })}
              </span>
            </div>
            <h1 class="reader-title">{article.title}</h1>
            {article.author && <p class="reader-author">{t('reader.by', { name: feed?.platform === 'reddit' ? (redditUser(article.author) ?? article.author) : article.author })}</p>}
            {hero && <img class="reader-hero" src={hero} alt="" referrerpolicy="no-referrer" onError={hideBroken} />}
            <div ref={bodyRef}>
              {full ? (
                <SafeHtml class="reader-body" html={full} {...(article.url ? { base: article.url } : {})} />
              ) : hasBody ? (
                <SafeHtml class="reader-body" html={article.contentHtml} {...(article.url ? { base: article.url } : {})} />
              ) : (
                <div class="reader-body">{article.summary && <p>{article.summary}</p>}</div>
              )}
            </div>
            {full && <p class="reader-fulltext-note">{t('reader.fullTextFrom')}</p>}
            {!full && needsFullText(article) && <FullTextBox />}
            {feed?.platform === 'reddit' && article.url && redditCommentsFeed(article.url) && <RedditComments postUrl={article.url} />}
          </article>
        )}

        {ready && article && (
          <footer class="reader-foot">
            <MiniPlayer path={`/a/${id}`} variant="docked" />
            <span class="reader-status">
              {!article.media && t('reader.progress', { p: pct, m: left })}
              {nb.index >= 0 && `${article.media ? '' : ' · '}${t('reader.position', { i: nb.index + 1, n: nb.total })}`}
            </span>
            <div class="reader-nav">
              {/* Bài gốc ở bên trái, Bài trước nằm cạnh Bài sau: tránh nhầm nút ‹ ở góc trái với nút quay lại. */}
              {article.url && (
                <a class="btn btn-outline" href={article.url} target="_blank" rel="noopener noreferrer">
                  {t('reader.open')}
                  <Icon name="external" size={16} />
                </a>
              )}
              <button type="button" class="btn-icon" aria-label={t('reader.prev')} disabled={!nb.prev} onClick={goPrev}>
                <Icon name="back" />
              </button>
              <button type="button" class="btn btn-primary" disabled={nb.index < 0 || (!nb.next && !hasMore.value)} onClick={() => void goNext()}>
                {t('reader.next')}
                <Icon name="chevron" size={18} />
              </button>
            </div>
          </footer>
        )}
      </div>
      {display && <DisplaySheet onClose={() => setDisplay(false)} />}
    </div>
  );
}
