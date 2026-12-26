import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"

const directoryClient = await readFile(
  new URL("../src/app/dashboard/directory/DirectoryClient.tsx", import.meta.url),
  "utf8",
)
const mapView = await readFile(
  new URL("../src/app/dashboard/directory/MapDirectoryView.tsx", import.meta.url),
  "utf8",
)

test("map membership summary lives in the directory toolbar", () => {
  assert.match(directoryClient, /displayedMemberCount/)
  // One count, shown once, for both the list and the map.
  assert.equal(directoryClient.match(/\{displayedMemberCount\}/g)?.length, 1)
})

test("map canvas does not contain a summary overlay that can cover controls", () => {
  assert.doesNotMatch(mapView, /Live membership map/)
  assert.doesNotMatch(mapView, /absolute left-4 top-4/)
})
