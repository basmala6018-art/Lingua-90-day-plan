FROM node:22-slim

WORKDIR /app

# Install dependencies (including devDependencies needed for Vite build and tsx runtime)
COPY package.json ./
RUN npm install --include=dev

# Copy application source
COPY . .

# Public Supabase client variables must be present at build time for Vite
ARG VITE_SUPABASE_URL=""
ARG VITE_SUPABASE_ANON_KEY=""
ENV VITE_SUPABASE_URL=${VITE_SUPABASE_URL}
ENV VITE_SUPABASE_ANON_KEY=${VITE_SUPABASE_ANON_KEY}

# Build production frontend into /app/dist
RUN npm run build

# Run Express + Vite static bundle in production mode
ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

CMD ["./node_modules/.bin/tsx", "server.ts"]
