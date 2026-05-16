/**
 * Thin wrapper over the platform's REST API and browser page state.
 * Agents use this to interact with the site without knowing Playwright details.
 */
import axios from 'axios'

const API_URL = process.env.API_URL || 'http://localhost:3000/api/v1'
const MOCK_URL = process.env.MOCK_YUKASSA_URL || 'http://localhost:3001'

// ── REST helpers (for operations impossible via UI) ───────────────────────

export async function getDevOtp(phone) {
  const { data } = await axios.get(`${API_URL}/auth/dev/otp/${encodeURIComponent(phone)}`)
  return data.otp
}

export async function triggerMockPayment(paymentId, event = 'payment.succeeded') {
  await axios.post(`${MOCK_URL}/mock/trigger`, { paymentId, event })
}

export function extractPaymentId(paymentUrl) {
  // paymentUrl = "http://localhost:3001/mock/pay/mock_pay_abc123?return_url=..."
  const match = paymentUrl?.match(/\/mock\/pay\/(mock_pay_[^?]+)/)
  return match?.[1] ?? null
}

// ── Page state extractor (gives Claude a compact view of the page) ────────

export async function extractPageState(page) {
  return page.evaluate(() => {
    const url = window.location.href
    const title = document.title

    // Visible text by sections
    const headings = [...document.querySelectorAll('h1,h2,h3')]
      .map(el => el.textContent?.trim())
      .filter(Boolean)
      .slice(0, 5)

    // Clickable elements
    const buttons = [...document.querySelectorAll('button:not([disabled]), a[href]')]
      .filter(el => el.offsetParent !== null) // visible
      .map(el => ({
        tag: el.tagName.toLowerCase(),
        text: el.textContent?.trim().slice(0, 60),
        href: el.getAttribute('href'),
      }))
      .filter(b => b.text)
      .slice(0, 20)

    // Input fields
    const inputs = [...document.querySelectorAll('input,select,textarea')]
      .filter(el => el.offsetParent !== null)
      .map(el => ({
        type: el.type || el.tagName.toLowerCase(),
        name: el.name || el.placeholder || el.getAttribute('aria-label'),
        value: el.type === 'password' ? '***' : el.value?.slice(0, 50),
      }))
      .slice(0, 10)

    // Error / success messages
    const alerts = [...document.querySelectorAll('[role=alert], .error, .toast, [class*=error], [class*=success], [class*=toast]')]
      .map(el => el.textContent?.trim())
      .filter(Boolean)
      .slice(0, 5)

    // Main content text (condensed)
    const bodyText = document.body.innerText
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2000)

    return { url, title, headings, buttons, inputs, alerts, bodyText }
  })
}

// ── Action executor ───────────────────────────────────────────────────────

export async function executeAction(page, action, logger) {
  logger?.(`  → ${action.action}: ${action.description || ''}`)

  switch (action.action) {
    case 'click': {
      // Try text selector first, then CSS
      const locator = action.text
        ? page.getByText(action.text, { exact: false })
        : page.locator(action.selector)
      await locator.first().click({ timeout: 8000 })
      break
    }

    case 'fill': {
      const input = page.locator(action.selector).first()
      await input.clear()
      await input.fill(action.value || '')
      break
    }

    case 'select': {
      await page.locator(action.selector).first().selectOption(action.value)
      break
    }

    case 'upload': {
      await page.locator('input[type=file]').first().setInputFiles(action.file)
      break
    }

    case 'navigate': {
      const base = process.env.PLATFORM_URL || 'http://localhost:5173'
      const url = action.url.startsWith('http') ? action.url : `${base}${action.url}`
      await page.goto(url, { waitUntil: 'domcontentloaded' })
      break
    }

    case 'wait': {
      await page.waitForTimeout(action.ms || 1000)
      break
    }

    case 'wait_for_text': {
      await page.getByText(action.text, { exact: false }).waitFor({ timeout: 15000 })
      break
    }

    case 'scroll': {
      await page.evaluate(() => window.scrollBy(0, 300))
      break
    }

    case 'done':
    case 'error':
      break

    default:
      logger?.(`  ⚠️  Unknown action: ${action.action}`)
  }

  // Brief pause after each action for UI to respond
  await page.waitForTimeout(500)
}
