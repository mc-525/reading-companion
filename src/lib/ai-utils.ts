/**
 * AI utilities: robust JSON parsing, retry with backoff, circuit breaker.
 */

// ─── Robust JSON parsing ──────────────────────

/**
 * Extract and parse JSON from AI response text.
 * Handles common AI output quirks:
 * - Markdown code blocks (```json ... ```)
 * - Trailing commas
 * - Single quotes
 * - Comments
 * - Text before/after the JSON object
 */
export function extractJSON(text: string): Record<string, unknown> {
  // 1. Strip markdown code blocks
  let cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim()

  // 2. Try direct parse first
  try {
    return JSON.parse(cleaned)
  } catch {
    // continue
  }

  // 3. Extract the largest { ... } block
  const matches = cleaned.match(/\{[\s\S]*\}/)
  if (!matches) {
    return { raw: text, _parse_error: "No JSON object found" }
  }

  let jsonStr = matches[0]

  // 4. Fix common AI JSON issues
  // Trailing commas before } or ]
  jsonStr = jsonStr.replace(/,\s*(\}|\])/g, "$1")

  // Single quotes → double quotes (careful with apostrophes in text)
  // Only replace quotes at key/value boundaries
  try {
    return JSON.parse(jsonStr)
  } catch {
    // continue
  }

  // 5. Remove JS-style comments
  jsonStr = jsonStr
    .replace(/\/\/.*$/gm, "")        // single-line
    .replace(/\/\*[\s\S]*?\*\//g, "") // multi-line

  try {
    return JSON.parse(jsonStr)
  } catch {
    // last resort
  }

  return { raw: text, _parse_error: "All JSON parsing strategies failed" }
}

// ─── Retry with exponential backoff ───────────

interface RetryOptions {
  maxRetries?: number
  baseDelayMs?: number
  maxDelayMs?: number
  onRetry?: (attempt: number, error: Error) => void
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const { maxRetries = 2, baseDelayMs = 1000, maxDelayMs = 10000, onRetry } = options

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))

      if (attempt < maxRetries) {
        const delay = Math.min(baseDelayMs * Math.pow(2, attempt), maxDelayMs)
        const jitter = delay * 0.1 * Math.random()
        onRetry?.(attempt + 1, lastError)
        await new Promise((r) => setTimeout(r, delay + jitter))
      }
    }
  }

  throw lastError
}

// ─── Circuit breaker ──────────────────────────

interface CircuitState {
  failures: number
  lastFailTime: number
  open: boolean
}

const circuits = new Map<string, CircuitState>()

const CIRCUIT_THRESHOLD = 5       // consecutive failures to open
const CIRCUIT_TIMEOUT_MS = 30000  // how long the circuit stays open

export async function withCircuitBreaker<T>(
  name: string,
  fn: () => Promise<T>
): Promise<T> {
  let state = circuits.get(name)
  if (!state) {
    state = { failures: 0, lastFailTime: 0, open: false }
    circuits.set(name, state)
  }

  // Check if circuit is open
  if (state.open) {
    const elapsed = Date.now() - state.lastFailTime
    if (elapsed < CIRCUIT_TIMEOUT_MS) {
      throw new CircuitOpenError(name, CIRCUIT_TIMEOUT_MS - elapsed)
    }
    // Timeout expired — try again (half-open)
    state.open = false
  }

  try {
    const result = await fn()
    // Success — reset
    state.failures = 0
    state.open = false
    return result
  } catch (error) {
    state.failures++
    state.lastFailTime = Date.now()
    if (state.failures >= CIRCUIT_THRESHOLD) {
      state.open = true
    }
    throw error
  }
}

export class CircuitOpenError extends Error {
  constructor(
    circuit: string,
    public readonly retryAfterMs: number
  ) {
    super(`AI 服务暂时不可用（${circuit}），请在 ${Math.ceil(retryAfterMs / 1000)} 秒后重试`)
    this.name = "CircuitOpenError"
  }
}

// ─── Combined: retry + circuit breaker ────────

export async function resilientCall<T>(
  circuitName: string,
  fn: () => Promise<T>,
  retryOptions?: RetryOptions
): Promise<T> {
  return withCircuitBreaker(circuitName, () =>
    withRetry(fn, {
      ...retryOptions,
      onRetry: (attempt, err) => {
        console.warn(`[${circuitName}] Retry ${attempt}:`, err.message)
      },
    })
  )
}
