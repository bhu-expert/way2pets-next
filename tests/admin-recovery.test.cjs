require('./helpers.cjs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const next = require('next/server')

// Use an isolated provider configuration for these route tests.
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://auth.example.test'
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'test-key'
process.env.NEXT_PUBLIC_SITE_URL = 'https://site.example.test'
process.env.ADMIN_EMAIL = 'admin@example.test'
const { POST: requestLink } = require('../app/api/admin/forgot-password/route.ts')
const { POST: resetPassword } = require('../app/api/admin/reset-password/route.ts')
const { POST: signIn } = require('../app/api/admin/login/route.ts')
const { proxy } = require('../proxy.ts')

function post(body) {
  return new Request('https://other.example.test/', { method: 'POST', body: JSON.stringify(body) })
}

test('request uses the configured site, sends only for the admin, and masks provider throttling and failures', async (t) => {
  const pending = []
  t.mock.method(next, 'after', (fn) => pending.push(fn))
  t.mock.method(console, 'warn', () => {})
  const statuses = [200, 429, 500]
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: new URL(url), init })
    return new Response(null, { status: statuses.shift() })
  })
  const confirmations = []
  for (const email of ['customer@example.test', 'missing@example.test', ' ADMIN@example.test ', process.env.ADMIN_EMAIL, process.env.ADMIN_EMAIL]) {
    const res = await requestLink(post({ email }))
    assert.equal(res.status, 200)
    confirmations.push(await res.text())
    await pending.shift()()
  }
  assert.equal(new Set(confirmations).size, 1)
  assert.equal(calls.length, 3)
  for (const { url, init } of calls) {
    assert.equal(url.pathname, '/auth/v1/recover')
    assert.equal(url.searchParams.get('redirect_to'), 'https://site.example.test/admin/reset-password')
    assert.deepEqual(JSON.parse(init.body), { email: process.env.ADMIN_EMAIL })
  }
  assert.equal((await requestLink(post({ email: 'bad' }))).status, 400)
  assert.equal(pending.length, 0)
})

const reset = { tokenHash: 'email-proof', password: 'new-password', confirmPassword: 'new-password' }

test('validates the password and requires recovery proof before contacting Supabase', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch')
  for (const body of [{ ...reset, confirmPassword: 'different' }, { ...reset, password: 'short', confirmPassword: 'short' }, { ...reset, tokenHash: null, accessToken: 'ordinary-login' }]) {
    assert.equal((await resetPassword(post(body))).status, 400)
  }
  assert.equal(fetch.mock.callCount(), 0)
})

test('uses the provider recovery grant exactly once, updates the verified admin, and requests global sign-out', async (t) => {
  const calls = []
  let redeemed = false
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const path = url.replace(process.env.NEXT_PUBLIC_SUPABASE_URL, '')
    calls.push(path)
    if (path === '/auth/v1/verify') {
      assert.deepEqual(JSON.parse(init.body), { type: 'recovery', token_hash: reset.tokenHash })
      if (redeemed) return new Response(null, { status: 403 })
      redeemed = true
      return Response.json({ access_token: 'recovery-session', user: { email: process.env.ADMIN_EMAIL } })
    }
    assert.equal(init.headers.Authorization, 'Bearer recovery-session')
    if (path === '/auth/v1/user') {
      assert.equal(init.method, 'PUT')
      assert.deepEqual(JSON.parse(init.body), { password: reset.password })
      return Response.json({ email: process.env.ADMIN_EMAIL })
    }
    assert.equal(init.method, 'POST')
    return new Response(null, { status: 204 })
  })
  const res = await resetPassword(post(reset))
  assert.deepEqual(await res.json(), { success: true })
  for (const name of ['w2p_admin_session', 'w2p_admin_refresh']) {
    assert.equal(res.cookies.get(name).maxAge, 0)
  }
  assert.equal((await resetPassword(post(reset))).status, 400)
  assert.deepEqual(calls, ['/auth/v1/verify', '/auth/v1/user', '/auth/v1/logout?scope=global', '/auth/v1/verify'])
})

test('rejects expired links and verified users outside the current admin allowlist', async (t) => {
  const replies = [new Response(null, { status: 403 }), Response.json({ access_token: 'other', user: { email: 'customer@example.test' } })]
  const fetch = t.mock.method(globalThis, 'fetch', async () => replies.shift())
  for (let i = 0; i < 2; i++) assert.equal((await resetPassword(post(reset))).status, 400)
  assert.ok(fetch.mock.calls.every(({ arguments: [url] }) => url.endsWith('/auth/v1/verify')))
})

test('reports partial completion when the provider cannot confirm global logout', async (t) => {
  t.mock.method(console, 'error', () => {})
  const replies = [Response.json({ access_token: 'verified', user: { email: process.env.ADMIN_EMAIL } }), Response.json({}), new Response(null, { status: 503 })]
  t.mock.method(globalThis, 'fetch', async () => replies.shift())
  const res = await resetPassword(post(reset))
  assert.equal(res.status, 503)
  assert.equal((await res.json()).success, false)
  assert.equal(res.cookies.get('w2p_admin_session').maxAge, 0)
})

test('signed-out admins can reach recovery pages while protected pages still redirect to sign-in', async () => {
  for (const path of ['/admin/login', '/admin/forgot-password', '/admin/reset-password']) {
    assert.equal((await proxy(new next.NextRequest('https://site.example.test' + path))).status, 200)
  }
  const dashboard = await proxy(new next.NextRequest('https://site.example.test/admin/dashboard'))
  assert.equal(dashboard.headers.get('location'), 'https://site.example.test/admin/login')
})

test('admin sign-in still sets both cookies for the allowlisted user and rejects a customer', async (t) => {
  let email = process.env.ADMIN_EMAIL
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.endsWith('/logout?scope=global')) return new Response(null, { status: 204 })
    assert.ok(url.endsWith('/token?grant_type=password'))
    return Response.json({ access_token: 'access', refresh_token: 'refresh', user: { email } })
  })
  const admin = await signIn(post({ email, password: 'test-password' }))
  assert.equal(admin.status, 200)
  assert.equal(admin.cookies.get('w2p_admin_session').value, 'access')
  assert.equal(admin.cookies.get('w2p_admin_refresh').value, 'refresh')
  email = 'customer@example.test'
  const customer = await signIn(post({ email, password: 'test-password' }))
  assert.equal(customer.status, 403)
  assert.equal(customer.cookies.get('w2p_admin_session').maxAge, 0)
})
