import type { RequestContext } from "./RequestContext"

export type OutputFormat = "svg" | "png" | "glb" | "circuit_json"

export function getOutputFormat(
  url: URL,
  ctx: RequestContext,
): OutputFormat | null {
  const rawFormat =
    url.searchParams.get("format")?.trim() ||
    url.searchParams.get("output")?.trim() ||
    url.searchParams.get("response_format")?.trim() ||
    (typeof ctx.outputFormat === "string" ? ctx.outputFormat.trim() : "") ||
    "svg"

  const normalized = rawFormat.toLowerCase()

  if (normalized === "svg") {
    return "svg"
  }

  if (normalized === "glb") return "glb"

  if (normalized === "png") {
    return "png"
  }

  if (normalized === "circuit_json") {
    return "circuit_json"
  }

  return null
}
