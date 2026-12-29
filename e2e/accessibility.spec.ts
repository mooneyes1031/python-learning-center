import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const auditRoutes = [
  '/',
  '/paths',
  '/paths?path=career',
  '/learn',
  '/learn/python-values-types',
  '/learn/python-sqlalchemy-orm',
  '/practice',
  '/practice?task=validate-signup',
  '/quiz',
  '/quiz/basics',
  '/projects',
  '/projects/ledger-api',
  '/topics',
  '/topics/python-pandas-performance',
  '/cheatsheet',
  '/progress',
]

async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return results.violations
    .filter((violation) => violation.impact === 'critical' || violation.impact === 'serious')
    .map((violation) => ({
      id: violation.id,
      impact: violation.impact,
      help: violation.help,
      nodes: violation.nodes.slice(0, 3).map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary ?? '',
      })),
    }))
}

test('key pages have no critical or serious WCAG A/AA axe violations', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  const violationsByRoute: Record<string, Awaited<ReturnType<typeof seriousViolations>>> = {}
  for (const route of auditRoutes) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const violations = await seriousViolations(page)
    if (violations.length > 0) violationsByRoute[route] = violations
  }
  expect(violationsByRoute).toEqual({})
})

test('mobile practice and navigation dialogs have no critical or serious axe violations', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 844 })
  const violationsByRoute: Record<string, Awaited<ReturnType<typeof seriousViolations>>> = {}
  for (const route of ['/', '/practice', '/practice?task=validate-signup', '/quiz/basics']) {
    await page.goto(route)
    await expect(page.locator('h1').first()).toBeVisible()
    const violations = await seriousViolations(page)
    if (violations.length > 0) violationsByRoute[route] = violations
  }
  const menuButton = page.locator('.mobile-menu-toggle')
  await page.goto('/')
  if (await menuButton.isVisible()) {
    await menuButton.click()
    const violations = await seriousViolations(page)
    if (violations.length > 0) violationsByRoute['mobile-menu'] = violations
  }
  expect(violationsByRoute).toEqual({})
})
