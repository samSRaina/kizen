FROM oven/bun:1.4-alpine

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY tsconfig.json ./
COPY src ./src
RUN mkdir /app/data && chown bun:bun /app/data

USER bun

CMD ["bun", "run", "dev"]
