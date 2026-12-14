FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY --chown=node:node . .
RUN install -d -o node -g node /app/uploads /app/uploads/images

USER node
EXPOSE 3000
CMD ["node", "server.js"]
