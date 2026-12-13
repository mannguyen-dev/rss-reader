// Tuỳ chọn "tải toàn bài" theo nguồn (đồng bộ giữa các máy): '' | 'open' | 'prefetch'.
migrate(
  (app) => {
    const feeds = app.findCollectionByNameOrId('feeds');
    feeds.fields.add(new TextField({ name: 'fullText', max: 10, pattern: '^(open|prefetch)?$' }));
    app.save(feeds);
  },
  (app) => {
    const feeds = app.findCollectionByNameOrId('feeds');
    feeds.fields.removeByName('fullText');
    app.save(feeds);
  }
);
