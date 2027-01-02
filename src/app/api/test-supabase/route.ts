import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function GET() {
  try {
    const supabase = await createClient()

    const { data, error } = await supabase
      .from('businesses')
      .select('id')
      .limit(1)

    if (error) {
      return NextResponse.json({
        connected: false,
        message: error.message,
      })
    }

    return NextResponse.json({
      connected: true,
      message: 'Supabase connection successful!',
      data,
    })
  } catch (error) {
    return NextResponse.json({
      connected: false,
      message: 'Connection test failed',
    }, { status: 500 })
  }
}