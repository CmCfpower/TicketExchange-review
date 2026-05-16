/**
 * Claude API decision loop.
 * Sends page state + persona + action history to Claude,
 * receives a single JSON action back.
 */
import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const SYSTEM_PROMPT = `You are an AI agent simulating a real user on a Russian ticket resale platform called "Биржа билетов" (Birzha Biletov).

You receive a snapshot of the current browser page and must decide the next action to take.

RULES:
1. Always respond with a single JSON object — no markdown, no extra text.
2. Choose ONE action per turn.
3. Use Russian text when filling in forms (names, descriptions, etc.) matching your persona.
4. If the page shows an error, adapt — try a different approach.
5. If you've completed your goal, return {"action": "done", "description": "goal completed"}.
6. If stuck after 3+ attempts at same page, return {"action": "error", "description": "reason"}.

ACTION TYPES:
{"action": "navigate", "url": "/path-or-full-url"}
{"action": "click", "text": "visible button text"}
{"action": "click", "selector": "css-selector"}
{"action": "fill", "selector": "css-selector", "value": "text to type"}
{"action": "select", "selector": "css-selector", "value": "option-value"}
{"action": "upload", "file": "/absolute/path/to/file.pdf"}
{"action": "wait", "ms": 1500}
{"action": "wait_for_text", "text": "text to wait for"}
{"action": "scroll"}
{"action": "done", "description": "what was accomplished"}
{"action": "error", "description": "why stuck"}

IMPORTANT: For "fill" actions targeting phone number fields, the selector is typically "input[type=tel]" or "input[name=phone]".
For OTP code fields, look for "input[name=code]" or "input[placeholder*=код]" or "input[maxlength='6']".`

/**
 * @param {object} params
 * @param {object} params.pageState - from extractPageState()
 * @param {string} params.persona - persona description
 * @param {string} params.goal - current objective
 * @param {Array}  params.history - recent actions taken (last 5)
 * @param {object} params.context - extra context (phone, otp, etc.)
 * @returns {Promise<object>} action object
 */
export async function decideNextAction({ pageState, persona, goal, history = [], context = {} }) {
  const userMessage = buildMessage({ pageState, persona, goal, history, context })

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 256,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
  })

  const text = response.content[0]?.text?.trim() ?? ''
  return parseAction(text)
}

function buildMessage({ pageState, persona, goal, history, context }) {
  const historyStr = history.length > 0
    ? `\nRECENT ACTIONS TAKEN:\n${history.slice(-5).map(h => `- ${h}`).join('\n')}`
    : ''

  const contextStr = Object.keys(context).length > 0
    ? `\nCONTEXT:\n${JSON.stringify(context, null, 2)}`
    : ''

  return `PERSONA: ${persona}

GOAL: ${goal}
${historyStr}
${contextStr}

CURRENT PAGE STATE:
URL: ${pageState.url}
Title: ${pageState.title}
Headings: ${pageState.headings?.join(' | ') || 'none'}

Visible buttons/links:
${pageState.buttons?.map(b => `  [${b.tag}] "${b.text}"${b.href ? ` → ${b.href}` : ''}`).join('\n') || '  none'}

Input fields:
${pageState.inputs?.map(i => `  ${i.type} name="${i.name}" value="${i.value}"`).join('\n') || '  none'}

Alerts/messages:
${pageState.alerts?.join('\n') || '  none'}

Page content (excerpt):
${pageState.bodyText?.slice(0, 800) || ''}

What is your next action? Respond with JSON only.`
}

function parseAction(text) {
  // Strip any accidental markdown fences
  const clean = text.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
  try {
    return JSON.parse(clean)
  } catch {
    // Try to extract first JSON object from text
    const match = clean.match(/\{[\s\S]*\}/)
    if (match) {
      try { return JSON.parse(match[0]) } catch { /* fall through */ }
    }
    return { action: 'error', description: `Could not parse Claude response: ${text.slice(0, 100)}` }
  }
}
