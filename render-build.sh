#!/usr/bin/env bash
# Exit on error
set -e

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "=== 1. INSTALLING COMPOSER DEPENDENCIES (backend) ==="
cd "$ROOT/backend"
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction

echo "=== 2. BUILDING FRONTEND ASSETS WITH VITE (frontend -> backend/public/build) ==="
cd "$ROOT/frontend"
npm install --no-audit --no-fund
npm run build

cd "$ROOT/backend"

echo "=== 3. PREPARING DATABASE ==="
if [ -z "${DB_HOST}" ] || [ -z "${DB_DATABASE}" ]; then
    echo "Set DB_HOST, DB_DATABASE, DB_USERNAME and DB_PASSWORD to the MySQL database first."
    exit 1
fi
echo "Connecting to MySQL ${DB_HOST}/${DB_DATABASE}..."

echo "=== 4. RUNNING DATABASE MIGRATIONS & SEEDING ==="
php artisan migrate --force --no-interaction
php artisan db:seed --force --no-interaction

echo "=== 5. CACHING ROUTES, VIEWS, CONFIG ==="
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "=== BUILD COMPLETED SUCCESSFULLY ==="
