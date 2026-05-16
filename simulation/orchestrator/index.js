/**
 * Simulation orchestrator — runs buyer/seller agents in parallel.
 *
 * Scenarios:
 *   happy-path  — seller creates listing, buyer purchases, seller delivers, buyer confirms
 *   dispute     — happy path but buyer opens a dispute after delivery
 *   fraud       — buyer attempts to buy but seller never delivers (triggers auto-confirm)
 *
 * Usage:
 *   node orchestrator/index.js --scenario=happy-path
 *   node orchestrator/index.js --scenario=dispute
 *   node orchestrator/index.js --scenario=fraud
 */
import 'dotenv/config'
import { SellerAgent } from '../agents/seller-agent.js'
import { BuyerAgent } from '../agents/buyer-agent.js'
import { BUYERS, SELLERS } from '../agents/personas.js'

const args = Object.fromEntries(
  process.argv.slice(2).map(a => a.replace('--', '').split('=')),
)
const scenario = args.scenario || 'happy-path'

function makeLogger(agentId) {
  return msg => console.log(`[${new Date().toISOString().slice(11, 19)}] [${agentId}] ${msg}`)
}

// ── Scenarios ─────────────────────────────────────────────────────────────────

async function runHappyPath() {
  console.log('\n=== SCENARIO: Happy Path ===\n')

  const sellerPersona = SELLERS[0]
  const buyerPersona = BUYERS[0]

  const seller = new SellerAgent(sellerPersona, makeLogger(sellerPersona.id))
  const buyer = new BuyerAgent(buyerPersona, makeLogger(buyerPersona.id))

  // 1. Seller sets up listing
  console.log('--- Phase 1: Seller creates listing ---')
  const sellerReady = await seller.run()
  if (!sellerReady) {
    console.error('Seller failed to create listing. Aborting.')
    await seller.close()
    return
  }

  // 2. Buyer purchases the listing
  console.log('--- Phase 2: Buyer purchases ticket ---')
  const buyerDone = await buyer.run(sellerPersona.listingTitle)
  if (!buyerDone) {
    console.error('Buyer failed to complete purchase.')
    await buyer.close()
    await seller.close()
    return
  }

  // 3. Seller delivers the ticket (backend webhook already processed payment)
  console.log('--- Phase 3: Seller delivers ticket ---')
  await seller.deliverTicket('latest') // agent finds it via UI

  // 4. Buyer confirms delivery (handled inside buyer.run already)

  console.log('\n✅ Happy path scenario complete\n')
  await buyer.close()
  await seller.close()
}

async function runDispute() {
  console.log('\n=== SCENARIO: Dispute ===\n')

  const sellerPersona = SELLERS[1]
  const buyerPersona = BUYERS[2] // complainer persona

  const seller = new SellerAgent(sellerPersona, makeLogger(sellerPersona.id))
  const buyer = new BuyerAgent(buyerPersona, makeLogger(buyerPersona.id))

  console.log('--- Phase 1: Seller creates listing ---')
  await seller.run()

  console.log('--- Phase 2: Buyer purchases ---')
  await buyer.run(sellerPersona.listingTitle)

  console.log('--- Phase 3: Seller delivers ---')
  await seller.deliverTicket('latest')

  console.log('--- Phase 4: Buyer opens dispute ---')
  await buyer.runGoal(
    'Navigate to "Мои покупки" or "My purchases". Find the recent order and open a dispute (претензия). Select the reason "wrong_event" — the event details don\'t match. Add a description and submit the dispute.',
    { reason: 'wrong_event' },
  )

  console.log('\n✅ Dispute scenario launched — admin review required\n')
  await buyer.close()
  await seller.close()
}

async function runFraud() {
  console.log('\n=== SCENARIO: Ghost Seller (never delivers) ===\n')

  const sellerPersona = SELLERS[2]
  const buyerPersona = BUYERS[1]

  const seller = new SellerAgent(sellerPersona, makeLogger(sellerPersona.id))
  const buyer = new BuyerAgent(buyerPersona, makeLogger(buyerPersona.id))

  console.log('--- Phase 1: Seller creates listing ---')
  await seller.run()

  console.log('--- Phase 2: Buyer purchases ---')
  // Buyer completes payment but seller won't deliver
  // The auto-confirm job will eventually trigger (24h) — in simulation we just observe state
  await buyer.run(sellerPersona.listingTitle)

  console.log('--- Seller intentionally does NOT deliver (ghost seller scenario) ---')
  console.log('--- Auto-confirm job will run after 24h (or manually trigger) ---')

  // Open dispute for non-delivery
  await buyer.runGoal(
    'Navigate to "Мои покупки" or "My purchases". Find the order that is in ESCROW status (paid but ticket not delivered). Open a dispute with reason "not_delivered". Submit.',
    { reason: 'not_delivered' },
  )

  console.log('\n✅ Fraud scenario complete — dispute opened for non-delivery\n')
  await buyer.close()
  await seller.close()
}

// ── Main ──────────────────────────────────────────────────────────────────────

const scenarios = { 'happy-path': runHappyPath, dispute: runDispute, fraud: runFraud }
const runner = scenarios[scenario]

if (!runner) {
  console.error(`Unknown scenario: ${scenario}. Available: ${Object.keys(scenarios).join(', ')}`)
  process.exit(1)
}

runner().catch(err => {
  console.error('Orchestrator error:', err)
  process.exit(1)
})
