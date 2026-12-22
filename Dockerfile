FROM node:24-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@11.22.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm release && tar xzf release/PopTown-*.tar.gz

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/PopTown/ ./
RUN mkdir /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=4173 POPTOWN_HOST=0.0.0.0 POPTOWN_DATA_DIR=/data
EXPOSE 4173
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD ["node","-e","require('node:http').get({host:'127.0.0.1',port:process.env.PORT,path:'/readyz',headers:{Host:new URL(process.env.POPTOWN_PUBLIC_ORIGIN).host}},r=>process.exit(r.statusCode===200?0:1))"]
CMD ["node","server/start.mjs"]
