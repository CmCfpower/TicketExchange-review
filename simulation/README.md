# Simulation Environment — Биржа Билетов

Локальный стенд для тестирования платформы без реального банка и облака.

## Архитектура

```
Browser
  ↓ :5173       Vite dev server (frontend)
  ↓ :3000       NestJS backend
  ↓ :3001       Mock ЮKassa   ← вместо api.yookassa.ru
  ↓ :9000       MinIO         ← вместо Yandex Object Storage
  ↓ :5432       PostgreSQL
  ↓ :6379       Redis
  ↓ :9001       MinIO Console (http://localhost:9001)
```

## Быстрый старт

### 1. Запустить инфраструктуру + backend

```bash
# Из корня проекта
docker-compose up -d

# Подождать пока поднимутся (30-60 сек) и проверить
docker-compose ps
curl http://localhost:3000/api/v1/health
curl http://localhost:3001/mock/health
```

### 2. Запустить frontend (отдельный терминал)

```bash
cd frontend
cp .env.example .env.local
# Убедиться что VITE_API_URL=http://localhost:3000

npm install
npm run dev
# → http://localhost:5173
```

### 3. Открыть приложение

- **Платформа:** http://localhost:5173
- **Swagger API:** http://localhost:3000/api/docs
- **Mock ЮKassa платежи:** http://localhost:3001/mock/payments
- **MinIO Console:** http://localhost:9001 (minioadmin / minioadmin)

## Тестовый платёжный поток

1. Покупатель нажимает "Купить" → backend создаёт транзакцию
2. Backend вызывает `POST mock-yukassa:3001/v3/payments` → получает `confirmationUrl`
3. Фронт редиректит на `http://localhost:3001/mock/pay/{id}`
4. Открывается страница оплаты с кнопками **✅ Оплатить** и **❌ Отменить**
5. При клике "Оплатить" → mock отправляет webhook `payment.succeeded` в backend
6. Backend переводит транзакцию в `ESCROW`, редирект на `/checkout/success`

## Mock ЮKassa API

### Программный триггер (для AI-агентов)

```bash
# Подтвердить оплату по ID платежа
curl -X POST http://localhost:3001/mock/trigger \
  -H "Content-Type: application/json" \
  -d '{"paymentId": "mock_pay_xxx", "event": "payment.succeeded"}'

# Отменить платёж
curl -X POST http://localhost:3001/mock/trigger \
  -d '{"paymentId": "mock_pay_xxx", "event": "payment.canceled"}'

# Инициировать возврат
curl -X POST http://localhost:3001/mock/trigger \
  -d '{"paymentId": "mock_pay_xxx", "event": "refund.succeeded"}'

# Список всех платежей
curl http://localhost:3001/mock/payments
```

### Сценарии тестирования

| Кнопка на странице | Что происходит |
|---|---|
| ✅ Оплатить | `payment.succeeded` → транзакция ESCROW |
| ❌ Отменить | `payment.canceled` → транзакция CANCELLED |
| ⏳ Задержка 2 сек | Имитирует медленный банк |
| 💳 Карта отклонена | `payment.canceled` → редирект на /checkout/fail |

## Полезные команды

```bash
# Логи backend
docker-compose logs -f backend

# Логи mock-yukassa
docker-compose logs -f mock-yukassa

# Пересобрать backend после изменений
docker-compose build backend && docker-compose up -d backend

# Очистить всё (включая данные БД)
docker-compose down -v

# Только инфраструктура (без backend, для локального запуска backend вне Docker)
docker-compose up -d postgres redis minio minio-init mock-yukassa
```

## Запуск backend вне Docker (для отладки)

```bash
# Копировать локальный env
cp backend/.env.docker backend/.env

# Изменить хосты с контейнерных на localhost
sed -i 's/DB_HOST=postgres/DB_HOST=localhost/' backend/.env
sed -i 's/REDIS_HOST=redis/REDIS_HOST=localhost/' backend/.env
sed -i 's|YOS_ENDPOINT=http://minio:9000|YOS_ENDPOINT=http://localhost:9000|' backend/.env
sed -i 's|YUKASSA_API_URL=http://mock-yukassa:3001|YUKASSA_API_URL=http://localhost:3001|' backend/.env

cd backend
npm install
npm run start:dev
```

## Переменные окружения

Файл `backend/.env.docker` — готовый конфиг для docker-compose.
Файл `backend/.env.example` — шаблон для production.

Ключевые переменные для моков:
- `YUKASSA_API_URL=http://mock-yukassa:3001/v3` — mock вместо реального ЮKassa
- `YOS_ENDPOINT=http://minio:9000` — MinIO для внутренних операций
- `YOS_PUBLIC_ENDPOINT=http://localhost:9000` — MinIO для presigned URLs (браузер)

---

## AI-агенты (SIM-2)

Playwright-агенты с Claude API принимают решения, глядя на реальный браузер.

### Быстрый старт агентов

```powershell
# Установить зависимости (один раз)
cd simulation
.\setup.ps1

# Убедиться что стек запущен + frontend работает
docker-compose up -d
cd ..\frontend && npm run dev   # в другом терминале

# Запустить сценарии
cd ..\simulation
npm run happy-path   # продавец создаёт → покупатель покупает → доставка → подтверждение
npm run dispute      # то же, но покупатель открывает спор
npm run fraud        # продавец не доставляет → покупатель открывает претензию
```

### Архитектура агентов

```
orchestrator/index.js          ← сценарий выбирает агентов и порядок
  agents/seller-agent.js       ← регистрация, KYC, создание листинга, доставка
  agents/buyer-agent.js        ← регистрация, поиск, оплата, подтверждение
    agents/lib/agent-runner.js ← цикл: страница → Claude → действие
    agents/lib/claude-brain.js ← Claude API: читает DOM, возвращает JSON-действие
    agents/lib/platform-client.js ← Playwright helpers + REST (getDevOtp, triggerPayment)
  agents/personas.js           ← 5 покупателей + 3 продавца с профилями поведения
  assets/test-ticket.pdf       ← тестовый файл билета
```

### Как работает цикл принятия решений

```
extractPageState(page)         → {url, headings, buttons, inputs, alerts, bodyText}
        ↓
decideNextAction({pageState, persona, goal, history})   → Claude Haiku
        ↓
executeAction(page, action)    → Playwright: click / fill / navigate / upload / ...
        ↓
повторить до action="done" или "error"
```

### OTP для агентов

Агенты получают OTP через `GET /api/v1/auth/dev/otp/:phone` — читает напрямую из Redis.
Эндпоинт заблокирован в `NODE_ENV=production`.
