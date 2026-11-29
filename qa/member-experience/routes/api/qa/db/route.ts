import { executeQuery, type QueryPayload } from "@/lib/qa-fixtures/engine"

export async function POST(request: Request) {
  const payload = (await request.json()) as QueryPayload
  return Response.json(executeQuery(payload))
}
