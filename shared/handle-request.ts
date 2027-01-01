import { getIndexPageHtml } from "../get-index-page-html"
import { getOutputFormat } from "../lib/getOutputFormat"
import { getRequestContext } from "../lib/getRequestContext"
import { healthHandler } from "../handlers/health"
import { generateUrlHandler } from "../handlers/generate_url"
import { generateUrlsHandler } from "../handlers/generate_urls"
import { schematicSvgHandler } from "../handlers/schematic-svg"
import { schematicPngHandler } from "../handlers/schematic-png"
import { schematicSimulationSvgHandler } from "../handlers/schematic-simulation-svg"
import { simulationGraphSvgHandler } from "../handlers/simulation-graph-svg"
import { pcbSvgHandler } from "../handlers/pcb-svg"
import { pcbPngHandler } from "../handlers/pcb-png"
import { datasheetImageHandler } from "../handlers/datasheet-image"
import { drawingSvgHandler } from "../handlers/drawing-svg"
import { systemImageHandler } from "../handlers/system-image"
import { assemblySvgHandler } from "../handlers/assembly-svg"
import { assemblyPngHandler } from "../handlers/assembly-png"
import { pinoutSvgHandler } from "../handlers/pinout-svg"
import { pinoutPngHandler } from "../handlers/pinout-png"
import { threeDSvgHandler } from "../handlers/three-d-svg"
import { threeDPngHandler } from "../handlers/three-d-png"
import { getDebugHtml } from "../lib/getDebugHtml"
import { getCircuitJsonFromContext } from "../lib/getCircuitJson"

import { threeDGlbHandler } from "../handlers/three-d-glb"
import { isCameraPreset } from "../lib/cameraPreset"
import { getCircuitJsonAssemblyExplosion } from "@tscircuit/core"

