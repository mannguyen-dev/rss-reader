// Nguồn gợi ý khi mở app lần đầu. Đã kiểm tra tải được qua proxy (2026-12-12).
export type SuggestionCat = 'tech' | 'news' | 'design' | 'media';
export type SuggestionKind = 'news' | 'blog' | 'youtube' | 'podcast';

export interface Suggestion {
  name: string;
  url: string;
  kind: SuggestionKind;
}

export const SUGGESTIONS: Record<SuggestionCat, Suggestion[]> = {
  tech: [
    { name: 'Hacker News', url: 'https://news.ycombinator.com/rss', kind: 'news' },
    { name: 'DEV Community', url: 'https://dev.to/feed', kind: 'blog' },
    { name: 'GitHub Blog', url: 'https://github.blog/feed/', kind: 'blog' },
    { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', kind: 'news' }
  ],
  news: [
    { name: 'BBC Tiếng Việt', url: 'https://feeds.bbci.co.uk/vietnamese/rss.xml', kind: 'news' },
    { name: 'VnExpress', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss', kind: 'news' },
    { name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss', kind: 'news' }
  ],
  design: [
    { name: 'Smashing Magazine', url: 'https://www.smashingmagazine.com/feed/', kind: 'blog' },
    { name: 'A List Apart', url: 'https://alistapart.com/main/feed/', kind: 'blog' },
    { name: 'Nielsen Norman Group', url: 'https://www.nngroup.com/feed/rss/', kind: 'blog' },
    { name: 'CSS-Tricks', url: 'https://css-tricks.com/feed/', kind: 'blog' }
  ],
  media: [
    { name: 'Fireship', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCsBjURrPoezykLs9EqgamOA', kind: 'youtube' },
    { name: 'Syntax', url: 'https://feed.syntax.fm/', kind: 'podcast' },
    { name: 'Lex Fridman Podcast', url: 'https://lexfridman.com/feed/podcast/', kind: 'podcast' }
  ]
};
