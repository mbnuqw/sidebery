import * as E from 'src/enums'
import { NOID } from 'src/defaults'
import * as IPC from 'src/services/ipc'
import * as IPPC from 'src/services/ippc.addon'
import * as Logs from 'src/services/logs'
import * as Settings from 'src/services/settings.bg'
import * as Windows from 'src/services/windows.bg'
import * as Favicons from 'src/services/favicons.bg'
import * as Containers from 'src/services/containers.bg'
import * as Tabs from 'src/services/tabs.bg'
import * as Store from 'src/services/storage.bg'
import * as Permissions from 'src/services/permissions.bg'
import * as Snapshots from 'src/services/snapshots.bg'
import * as Sidebar from 'src/services/sidebar.bg'
import * as Info from 'src/services/info.bg'
import * as Menu from 'src/services/menu.bg'
import * as WebReq from 'src/services/web-req.bg'
import * as Sync from 'src/services/sync.bg'
import * as Omnibox from 'src/services/omnibox.bg'
import * as Styles from 'src/services/styles.bg'
import * as ExternalApi from 'src/services/external-api.bg'

void (async function main() {
  markLocalStorage()

  Info.setInstanceType(E.InstanceType.bg)
  IPC.setInstanceType(E.InstanceType.bg)
  IPPC.setInstanceType(E.InstanceType.bg)
  Logs.setInstanceType(E.InstanceType.bg)

  const ts = performance.now()
  Logs.info('Init start')

  // Register globaly available actions
  IPC.registerActions({
    cacheTabsData: Tabs.cacheTabsData,
    getGroupPageInitData: Tabs.getGroupPageInitData,
    getPlaceholderPageInitData: Tabs.getPlaceholderPageInitData,
    tabsApiProxy: Tabs.tabsApiProxy,
    getSidebarTabs: Tabs.getSidebarTabs,
    detachSidebarTabs: Tabs.detachSidebarTabs,
    openTabs: Tabs.openTabs,
    setActivePanelId: Sidebar.setActivePanelId,
    saveSnapshots: Snapshots.saveSnapshots,
    saveLegacySnapshots: Snapshots.saveLegacySnapshots,
    getSnapshotsInfo: Snapshots.getSnapshotsInfo,
    getSnapshot: Snapshots.getSnapshot,
    getAllSnapshots: Snapshots.getAllSnapshots,
    createSnapshot: Snapshots.createSnapshot,
    addSnapshot: Snapshots.addSnapshot,
    removeSnapshot: Snapshots.removeSnapshot,
    openSnapshotWindows: Snapshots.openWindows,
    createWindowWithTabs: Windows.createWithTabs,
    isWindowTabsLocked: Windows.isWindowTabsLocked,
    saveFavicon: Favicons.saveFavicon,
    reloadFavicons: Favicons.load,
    saveInLocalStorage: Store.setFromRemoteFg,
    checkIpInfo: WebReq.checkIpInfo,
    disableAutoReopening: WebReq.disableAutoReopening,
    enableAutoReopening: WebReq.enableAutoReopening,

    saveToSync: Sync.save,
    saveTabsToSync: Sync.saveTabs,
    saveProfileInfoToGoogleSync: Sync.Google.saveProfileInfo,
    removeFromSync: Sync.remove,
    removeFromFirefoxSync: Sync.Firefox.remove,
    removeByTypeFromSync: Sync.removeByType,
    removeCachedIdFromGoogleSync: Sync.Google.removeCachedId,
    getDataFromSync: Sync.getData,
    loadSync: Sync.load,

    getContainers: Containers.getContainers,
    setContainers: Containers.setContainers,
    createContainer: Containers.createAndSave,
    removeContainer: Containers.removeAndSave,
    importContainers: Containers.importContainers,
  })

  // Init first-need stuff
  IPC.setupGlobalMessageListener()
  IPC.setupConnectionListener()
  ExternalApi.setupListener()
  await Promise.all([Windows.load(), Containers.load(), Settings.load(), Info.loadVersionInfo()])

  Info.saveVersion()
  Windows.setupWindowsListeners()
  Settings.setupSettingsChangeListener()

  await Sidebar.load()
  Sidebar.setupListeners()

  WebReq.updateReqHandlers()

  Tabs.setupListeners()
  await Tabs.load()

  Permissions.load()
  Permissions.setupListeners()
  Favicons.load()
  Menu.setupListeners()
  Snapshots.load().then(() => Snapshots.scheduleSnapshots())

  // Update title preface on sidebar connection/disconnection
  IPC.onConnected(E.InstanceType.sidebar, winId => {
    Logs.info('IPC.onConnected sidebar', winId)

    const tabs = Windows.byId.get(winId)?.tabs
    if (tabs) Tabs.initInternalPageScripts(tabs)

    if (Settings.state.markWindow && winId !== NOID) {
      IPC.sendToSidebar(winId, 'updWindowPreface')
    }
  })
  IPC.onDisconnectedType(E.InstanceType.sidebar, winId => {
    Logs.info('IPC.onDisconnected sidebar', winId)

    if (Settings.state.markWindow && Windows.byId.has(winId)) {
      browser.windows.update(winId, { titlePreface: '' })
    }
  })

  initToolbarButton()
  Styles.load()
  Styles.setupListeners()

  browser.runtime.onUpdateAvailable.addListener(details => {
    const currentVersion = Info.versionToInt(browser.runtime.getManifest().version)
    const newVersion = Info.versionToInt(details.version)
    if (newVersion <= currentVersion) browser.runtime.reload()
  })

  Omnibox.setupListeners()
  Omnibox.load()

  Logs.info(`Init end: ${performance.now() - ts}ms`)

  window.getSideberyState = () => {
    return {
      profileId: Info.getProfileId(),
      Windows: {
        byId: Windows.byId,
      },
      Tabs: {
        byId: Tabs.byId,
        cacheByWin: Tabs.cacheByWin,
      },
    }
  }
})()

function initToolbarButton(): void {
  Menu.createBrowserActionMenu()

  browser.browserAction.onClicked.addListener((_, info): void => {
    if (info && info.button === 1) browser.runtime.openOptionsPage()
    else browser.sidebarAction.toggle()
  })
}

function markLocalStorage() {
  localStorage.setItem('sdbr', '+')
}
