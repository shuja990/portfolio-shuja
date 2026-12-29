import { BlobPreconditionFailedError, get, put } from "@vercel/blob"

/** One stored value with a version, so two servers can never overwrite each other's numbers. */
export type Store = {
  read(key: string): Promise<{ data: unknown; version: string } | null>
  /** Saves only if nobody changed the value since `version` was read. `null` means it must be new. */
  write(key: string, value: unknown, version: string | null): Promise<boolean>
}

/** For a developer's machine and for the tests: the numbers live in memory. */
export function memoryStore(): Store {
  const all = new Map<string, { data: string; version: string }>()
  let n = 0
  return {
    async read(key) {
      const found = all.get(key)
      return found ? { data: JSON.parse(found.data), version: found.version } : null
    },
    async write(key, value, version) {
      if ((all.get(key)?.version ?? null) !== version) return false
      all.set(key, { data: JSON.stringify(value), version: String(++n) })
      return true
    },
  }
}

const SLOWEST = 3000 // milliseconds. After that the counter counts as broken.

/** The private file store of the Vercel project. */
export const vercelStore: Store = {
  async read(key) {
    const file = await get(key, { access: "private", useCache: false, abortSignal: AbortSignal.timeout(SLOWEST) })
    if (!file?.stream) return null
    return { data: await new Response(file.stream).json(), version: file.blob.etag.replace(/^W\//, "") }
  },
  async write(key, value, version) {
    try {
      await put(key, JSON.stringify(value), {
        access: "private",
        contentType: "application/json",
        abortSignal: AbortSignal.timeout(SLOWEST),
        ...(version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false }),
      })
      return true
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || (!version && /already exists/i.test(String(error)))) return false
      throw error
    }
  },
}
