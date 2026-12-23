import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import * as WebReq from 'src/services/web-req.fg'
import * as Tabs from 'src/services/tabs.fg'
import * as Sidebar from 'src/services/sidebar.fg'
import * as Containers from 'src/services/containers'
import * as D from 'src/defaults'
import { PanelType } from 'src/enums'
import { TabsPanel, TabToPanelMoveRuleConfig } from 'src/types'
import { addMTTab, resetMTabs, setDefaultMTabPanel } from 'src/defaults/mocks.tabs.fg'
import { addMPanel, resetMSidebar } from 'src/defaults/mocks.sidebar.fg'

vi.mock('src/services/tabs.fg', async importOriginal => ({
  ...(await importOriginal<typeof Tabs>()),
  reopen: vi.fn(),
}))

type Handler = (info: Partial<browser.webRequest.ReqDetails>) => unknown

describe('WebReq: new tab container of panel', () => {
  let handler: Handler
  let reqId = 0

  const request = (url: string) => {
    return handler({ tabId: 1, requestId: String(++reqId), method: 'GET', url, incognito: false })
  }

  const addPanels = (dstNewTabCtx: string, rule: Partial<TabToPanelMoveRuleConfig>) => {
    addMPanel({ type: PanelType.tabs, id: 'a', newTabCtx: 'work' } as Partial<TabsPanel>)
    addMPanel({
      type: PanelType.tabs,
      id: 'b',
      newTabCtx: dstNewTabCtx,
      moveRules: [{ id: 'r', active: true, ...rule }],
    } as Partial<TabsPanel>)
    Tabs.recalcMoveRules()
    setDefaultMTabPanel('a')
    addMTTab({
      id: 1,
      cookieStoreId: D.DEFAULT_CONTAINER_ID,
      reopenOnFirstRequestInContainer: 'work',
    })
  }

  beforeEach(() => {
    ;(browser as any).webRequest = {
      onBeforeRequest: { hasListener: () => false, addListener: (h: Handler) => (handler = h) },
    }
    Containers.reactive.byId['work'] = { id: 'work' } as any
    WebReq.turnOnBeforeRequestHandler()
  })

  afterEach(() => {
    delete Containers.reactive.byId['work']
    vi.mocked(Tabs.reopen).mockClear()
    resetMTabs()
    resetMSidebar()
    Tabs.recalcMoveRules()
  })

  test('URL does not match a move rule: reopen in container', () => {
    addPanels('none', { url: 'example.org' })

    expect(request('https://example.com/')).toEqual({ cancel: true })
    expect(Tabs.reopen).toHaveBeenCalledTimes(1)
  })

  test('URL rule moves tab to a panel without new tab container: do not reopen', () => {
    addPanels('none', { url: 'example.org' })

    expect(request('https://example.org/')).toBeUndefined()
    expect(Tabs.reopen).not.toHaveBeenCalled()
  })

  test('RegExp URL rule is handled the same way', () => {
    addPanels('none', { url: '/example\\.org/' })

    expect(request('https://example.org/')).toBeUndefined()
    expect(Tabs.reopen).not.toHaveBeenCalled()
  })

  test('URL rule moves tab to a panel with the same new tab container: reopen', () => {
    addPanels('work', { url: 'example.org' })

    expect(request('https://example.org/')).toEqual({ cancel: true })
    expect(Tabs.reopen).toHaveBeenCalledTimes(1)
  })

  test('container-only move rule: reopen in container', () => {
    addPanels('none', { containerId: D.DEFAULT_CONTAINER_ID })

    expect(request('https://example.org/')).toEqual({ cancel: true })
    expect(Tabs.reopen).toHaveBeenCalledTimes(1)
  })
})
