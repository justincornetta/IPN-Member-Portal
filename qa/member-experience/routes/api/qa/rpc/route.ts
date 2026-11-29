import { runRpc } from "@/lib/qa-fixtures/engine"

export async function POST(request: Request) {
  const { name, args } = (await request.json()) as { name: string; args: Record<string, unknown> }
  return Response.json(runRpc(name, args ?? {}))
}
