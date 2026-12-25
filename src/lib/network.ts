// Everything that can go wrong between the phone and the school server, in one place, so no screen ever shows
// "java.net.UnknownHostException", "Request failed (502)" or database text. The parent, student and teacher apps
// share this file.
//  - reads (GET) are tried again by themselves; writes are sent exactly once (a payment must never go twice);
//  - every failure leaves here with plain wording.

export const NETWORK_TEXT = {
  offline: 'We can’t reach the internet. Check your connection and try again.',
  slow: 'This is taking too long. Your internet may be slow. Please try again.',
  unsure: 'The connection dropped before we got a reply. Please check whether it was saved before trying again.',
  blocked: 'Your Wi-Fi is blocking the connection. It may need you to sign in to the network first.',
  secure: 'We couldn’t make a safe connection. Check your phone’s date and time, or try another network.',
  server: 'Something went wrong on our side. Please try again in a moment.',
  busy: 'The server is busy right now. Please try again in a minute.',
  tries: 'Too many tries. Please wait a minute and try again.',
  signIn: 'Your session has ended. Please sign in again.',
  access: 'You do not have access to this.',
  missing: 'We could not find what you were looking for.',
  tooLarge: 'This file is too large. Please choose a smaller one.',
  generic: 'Something went wrong. Please try again.',
} as const
export type NetworkKey = keyof typeof NETWORK_TEXT
/** Short titles for the failures that are about the connection rather than the school server. */
export const CONNECTION_TITLE = {
  offline: 'No internet connection',
  slow: 'Your internet is slow',
  unsure: 'The connection dropped',
  blocked: 'Your Wi-Fi is blocking the app',
  secure: 'No safe connection',
} as const
export type ConnectionKind = keyof typeof CONNECTION_TITLE
export const isConnectionKey = (key: NetworkKey | null): key is ConnectionKind => key !== null && key in CONNECTION_TITLE

/** No usable answer came back. Not an ApiError on purpose: nothing was refused, so it is safe to keep and resend. */
export class ConnectionError extends Error {
  constructor(public kind: ConnectionKind) { super(NETWORK_TEXT[kind]); this.name = 'ConnectionError' }
}

// What Android (OkHttp), iOS (NSURLSession) and browsers say when there is no answer.
const SECURE = /\bssl|sslhandshake|certpath|invalid certificate|certificate (for this server|verify|has expired)|chain validation|secure connection|trust anchor|cleartext/i
const TIMED_OUT = /timed? ?out|timeoutexception|\btimeout\b.*(exceeded|ms)|after \d+ ?ms|fetch failed: timeout/i
const NOT_SENT = /unable to resolve host|unknownhost|no address associated|failed to connect|connectexception|connection refused|no route to host|network is unreachable|noroutetohost|specified hostname could not be found|could not connect to the server|appears to be offline|data connection is not currently allowed|internet_disconnected|name_not_resolved|enotfound|eai_again|econnrefused|enetunreach/i
const CONNECTION = /network request failed|failed to fetch|fetch failed|network error|load failed|network connection was lost|connection (was )?(reset|closed|abort|lost)|connection abort|connectionreset|socketexception|socket (is )?closed|end of stream|stream was reset|econnreset|socket hang up|\bERR_(NETWORK|INTERNET|CONNECTION|NAME|ADDRESS)[A-Z_]*/i

