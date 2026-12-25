// Nothing technical may reach a screen, whatever the phone, the network or the server says.
const assert = require('node:assert/strict')
const { test, beforeEach, afterEach } = require('node:test')
const compile = require('./load-module.cjs')

const net = compile('src/lib/network.ts')
const { NETWORK_TEXT: T, plainText, plainKey, failureText } = net
const real = { fetch: global.fetch, setTimeout: global.setTimeout, warn: console.warn }
let waits = []
beforeEach(() => {
  waits = []
  console.warn = () => {}
  net.reportConnection(null)
  // Retry waits pass at once; the 25-second limit never fires unless a test asks.
  global.setTimeout = (fn, ms, ...rest) => { waits.push(ms); return ms === 25_000 ? real.setTimeout(() => {}, 0) : real.setTimeout(fn, 0, ...rest) }
})
afterEach(() => { global.fetch = real.fetch; global.setTimeout = real.setTimeout; console.warn = real.warn })

const reply = (status, body, headers = { 'content-type': 'application/json' }) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers })
/** Answers each call with the next step; an Error is thrown. */
function serve(...steps) {
  const calls = []
  global.fetch = async (url, init) => { calls.push({ url, init }); const step = steps[Math.min(calls.length - 1, steps.length - 1)]; if (step instanceof Error) throw step; return step.clone() }
  return calls
}
const kind = k => e => e instanceof net.ConnectionError && e.kind === k && e.message === T[k]

// The words from a real phone (Teacher app).
const SCREENSHOT = 'fetch failed: java.net.UnknownHostException: Unable to resolve host "www.welearnyoulearn.com": No address associated with hostname'

test('The error from the teacher’s screenshot becomes a plain "no internet" message', async () => {
  assert.equal(plainText(SCREENSHOT), T.offline)
  serve(new Error(SCREENSHOT))
  await assert.rejects(net.request('https://x/api/teacher/attendance'), kind('offline'))
})

test('Android, iOS and browser connection errors are recognised', () => {
  const cases = {
    offline: ['Network request failed', 'Failed to fetch', 'fetch failed: java.net.ConnectException: Failed to connect to www.welearnyoulearn.com/76.76.21.21:443',
      'fetch failed: java.net.SocketException: Software caused connection abort', 'fetch failed: java.net.SocketException: Connection reset', 'fetch failed: java.io.IOException: unexpected end of stream on https://x/...',
      'fetch failed: The Internet connection appears to be offline.', 'fetch failed: The network connection was lost.', 'fetch failed: A server with the specified hostname could not be found.', 'net::ERR_INTERNET_DISCONNECTED'],
    slow: ['fetch failed: java.net.SocketTimeoutException: timeout', 'fetch failed: The request timed out.', 'java.net.SocketTimeoutException: failed to receive after 10000ms'],
    secure: ['fetch failed: javax.net.ssl.SSLHandshakeException: Chain validation failed', 'fetch failed: java.security.cert.CertPathValidatorException: Trust anchor for certification path not found.', 'fetch failed: An SSL error has occurred and a secure connection to the server cannot be made.'],
  }
  for (const [k, list] of Object.entries(cases)) for (const text of list) assert.equal(plainKey(text), k, text)
})

test('Code, database and phone-system wording never gets through', () => {
  for (const text of ['Internal Server Error', 'relation "students" does not exist', 'duplicate key value violates unique constraint "x"', "Cannot read property 'map' of undefined", 'undefined is not an object',
    'x.map is not a function', 'JSON Parse error: Unexpected character: <', 'java.lang.IllegalStateException: Not attached', "Call to function 'ExpoSharing.shareAsync' has been rejected.", 'timeout exceeded when trying to connect',
    'getaddrinfo ENOTFOUND db.supabase.co', '[object Object]', 'Error', '']) {
    assert.notEqual(plainKey(text), null, text)
  }
  assert.equal(plainText('Request failed (502)'), T.busy)
})

test('A school’s own wording is left alone', () => {
  for (const text of ['Already marked by Ms. X', 'Your leave request has been rejected by the school', 'This date is a holiday', 'Maths: marks must be between 0 and 50', 'Transfer certificate is not ready yet',
    'Attendance opens at 10:30:00 today', 'Fee head is not defined for this class', 'Invalid student ID or password', 'You have lost access to this chat', 'పాఠశాల ఈ రోజు మూసివేయబడింది', 'The exam has ended']) {
    assert.equal(plainText(text), text)
    assert.equal(failureText(400, text), text)
  }
})

test('Failed replies: our wording when the server has none fit to show', () => {
  assert.equal(failureText(500, 'relation "fees" does not exist'), T.server)
  assert.equal(failureText(500, 'GROQ_API_KEY missing'), T.server)
  assert.equal(failureText(503, 'The AI tutor is resting. Try again later.'), 'The AI tutor is resting. Try again later.')
  assert.equal(failureText(403, 'Forbidden'), T.access)
  assert.equal(failureText(401, 'Unauthorized'), T.signIn)
  assert.equal(failureText(404, undefined), T.missing)
  assert.equal(failureText(400, { fieldErrors: {} }), T.generic)
})

