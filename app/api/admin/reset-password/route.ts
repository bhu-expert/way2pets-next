import { NextResponse } from 'next/server'
import { clearAdminSessionCookies } from '@/lib/admin'
import { isAllowedAdmin, revokeAuthSessions, updateAuthPassword, verifyPasswordRecovery } from '@/lib/supabase'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  const { tokenHash, password, confirmPassword } = body ?? {}
  if (typeof password !== 'string' || password.length < 8 || password !== confirmPassword) {
    return NextResponse.json({ success: false, message: 'Enter matching passwords of at least 8 characters.' }, { status: 400 })
  }
  const invalidLink = 'This reset link is invalid or has expired. Request a new link.'
  if (typeof tokenHash !== 'string' || !tokenHash || tokenHash.length > 256) {
    return NextResponse.json({ success: false, message: invalidLink }, { status: 400 })
  }

  try {
    const session = await verifyPasswordRecovery(tokenHash)
    if (!session?.access_token || !isAllowedAdmin(session.user?.email)) {
      return NextResponse.json({ success: false, message: invalidLink }, { status: 400 })
    }
    await updateAuthPassword(session.access_token, password)
    try {
      await revokeAuthSessions(session.access_token)
    } catch {
      console.error('Global sign-out could not be confirmed after admin password reset.')
      const res = NextResponse.json({ success: false, message: 'Your password changed, but we could not confirm sign-out on all devices. Contact support.' }, { status: 503 })
      clearAdminSessionCookies(res.cookies)
      return res
    }
    const res = NextResponse.json({ success: true })
    clearAdminSessionCookies(res.cookies)
    return res
  } catch {
    return NextResponse.json({ success: false, message: 'Could not complete the password reset. Request a new link and try again.' }, { status: 400 })
  }
}
