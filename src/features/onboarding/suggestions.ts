// Nguồn gợi ý khi mở app lần đầu: báo phổ biến ở Việt Nam, báo quốc tế lớn, công nghệ, video/podcast.
// Đã kiểm tra tải được qua proxy production (2026-12-15).
export type SuggestionCat = 'vn' | 'world' | 'tech' | 'media';
export type SuggestionKind = 'news' | 'blog' | 'youtube' | 'podcast';

export interface Suggestion {
  name: string;
  url: string;
  kind: SuggestionKind;
  /** Icon của trang khi host của feed không có /favicon.ico (feed nằm ở tên miền phụ hoặc icon đặt chỗ khác). */
  icon?: string;
}

export const SUGGESTIONS: Record<SuggestionCat, Suggestion[]> = {
  vn: [
    { name: 'VnExpress', url: 'https://vnexpress.net/rss/tin-moi-nhat.rss', kind: 'news' },
    { name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss', kind: 'news', icon: 'https://static-tuoitre.tuoitre.vn/zoom/96_96/tuoitre/images/tt-favicon.png' },
    { name: 'Thanh Niên', url: 'https://thanhnien.vn/rss/home.rss', kind: 'news' },
    { name: 'Dân trí', url: 'https://dantri.com.vn/rss/home.rss', kind: 'news' },
    { name: 'VnEconomy', url: 'https://vneconomy.vn/tin-moi.rss', kind: 'news' },
    { name: 'CafeF', url: 'https://cafef.vn/home.rss', kind: 'news' }
  ],
  world: [
    { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', kind: 'news', icon: 'https://www.bbc.com/favicon.ico' },
    { name: 'BBC Tiếng Việt', url: 'https://feeds.bbci.co.uk/vietnamese/rss.xml', kind: 'news', icon: 'https://static.files.bbci.co.uk/ws/simorgh-assets/public/vietnamese/images/icons/icon-192x192.png' },
    { name: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml', kind: 'news', icon: 'https://www.nytimes.com/favicon.ico' },
    { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss', kind: 'news' },
    { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml', kind: 'news', icon: 'https://www.aljazeera.com/favicon_aje.ico' },
    { name: 'DW News', url: 'https://rss.dw.com/rdf/rss-en-world', kind: 'news', icon: 'https://www.dw.com/images/icons/favicon-96x96.png' }
  ],
  tech: [
    { name: 'VnExpress Số hóa', url: 'https://vnexpress.net/rss/so-hoa.rss', kind: 'news' },
    { name: 'Tinh tế', url: 'https://tinhte.vn/rss', kind: 'news' },
    { name: 'GenK', url: 'https://genk.vn/rss/home.rss', kind: 'news' },
    { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', kind: 'news', icon: 'https://www.theverge.com/static-assets/icons/apple-touch-icon.png' },
    { name: 'TechCrunch', url: 'https://techcrunch.com/feed/', kind: 'news' },
    { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', kind: 'news' },
    { name: 'Hacker News', url: 'https://news.ycombinator.com/rss', kind: 'news' }
  ],
  media: [
    { name: 'Fireship', url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCsBjURrPoezykLs9EqgamOA', kind: 'youtube' },
    { name: 'Syntax', url: 'https://feed.syntax.fm/', kind: 'podcast', icon: 'https://syntax.fm/apple-touch-icon.png' },
    { name: 'Lex Fridman Podcast', url: 'https://lexfridman.com/feed/podcast/', kind: 'podcast', icon: 'https://lexfridman.com/wordpress/wp-content/uploads/2017/06/cropped-lex-favicon-4-1-192x192.png' }
  ]
};
