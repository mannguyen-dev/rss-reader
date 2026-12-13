// Ẩn bài của nguồn khỏi các dòng gộp (đồng bộ giữa các máy). Chỉ thêm trường, không đụng dữ liệu cũ.
migrate(
  (app) => {
    const feeds = app.findCollectionByNameOrId('feeds');
    feeds.fields.add(new BoolField({ name: 'muted' }));
    app.save(feeds);
  },
  (app) => {
    const feeds = app.findCollectionByNameOrId('feeds');
    feeds.fields.removeByName('muted');
    app.save(feeds);
  }
);