test('Reads are tried again after a drop or a busy server', async () => {
  let calls = serve(new Error('Network request failed'), reply(503, { error: 'x' }), reply(200, { ok: 1 }))
  assert.deepEqual((await net.request('https://x/api/a')).data, { ok: 1 })
  assert.equal(calls.length, 3)
  calls = serve(reply(502, '<html>Bad gateway</html>', { 'content-type': 'text/html' }))
  assert.equal((await net.request('https://x/api/a')).res.status, 502)
  assert.equal(calls.length, 3)
})

test('Retry-After is respected, up to ten seconds', async () => {
  serve(reply(503, {}, { 'content-type': 'application/json', 'retry-after': '4' }), reply(503, {}, { 'content-type': 'application/json', 'retry-after': '900' }), reply(200, {}))
  await net.request('https://x/api/a')
  assert.deepEqual(waits.filter(ms => ms !== 25_000), [4000, 10_000])
})

test('Writes are sent exactly once, whatever goes wrong', async () => {
  for (const step of [new Error('Network request failed'), new Error(SCREENSHOT), reply(503, {}), reply(502, {})]) {
    const calls = serve(step)
    await net.request('https://x/api/parent/fees', { method: 'POST', body: '{}' }).catch(() => null)
    assert.equal(calls.length, 1)
  }
})

test('A write that may have arrived says to check; one that never left says there is no internet', async () => {
  const post = path => net.request(`https://x${path}`, { method: 'POST', body: '{}' })
  serve(new Error('fetch failed: java.net.SocketException: Connection reset'))
  await assert.rejects(post('/api/parent/fees'), kind('unsure'))
  await assert.rejects(post('/api/parent/auth/login'), kind('offline'))
  serve(new Error(SCREENSHOT))
  await assert.rejects(post('/api/parent/fees'), kind('offline'))
})

test('A Wi-Fi sign-in page is never taken for data, on reads or writes', async () => {
  for (const method of ['GET', 'POST']) {
    serve(reply(200, '<html>Welcome to Cafe Wi-Fi</html>', { 'content-type': 'text/html; charset=utf-8' }))
    await assert.rejects(net.request('https://x/api/attendance', { method }), kind('blocked'))
  }
})

test('A reply cut off half-way is a lost connection, not an empty page', async () => {
  serve(reply(200, '{"students":[{"id":1'))
  await assert.rejects(net.request('https://x/api/a'), kind('offline'))
  serve(new Response(null, { status: 204 }))
  assert.deepEqual((await net.request('https://x/api/a', { method: 'DELETE' })).data, {})
})

test('The 25-second limit reads as slow internet, for a stuck reply too', async () => {
  global.setTimeout = (fn, ms) => real.setTimeout(fn, ms === 25_000 ? 5 : 0)
  global.fetch = (_url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(new Error('fetch failed: aborted'))))
  await assert.rejects(net.request('https://x/api/a'), kind('slow'))
  await assert.rejects(net.request('https://x/api/a', { method: 'PUT' }), kind('unsure'))
})

test('A screen cancelling its own request gets its own error, leaves nothing behind and stops the retries', async () => {
  const caller = new AbortController()
  let listening = 0
  const { addEventListener: add, removeEventListener: remove } = caller.signal
  caller.signal.addEventListener = (...a) => { listening++; return add.apply(caller.signal, a) }
  caller.signal.removeEventListener = (...a) => { listening--; return remove.apply(caller.signal, a) }
  serve(reply(200, {}))
  await net.request('https://x/api/a', { signal: caller.signal })
  assert.equal(listening, 0)
  let calls = 0
  const own = new Error('mine')
  global.fetch = async () => { calls++; caller.abort(); throw own }
  await assert.rejects(net.request('https://x/api/a', { signal: caller.signal }), e => e === own)
  assert.equal(calls, 1)
  assert.equal(listening, 0)
  assert.equal(net.connectionTrouble(), null)
})

test('The connection bar appears on a failure and clears on any answer, even a refusal', async () => {
  let changes = 0
  const off = net.onConnectionChange(() => { changes++ })
  serve(new Error(SCREENSHOT))
  await net.request('https://x/api/a').catch(() => null)
  assert.equal(net.connectionTrouble(), 'offline')
  await net.request('https://x/api/a').catch(() => null)
  assert.equal(changes, 1)
  serve(reply(401, {}))
  await net.request('https://x/api/a')
  assert.equal(net.connectionTrouble(), null)
  assert.equal(changes, 2)
  off()
})

test('Every message exists in Telugu too', () => {
  const { en, te } = compile('src/lib/i18n.ts', { '@/stores/session': {} }).TRANSLATIONS
  for (const group of ['network', 'connectionTitle']) {
    assert.deepEqual(Object.keys(te.ui[group]).sort(), Object.keys(en.ui[group]).sort())
    for (const [k, v] of Object.entries(te.ui[group])) assert.match(v, /[ఀ-౿]/, k)
  }
})

test('A sign-in page or error page is not mistaken for a textbook', () => {
  const { looksLikePdf } = compile('src/lib/books.ts', { 'expo-file-system': {}, 'expo-asset': {}, '@/lib/api': {} })
  const bytes = s => new TextEncoder().encode(s)
  assert.equal(looksLikePdf(bytes('%PDF-1.7\n...')), true)
  assert.equal(looksLikePdf(bytes('\n\n%PDF-1.4')), true)
  assert.equal(looksLikePdf(bytes('<!DOCTYPE html><title>Sign in</title>')), false)
})
