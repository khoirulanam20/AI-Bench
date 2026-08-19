# AI Bench — AI Model Benchmark Platform

Platform for comparing AI model outputs across providers (OpenAI, Anthropic) with async execution, metric visualization, and multi-tenant security.

## Tech Stack

- **Frontend:** React + TypeScript + Tailwind CSS + shadcn/ui
- **Backend:** Laravel 12 + PHP 8.3
- **Database:** MySQL 8.0
- **Queue:** Database driver (Laravel Queue)
- **Auth:** Laravel Sanctum (JWT tokens)
- **Deployment:** Docker + Nginx

## Quick Start (Development)

### Backend
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

### Frontend
```bash
cd frontend
npm install --include=dev
npm run dev
```

### Queue Worker
```bash
cd backend
php artisan queue:work
```

## Docker Deployment
```bash
cp .env.example .env
# Edit .env with your values
docker-compose up -d
docker-compose exec backend php artisan migrate --seed
```

## Default Credentials

- **Admin:** admin@aibench.com / password
- **Developer:** dev@aibench.com / password
