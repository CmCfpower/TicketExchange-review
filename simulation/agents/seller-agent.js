/**
 * Seller agent — registers, completes KYC, creates a listing, uploads ticket,
 * and delivers the ticket file once the buyer pays.
 */
import path from 'path'
import { fileURLToPath } from 'url'
import { AgentRunner } from './lib/agent-runner.js'
import { getDevOtp } from './lib/platform-client.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const TEST_TICKET_PDF = path.resolve(__dirname, '../assets/test-ticket.pdf')

export class SellerAgent extends AgentRunner {
  constructor(persona, logger) {
    super(persona, 'seller', logger)
  }

  async run() {
    await this.launch()
    try {
      const success = await this.runSequence([
        {
          goal: `Register a new account. Navigate to the registration or login page. Enter phone number ${this.persona.phone} and request an OTP code. Then enter the OTP code to verify. If there's no separate registration, just login with phone.`,
          context: { phone: this.persona.phone },
        },
        {
          goal: `Verify phone with OTP code. The OTP code is: ${await this._waitForOtp()}. Enter it in the OTP input field and submit.`,
          context: { phone: this.persona.phone },
        },
        {
          goal: `Become a seller. Navigate to the "become seller" or KYC page. Fill in the required personal information: name "${this.persona.name}", accept any terms and conditions, and submit the form to get seller status.`,
          context: { name: this.persona.name, email: this.persona.email },
        },
        {
          goal: `Create a new ticket listing. Navigate to the "new listing" or "create listing" page. Fill in all required fields: title "${this.persona.listingTitle}", event date "${this.persona.eventDate}", venue "${this.persona.venue}", city "${this.persona.city}", nominal price ${this.persona.nominalPrice}, sale price ${this.persona.salePrice}, seat info "${this.persona.seatInfo}". Upload the ticket file from path: ${TEST_TICKET_PDF}. Submit the form.`,
          context: {
            listingTitle: this.persona.listingTitle,
            venue: this.persona.venue,
            city: this.persona.city,
            nominalPrice: this.persona.nominalPrice,
            salePrice: this.persona.salePrice,
            eventDate: this.persona.eventDate,
            seatInfo: this.persona.seatInfo,
            ticketFile: TEST_TICKET_PDF,
          },
        },
        {
          goal: 'Confirm the ticket file upload if required. Look for a button like "Confirm upload", "Подтвердить загрузку", or "Опубликовать". Click it to publish the listing.',
          context: {},
        },
      ])

      if (success) {
        this.log('Seller setup complete — listing published')
      }
      return success
    } finally {
      // Keep browser open so orchestrator can coordinate delivery step
    }
  }

  /**
   * Called after buyer pays — deliver the ticket to the buyer.
   * @param {string} transactionId
   */
  async deliverTicket(transactionId) {
    const goal = `Deliver the ticket for transaction ${transactionId}. Navigate to your seller listings or orders page. Find the order that is waiting for ticket delivery (status "ESCROW" or "Ожидает передачи"). Click to open it, then click the "Передать билет" or "Deliver ticket" button.`
    return this.runGoal(goal, { transactionId })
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
  const { SELLERS } = await import('./personas.js')
  const seller = new SellerAgent(SELLERS[0])
  await seller.run()
  // Keep open for manual inspection
}
