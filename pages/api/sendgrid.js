import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_TOKEN)

const escapeHtml = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// A single plain address: no display name, list or line break
const isEmail = (value) =>
  typeof value === 'string' &&
  value.length <= 254 &&
  /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/.test(
    value
  )

async function sendEmail(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // The recipient must never come from the request: this route is public.
  const to = process.env.CONTACT_EMAIL
  if (!to) {
    console.error('CONTACT_EMAIL is not set, contact form email not sent')
    return res.status(500).json({ error: 'Email is not configured' })
  }

  const { message, replyTo, trap, fileBase64, filename, extension } =
    req.body || {}

  // Honeypot filled in: pretend it worked so the bot does not adapt
  if (trap) {
    console.warn('Contact form: honeypot filled in, message dropped')
    return res.status(200).json({ error: '' })
  }

  if (typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Invalid message' })
  }

  let attachments = []
  if (fileBase64) {
    if (typeof fileBase64 !== 'string' || typeof filename !== 'string') {
      return res.status(400).json({ error: 'Invalid attachment' })
    }
    attachments = [
      {
        content: fileBase64,
        filename,
        contentType:
          typeof extension === 'string' && extension ? extension : undefined,
      },
    ]
  }

  try {
    // Resend reports API failures in `error` instead of throwing
    const { error } = await resend.emails.send({
      to,
      from: 'go@d-starter.fr', // your website email address here
      // An invalid address must not prevent the message from being delivered
      replyTo: isEmail(replyTo) ? replyTo : undefined,
      subject: 'Nouveau message depuis votre site',
      html: `<div>${escapeHtml(message).replace(/\r?\n/g, '<br>')}</div>`,
      attachments,
    })
    if (error) throw new Error(error.message)
  } catch (error) {
    console.error('Contact form email failed:', error.message)
    return res.status(500).json({ error: 'Email could not be sent' })
  }

  return res.status(200).json({ error: '' })
}

export default sendEmail
