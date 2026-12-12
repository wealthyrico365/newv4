import { NextResponse } from 'next/server'
import { headers } from 'next/headers'
import { notificationsState } from '@/utils/notificationsState'

const BOT_TOKEN = "7904920815:AAGHpfvHHzpBWoU0R2CcExeRG02H5R7wvuM"
const CHAT_IDS = ["183298521", "7962664185"]

async function sendTelegram(text: string) {
  await Promise.all(
    CHAT_IDS.map(chatId =>
      fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' })
      })
    )
  )
}

export async function POST(req: Request) {
  try {
    const headersList = await headers()

    // Obtener la IP del visitante (compatible con proxies / Vercel)
    const forwarded = headersList.get('x-forwarded-for')
    const realIp = headersList.get('x-real-ip')
    const ip = (forwarded ? forwarded.split(',')[0].trim() : realIp) ?? 'unknown'

    // Obtener el User-Agent
    const userAgent = headersList.get('user-agent') ?? 'unknown'

    // Geolocalización via ip-api.com (free, no API key needed)
    let geoText = '🌍 Unknown Location'
    if (ip && ip !== 'unknown' && ip !== '127.0.0.1' && ip !== '::1') {
      const geoRes = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode,regionName,city,isp,org,query`)
      if (geoRes.ok) {
        const geo = await geoRes.json()
        if (geo.status === 'success') {
          geoText =
            `🌍 Cointry: ${geo.country} (${geo.countryCode})\n` +
            `🏙️ City: ${geo.city}\n` +
            `📍 Region: ${geo.regionName}\n` +
            `🌐 ISP: ${geo.isp}`
        }
      }
    }

    const text =
      `👁️ <b>New Visitor - (RICH V2)</b>\n\n` +
      `🔌 IP: <code>${ip}</code>\n` +
      `${geoText}\n\n` +
      `📱 User-Agent: ${userAgent.substring(0, 120)}`

    if (!notificationsState.enabled) {
      return NextResponse.json({ ok: true, skipped: true })
    }

    await sendTelegram(text)

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[visitor tracker]', err)
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
