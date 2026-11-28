import { createClient } from "@/lib/supabase/server"

export async function POST() {
  const supabase = await createClient()
  return Response.json(await supabase.auth.getUser())
}
