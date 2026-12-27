FROM node:20-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.js ./
COPY api ./api
COPY lib ./lib
EXPOSE 3000
CMD ["node", "server.js"]
