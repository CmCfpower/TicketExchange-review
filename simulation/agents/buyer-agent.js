/**
 * Buyer agent — registers, browses catalog, buys a ticket,
 * completes payment via Mock ЮKassa, and confirms delivery.
 */
import { fileURLToPath } from 'url'
import { AgentRunner } from './lib/agent-runner.js'
import { getDevOtp, triggerMockPayment, extractPaymentId } from './lib/platform-client.js'

export class BuyerAgent extends AgentRunner {
  constructor(persona, logger) {
    super(persona, 'buyer', logger)
    this.purchasedListingId = null
  }

  async run(targetListingTitle = null) {
    await this.launch()
    try {
      // Step 1 — register / login
      await this.runGoal(
        `Go to the login page and enter phone number ${this.persona.phone} to request an OTP code.`,
        { phone: this.persona.phone },
      )

      // Step 2 — verify OTP
      const otp = await this._waitForOtp()
      await this.runGoal(
        `Enter the OTP verification code: ${otp}. Find the OTP input field and type the code, then submit.`,
        { otp },
      )

      // Step 3 — browse catalog and pick a listing
      const browseGoal = targetListingTitle
        ? `Navigate to the catalog (main page or /catalog). Find the listing titled "${targetListingTitle}" and click on it to open the listing detail page.`
        : 'Navigate to the catalog (main page or /catalog). Browse available listings and click on the first active listing that looks interesting.'

      await this.runGoal(browseGoal, {})

      // Step 4 — buy
      const buyResult = await this.runGoal(
        'On the listing detail page, click the "Купить" or "Buy" button to start the purchase. Then proceed through checkout — confirm the order.',
        {},
      )

      if (buyResult === 'error') {
        this.log('Failed to initiate purchase')
        return false
      }

      // Step 5 — handle Mock ЮKassa payment page
      await this._completePayment()

      // Step 6 — confirm delivery when ticket arrives
      await this.runGoal(
        'Navigate to "Мои покупки" or "My purchases" page. Find the order that is in status "DELIVERED" (ticket received) and click "Подтвердить получение" or "Confirm delivery" to confirm you received the ticket.',
        {},
      )

      this.log('Purchase flow complete')
      return true
    } finally {
      // Browser stays open until orchestrator calls close()
    }
  }

  /**
   * Detects we're on the Mock ЮKassa payment page and clicks "Pay".
   * Falls back to programmatic trigger if page detection fails.
   */
  async _completePayment() {
    this.log('Waiting for payment page...')
    await this.page.waitForTimeout(2000)

    const url = this.page.url()

    // Already on mock pay page
    if (url.includes('/mock/pay/')) {
      const paymentId = extractPaymentId(url)
      if (paymentId) {
        this.log(`On payment page — clicking Pay button (${paymentId})`)
        try {
          await this.page.getByRole('button', { name: /оплатить|pay|✅/i }).first().click({ timeout: 8000 })
          await this.page.waitForTimeout(3000)
          return
        } catch {
          this.log('Button click failed, triggering programmatically')
          await triggerMockPayment(paymentId, 'payment.succeeded')
          await this.page.waitForTimeout(2000)
          return
        }
      }
    }

    // Wait a bit more for redirect to payment page
    await this.page.waitForTimeout(3000)
    const urlAfter = this.page.url()

    if (urlAfter.includes('/mock/pay/')) {
      const paymentId = extractPaymentId(urlAfter)
      if (paymentId) {
        try {
          await this.page.getByRole('button', { name: /оплатить|pay|✅/i }).first().click({ timeout: 8000 })
          await this.page.waitForTimeout(3000)
        } catch {
          await triggerMockPayment(paymentId, 'payment.succeeded')
          await this.page.waitForTimeout(2000)
        }
        return
      }
    }

    // Ask Claude to handle whatever payment UI appeared
    await this.runGoal(
      'Complete the payment. You may be on a payment confirmation page. Click the green Pay / Оплатить button, or find any button to proceed with payment.',
      { currentUrl: urlAfter },
    )
  }

  async _waitForOtp(maxWaitMs = 30000) {
    const start = Date.now()
    while (Date.now() - start < maxWaitMs) {
      const otp = await getDevOtp(this.persona.phone)
      if (otp) return otp
      await new Promise(r => setTimeout(r, 2000))
    }
    throw new Error(`OTP not received for ${this.persona.phone} within ${maxWaitMs}ms`)
  }
}

// Run standalone
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { BUYERS } = await import('./personas.js')
  const buyer = new BuyerAgent(BUYERS[0])
  await buyer.run()
}
