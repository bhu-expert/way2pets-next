import { sendAdminEmail } from '@/lib/email'
import { absoluteUrl } from '@/lib/site'
import { sendWhatsAppNotification } from './whatsapp'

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
  const emailDelivery = sendAdminEmail(subject, text, recipient).catch(() => {
    console.error(`${payload.formType} email notification failed.`)
  })

  if (!isEnquiryOrBooking) return emailDelivery

  const { fields } = payload
  const detailFields = payload.formType === 'Boarding booking'
    ? [fields.pet_name, fields.check_in_date, fields.check_out_date]
    : [fields.topic, fields.message]
  const details = detailFields.filter(value => typeof value === 'string' && value.trim()).join(' | ')
  await Promise.all([
    emailDelivery,
    sendWhatsAppNotification([
      payload.formType,
      String(fields.name || fields.owner_name || 'Not provided'),
      payload.userMobile || 'Not provided',
      details || 'See the admin dashboard',
      adminUrl,
    ]),
  ])
}
