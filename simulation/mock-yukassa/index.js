'use strict'
const express = require('express')
const { randomUUID } = require('crypto')
const http = require('http')

const app = express()
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Where to send webhooks (backend)
const BACKEND_WEBHOOK_URL = process.env.BACKEND_WEBHOOK_URL || 'http://localhost:3000/api/v1/webhooks/yukassa'
const PORT = process.env.PORT || 3001

// In-memory store: paymentId → payment object
const payments = new Map()
// refundId → { paymentId, amount }
const refunds = new Map()

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makePaymentId() {
  return `mock_pay_${randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function makeRefundId() {
  return `mock_ref_${randomUUID().replace(/-/g, '').slice(0, 20)}`
}

function sendWebhook(payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload)
    const url = new URL(BACKEND_WEBHOOK_URL)
    const options = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        // Empty signature — backend skips verification when YUKASSA_WEBHOOK_SECRET is unset (dev mode)
        'x-yukassa-signature': '',
      },
    }
    const req = http.request(options, (res) => {
      res.resume()
      console.log(`[webhook] ${payload.event} → ${BACKEND_WEBHOOK_URL} — HTTP ${res.statusCode}`)
      resolve(res.statusCode)
    })
    req.on('error', (err) => {
      console.error(`[webhook] Failed to send ${payload.event}:`, err.message)
      resolve(null)
    })
    req.setTimeout(5000, () => {
      req.destroy()
      console.error(`[webhook] Timeout sending ${payload.event}`)
      resolve(null)
    })
    req.write(body)
    req.end()
  })
}

// ─── ЮKassa API Emulation ────────────────────────────────────────────────────

// POST /v3/payments — create payment
app.post('/v3/payments', (req, res) => {
  const { amount, metadata, confirmation } = req.body
  const paymentId = makePaymentId()
  const returnUrl = confirmation?.return_url || 'http://localhost:5173/checkout/success'

  const payment = {
    id: paymentId,
    status: 'pending',
    amount: amount || { value: '0.00', currency: 'RUB' },
    metadata: metadata || {},
    returnUrl,
    createdAt: new Date().toISOString(),
    capturedAt: null,
    cancelledAt: null,
  }
  payments.set(paymentId, payment)

  const confirmationUrl = `http://localhost:${PORT}/mock/pay/${paymentId}?return_url=${encodeURIComponent(returnUrl)}`

  console.log(`[payment] Created ${paymentId} — ${amount?.value} ${amount?.currency}`)

  res.json({
    id: paymentId,
    status: 'pending',
    amount,
    confirmation: {
      type: 'redirect',
      confirmation_url: confirmationUrl,
    },
    metadata,
    paid: false,
    created_at: payment.createdAt,
  })
})

// POST /v3/payments/:id/capture — confirm payment (85% capture)
app.post('/v3/payments/:id/capture', (req, res) => {
  const { id } = req.params
  const payment = payments.get(id)
  if (!payment) return res.status(404).json({ type: 'error', code: 'not_found', description: 'Payment not found' })

  payment.status = 'succeeded'
  payment.capturedAt = new Date().toISOString()
  console.log(`[payment] Captured ${id}`)
  res.json({ id, status: 'succeeded', amount: req.body.amount || payment.amount })
})

// POST /v3/payments/:id/cancel — cancel payment
app.post('/v3/payments/:id/cancel', async (req, res) => {
  const { id } = req.params
  const payment = payments.get(id)
  if (!payment) return res.status(404).json({ type: 'error', code: 'not_found', description: 'Payment not found' })

  if (payment.status !== 'canceled') {
    payment.status = 'canceled'
    payment.cancelledAt = new Date().toISOString()
    await sendWebhook({
      type: 'notification',
      event: 'payment.canceled',
      object: { id, status: 'canceled', amount: payment.amount, metadata: payment.metadata },
    })
  }
  console.log(`[payment] Canceled ${id}`)
  res.json({ id, status: 'canceled' })
})

// GET /v3/payments/:id — get payment status
app.get('/v3/payments/:id', (req, res) => {
  const { id } = req.params
  const payment = payments.get(id)
  if (!payment) return res.status(404).json({ type: 'error', code: 'not_found' })
  res.json({
    id,
    status: payment.status,
    amount: payment.amount,
    metadata: payment.metadata,
    paid: payment.status === 'succeeded',
    created_at: payment.createdAt,
  })
})

