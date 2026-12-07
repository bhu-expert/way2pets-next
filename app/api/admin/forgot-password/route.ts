import { after } from 'next/server'
import { absoluteUrl } from '@/lib/site'
import { isAllowedAdmin, sendPasswordRecovery } from '@/lib/supabase'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+$/.test(email)) {
    return Response.json({ success: false, message: 'Enter a valid email address.' }, { status: 400 })
  }

  // Keep provider latency and rate-limit responses out of the public response.
  after(async () => {
    if (!isAllowedAdmin(email)) return
    try {
      await sendPasswordRecovery(email, absoluteUrl('/admin/reset-password'))
    } catch {
      console.warn('Supabase did not accept the admin recovery request.')
    }
  })
  return Response.json({ success: true, message: 'If this email belongs to an admin account, you will receive a password reset link.' })
}
