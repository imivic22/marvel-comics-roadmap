# OhanaFoundry API server — production image (Railway builds this).
# Set the Railway service's Root Directory to "server" so this Dockerfile and
# railway.json are picked up, and the build context is the server folder.
FROM node:20-alpine

# postgresql-client gives the backup/restore robots their pg_dump + psql.
RUN apk add --no-cache postgresql16-client

WORKDIR /app

# Install production deps first (better layer caching).
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev || npm install --omit=dev

# App source.
COPY . .

ENV NODE_ENV=production
EXPOSE 3001

# Apply migrations (idempotent), then boot. Railway's railway.json startCommand
# also does this; keeping it here means the image runs correctly on its own.
CMD ["sh", "-c", "npm run migrate && node index.js"]
