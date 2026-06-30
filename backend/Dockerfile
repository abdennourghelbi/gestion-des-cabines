# ─── Stage 1: Builder ─────────────────────────────────────────────────────────
# Install dependencies in a separate layer to leverage Docker cache
FROM python:3.12-slim AS builder

WORKDIR /install

COPY requirements.txt .
RUN pip install --upgrade pip \
    && pip install --prefix=/install/deps --no-cache-dir -r requirements.txt


# ─── Stage 2: Runtime ─────────────────────────────────────────────────────────
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Copy installed packages from builder
COPY --from=builder /install/deps /usr/local

# Copy project source
COPY . .

# Create the media and staticfiles directories
RUN mkdir -p /app/media /app/staticfiles

# Collect static files (Django admin, DRF browsable API, etc.)
# DJANGO_DEBUG=False needed so collectstatic doesn't fail on missing DB
RUN DJANGO_DEBUG=False \
    POSTGRES_HOST=placeholder \
    POSTGRES_USER=placeholder \
    POSTGRES_PASSWORD=placeholder \
    DJANGO_SECRET_KEY=build-time-key \
    python manage.py collectstatic --noinput

EXPOSE 8000

# Entrypoint: wait for DB, run migrations, then start Gunicorn
CMD ["sh", "-c", "\
    echo 'Waiting for database...' && \
    python -c \"\
import time, psycopg2, os; \
[time.sleep(1) or print('retrying...') for _ in range(30) \
 if not (__import__('psycopg2').connect(\
   dbname=os.environ.get('POSTGRES_DB','clinique_db'), \
   user=os.environ.get('POSTGRES_USER','postgres'), \
   password=os.environ.get('POSTGRES_PASSWORD'), \
   host=os.environ.get('POSTGRES_HOST','db'), \
   port=os.environ.get('POSTGRES_PORT','5432')) \
 if True else True)]\
\" 2>/dev/null || true && \
    python manage.py migrate --noinput && \
    gunicorn core.wsgi:application \
      --bind 0.0.0.0:8000 \
      --workers 3 \
      --timeout 120 \
      --access-logfile - \
      --error-logfile - \
"]
