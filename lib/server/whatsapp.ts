export async function sendWhatsAppNotification(parameters: string[]) {
  const { WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_GRAPH_VERSION,
    WHATSAPP_NOTIFICATION_TEMPLATE, WHATSAPP_NOTIFICATION_RECIPIENTS } = process.env
  const recipients = [...new Set(WHATSAPP_NOTIFICATION_RECIPIENTS?.split(',')
    .map(number => number.trim().replace(/^\+/, ''))
    .filter(number => /^[1-9]\d{7,14}$/.test(number)))]

  if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID || !WHATSAPP_GRAPH_VERSION
    || !WHATSAPP_NOTIFICATION_TEMPLATE || !recipients.length) {
    console.warn('WhatsApp is not configured; skipped enquiry or booking notification.')
    return
  }

  const url = `https://graph.facebook.com/${encodeURIComponent(WHATSAPP_GRAPH_VERSION)}/${encodeURIComponent(WHATSAPP_PHONE_NUMBER_ID)}/messages`
  const bodyParameters = parameters.map(value => ({
    type: 'text',
    text: Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, 500).join(''),
  }))

  await Promise.all(recipients.map(async to => {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to,
          type: 'template',
          template: {
            name: WHATSAPP_NOTIFICATION_TEMPLATE,
            language: { code: 'en' },
            components: [{ type: 'body', parameters: bodyParameters }],
          },
        }),
      })
      if (!response.ok) console.error(`WhatsApp notification rejected (HTTP ${response.status}).`)
    } catch {
      console.error('WhatsApp notification request failed.')
    }
  }))
}
