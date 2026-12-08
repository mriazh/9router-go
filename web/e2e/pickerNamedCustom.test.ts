/**
 * Named custom models must be selectable in the combo picker next to a
 * provider's built-in catalog.
 *
 * `resolveModelPickerGroups` hid every registered custom model whose display
 * name differed from its id whenever the provider had built-in models
 * (`(name || id) === id` gate), so e.g. a Kenari custom model registered as
 * id `qwen-free` / name `Qwen Free` was unreachable from the combo editor.
 * The unit regression in pickerData.test.ts pins the data rule; this suite
 * pins the rendered pill a user clicks.
 *
 * Proven failing-on-base: with the gate restored, the same flow shows no
 * `Qwen Free` pill (screenshot: empty search result).
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Page } from '@playwright/test'
import { startDashboard, type Dashboard } from './harness'

const PORT = 20474
const CUSTOM_ID = 'qwen-free'
const CUSTOM_NAME = 'Qwen Free'

let app: Dashboard
let page: Page

beforeAll(async () => {
  app = await startDashboard(PORT)
  page = app.page

  const conn = await page.request.post(`${app.baseURL}/api/connections`, {
    data: {
      provider: 'kenari',
      name: 'e2e-named-custom',
      apiKey: 'e2e-fake-key',
      authType: 'apiKey',
      isActive: 1,
    },
  })
  expect(conn.ok()).toBe(true)

  const seeded = await page.request.post(`${app.baseURL}/api/models/custom`, {
    data: {
      key: `ki|${CUSTOM_ID}|llm`,
      value: { providerAlias: 'ki', id: CUSTOM_ID, type: 'llm', name: CUSTOM_NAME },
    },
  })
  expect(seeded.ok()).toBe(true)
}, 90_000)

afterAll(async () => {
  await app.stop()
})

/** Opens the combo editor's model picker and waits for the pill list. */
async function openPicker(): Promise<void> {
  await page.goto(`${app.baseURL}/dashboard/combos`)
  await page.getByRole('button', { name: /Create Combo/i }).first().click()
  await page.getByRole('button', { name: /Add Models Manually/ }).click()
  await page.getByPlaceholder(/Search models/).waitFor({ state: 'visible', timeout: 30_000 })
}

/** Optional element-scoped evidence: set E2E_SHOTS to a directory to keep shots. */
async function shot(name: string): Promise<void> {
  const dir = process.env.E2E_SHOTS
  if (dir) await page.screenshot({ path: `${dir}/${name}.png` })
}

describe('model picker shows named custom models next to the built-in catalog', () => {
  test('renders the named Kenari custom model as a selectable pill', async () => {
    await openPicker()
    // Narrow to the custom entry; the built-in catalog (dozens of rows) is
    // beside it under the same Kenari group when unfiltered.
    await page.getByPlaceholder(/Search models/).fill(CUSTOM_NAME)
    await shot('picker-named-custom-before')
    await page.getByText(CUSTOM_NAME).first().waitFor({ state: 'visible', timeout: 15_000 })
    await shot('picker-named-custom-after')
  }, 60_000)
})
