// Header bảo mật cho mọi phản hồi của PocketBase (Traefik/Coolify không thêm HSTS).
routerUse((e) => {
  e.response.header().set('Strict-Transport-Security', 'max-age=31536000');
  e.response.header().set('Referrer-Policy', 'no-referrer');
  return e.next();
});
