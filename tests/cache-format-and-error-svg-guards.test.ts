import { describe, expect, test } from "bun:test"
import { getErrorSvg } from "../getErrorSvg"
import { getOutputFormat } from "../lib/getOutputFormat"
import { getPngFitTo } from "../shared/png-options"
import {
  cachedResponse,
  type ImageStore,
  readImage,
  wantsRefresh,
} from "../svg3/src/cache"
import { isGlbRequest } from "../svg3/src/model-cache"

describe("svg3 cache guards", () => {
  test("wantsRefresh matches exact Cache-Control and Pragma directives instead of substrings", () => {
    expect(
      wantsRefresh(
        new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
          headers: { "Cache-Control": "max-age=05" },
        }),
      ),
    ).toBe(false)
    expect(
      wantsRefresh(
        new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
          headers: { "Cache-Control": "s-max-age=0" },
        }),
      ),
    ).toBe(false)
    expect(
      wantsRefresh(
        new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
          headers: { Pragma: "x-no-cache" },
        }),
      ),
    ).toBe(false)
    expect(
      wantsRefresh(
        new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
          headers: { "Cache-Control": "public, max-age=0" },
        }),
      ),
    ).toBe(true)
    expect(
      wantsRefresh(
        new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
          headers: { "Cache-Control": "no-cache" },
        }),
      ),
    ).toBe(true)
  })

  test("readImage rejects entries with non-finite createdAt metadata", async () => {
    let cancelled = false
    const store: ImageStore = {
      async getWithMetadata<T>() {
        return {
          value: new ReadableStream<Uint8Array>({
            cancel() {
              cancelled = true
            },
          }),
          metadata: {
            createdAt: Number.NaN,
            contentType: "image/svg+xml",
            etag: '"abc"',
          } as T,
        }
      },
      async put() {},
    }

    expect(await readImage(store, "k")).toBeNull()
    expect(cancelled).toBe(true)
  })

  test("cachedResponse matches weak stored ETags in If-None-Match", () => {
    const res = cachedResponse(
      {
        value: new Response("<svg/>").body!,
        metadata: {
          createdAt: Date.now(),
          contentType: "image/svg+xml",
          etag: 'W/"abc123"',
        },
      },
      new Request("https://svg3.tscircuit.com/?svg_type=pcb", {
        headers: { "If-None-Match": '"abc123"' },
      }),
      "HIT",
    )

    expect(res.status).toBe(304)
  })
})

describe("isGlbRequest", () => {
  test("honors query format=glb on POST requests even with non-JSON or JSON null bodies", async () => {
    const nonJsonPost = new Request(
      "https://svg3.tscircuit.com/?format=glb&code=abc",
      {
        method: "POST",
        body: "not-json",
      },
    )
    expect(await isGlbRequest(nonJsonPost)).toBe(true)

    const nullJsonPost = new Request(
      "https://svg3.tscircuit.com/?format=glb&code=abc",
      {
        method: "POST",
        body: "null",
      },
    )
    expect(await isGlbRequest(nullJsonPost)).toBe(true)
  })
})

describe("getOutputFormat", () => {
  test("trims whitespace around format query values and falls back past blank values", () => {
    const padded = new URL("https://svg.tscircuit.com/?format=%20PNG%20")
    expect(getOutputFormat(padded, {} as any)).toBe("png")

    const blankPrimary = new URL(
      "https://svg.tscircuit.com/?format=%20%20&output=glb",
    )
    expect(getOutputFormat(blankPrimary, {} as any)).toBe("glb")
  })
})

describe("getPngFitTo", () => {
  test("ignores non-positive or non-finite width, height, and density values", () => {
    expect(getPngFitTo({ width: -100, height: 200 })).toEqual({
      mode: "height",
      value: 200,
    })
    expect(
      getPngFitTo({ width: Number.POSITIVE_INFINITY, density: -72 }),
    ).toEqual({
      mode: "original",
    })
  })
})

describe("getErrorSvg", () => {
  test("does not emit a leading empty tspan when the first token exceeds 33 characters", () => {
    const longToken = "https://example.com/very/long/unbroken/path/segment"
    const svg = getErrorSvg(longToken)

    expect(svg).not.toContain('<tspan x="38" dy="0"></tspan>')
    expect(svg).toContain(`<tspan x="38" dy="0">${longToken}</tspan>`)
  })
})