// Code, database and phone-system wording that means nothing to a family or a teacher.
const TECHNICAL = /internal server error|unexpected (token|end of|character)|json parse error|violates|duplicate key|relation "|column "|syntax error|deadlock|statement timeout|timeout exceeded|connection terminated|too many clients|max clients|\bE(CONN\w+|TIMEDOUT|NOTFOUND|AI_AGAIN|PIPE|NOENT|ACCES)\b|cannot (read|set) propert|is not a function|is not iterable|^\S+ is not defined$|\bundefined\b|null object|invalid input syntax|getaddrinfo|unknown error|permission denied for|password authentication|prepared statement|SQLSTATE|cannot destructure|\.(js|tsx?|java|kt):\d+|\[object |\bjavax?\.\w|kotlin\.|okhttp|android\.\w+\.|\bcom\.\w+\.|\w+Exception\b|Error Domain=|kCFError|NSURL|call to function|calling the '|^\s*(server |type|range|syntax)?error\s*$/i
// Setting names such as GROQ_API_KEY: only a server failure would leak one.
const SETTING_NAME = /\b[A-Z][A-Z0-9]*(_[A-Z0-9]+)+\b/
const BARE_STATUS = /^(unauthori[sz]ed|forbidden|not found|bad request|method not allowed|too many requests|service unavailable|bad gateway|gateway time-?out)\.?$/i

/** What kind of connection trouble a raw message describes, or null if it isn't one. */
function connectionKind(text: string): ConnectionKind | null {
  if (NOT_SENT.test(text)) return 'offline'
  if (SECURE.test(text) && (CONNECTION.test(text) || /exception|error|handshake/i.test(text))) return 'secure'
  if (/exception|fetch failed|request timed out/i.test(text) && TIMED_OUT.test(text)) return 'slow'
  return CONNECTION.test(text) ? 'offline' : null
}

const KNOWN = new Map<string, NetworkKey>((Object.keys(NETWORK_TEXT) as NetworkKey[]).map(k => [NETWORK_TEXT[k], k]))

/**
 * Which of our own messages should stand in for `text`, or null when `text` is already fit to show (a school's own
 * wording such as "This date is a holiday"). The last check before anything reaches a screen.
 */
export function plainKey(text: string): NetworkKey | null {
  const known = KNOWN.get(text)
  if (known) return known
  const failed = /^request failed \((\d+)\)$/i.exec(text.trim())
  if (failed) return statusKey(Number(failed[1]))
  return connectionKind(text) ?? (!text.trim() || TECHNICAL.test(text) ? 'generic' : null)
}

/** `text`, or our own plain wording when it is technical. English; the parent app translates by key. */
export function plainText(text: string): string {
  const key = plainKey(text)
  return key ? NETWORK_TEXT[key] : text
}

export function statusKey(status: number): NetworkKey {
  if (status === 401) return 'signIn'
  if (status === 403) return 'access'
  if (status === 404 || status === 410) return 'missing'
  if (status === 408 || status === 504) return 'slow'
  if (status === 413) return 'tooLarge'
  if (status === 429) return 'tries'
  if (status === 502 || status === 503) return 'busy'
  return status >= 500 ? 'server' : 'generic'
}

/** The server's own wording when it is meant for people, otherwise ours for that status. */
export function failureText(status: number, text: unknown): string {
  const ours = NETWORK_TEXT[statusKey(status)]
  if (typeof text !== 'string' || BARE_STATUS.test(text.trim())) return ours
  if (status >= 500 && SETTING_NAME.test(text)) return ours
  return plainKey(text) ? ours : text
}

// ── Is the server answering? ────────────────────────────────────────────────
// Set by every request, read by the strip at the bottom of the app (components/connection-strip.tsx).
let trouble: ConnectionKind | null = null
const listeners = new Set<() => void>()
export const connectionTrouble = () => trouble
export function onConnectionChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export function reportConnection(next: ConnectionKind | null) {
  if (next === trouble) return
  trouble = next
  listeners.forEach(l => l())
}

// ── Sending ─────────────────────────────────────────────────────────────────
const TIMEOUT_MS = 25_000
const RETRY_DELAYS = [600, 1800]
const GATEWAY = new Set([502, 503, 504])
// Nothing is saved by these, so "check whether it was saved" would only confuse.
const NOTHING_TO_SAVE = /\/auth\/(login|logout|forgot-password)|\/api\/help\/ask/

const header = (res: Response, name: string) => res.headers?.get?.(name) ?? ''

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => { clearTimeout(timer); reject(new Error('Aborted')) }
    const timer = setTimeout(() => { signal.removeEventListener('abort', stop); resolve() }, ms)
    signal.addEventListener('abort', stop, { once: true })
  })
}

async function readBody(res: Response): Promise<unknown> {
  if (res.status === 204) return {}
  try { return await res.json() } catch (error) {
    // The answer was cut off part-way (or cancelled): that is a lost connection, not an empty reply.
    if (!(error instanceof SyntaxError)) throw error
    if (!res.ok) return {}
    // A page instead of data: a Wi-Fi sign-in page answered in the server's place.
    if (header(res, 'content-type').includes('text/html')) throw new ConnectionError('blocked')
    if (header(res, 'content-type').includes('json') && header(res, 'content-length') !== '0') throw error
    return {}
  }
}

/**
 * Sends one request to the school server and reads the JSON answer, whatever the status. Throws ConnectionError when
 * no usable answer came back; if the caller's own signal cancelled it, the original error is passed on instead.
 */
export async function request(url: string, init: RequestInit = {}): Promise<{ res: Response; data: unknown }> {
  const caller = init.signal
  const method = (init.method ?? 'GET').toUpperCase()
  const isRead = method === 'GET' || method === 'HEAD'
  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort()
  if (caller?.aborted) cancel()
  caller?.addEventListener('abort', cancel)
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, TIMEOUT_MS)
  const fail = (kind: ConnectionKind) => {
    reportConnection(kind)
    return new ConnectionError(kind)
  }
  const mayBeSaved = !isRead && !NOTHING_TO_SAVE.test(url)
  try {
    for (let attempt = 0; ; attempt++) {
      const canRetry = isRead && attempt < RETRY_DELAYS.length
      let wait = 0
      try {
        const res = await fetch(url, { ...init, signal: controller.signal })
        if (!(canRetry && GATEWAY.has(res.status))) {
          const data = await readBody(res)
          reportConnection(null)
          return { res, data }
        }
        wait = Math.min(Number(header(res, 'retry-after')) * 1000 || 0, 10_000)
      } catch (error) {
        if (caller?.aborted) throw error
        if (timedOut) throw fail(mayBeSaved ? 'unsure' : 'slow')
        if (error instanceof ConnectionError) throw fail(error.kind)
        if (!canRetry) {
          // Whatever the phone called it (iOS even translates its wording), no answer came back.
          const text = error instanceof Error ? error.message : String(error)
          const kind = connectionKind(text) ?? 'offline'
          throw fail(mayBeSaved && kind !== 'secure' && !NOT_SENT.test(text) ? 'unsure' : kind)
        }
      }
      try { await pause(Math.max(RETRY_DELAYS[attempt] ?? 0, wait), controller.signal) } catch (error) {
        if (caller?.aborted) throw error
        throw fail('slow')
      }
    }
  } finally {
    clearTimeout(timer)
    caller?.removeEventListener('abort', cancel)
  }
}
