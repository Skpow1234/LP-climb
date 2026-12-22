FROM oven/bun:1.5.0 AS deps
WORKDIR /app
COPY package.json bun.lock ./
COPY tsconfig.base.json ./
COPY packages ./packages
RUN bun install --frozen-lockfile

FROM oven/bun:1.5.0 AS build
WORKDIR /app
COPY --from=deps /app /app
RUN bun --cwd packages/types run build
RUN bun --cwd packages/core run build
RUN bun --cwd packages/themes run build
RUN bun --cwd packages/github-contrib run build
RUN bun --cwd packages/svg-creator run build
RUN bun --cwd packages/api run build

FROM oven/bun:1.5.0 AS run
WORKDIR /app
ENV NODE_ENV=production
ENV LP_CLIMB_FONT_DIR=/app/packages/svg-creator/fonts
COPY --from=build /app/packages /app/packages
COPY --from=deps /app/node_modules /app/node_modules
COPY --from=build /app/package.json /app/package.json
EXPOSE 3000
CMD ["bun", "packages/api/dist/server.js"]
