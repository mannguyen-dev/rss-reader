// Tách riêng để import có tên (tree-shaking): import('@sentry/browser') dạng namespace kéo cả SDK (~145 KB gzip).
export { breadcrumbsIntegration, init } from '@sentry/browser';
