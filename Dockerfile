FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json vite.config.ts index.html ./
COPY scripts/precache.mjs scripts/worker.js ./scripts/
COPY web ./web
COPY public ./public
RUN npm run build

FROM python:3.11-slim-bookworm AS foundation
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 AAPDA_DB=/data/aapda.sqlite3
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 10001 aapda && useradd -u 10001 -g aapda -M aapda \
    && install -d -m 0700 -o aapda -g aapda /data
COPY requirements.txt ./
RUN pip install --no-cache-dir --only-binary=:all: -r requirements.txt && pip check
COPY scripts/fetch_model.py scripts/__init__.py scripts/YOLOX-LICENSE.txt ./scripts/
RUN python scripts/fetch_model.py
FROM foundation AS runtime
COPY scripts/backup.py scripts/health.py ./scripts/
COPY backend ./backend
COPY --from=ui /ui/dist ./dist
USER 10001:10001
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD ["python", "-m", "scripts.health"]
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","8000","--no-access-log","--no-proxy-headers"]

