import { sendAdminEmail } from '@/lib/email'
import { absoluteUrl } from '@/lib/site'

export type NotificationPayload = {
  formType: 'Contact form' | 'Find a Pet enquiry' | 'Boarding booking' | 'Pet registration'
  sourcePage?: string | null
  userEmail?: string | null
  userMobile?: string | null
  userId?: string | null
  adminLink: '/admin/leads' | '/admin/bookings' | '/admin/pet-registrations'
  fields: Record<string, unknown>
}

export async function notifyPublicForm(payload: NotificationPayload) {
  const isEnquiryOrBooking = payload.formType !== 'Pet registration'
  const adminUrl = absoluteUrl(payload.adminLink)
  const subject = `New ${payload.formType}: ${payload.userEmail || payload.userMobile || 'Way2Pets request'}`
  const text = [
    `Form type: ${payload.formType}`,
    `Submitted: ${new Date().toISOString()}`,
    `Source page: ${payload.sourcePage || 'N/A'}`,
    `User email: ${payload.userEmail || 'N/A'}`,
    `User mobile: ${payload.userMobile || 'N/A'}`,
    `User ID: ${payload.userId || 'Guest'}`,
    `Admin link: ${adminUrl}`,
    '',
    'Submitted fields:',
    JSON.stringify(payload.fields, null, 2),
  ].join('\n')

  const recipient = isEnquiryOrBooking ? process.env.ENQUIRY_NOTIFICATION_EMAIL?.trim() : undefined
  try {
    await sendAdminEmail(subject, text, recipient)
  } catch {
    console.error(`${payload.formType} email notification failed.`)
  }
}
