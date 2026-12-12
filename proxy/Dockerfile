# Rivo CORS proxy: một file Node, không dependency.
FROM node:22-alpine
ENV NODE_ENV=production PROXY_PORT=8080 TRUST_PROXY=true
WORKDIR /app
COPY package.json server.mjs ./
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 CMD wget -qO- http://127.0.0.1:8080/health || exit 1
CMD ["node", "server.mjs"]
