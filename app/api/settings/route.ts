import { NextResponse } from 'next/server'
import { notificationsState } from '@/utils/notificationsState'

const VALID_USER = 'user'
const VALID_PASS = '1234'

export async function GET() {
  return NextResponse.json({ enabled: notificationsState.enabled })
}

export async function POST(req: Request) {
  const { username, password, enabled } = await req.json()

  if (username !== VALID_USER || password !== VALID_PASS) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  notificationsState.enabled = Boolean(enabled)
  return NextResponse.json({ enabled: notificationsState.enabled })
}

