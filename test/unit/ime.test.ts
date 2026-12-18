import { describe, expect, test } from "bun:test"
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createFcitx5Sync } from "../../src/vim/ime"

async function fixture(initial: string) {
  const dir = await mkdtemp(join(tmpdir(), "opencode-vim-ime-"))
  const state = join(dir, "state")
  await writeFile(state, initial)
  const command = join(dir, "fcitx5-remote")
  await writeFile(
    command,
    `#!/bin/sh
state="${state}"
if [ -z "$1" ]; then cat "$state"; exit 0; fi
case "$1" in
  -c) printf 1 > "$state" ;;
  -o) printf 2 > "$state" ;;
esac
`,
  )
  await chmod(command, 0o755)
  return {
    command,
    read: async () => (await readFile(state, "utf8")).trim(),
    cleanup: () => rm(dir, { recursive: true, force: true }),
  }
}

describe("fcitx5 ime sync", () => {
  test("deactivates outside insert mode and restores an active input method on insert", async () => {
    const f = await fixture("2")
    try {
      const ime = createFcitx5Sync(() => {}, f.command)
      await ime.setEnglish(true)
      expect(await f.read()).toBe("1")
      await ime.setEnglish(false)
      expect(await f.read()).toBe("2")
    } finally {
      await f.cleanup()
    }
  })

  test("leaves an inactive input method inactive when insert mode returns", async () => {
    const f = await fixture("1")
    try {
      const ime = createFcitx5Sync(() => {}, f.command)
      await ime.setEnglish(true)
      expect(await f.read()).toBe("1")
      await ime.setEnglish(false)
      expect(await f.read()).toBe("1")
    } finally {
      await f.cleanup()
    }
  })

  test("restores an active input method on dispose", async () => {
    const f = await fixture("2")
    try {
      const ime = createFcitx5Sync(() => {}, f.command)
      await ime.setEnglish(true)
      expect(await f.read()).toBe("1")
      await ime.dispose()
      expect(await f.read()).toBe("2")
    } finally {
      await f.cleanup()
    }
  })

  test("ignores repeated requests and missing binaries", async () => {
    const logs: string[] = []
    const ime = createFcitx5Sync((event) => logs.push(event), "/nonexistent/fcitx5-remote")
    await ime.setEnglish(true)
    await ime.setEnglish(true)
    await ime.setEnglish(false)
    expect(logs).toEqual(["ime.fcitx5.unavailable"])
  })
})
