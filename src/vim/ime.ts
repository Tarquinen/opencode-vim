import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { VimLog } from "./log"

const exec = promisify(execFile)
const TIMEOUT_MS = 1500

export type ImeSync = {
  setEnglish(active: boolean): Promise<void>
  dispose(): Promise<void>
}

/**
 * Keep fcitx5 in English outside insert mode, mirroring the behaviour of
 * fcitx.nvim: remember whether the input method was active when leaving
 * insert mode, deactivate it with `fcitx5-remote -c`, and restore it with
 * `-o` when insert mode is entered again.
 */
export function createFcitx5Sync(log: VimLog, command = "fcitx5-remote"): ImeSync {
  let wanted: boolean | undefined
  let savedActive = false
  let unavailable = false
  let disposed = false
  let queue: Promise<void> = Promise.resolve()

  const enqueue = (task: () => Promise<void>) => {
    queue = queue.then(async () => {
      if (unavailable) return
      try {
        await task()
      } catch (error) {
        if (isMissing(error)) {
          unavailable = true
          log("ime.fcitx5.unavailable", { command })
        } else {
          log("ime.fcitx5.error", { error: describe(error) })
        }
      }
    })
    return queue
  }

  const run = async (...args: string[]) => {
    const { stdout } = await exec(command, args, { timeout: TIMEOUT_MS })
    return stdout.trim()
  }

  return {
    setEnglish(active) {
      if (disposed || unavailable || wanted === active) return queue
      wanted = active
      if (active) {
        return enqueue(async () => {
          // fcitx5-remote: 0 closed, 1 inactive (English), 2 active (Chinese)
          const state = await run()
          if (state === "2") {
            savedActive = true
            await run("-c")
          } else {
            savedActive = false
          }
        })
      }
      return enqueue(async () => {
        const restore = savedActive
        savedActive = false
        if (restore) await run("-o")
      })
    },
    dispose() {
      if (disposed) return queue
      disposed = true
      if (!savedActive) return queue
      savedActive = false
      return enqueue(async () => {
        await run("-o")
      })
    },
  }
}

function isMissing(error: unknown) {
  return (error as NodeJS.ErrnoException | undefined)?.code === "ENOENT"
}

function describe(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}
