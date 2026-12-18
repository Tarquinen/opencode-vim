import { expect, test } from "bun:test"
import { createVimConfig } from "../../src/vim/config"

test("modeIndicator defaults to full and ignores invalid values", () => {
  expect(createVimConfig({}).modeIndicator).toBe("full")
  expect(createVimConfig({ vim: { modeIndicator: "none" } }).modeIndicator).toBe("none")
  expect(createVimConfig({ modeIndicator: "full" }).modeIndicator).toBe("full")
  expect(createVimConfig({ modeIndicator: "invalid" }).modeIndicator).toBe("full")
})

test("ime defaults to none and accepts fcitx5", () => {
  expect(createVimConfig({}).ime).toBe("none")
  expect(createVimConfig({ vim: { ime: "fcitx5" } }).ime).toBe("fcitx5")
  expect(createVimConfig({ ime: "fcitx5" }).ime).toBe("fcitx5")
  expect(createVimConfig({ vim: { ime: "invalid" } }).ime).toBe("none")
})
