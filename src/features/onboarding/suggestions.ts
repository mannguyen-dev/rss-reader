// Nguồn gợi ý khi mở app lần đầu: báo phổ biến ở Việt Nam, báo quốc tế lớn, công nghệ, video/podcast.
// Đã kiểm tra tải được qua proxy production (2026-12-15).
export type SuggestionCat = 'vn' | 'world' | 'tech' | 'media';
export type SuggestionKind = 'news' | 'blog' | 'youtube' | 'podcast';

export interface Suggestion {
  name: string;
  url: string;
  kind: SuggestionKind;
}

export const SUGGESTIONS: Record<SuggestionCat, Suggestion[]> = {
  vn: [
    { name: 'VnExpress', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss', kind: 'news' },
    { name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss', kind: 'news' },
    { name: 'Thanh Niên', url: 'https://thanhnien.vn/rss/home.rss', kind: 'news' },
    { name: 'Dân trí', url: 'https://dantri.com.vn/rss/home.rss', kind: 'news' },
    { name: 'VnEconomy', url: 'https://vneconomy.vn/tin-moi.rss', kind: 'news' },
    { name: 'CafeF', url: 'https://cafef.vn/home.rss', kind: 'news' }
  ],
  world: [
    { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', kind: 'news' },
    { name: 'BBC Tiếng Việt', url: 'https://feeds.bbci.co.uk/vietnamese/rss.xml', kind: 'news' },
    { name: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', kind: 'news' },
    { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss', kind: 'news' },
    { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', kind: 'news' },
    { name: 'DW News', url: 'https://rss.dw.com/rdf/rss-en-world', kind: 'news' }
  ],
  tech: [
    { name: 'VnExpress Số hóa', url: 'https://vnexpress.net/rss/so-hoa.rss', kind: 'news' },
    { name: 'Tinh tế', url: 'https://tinhte.vn/rss', kind: 'news' },
    { name: 'GenK', url: 'https://genk.vn/rss/home.rss', kind: 'news' },
    { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', kind: 'news' },
    { name: 'TechCrunch', url: 'https://techcrunch.com/feed/', kind: 'news' },
    { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', kind: 'news' },
    { name: 'Hacker News', url: 'https://news.ycombinator.com/rss', kind: 'news' }
  ],
  media: [
    { name: 'Fireship', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCsBjURrPoezykLs9EqgamOA', kind: 'youtube' },
    { name: 'Syntax', url: 'https://feed.syntax.fm/', kind: 'podcast' },
    { name: 'Lex Fridman Podcast', url: 'https://lexfridman.com/feed/podcast/', kind: 'podcast' }
  ]
};
