import { NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Check logged-in user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please login first.' },
        { status: 401 }
      )
    }

    // Get shop details from request
    const body = await request.json()

    const { name, description, category, phone, address, city } = body

    if (!name || !category) {
      return NextResponse.json(
        { error: 'Shop name and category are required.' },
        { status: 400 }
      )
    }

    // Save business in Supabase
    const { data, error } = await supabase
      .from('businesses')
      .insert({
        owner_id: user.id,
        name,
        description,
        category,
        phone,
        address,
        city,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { message: 'Business created successfully!', business: data },
      { status: 201 }
    )

  } catch {
    return NextResponse.json(
      { error: 'Something went wrong.' },
      { status: 500 }
    )
  }
}