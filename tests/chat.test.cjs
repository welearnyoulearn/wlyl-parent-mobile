const assert = require('node:assert/strict')
const { test } = require('node:test')
const compile = require('./load-module.cjs')

// Teacher Chat (platform #558/#575) and Student Search (#538): the parent side's pure rules.
const chat = compile('src/lib/chat.ts')

test('A tick says how far the other side has got: sent, delivered, read', () => {
  const other = { deliveredId: 7, readId: 5 }
  assert.equal(chat.tickFor(4, other), 'read')
  assert.equal(chat.tickFor(5, other), 'read')
  assert.equal(chat.tickFor(6, other), 'delivered')
  assert.equal(chat.tickFor(8, other), 'sent')
})
test('A parent sees both sides: each message is measured against whoever did not send it', () => {
  const cursors = { student: { deliveredId: 10, readId: 10 }, teacher: { deliveredId: 3, readId: 0 } }
  assert.equal(chat.parentTick({ id: 3, sender: 'student' }, cursors), 'delivered') // the teacher's app has it, unread
  assert.equal(chat.parentTick({ id: 9, sender: 'teacher' }, cursors), 'read') // the child has read it
})
test('A teacher row holds the doubts with the same student and subject, ignoring case', () => {
  const list = { contacts: [], threads: [
    { id: 1, studentId: 1, subject: 'Maths' }, { id: 2, studentId: 1, subject: 'maths' },
    { id: 3, studentId: 1, subject: 'Science' }, { id: 4, studentId: 2, subject: 'Maths' },
  ] }
  assert.deepEqual(chat.sessionsOf(list, { studentId: 1, subject: 'MATHS' }).map(t => t.id), [1, 2])
})

const stub = {
  'expo-device': {}, 'expo-constants': { default: { executionEnvironment: 'standalone' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
  'react-native': { Platform: { OS: 'web' } }, '@/lib/api': { api: async () => null },
  '@/lib/i18n': { TRANSLATIONS: {} }, '@/stores/session': { useSession: () => ({}) },
}
const push = compile('src/lib/push.ts', stub)
test('A teacher chat push opens Teacher chats; other pushes keep their link', () => {
  assert.equal(push.routeForPush('/notifications', 'chat_parent_reply'), '/teacher-chat')
  assert.equal(push.routeForPush('/notifications', 'chat_parent_summary'), '/teacher-chat')
  assert.equal(push.routeForPush('/exams', 'exam_scheduled'), '/exams')
  assert.equal(push.routeForPush('/somewhere-else', 'other'), '/notifications')
  assert.equal(push.routeForPush(undefined), '/notifications')
})

test('A push never opens a screen the school plan leaves out', () => {
  const noFees = f => f !== 'fee-management' && f !== 'teacher-chat'
  assert.equal(push.routeForPush('/fees', 'fee_due', noFees), '/notifications')
  assert.equal(push.routeForPush('/notifications', 'chat_parent_reply', noFees), '/notifications')
  assert.equal(push.routeForPush('/exams', 'exam_scheduled', noFees), '/exams')
})
