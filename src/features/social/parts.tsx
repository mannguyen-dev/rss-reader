import type { ComponentChildren } from 'preact';
import type { Article, Feed, Platform } from '../../core/db/schema';
import { hasOwnTitle, socialHeader, socialText } from '../../core/feed/social';
import { hideBroken } from '../../core/ui/img';

/** Tên nền tảng: tên riêng, giống nhau ở mọi ngôn ngữ. */
export const PLATFORM_NAMES: Record<Platform, string> = {
  reddit: 'Reddit', youtube: 'YouTube', mastodon: 'Mastodon', bluesky: 'Bluesky', medium: 'Medium', substack: 'Substack',
  wordpress: 'WordPress', blogger: 'Blogger', tumblr: 'Tumblr', github: 'GitHub', hackernews: 'Hacker News', dev: 'DEV'
};

/** Đầu thẻ: ảnh đại diện, tên, handle · thời gian, nhãn nền tảng. */
export function SocialHead({ article, feed, time, size = 36, lead }: { article: Article; feed: Feed; time: string; size?: number; lead?: ComponentChildren }) {
  const h = socialHeader(article, feed);
  return (
    <div class="social-head">
      {lead}
      <span class={`social-avatar p-${feed.platform ?? 'other'}`} aria-hidden="true" style={{ width: `${size}px`, height: `${size}px` }}>
        {h.initial}
      </span>
      <span class="social-who">
        <span class="social-name">{h.name}</span>
        <span class="social-handle">
          {h.handle ? `${h.handle} · ` : ''}
          {time}
        </span>
      </span>
      {feed.platform && <span class={`social-tag p-${feed.platform}`}>{PLATFORM_NAMES[feed.platform]}</span>}
    </div>
  );
}

/** Thân bài: tiêu đề (chỉ khi bài có tiêu đề riêng như Reddit), đoạn văn, ảnh. Không có số like/upvote. */
export function SocialBody({ article, feed }: { article: Article; feed: Feed }) {
  const titled = hasOwnTitle(article);
  const text = socialText(article, feed.platform);
  return (
    <>
      {titled ? <h2 class="card-title">{article.title}</h2> : <h2 class="visually-hidden">{article.title}</h2>}
      {text && (!titled || text !== article.title) && <p class={titled ? 'social-text clamp-2' : 'social-text'}>{text}</p>}
      {article.thumbUrl && (
        <span class="social-img">
          <img src={article.thumbUrl} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onError={(e) => hideBroken(e, true)} />
        </span>
      )}
    </>
  );
}