// POST /v3/refunds — process refund
app.post('/v3/refunds', async (req, res) => {
  const { payment_id, amount } = req.body
  const payment = payments.get(payment_id)
  if (!payment) return res.status(404).json({ type: 'error', code: 'not_found', description: 'Payment not found' })

  const refundId = makeRefundId()
  refunds.set(refundId, { paymentId: payment_id, amount })

  // Backend's handleRefundSucceeded(paymentId) looks up tx by yukassaPaymentId,
  // so we pass payment_id in object.id to match the webhook controller's logic
  await sendWebhook({
    type: 'notification',
    event: 'refund.succeeded',
    object: {
      id: payment_id,  // backend uses object.id as yukassaPaymentId
      status: 'succeeded',
      amount,
      payment_id,
    },
  })

  console.log(`[refund] ${refundId} for payment ${payment_id}`)
  res.json({ id: refundId, status: 'succeeded', payment_id, amount })
})

// ─── Mock Payment UI ─────────────────────────────────────────────────────────

// GET /mock/pay/:id — payment confirmation page
app.get('/mock/pay/:id', (req, res) => {
  const { id } = req.params
  const payment = payments.get(id)
  const returnUrl = req.query.return_url || 'http://localhost:5173/checkout/success'

  if (!payment) {
    return res.status(404).send('<h1>Платёж не найден</h1>')
  }

  const amount = payment.amount?.value || '0.00'
  const currency = payment.amount?.currency || 'RUB'
  const txId = payment.metadata?.transaction_id || ''

  res.setHeader('Content-Type', 'text/html; charset=utf-8')
  res.send(`<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Тестовая оплата — Mock ЮKassa</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f5f5f5; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
    .card { background: white; border-radius: 12px; padding: 40px; max-width: 420px; width: 100%; box-shadow: 0 4px 24px rgba(0,0,0,0.1); text-align: center; }
    .badge { background: #FEF3C7; color: #D97706; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 20px; display: inline-block; margin-bottom: 20px; letter-spacing: 0.5px; text-transform: uppercase; }
    h1 { font-size: 22px; color: #111; margin-bottom: 8px; }
    .amount { font-size: 42px; font-weight: 700; color: #1E40AF; margin: 20px 0; }
    .amount span { font-size: 24px; }
    .meta { color: #6B7280; font-size: 13px; margin-bottom: 32px; line-height: 1.6; }
    .meta code { background: #F3F4F6; padding: 2px 6px; border-radius: 4px; font-size: 12px; }
    .btn { display: block; width: 100%; padding: 14px; border: none; border-radius: 8px; font-size: 16px; font-weight: 600; cursor: pointer; transition: opacity 0.15s; margin-bottom: 12px; }
    .btn:hover { opacity: 0.85; }
    .btn-pay { background: #16A34A; color: white; }
    .btn-cancel { background: #F3F4F6; color: #374151; }
    .btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .spinner { display: none; }
    .note { font-size: 12px; color: #9CA3AF; margin-top: 16px; }
    .scenarios { margin-top: 24px; padding-top: 24px; border-top: 1px solid #F3F4F6; text-align: left; }
    .scenarios h3 { font-size: 13px; color: #6B7280; margin-bottom: 12px; }
    .scenario-btn { display: block; width: 100%; padding: 8px 12px; margin-bottom: 8px; background: #F9FAFB; border: 1px solid #E5E7EB; border-radius: 6px; font-size: 13px; cursor: pointer; text-align: left; }
    .scenario-btn:hover { background: #F3F4F6; }
  </style>
</head>
<body>
<div class="card">
  <div class="badge">🧪 Mock ЮKassa — Тестовый режим</div>
  <h1>Оплата билета</h1>
  <div class="amount">${amount} <span>${currency}</span></div>
  <div class="meta">
    Транзакция: <code>${txId || id}</code><br>
    Платёж: <code>${id}</code>
  </div>

  <form id="payForm" action="/mock/pay/${id}/confirm" method="POST">
    <input type="hidden" name="return_url" value="${returnUrl}">
    <input type="hidden" name="delay" value="0">
    <button type="submit" class="btn btn-pay" id="payBtn">✅ Оплатить</button>
  </form>

  <form action="/mock/pay/${id}/cancel-redirect" method="POST">
    <input type="hidden" name="return_url" value="${returnUrl.replace('/success', '/fail')}">
    <button type="submit" class="btn btn-cancel">❌ Отменить платёж</button>
  </form>

  <div class="scenarios">
    <h3>Сценарии для тестирования:</h3>
    <button class="scenario-btn" onclick="submitWithDelay(2000)">⏳ Оплата с задержкой 2 сек</button>
    <button class="scenario-btn" onclick="triggerManualFail()">💳 Карта отклонена (insufficient_funds)</button>
  </div>

  <p class="note">Это тестовая страница. Реальных платежей не происходит.</p>
</div>

<script>
function submitWithDelay(ms) {
  document.getElementById('payBtn').disabled = true
  document.getElementById('payBtn').textContent = '⏳ Обработка...'
  document.querySelector('#payForm [name=delay]').value = ms
  setTimeout(() => document.getElementById('payForm').submit(), ms)
}
function triggerManualFail() {
  fetch('/mock/trigger', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentId: '${id}', scenario: 'card_declined' })
  }).then(() => window.location.href = '${returnUrl.replace('/success', '/fail')}')
}
</script>
</body>
</html>`)
})

