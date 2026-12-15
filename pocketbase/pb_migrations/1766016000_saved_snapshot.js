// Tóm tắt bài đã lưu (ADR-021): tiêu đề, link, nguồn, ngày, ảnh, tóm tắt ≤ 300 ký tự, media.
// Không có toàn văn. Chỉ thêm trường, không đụng dữ liệu cũ.
migrate(
  (app) => {
    const states = app.findCollectionByNameOrId('item_states');
    states.fields.add(new JSONField({ name: 'article', maxSize: 8000 }));
    app.save(states);
  },
  (app) => {
    const states = app.findCollectionByNameOrId('item_states');
    states.fields.removeByName('article');
    app.save(states);
  }
);
