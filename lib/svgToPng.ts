import { Resvg, type ResvgRenderOptions } from "@resvg/resvg-js"
import { existsSync } from "node:fs"
import { join } from "node:path"

import { getPngFitTo, type SvgToPngOptions } from "../shared/png-options"
export type { SvgToPngOptions } from "../shared/png-options"

// NOTE: For Node.js, resvg uses fontFiles (array of paths), not fontBuffers!
function findFontPath(): string | null {
  const fontPaths = [
    // 1. Bundled DejaVu Sans (best - has full Unicode including Ω, µ, π, etc.)
    join(process.cwd(), "lib/fonts/DejaVuSans.ttf"),
    // 2. Next.js bundled Noto Sans (fallback - limited to Latin characters)
    join(
      process.cwd(),
      "node_modules/next/dist/compiled/@vercel/og/noto-sans-v27-latin-regular.ttf",
    ),
  ]

  for (const fontPath of fontPaths) {
    try {
      if (existsSync(fontPath)) {
        console.log(`[svgToPng] Found font at: ${fontPath}`)
        return fontPath
      }
    } catch (error) {
      console.warn(`[svgToPng] Failed to check font at ${fontPath}:`, error)
    }
  }

  console.error("[svgToPng] Could not find any font file!")
  return null
}

const fontPath = findFontPath()

// Resvg skips text inside SVG images. Render the figure's glyphs as paths
// with the same font as the page, keeping them sharp at any PNG size.
function outlineEmbeddedText(svg: string, font: ResvgRenderOptions["font"]) {
  return svg.replace(
    /href="data:image\/svg\+xml(;base64)?,([^"]+)"/g,
    (original, base64, data) => {
      try {
        const figure = base64
          ? Buffer.from(data, "base64").toString("utf8")
          : decodeURIComponent(data)
        if (!figure.includes("<text")) return original
        const outlined = new Resvg(figure, { font }).toString()
        return `href="data:image/svg+xml;base64,${Buffer.from(outlined).toString("base64")}"`
      } catch {
        // Leave malformed artwork to the page renderer.
        return original
      }
    },
  )
}

export async function svgToPng(
  svg: string,
  options: SvgToPngOptions & { outlineEmbeddedText?: boolean },
): Promise<ArrayBuffer> {
  // Resvg options
  const resvgOptions: ResvgRenderOptions = {
    fitTo: getPngFitTo(options),
  }

  // Add font configuration
  if (fontPath) {
    resvgOptions.font = {
      fontFiles: [fontPath],
      loadSystemFonts: false, // Use only bundled font for consistent rendering
    }
  } else {
    console.warn("[svgToPng] No custom font found - may not render correctly!")
  }

  // Render SVG to PNG using Resvg
  if (options.outlineEmbeddedText) {
    svg = outlineEmbeddedText(svg, resvgOptions.font)
  }
  const resvg = new Resvg(svg, resvgOptions)
  const pngData = resvg.render()
  const pngBuffer = pngData.asPng()

  const arrayBuffer = new ArrayBuffer(pngBuffer.byteLength)
  new Uint8Array(arrayBuffer).set(pngBuffer)

  return arrayBuffer
}
