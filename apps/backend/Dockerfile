FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN npm ci --ignore-scripts

FROM deps AS build
WORKDIR /app

COPY tsconfig.base.json tsconfig.base.json
COPY apps/backend apps/backend
COPY packages/shared packages/shared

RUN npm run build --workspace @workspace/shared \
  && npm run build --workspace @workspace/backend

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY apps/backend/package.json apps/backend/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN npm ci --omit=dev --ignore-scripts --workspace @workspace/shared --workspace @workspace/backend

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/backend/dist apps/backend/dist

EXPOSE 3001

CMD ["npm", "run", "start", "--workspace", "@workspace/backend"]
