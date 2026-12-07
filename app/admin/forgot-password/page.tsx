import AuthShell from '@/components/auth/AuthShell'
import { ForgotPasswordForm } from '@/components/auth/AuthForms'

export default function AdminForgotPasswordPage() {
  return <AuthShell size="login"><ForgotPasswordForm admin /></AuthShell>
}
