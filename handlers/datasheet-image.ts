import type { CircuitJson } from "circuit-json"
import { convertCircuitJsonToDatasheetSvgs } from "circuit-to-svg"
import type { RequestContext } from "../lib/RequestContext"
import { getCircuitJsonFromContext } from "../lib/getCircuitJson"
import {
  imageCacheHeaders,
  uncachedImageHeaders,
} from "../lib/imageCacheHeaders"
import { errorResponse } from "../lib/errorResponse"
import { parsePositiveInt } from "../lib/parsePositiveInt"
import { svgToPng } from "../lib/svgToPng"

const invalidSelection = (error: string) =>
  Response.json(
    { ok: false, error },
    { status: 400, headers: uncachedImageHeaders },
  )

export const datasheetImageHandler = async (
  req: Request,
  ctx: RequestContext,
) => {
  const format = ctx.outputFormat === "png" ? "png" : "svg"
  const params = ctx.url.searchParams
  const manifest = params.get("datasheet_manifest") === "true"
  const rawPage = params.get("datasheet_page") ?? "1"
  const pageNumber = Number(rawPage)
  if (!/^[1-9]\d*$/.test(rawPage) || !Number.isSafeInteger(pageNumber)) {
    return invalidSelection("datasheet_page must be a positive integer")
  }

  try {
    const circuitJson: CircuitJson = await getCircuitJsonFromContext(ctx)
    const documentId = params.get("datasheet_document_id")
    const documents = circuitJson.filter(
      (element) => element.type === "datasheet_document",
    )
    if (manifest && !documents.length && documentId === null) {
      return Response.json({ pages: [] }, { headers: imageCacheHeaders })
    }
    if (documents.length > 1 && documentId === null) {
      return invalidSelection("Select a document with datasheet_document_id")
    }
    const document = documents.find(
      (doc) => documentId === null || doc.datasheet_document_id === documentId,
    )
    if (!document) return invalidSelection("Datasheet document was not found")

    // Only GET links can replay the original circuit input.
    const pageHref = (index: number) => {
      const query = new URLSearchParams(params)
      query.set("datasheet_page", String(index + 1))
      return `?${query}`
    }

    // A block can overflow onto another physical page during layout.
    const pages = convertCircuitJsonToDatasheetSvgs(circuitJson, {
      datasheetDocumentId: document.datasheet_document_id,
      pageHref:
        req.method === "GET" && !manifest && format === "svg"
          ? pageHref
          : undefined,
    })
    if (manifest) {
      return Response.json(
        {
          pages: pages.map((_, index) => ({
            name: `${document.part} · Page ${index + 1}`,
            datasheetDocumentId: document.datasheet_document_id,
            pageNumber: index + 1,
          })),
        },
        { headers: imageCacheHeaders },
      )
    }
    const svg = pages[pageNumber - 1]
    if (!svg)
      return invalidSelection(
        `Datasheet page must be between 1 and ${pages.length}`,
      )
    const body =
      format === "png"
        ? await svgToPng(svg, {
            outlineEmbeddedText: true,
            width: parsePositiveInt(params.get("png_width") ?? ctx.pngWidth),
            height: parsePositiveInt(params.get("png_height") ?? ctx.pngHeight),
            density: parsePositiveInt(
              params.get("png_density") ?? ctx.pngDensity,
            ),
          })
        : svg
    return new Response(body, {
      headers: {
        ...imageCacheHeaders,
        "Content-Type": format === "png" ? "image/png" : "image/svg+xml",
        "Access-Control-Expose-Headers":
          "X-Datasheet-Page, X-Datasheet-Page-Count",
        "X-Datasheet-Page": String(pageNumber),
        "X-Datasheet-Page-Count": String(pages.length),
      },
    })
  } catch (error) {
    return errorResponse(error as Error, format)
  }
}
