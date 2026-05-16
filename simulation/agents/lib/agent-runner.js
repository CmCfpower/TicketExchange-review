/**
 * Base agent runner — wraps the Claude decision loop + Playwright execution.
 * Buyer and seller agents extend this with their specific goal sequences.
 */
import { chromium } from 'playwright'
import { decideNextAction } from './claude-brain.js'
import { extractPageState, executeAction } from './platform-client.js'

const PLATFORM_URL = process.env.PLATFORM_URL || 'http://localhost:5173'
const HEADLESS = process.env.HEADLESS === 'true'
const SLOW_MO = parseInt(process.env.SLOW_MO || '200', 10)
const MAX_STEPS = 30

export class AgentRunner {
  /**
   * @param {object} persona - from personas.js
   * @param {string} agentType - 'buyer' | 'seller'
   * @param {function} logger - optional log function
   */
  constructor(persona, agentType, logger) {
    this.persona = persona
    this.agentType = agentType
    this.log = logger || (msg => console.log(`[${persona.id}] ${msg}`))
    this.browser = null
    this.page = null
    this.history = []
  }

  async launch() {
    this.browser = await chromium.launch({
      headless: HEADLESS,
      slowMo: SLOW_MO,
      args: ['--window-size=1280,900'],
    })
    this.page = await this.browser.newPage()
    this.page.setDefaultTimeout(15000)
    await this.page.goto(PLATFORM_URL, { waitUntil: 'domcontentloaded' })
    this.log(`Browser launched → ${PLATFORM_URL}`)
  }

  async close() {
    await this.browser?.close()
  }

  /**
   * Run a single goal through the Claude decision loop.
   * @param {string} goal - plain-text description of what to accomplish
   * @param {object} context - extra data available to Claude (phone, otp, etc.)
   * @returns {'done' | 'error'} terminal action type
   */
  async runGoal(goal, context = {}) {
    this.log(`Goal: ${goal}`)
    this.history = []

    for (let step = 0; step < MAX_STEPS; step++) {
      const pageState = await extractPageState(this.page)

      const action = await decideNextAction({
        pageState,
        persona: this.persona.description,
        goal,
        history: this.history,
        context,
      })

      this.log(`Step ${step + 1}: ${JSON.stringify(action)}`)

      if (action.action === 'done' || action.action === 'error') {
        this.log(`${action.action.toUpperCase()}: ${action.description}`)
        return action.action
      }

      this.history.push(`${action.action}: ${action.description || action.text || action.url || action.value || ''}`)

      try {
        await executeAction(this.page, action, this.log)
      } catch (err) {
        this.log(`Action failed: ${err.message}`)
        this.history.push(`FAILED: ${err.message.slice(0, 100)}`)
        // Continue — let Claude decide what to do next
      }
    }

    this.log('Max steps reached without goal completion')
    return 'error'
  }

  /**
   * Run a sequence of goals in order.
   * @param {Array<{goal: string, context?: object}>} steps
   */
  async runSequence(steps) {
    for (const { goal, context } of steps) {
      const result = await this.runGoal(goal, context)
      if (result === 'error') {
        this.log(`Stopping sequence — error on: ${goal}`)
        return false
      }
    }
    return true
  }
}
