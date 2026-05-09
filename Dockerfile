FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./

RUN apk add --no-cache git

RUN npm install

RUN npm install https://github.com/rp-game/hotel_contracts.git#v0.1.676

COPY . .

RUN npm run build

FROM node:20-alpine

WORKDIR /app

COPY --from=builder /app/package*.json ./
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.ts-node.json ./.ts-node.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json

EXPOSE 3006

CMD ["npm", "run", "start:prod"]
