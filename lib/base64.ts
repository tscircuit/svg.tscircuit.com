export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ""
  const len = bytes.byteLength
  const chunkSize = 8192
  for (let i = 0; i < len; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array {
  const normalized = base64
    .trim()
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .replace(/ /g, "+")
  const padLength = (4 - (normalized.length % 4)) % 4
  const binary = atob(normalized + "=".repeat(padLength))
  const len = binary.length
  const bytes = new Uint8Array(len)
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}
