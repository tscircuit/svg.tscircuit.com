import {
  createSnippetUrl,
  createSvgUrl,
  type CreateSvgUrlOptions,
} from "@tscircuit/create-snippet-url"
import { encodeFsMapToHash } from "./fsMap"

export type GeneratedUrlInput =
  | string
  | { fsMap: Record<string, string>; entrypoint?: string }

type CreateSvgUrlView = "pcb" | "schematic" | "3d" | "pinout" | "schsim" | "sim"

export type GeneratedSvgUrls = {
  packageUrl: string
  pcbSvgUrl: string
  pcbPngUrl: string
  schSvgUrl: string
  schPngUrl: string
  schSimSvgUrl: string
  simSvgUrl: string
  drawingSvgUrl: string
  drawingManifestUrl: string
  datasheetSvgUrl: string
  datasheetPngUrl: string
  datasheetManifestUrl: string
  systemSvgUrl: string
  systemPngUrl: string
  systemManifestUrl: string
  assemblySvgUrl: string
  assemblyPngUrl: string
  pinoutSvgUrl: string
  pinoutPngUrl: string
  threeDSvgUrl: string
  threeDPngUrl: string
}

const defaultSvgUrlPrefix = "https://svg.tscircuit.com"

const createUrlForCurrentServer = (
  url: string,
  urlPrefix: string,
  mainComponentPath?: string,
) => {
  const generatedUrl = new URL(url)
  const serverUrl = new URL(urlPrefix)

  generatedUrl.protocol = serverUrl.protocol
  generatedUrl.host = serverUrl.host

  if (mainComponentPath) {
    generatedUrl.searchParams.set("main_component_path", mainComponentPath)
  }

  return generatedUrl.toString()
}

export const createGeneratedSvgUrls = (
  input: GeneratedUrlInput,
  urlPrefix = defaultSvgUrlPrefix,
): GeneratedSvgUrls => {
  let packageUrl: string
  let svgUrlInput: string | Record<string, string>
  let mainComponentPath: string | undefined

  if (typeof input === "string") {
    packageUrl = createSnippetUrl(input)
    svgUrlInput = input
  } else {
    const encodedFsMap = encodeFsMapToHash(input.fsMap)
    packageUrl = `https://tscircuit.com/editor?#data:application/gzip;base64,${encodedFsMap}`
    svgUrlInput = input.fsMap
    mainComponentPath = input.entrypoint
  }

  const svgUrl = (view: CreateSvgUrlView, options: CreateSvgUrlOptions = {}) =>
    createUrlForCurrentServer(
      createSvgUrl(svgUrlInput, view, options),
      urlPrefix,
      mainComponentPath,
    )

  const assemblyUrl = (format?: "png") => {
    // create-snippet-url does not expose assembly yet, so reuse its encoding
    // path and switch only the view parameter.
    const url = new URL(createSvgUrl(svgUrlInput, "pcb", { format }))
    url.searchParams.set("svg_type", "assembly")
    return createUrlForCurrentServer(
      url.toString(),
      urlPrefix,
      mainComponentPath,
    )
  }

  const drawingUrl = new URL(assemblyUrl())
  drawingUrl.searchParams.set("svg_type", "drawing")
  const drawingManifest = new URL(drawingUrl)
  drawingManifest.searchParams.set("drawing_manifest", "true")
  const datasheetUrl = new URL(assemblyUrl())
  datasheetUrl.searchParams.set("svg_type", "datasheet")
  const datasheetPng = new URL(datasheetUrl)
  datasheetPng.searchParams.set("format", "png")
  const datasheetManifest = new URL(datasheetUrl)
  datasheetManifest.searchParams.set("datasheet_manifest", "true")
  const systemUrl = new URL(assemblyUrl())
  systemUrl.searchParams.set("svg_type", "system")
  const systemPng = new URL(systemUrl)
  systemPng.searchParams.set("format", "png")
  const systemManifest = new URL(systemUrl)
  systemManifest.searchParams.set("system_manifest", "true")

  return {
    packageUrl,
    drawingSvgUrl: drawingUrl.toString(),
    drawingManifestUrl: drawingManifest.toString(),
    datasheetSvgUrl: datasheetUrl.toString(),
    datasheetPngUrl: datasheetPng.toString(),
    datasheetManifestUrl: datasheetManifest.toString(),
    systemSvgUrl: systemUrl.toString(),
    systemPngUrl: systemPng.toString(),
    systemManifestUrl: systemManifest.toString(),
    pcbSvgUrl: svgUrl("pcb"),
    pcbPngUrl: svgUrl("pcb", { format: "png" }),
    schSvgUrl: svgUrl("schematic"),
    schPngUrl: svgUrl("schematic", { format: "png" }),
    schSimSvgUrl: svgUrl("schsim"),
    simSvgUrl: svgUrl("sim"),
    assemblySvgUrl: assemblyUrl(),
    assemblyPngUrl: assemblyUrl("png"),
    pinoutSvgUrl: svgUrl("pinout"),
    pinoutPngUrl: svgUrl("pinout", { format: "png" }),
    threeDSvgUrl: svgUrl("3d"),
    threeDPngUrl: svgUrl("3d", { format: "png" }),
  }
}
