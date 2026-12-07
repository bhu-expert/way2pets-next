import AuthShell from '@/components/auth/AuthShell'
import { ResetPasswordForm } from '@/components/auth/AuthForms'

export default function AdminResetPasswordPage() {
  return <AuthShell size="login"><ResetPasswordForm admin /></AuthShell>
}
