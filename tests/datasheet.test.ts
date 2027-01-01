import { expect, test } from "bun:test"
import { createGeneratedSvgUrls } from "../lib/createGeneratedSvgUrls"
import { getTestServer } from "./fixtures/get-test-server"

const code = await Bun.file(
  new URL("./fixtures/datasheet.circuit.tsx", import.meta.url),
).text()

test("compressed datasheet TSX links to the next rendered page", async () => {
  const { serverUrl } = await getTestServer()
  const urls = createGeneratedSvgUrls(code, serverUrl)
  const first = await fetch(urls.datasheetSvgUrl)
  expect(first.status).toBe(200)
  expect(first.headers.get("Content-Type")).toBe("image/svg+xml")
  expect(first.headers.get("X-Datasheet-Page")).toBe("1")
  expect(first.headers.get("X-Datasheet-Page-Count")).toBe("2")
  const svg = await first.text()
  expect(svg).toContain("GAIN2")
  expect(svg).toContain("data:image/svg+xml")
  const href = svg.match(/href="(\?[^"]+#ds-[a-f0-9-]+)"/)?.[1]
  expect(href).toBeDefined()
  const target = new URL(href!.replaceAll("&amp;", "&"), urls.datasheetSvgUrl)
  const second = await fetch(target)
  expect(second.headers.get("X-Datasheet-Page")).toBe("2")
  const nextSvg = await second.text()
  expect(nextSvg).toContain(`id="${target.hash.slice(1)}"`)
  expect(nextSvg).toContain("Output doubles")

  const manifest = await fetch(urls.datasheetManifestUrl)
  expect(manifest.headers.get("Access-Control-Allow-Origin")).toBe("*")
  const { pages } = await manifest.json()
  expect(pages.map((page: { pageNumber: number }) => page.pageNumber)).toEqual([
    1, 2,
  ])
  expect(pages[0].datasheetDocumentId).toBeTruthy()
  expect(new URL(urls.datasheetPngUrl).searchParams.get("format")).toBe("png")
}, 30_000)

test("file maps can embed local SVG artwork from a text import", async () => {
  const { serverUrl } = await getTestServer()
  const input = {
    entrypoint: "gain.circuit.tsx",
    fsMap: {
      "gain.circuit.tsx": `import { datasheet as ds } from "tscircuit"
        import logo from "./logo.svg" with { type: "text" }
        export default () => (
          <ds.document part="GAIN2" title="Amplifier" revision="A" date="2026-12-21"
            logo={{ src: "data:image/svg+xml," + encodeURIComponent(logo), alt: "Logo" }}
          />
        )`,
      "logo.svg":
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 20"><text y="15" font-family="sans-serif">GAIN</text></svg>',
    },
  }
  const urls = createGeneratedSvgUrls(input, serverUrl)
  const response = await fetch(urls.datasheetSvgUrl)
  expect(response.status).toBe(200)
  expect(await response.text()).toContain(
    encodeURIComponent(input.fsMap["logo.svg"]),
  )

  // Changing only the figure's text must change the rendered pixels.
  const renderPng = async (url: string) => {
    const image = await fetch(url)
    expect(image.status).toBe(200)
    expect(image.headers.get("Content-Type")).toBe("image/png")
    return Buffer.from(await image.arrayBuffer())
  }
  const labeled = await renderPng(urls.datasheetPngUrl)
  input.fsMap["logo.svg"] = input.fsMap["logo.svg"].replace("GAIN", "")
  const blank = createGeneratedSvgUrls(input, serverUrl)
  expect(labeled.equals(await renderPng(blank.datasheetPngUrl))).toBe(false)
}, 30_000)

test("file maps and Circuit JSON use physical pages, including overflow", async () => {
  const { serverUrl } = await getTestServer()
  const post = (query: string, data: unknown) =>
    fetch(`${serverUrl}?view=datasheet&${query}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })

  const overflowing = `import { datasheet as ds } from "tscircuit"
    export default () => (
      <ds.document part="GAIN2" title="Amplifier" revision="A" date="2026-12-21">
        <ds.page>${"<ds.p>Operating conditions</ds.p>".repeat(60)}</ds.page>
      </ds.document>
    )`
  const generated = await post("format=circuit_json", {
    fs_map: { "index.tsx": overflowing },
  })
  const json = await generated.json()
  const body = { circuit_json: json }
  const manifest = await post("datasheet_manifest=true", body)
  const { pages } = await manifest.json()
  expect(pages.length).toBeGreaterThan(1)
  const png = await post("datasheet_page=2&format=png&png_width=320", body)
  expect(png.headers.get("Content-Type")).toBe("image/png")
  expect(png.headers.get("X-Datasheet-Page")).toBe("2")
  expect(png.headers.get("X-Datasheet-Page-Count")).toBe(String(pages.length))
  expect(Buffer.from(await png.arrayBuffer()).readUInt32BE(16)).toBe(320)

  for (const page of ["0", "-1", "1.5", "", String(pages.length + 1)]) {
    const invalid = await post("datasheet_page=" + page, body)
    expect(invalid.status).toBe(400)
    expect(invalid.headers.get("Cache-Control")).toBe("no-store")
  }
  const empty = { circuit_json: [] }
  expect(await (await post("datasheet_manifest=true", empty)).json()).toEqual({
    pages: [],
  })
  expect((await post("", empty)).status).toBe(400)
}, 30_000)

test("select a datasheet by document ID when a circuit contains several", async () => {
  const { serverUrl } = await getTestServer()
  const circuit_json = ["GAIN2", "GAIN4"].map((part) => ({
    type: "datasheet_document",
    datasheet_document_id: "doc_" + part,
    title: "Amplifier",
    revision: "A",
    date: "2026-12-21",
    paper_size: "letter",
    section_numbering: "decimal",
    part,
  }))
  const post = (selector = "") =>
    fetch(`${serverUrl}?svg_type=datasheet${selector}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ circuit_json }),
    })
  expect((await post()).status).toBe(400)
  expect((await post("&datasheet_document_id=unknown")).status).toBe(400)
  const selected = await post("&datasheet_document_id=doc_GAIN4")
  expect(selected.status).toBe(200)
  const svg = await selected.text()
  expect(svg).toContain("GAIN4")
  expect(svg).not.toContain("GAIN2")
})