// POST /mock/pay/:id/confirm — user clicked "Pay"
app.post('/mock/pay/:id/confirm', async (req, res) => {
  const { id } = req.params
  const returnUrl = req.body.return_url || 'http://localhost:5173/checkout/success'
  const delay = parseInt(req.body.delay || '0', 10)
  const payment = payments.get(id)

  if (!payment) return res.redirect(returnUrl)

  payment.status = 'waiting_for_capture'
  console.log(`[mock] User confirmed payment ${id} — sending webhook`)

  if (delay > 0) await new Promise(r => setTimeout(r, delay))

  await sendWebhook({
    type: 'notification',
    event: 'payment.succeeded',
    object: {
      id,
      status: 'waiting_for_capture',
      amount: payment.amount,
      metadata: payment.metadata,
      paid: true,
    },
  })

  res.redirect(returnUrl)
})

// POST /mock/pay/:id/cancel-redirect — user clicked "Cancel"
app.post('/mock/pay/:id/cancel-redirect', async (req, res) => {
  const { id } = req.params
  const returnUrl = req.body.return_url || 'http://localhost:5173/checkout/fail'
  const payment = payments.get(id)

  if (payment && payment.status === 'pending') {
    payment.status = 'canceled'
    await sendWebhook({
      type: 'notification',
      event: 'payment.canceled',
      object: { id, status: 'canceled', amount: payment.amount, metadata: payment.metadata },
    })
  }
  res.redirect(returnUrl)
})

// ─── Mock Admin API ───────────────────────────────────────────────────────────
// POST /mock/trigger — programmatic webhook trigger for AI agents

app.post('/mock/trigger', async (req, res) => {
  const { paymentId, event, scenario } = req.body

  if (!paymentId) {
    return res.status(400).json({ error: 'paymentId required' })
  }

  const payment = payments.get(paymentId)
  if (!payment && event !== 'refund.succeeded') {
    return res.status(404).json({ error: 'Payment not found' })
  }

  let webhookPayload
  switch (event || scenario) {
    case 'payment.succeeded':
    case 'success':
      payment.status = 'waiting_for_capture'
      webhookPayload = {
        type: 'notification',
        event: 'payment.succeeded',
        object: { id: paymentId, status: 'waiting_for_capture', amount: payment.amount, metadata: payment.metadata, paid: true },
      }
      break

    case 'payment.canceled':
    case 'canceled':
    case 'card_declined':
      payment.status = 'canceled'
      webhookPayload = {
        type: 'notification',
        event: 'payment.canceled',
        object: { id: paymentId, status: 'canceled', amount: payment?.amount, metadata: payment?.metadata },
      }
      break

    case 'refund.succeeded':
    case 'refund':
      webhookPayload = {
        type: 'notification',
        event: 'refund.succeeded',
        object: { id: paymentId, status: 'succeeded', payment_id: paymentId },
      }
      break

    default:
      return res.status(400).json({ error: `Unknown event: ${event || scenario}` })
  }

  await sendWebhook(webhookPayload)
  res.json({ ok: true, triggered: webhookPayload.event, paymentId })
})

// GET /mock/payments — list all payments (for debugging)
app.get('/mock/payments', (req, res) => {
  const list = []
  for (const [id, p] of payments.entries()) {
    list.push({ id, status: p.status, amount: p.amount, metadata: p.metadata, createdAt: p.createdAt })
  }
  res.json({ count: list.length, payments: list.reverse() })
})

// GET /mock/health
app.get('/mock/health', (req, res) => {
  res.json({ status: 'ok', service: 'mock-yukassa', payments: payments.size, timestamp: new Date().toISOString() })
})

// ─── Start ───────────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`
╔═══════════════════════════════════════════════════════╗
║       🧪 Mock ЮKassa  —  Тестовый режим               ║
╠═══════════════════════════════════════════════════════╣
║  Port:          ${PORT}                                   ║
║  API endpoint:  http://localhost:${PORT}/v3               ║
║  Pay page:      http://localhost:${PORT}/mock/pay/:id     ║
║  Payments list: http://localhost:${PORT}/mock/payments    ║
║  Trigger:       POST /mock/trigger                    ║
║  Backend hook:  ${BACKEND_WEBHOOK_URL.padEnd(35)}║
╚═══════════════════════════════════════════════════════╝
`)
})
