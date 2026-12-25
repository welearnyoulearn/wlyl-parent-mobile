const assert = require('node:assert/strict')
const { test } = require('node:test')
const compile = require('./load-module.cjs')

// The React Compiler reuses has('x') while `has` is the same function: it must change when the plan loads.
test('Plan features are hidden until the plan loads, then `has` is a new function with the new answers', () => {
  const { useSession, canOpen } = compile('src/stores/session.ts', {
    'zustand/middleware': { persist: init => init, createJSONStorage() {} },
    '@react-native-async-storage/async-storage': {},
    '@/lib/api': { ApiError: class extends Error {}, onApiError() {}, api: async () => ({}), post: async () => ({}) },
    '@/lib/push': { unregisterPush: async () => {} }, '@/lib/attendance-outbox': { clearRosters: async () => {} }, '@/lib/books': { clearBooks() {} },
    '@/lib/request-cache': { clearRequestCache() {}, accountGeneration: () => 1 },
  })
  useSession.setState({ me: { id: 7, school_id: 3 } })
  const before = useSession.getState().has
  assert.equal(before('attendance'), false)
  assert.equal(canOpen('attendance'), true, 'a tap that opens the app is not turned away before the plan is known')
  useSession.setState({ features: new Set(['attendance']) })
  const after = useSession.getState().has
  assert.notEqual(after, before)
  assert.equal(after('attendance'), true)
  assert.equal(after('exam-marks'), false)
  assert.equal(canOpen('exam-marks'), false)
  useSession.setState({ theme: 'dark' })
  assert.equal(useSession.getState().has, after, 'unrelated changes keep it')
})
