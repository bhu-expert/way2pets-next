This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

### Enquiry and booking notifications

Set `ENQUIRY_NOTIFICATION_EMAIL` to the inbox for Contact, Find a Pet and
Boarding submissions. The existing `EMAIL_USER` and `EMAIL_PASS` SMTP
settings send the full submission. If the recipient is unset, these emails
use the existing admin notification address.

To send WhatsApp notifications for those same forms, set these server-side
environment variables in the deployment:

| Variable | Value |
| --- | --- |
| `WHATSAPP_NOTIFICATION_RECIPIENTS` | Comma-separated international recipient numbers, including the country codes |
| `WHATSAPP_ACCESS_TOKEN` | Meta Cloud API token with WhatsApp messaging permission |
| `WHATSAPP_PHONE_NUMBER_ID` | Cloud API sender's Phone Number ID |
| `WHATSAPP_GRAPH_VERSION` | Supported Graph API version for the Meta app, including the leading `v` |
| `WHATSAPP_NOTIFICATION_TEMPLATE` | Name of the approved English (`en`) WhatsApp template |

The template needs five positional body parameters in this order. Use
separate body lines for the labels and keep the final placeholder followed
by static text.

```text
New Way2Pets website submission
Type: {{1}}
Name: {{2}}
Contact number: {{3}}
Summary: {{4}}
Admin dashboard: {{5}}
Sign in to view the full submission.
```

The WhatsApp summary includes the enquiry topic and message or the pet
name and boarding dates. The admin dashboard has the full record. Use a
Cloud API sender distinct from the recipient numbers.

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
