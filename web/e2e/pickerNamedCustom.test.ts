import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { Page } from '@playwright/test'
import { startDashboard, type Dashboard } from './harness'

const PORT = 20476
const CUSTOM_ID = 'qwen-free'
const CUSTOM_NAME = 'Qwen Free'

let app: Dashboard
let page: Page

beforeAll(async () => {
  app = await startDashboard(PORT)
  page = app.page
  const conn = await page.request.post(`${app.baseURL}/api/connections`, {
    data: { provider: 'kenari', name: 'e2e-named-custom', apiKey: 'e2e-fake-key', authType: 'apiKey', isActive: 1 },
  })
  expect(conn.ok()).toBe(true)
  const seeded = await page.request.post(`${app.baseURL}/api/models/custom`, {
    data: { key: `ki|${CUSTOM_ID}|llm`, value: { providerAlias: 'ki', id: CUSTOM_ID, type: 'llm', name: CUSTOM_NAME } },
  })
  expect(seeded.ok()).toBe(true)
}, 90_000)

afterAll(async () => { await app.stop() })

async function openPicker(): Promise<void> {
  await page.goto(`${app.baseURL}/dashboard/combos`)
  await page.getByRole('button', { name: /Create Combo/i }).first().click()
  await page.getByRole('button', { name: /Add Models Manually/ }).click()
  await page.getByPlaceholder(/Search models/).waitFor({ state: 'visible', timeout: 30_000 })
}

async function shot(name: string): Promise<void> {
  const dir = process.env.E2E_SHOTS
  if (dir) await page.getByRole('dialog').screenshot({ path: `${dir}/${name}.png` })
}

describe('model picker shows named custom models next to the built-in catalog', () => {
  test('renders the named Kenari custom model as a selectable pill', async () => {
    const pill = page.locator('button[value="ki/qwen-free"]')
    await openPicker()
    // Before: a search that matches nothing in either state.
    await page.getByPlaceholder(/Search models/).fill('zzz-no-named-custom-9999')
    await page.getByText('No models found').waitFor({ state: 'visible', timeout: 15_000 })
    await shot('picker-named-custom-before')
    // After: filtering to the custom's display name must surface the selectable
    // pill whose value is the routable id, not just echo the search text.
    await page.getByPlaceholder(/Search models/).fill(CUSTOM_NAME)
    await shot('picker-named-custom-after')
    await pill.waitFor({ state: 'visible', timeout: 10_000 })
    expect(await pill.count()).toBe(1)
    expect((await pill.textContent()) || '').toContain(CUSTOM_NAME)
  }, 60_000)
})
