import { qaState } from "@/lib/qa-fixtures/engine"

type Context = { params: Promise<{ path: string[] }> }

export async function POST(request: Request, { params }: Context) {
  const { path } = await params
  const body = new Uint8Array(await request.arrayBuffer())
  qaState().files.set(path.join("/"), { type: request.headers.get("content-type") ?? "application/octet-stream", body })
  return Response.json({ ok: true })
}

export async function GET(_request: Request, { params }: Context) {
  const { path } = await params
  const file = qaState().files.get(path.join("/"))
  if (!file) return new Response("Not found", { status: 404 })
  return new Response(file.body, { headers: { "Content-Type": file.type, "Cache-Control": "no-store" } })
}
