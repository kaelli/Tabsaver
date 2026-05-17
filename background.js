// TabSaver Background Service Worker

// 生成唯一ID
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

// 保存所有标签页并关闭
async function saveAndCloseTabs() {
  // 1. 获取当前窗口的所有标签页
  const tabs = await chrome.tabs.query({ currentWindow: true });
  
  // 2. 过滤掉 chrome:// 和 chrome-extension:// 等特殊页面
  const validTabs = tabs.filter(tab => 
    tab.url && 
    !tab.url.startsWith('chrome://') && 
    !tab.url.startsWith('chrome-extension://') &&
    !tab.url.startsWith('about:')
  );
  
  if (validTabs.length === 0) {
    return { success: false, message: '没有可收录的标签页' };
  }
  
  // 3. 构造会话数据
  const session = {
    id: generateId(),
    savedAt: new Date().toISOString(),
    tabs: validTabs.map(tab => ({
      title: tab.title || '无标题',
      url: tab.url,
      favIconUrl: tab.favIconUrl || ''
    }))
  };
  
  // 4. 读取现有数据并追加新会话
  const result = await chrome.storage.local.get('sessions');
  const sessions = result.sessions || [];
  sessions.unshift(session); // 新会话放在最前面
  await chrome.storage.local.set({ sessions });
  
  // 5. 创建一个 Chrome 原生新标签页
  const newTab = await chrome.tabs.create({});
  
  // 6. 关闭所有其他标签页
  const tabIdsToClose = tabs
    .filter(tab => tab.id !== newTab.id)
    .map(tab => tab.id);
  
  if (tabIdsToClose.length > 0) {
    await chrome.tabs.remove(tabIdsToClose);
  }
  
  // 自动备份
  await autoBackup();
  
  return { 
    success: true, 
    message: `已收录 ${session.tabs.length} 个标签页`,
    sessionId: session.id,
    tabCount: session.tabs.length
  };
}

// 自动备份到本地文件
async function autoBackup() {
  const result = await chrome.storage.local.get('sessions');
  const sessions = result.sessions || [];
  if (sessions.length === 0) return;
  
  const data = JSON.stringify({ sessions, exportedAt: new Date().toISOString(), version: '1.0' }, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  // 使用固定文件名，每次覆盖（需要 downloads 权限）
  try {
    await chrome.downloads.download({
      url: url,
      filename: 'TabSaver_backup.json',
      conflictAction: 'overwrite',
      saveAs: false  // 静默保存，不弹窗
    });
  } catch (e) {
    console.log('Auto backup failed:', e);
  }
}

// 监听来自 Popup 的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'saveAndClose') {
    saveAndCloseTabs()
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, message: error.message }));
    return true; // 保持消息通道开启以支持异步响应
  }
  
  if (request.action === 'getTabCount') {
    chrome.tabs.query({ currentWindow: true })
      .then(tabs => {
        const validTabs = tabs.filter(tab => 
          tab.url && 
          !tab.url.startsWith('chrome://') && 
          !tab.url.startsWith('chrome-extension://') &&
          !tab.url.startsWith('about:')
        );
        sendResponse({ count: validTabs.length });
      });
    return true;
  }

  if (request.action === 'exportData') {
    chrome.storage.local.get('sessions', (result) => {
      sendResponse({ 
        sessions: result.sessions || [],
        exportedAt: new Date().toISOString(),
        version: '1.0'
      });
    });
    return true;
  }

  if (request.action === 'importData') {
    // 接收导入的数据
    const importedSessions = request.sessions || [];
    chrome.storage.local.get('sessions', (result) => {
      const existingSessions = result.sessions || [];
      // 合并数据：按 id 去重，导入的数据不覆盖已有的
      const existingIds = new Set(existingSessions.map(s => s.id));
      const newSessions = importedSessions.filter(s => !existingIds.has(s.id));
      const mergedSessions = [...existingSessions, ...newSessions]
        .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));
      
      chrome.storage.local.set({ sessions: mergedSessions }, () => {
        sendResponse({ 
          success: true, 
          message: `导入成功！新增 ${newSessions.length} 个会话`,
          totalSessions: mergedSessions.length
        });
      });
    });
    return true;
  }
});

// 监听安装事件
chrome.runtime.onInstalled.addListener((details) => {
  console.log('TabSaver installed:', details.reason);
  if (details.reason === 'install') {
    // 首次安装，打开新标签页并提示导入
    chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') + '?firstInstall=true' });
  }
});