export const handleRequestWithOptions = async (
  req: Request,
  options: { onGlb?: (glb: Uint8Array) => void } = {},
) => {
  const url = new URL(req.url.replace("/api", "/"))

  // Handle health check
  if (url.pathname === "/health") {
    const ctx = await getRequestContext(req)
    if (ctx instanceof Response) return ctx
    return healthHandler(req, ctx)
  }

  // Handle URL generation endpoints
  if (url.pathname === "/generate_url") {
    const ctx = await getRequestContext(req)
    if (ctx instanceof Response) return ctx
    return generateUrlHandler(req, ctx)
  }

  if (url.pathname === "/generate_urls") {
    const ctx = await getRequestContext(req)
    if (ctx instanceof Response) return ctx
    return generateUrlsHandler(req, ctx)
  }

  // Parse request
  const ctxOrError = await getRequestContext(req)
  if (ctxOrError instanceof Response) {
    return ctxOrError
  }
  const ctx = ctxOrError

  if (url.searchParams.has("debug")) {
    return new Response(getDebugHtml(ctx), {
      headers: { "Content-Type": "text/html" },
    })
  }

  // Handle index page
  if (
    url.pathname === "/" &&
    req.method === "GET" &&
    !ctx.compressedCode &&
    !ctx.circuitJson &&
    !ctx.fsMap
  ) {
    return new Response(getIndexPageHtml(), {
      headers: { "Content-Type": "text/html" },
    })
  }

  // Validate output format
  const outputFormat = getOutputFormat(url, ctx)
  if (!outputFormat) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Invalid format parameter",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    )
  }
  ctx.outputFormat = outputFormat

  // Validate we have circuit data
  if (!ctx.compressedCode && !ctx.circuitJson && !ctx.fsMap) {
    return new Response(
      JSON.stringify({
        ok: false,
        error:
          "No code parameter (GET/POST), circuit_json (GET/POST), or fs_map (GET/POST) provided",
      }),
      { status: 400 },
    )
  }

  if (outputFormat === "circuit_json") {
    try {
      const circuitJson = await getCircuitJsonFromContext(ctx)
      return new Response(JSON.stringify(circuitJson, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": 'attachment; filename="circuit.json"',
        },
      })
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to create circuit json"
      return new Response(JSON.stringify({ ok: false, error: message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      })
    }
  }

  ctx.onGlb = options.onGlb
  if (ctx.explosion) {
    const view =
      url.searchParams.get("svg_type") || url.searchParams.get("view")
    if (outputFormat !== "glb" && view !== "3d")
      return Response.json(
        {
          ok: false,
          error: "Explosion options require a 3D image or GLB output",
        },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      )
    try {
      const assembled = await getCircuitJsonFromContext(ctx)
      if (
        !assembled.some(
          (record: { type: string }) => record.type === "cad_explosion_stage",
        )
      )
        throw new Error("Circuit JSON has no explosion stages")
      // Validate before rendering for a clear HTTP 400. Preserve the authored
      // program so the exporter can render both the pose and its guide lines.
      getCircuitJsonAssemblyExplosion(assembled, ctx.explosion)
      ctx.circuitJson = assembled
    } catch (error) {
      return Response.json(
        { ok: false, error: (error as Error).message },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      )
    }
  }
  if (outputFormat === "glb") {
    return threeDGlbHandler(req, ctx)
  }

  // Validate SVG type
  const svgType =
    url.searchParams.get("svg_type") || url.searchParams.get("view")
  if (
    !svgType ||
    ![
      "pcb",
      "schematic",
      "assembly",
      "drawing",
      "datasheet",
      "system",
      "3d",
      "pinout",
      "schsim",
      "sim",
    ].includes(svgType)
  ) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Invalid svg_type or view parameter",
      }),
      { status: 400 },
    )
  }
  ctx.svgType = svgType
  if (ctx.cameraPreset !== undefined && !isCameraPreset(ctx.cameraPreset)) {
    return Response.json(
      { ok: false, error: "Invalid camera_preset" },
      { status: 400 },
    )
  }

  if (
    svgType === "datasheet" &&
    (outputFormat === "svg" || outputFormat === "png")
  )
    return datasheetImageHandler(req, ctx)

  if (svgType === "drawing" && outputFormat === "svg")
    return drawingSvgHandler(req, ctx)

  if (
    svgType === "system" &&
    (outputFormat === "svg" || outputFormat === "png")
  )
    return systemImageHandler(req, ctx)

  // Route to appropriate handler based on SVG type and output format
  if (svgType === "schematic" && outputFormat === "svg") {
    return schematicSvgHandler(req, ctx)
  }
  if (svgType === "schematic" && outputFormat === "png") {
    return schematicPngHandler(req, ctx)
  }
  if (svgType === "schsim" && outputFormat === "svg") {
    return schematicSimulationSvgHandler(req, ctx)
  }
  if (svgType === "sim" && outputFormat === "svg") {
    return simulationGraphSvgHandler(req, ctx)
  }
  if (svgType === "pcb" && outputFormat === "svg") {
    return pcbSvgHandler(req, ctx)
  }
  if (svgType === "pcb" && outputFormat === "png") {
    return pcbPngHandler(req, ctx)
  }
  if (svgType === "pinout" && outputFormat === "svg") {
    return pinoutSvgHandler(req, ctx)
  }
  if (svgType === "pinout" && outputFormat === "png") {
    return pinoutPngHandler(req, ctx)
  }
  if (svgType === "assembly" && outputFormat === "svg") {
    return assemblySvgHandler(req, ctx)
  }
  if (svgType === "assembly" && outputFormat === "png") {
    return assemblyPngHandler(req, ctx)
  }
  if (svgType === "3d" && outputFormat === "svg") {
    return threeDSvgHandler(req, ctx)
  }
  if (svgType === "3d" && outputFormat === "png") {
    return threeDPngHandler(req, ctx)
  }

  // Fallback error
  return new Response(
    JSON.stringify({
      ok: false,
      error: "Invalid request configuration",
    }),
    { status: 400 },
  )
}

export const handleRequest = (req: Request) => handleRequestWithOptions(req)

export default handleRequest
