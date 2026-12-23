FROM node:20-alpine
WORKDIR /app
COPY package.json server.js ./
COPY api ./api
COPY lib ./lib
EXPOSE 3000
CMD ["node", "server.js"]
