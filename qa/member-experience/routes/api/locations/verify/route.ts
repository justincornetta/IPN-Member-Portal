// Local preview: geocoding providers are not reachable, so answer from a short list.
const KNOWN: Record<string, [number, number]> = {
  "boston": [42.3601, -71.0589], "new york": [40.7128, -74.006], "chicago": [41.8781, -87.6298],
  "san francisco": [37.7749, -122.4194], "austin": [30.2672, -97.7431], "denver": [39.7392, -104.9903],
  "portland": [45.5152, -122.6784], "seattle": [47.6062, -122.3321], "toronto": [43.6532, -79.3832], "london": [51.5072, -0.1276],
}

export async function POST(request: Request) {
  const { city = "", state = "", country = "" } = (await request.json()) as Record<string, string>
  const key = city.split(",")[0].trim().toLowerCase()
  const [lat, lng] = KNOWN[key] ?? [40, -98]
  const label = [city.split(",")[0].trim(), state, country].filter(Boolean).join(", ")
  return Response.json({ candidates: city && country ? [{ id: `qa-${key}`, label, city: city.split(",")[0].trim(), state: state || null, country, lat, lng }] : [] })
}
