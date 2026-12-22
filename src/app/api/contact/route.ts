import { Resend } from 'resend'
import { NextResponse } from 'next/server'

// Longest we accept for each field. Everything is optional-chained to a string first, because this
// is a public form and the body can be anything.
const LIMITS = { name: 120, email: 200, organisation: 200, message: 5000 } as const

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null)
  const input = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const field = (key: keyof typeof LIMITS) => (typeof input[key] === 'string' ? input[key].trim() : '')
  const name = field('name')
  const email = field('email')
  const organisation = field('organisation')
  const message = field('message')

  if (!name || !email || !message) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 })
  }
  const tooLong = (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).find((key) => field(key).length > LIMITS[key])
  if (tooLong) {
    return NextResponse.json({ error: `Please shorten your ${tooLong} (${LIMITS[tooLong]} characters at most)` }, { status: 400 })
  }

  if (!process.env.RESEND_API_KEY || !process.env.CONTACT_EMAIL) {
    return NextResponse.json({ error: 'Contact form is not configured' }, { status: 503 })
  }

  try {
    // Resend returns failures instead of throwing them. Without this check a message that was
    // never sent still told the visitor it had been.
    const { error } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'ISR Contact Form <onboarding@resend.dev>',
      to: process.env.CONTACT_EMAIL,
      replyTo: email,
      subject: `ISR Contact: ${name}${organisation ? ` (${organisation})` : ''}`.replace(/\s+/g, ' '),
      text: `Name: ${name}\nEmail: ${email}\nOrganisation: ${organisation || 'N/A'}\n\nMessage:\n${message}`,
    })
    if (error) throw error
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('contact form message not sent', error)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
