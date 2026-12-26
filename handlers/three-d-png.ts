import { imageCacheHeaders } from "../lib/imageCacheHeaders"
import type { RequestContext } from "../lib/RequestContext"
import { getCircuitJsonFromContext } from "../lib/getCircuitJson"
import { render3dPng } from "../lib/render3dPng"
import { parsePositiveInt } from "../lib/parsePositiveInt"
import { errorResponse } from "../lib/errorResponse"

export const threeDPngHandler = async (
  req: Request,
  ctx: RequestContext,
): Promise<Response> => {
  try {
    const circuitJson = await getCircuitJsonFromContext(ctx)

    const pngWidth = parsePositiveInt(
      ctx.url.searchParams.get("png_width") ?? ctx.pngWidth,
    )
    const pngHeight = parsePositiveInt(
      ctx.url.searchParams.get("png_height") ?? ctx.pngHeight,
    )

    const rawZoom = ctx.url.searchParams.get("zoom_multiplier")
    const parsedZoom =
      rawZoom != null
        ? Number(rawZoom)
        : typeof ctx.zoomMultiplier === "number"
          ? ctx.zoomMultiplier
          : undefined
    const zoomMultiplier =
      parsedZoom !== undefined && Number.isFinite(parsedZoom) && parsedZoom > 0
        ? parsedZoom
        : undefined

    const pngBuffer = await render3dPng(circuitJson, {
      width: pngWidth,
      height: pngHeight,
      zoomMultiplier,
      showInfiniteGrid: ctx.showInfiniteGrid,
      backgroundColor: ctx.backgroundColor,
      realistic: ctx.realistic,
      cameraPreset: ctx.cameraPreset,
      explosion: ctx.explosion,
      onGlb: ctx.onGlb,
    })

    return new Response(pngBuffer as any, {
      headers: {
        "Content-Type": "image/png",
        ...imageCacheHeaders,
      },
    })
  } catch (err) {
    return await errorResponse(err as Error, "png")
  }
}
