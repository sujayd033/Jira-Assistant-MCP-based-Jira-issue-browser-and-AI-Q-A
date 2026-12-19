import { test, expect } from '@playwright/test'

/**
 * End-to-end smoke test. Requires:
 *   - backend running on :8000  (uvicorn app.main:app)
 *   - frontend running on :5173 (npm run dev)
 * Run: npx playwright install chromium && npx playwright test
 */

const API = 'http://localhost:8000'

test.describe('AgentFlow e2e', () => {
  test('health endpoint responds', async ({ request }) => {
    const res = await request.get(`${API}/api/health`)
    expect(res.ok()).toBeTruthy()
    const body = await res.json()
    expect(body.status).toBe('ok')
  })

  test('create task via API and verify plan', async ({ request }) => {
    const res = await request.post(`${API}/api/tasks/create`, {
      data: { instruction: 'Write a test note file', auto_execute: false },
    })
    expect(res.ok()).toBeTruthy()
    const task = await res.json()
    expect(task.id).toBeGreaterThan(0)
    expect(task.steps.length).toBeGreaterThan(0)
  })

  test('dashboard loads', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await expect(page.getByText('Total Tasks')).toBeVisible()
  })

  test('workspace accepts instruction', async ({ page }) => {
    await page.goto('/workspace')
    await expect(page.getByRole('heading', { name: 'Agent Workspace' })).toBeVisible()
    await page.getByPlaceholder(/Describe a goal|Research the top/).fill('Write a hello file')
    await page.getByRole('button', { name: 'Execute' }).click()
    // plan steps or error should appear
    await expect(page.getByText(/Execution Plan|Task #|error/i).first()).toBeVisible({ timeout: 15000 })
  })
})
