FROM node:22-alpine AS deps
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/frontend/package.json apps/frontend/package.json
COPY packages/shared/package.json packages/shared/package.json

RUN npm ci --ignore-scripts

FROM deps AS build
WORKDIR /app

COPY tsconfig.base.json tsconfig.base.json
COPY apps/frontend apps/frontend
COPY packages/shared packages/shared

RUN npm run build --workspace @workspace/shared \
  && npm run build --workspace @workspace/frontend

FROM nginx:1.27-alpine AS runtime

COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/frontend/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
