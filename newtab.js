// TabSaver New Tab Script

// 全局变量存储当前会话数据
let allSessions = [];
let currentSessionId = null;

// 首次安装检测
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('firstInstall') === 'true') {
  document.addEventListener('DOMContentLoaded', () => {
    const banner = document.getElementById('firstInstallBanner');
    if (banner) banner.style.display = 'flex';
    
    document.getElementById('importBannerBtn')?.addEventListener('click', () => {
      document.getElementById('importFile').click();
    });
    
    document.getElementById('dismissBanner')?.addEventListener('click', () => {
      document.getElementById('firstInstallBanner').style.display = 'none';
    });
  });
}

document.addEventListener('DOMContentLoaded', () => {
  loadSessions();

  // 事件委托：处理会话操作按钮点击
  document.getElementById('sessionsContainer').addEventListener('click', (e) => {
    const restoreBtn = e.target.closest('[data-action="restore"]');
    if (restoreBtn) {
      const sessionId = restoreBtn.dataset.sessionId;
      restoreSession(sessionId);
      return;
    }

    const deleteSessionBtn = e.target.closest('[data-action="delete-session"]');
    if (deleteSessionBtn) {
      const sessionId = deleteSessionBtn.dataset.sessionId;
      deleteSession(sessionId);
      return;
    }

    const deleteTabBtn = e.target.closest('[data-action="delete-tab"]');
    if (deleteTabBtn) {
      const sessionId = deleteTabBtn.dataset.sessionId;
      const tabIndex = parseInt(deleteTabBtn.dataset.tabIndex, 10);
      deleteTab(sessionId, tabIndex);
      return;
    }
  });

  // 事件委托：Tab 标签栏点击切换
  document.getElementById('tabBar').addEventListener('click', (e) => {
    const tabItem = e.target.closest('.tab-item-nav');
    if (!tabItem) return;

    const sessionId = tabItem.dataset.sessionId;
    if (sessionId === currentSessionId) return;

    currentSessionId = sessionId;

    // 切换 active 样式
    document.querySelectorAll('.tab-item-nav').forEach(el => el.classList.remove('active'));
    tabItem.classList.add('active');

    // 渲染当前选中会话的详情
    const session = allSessions.find(s => s.id === currentSessionId);
    if (session) {
      renderSessionDetail(session);
    }
  });

  // 导出数据（直接读取 storage，避免依赖 background service worker）
  document.getElementById('exportBtn')?.addEventListener('click', () => {
    chrome.storage.local.get('sessions', (result) => {
      const sessions = result.sessions || [];
      if (sessions.length === 0) {
        alert('暂无数据可导出');
        return;
      }
      const exportData = {
        sessions,
        exportedAt: new Date().toISOString(),
        version: '1.0'
      };
      const data = JSON.stringify(exportData, null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `TabSaver_backup_${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  // 导入数据
  document.getElementById('importBtn')?.addEventListener('click', () => {
    document.getElementById('importFile').click();
  });

  document.getElementById('importFile')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target.result);
        if (!data.sessions || !Array.isArray(data.sessions)) {
          alert('无效的备份文件格式');
          return;
        }
        
        chrome.storage.local.get('sessions', (result) => {
          const existingSessions = result.sessions || [];
          const importedSessions = data.sessions;

          // 按 id 去重
          const existingIds = new Set(existingSessions.map(s => s.id));
          const newSessions = importedSessions.filter(s => !existingIds.has(s.id));
          const mergedSessions = [...existingSessions, ...newSessions]
            .sort((a, b) => new Date(b.savedAt) - new Date(a.savedAt));

          chrome.storage.local.set({ sessions: mergedSessions }, () => {
            alert(`导入成功！新增 ${newSessions.length} 个会话，共 ${mergedSessions.length} 个会话`);
            allSessions = mergedSessions;
            renderTabBar(allSessions);
            if (allSessions.length > 0) {
              currentSessionId = allSessions[0].id;
              renderSessionDetail(allSessions[0]);
            }
          });
        });
      } catch (err) {
        alert('文件解析失败，请确认是有效的 JSON 备份文件');
      }
    };
    reader.readAsText(file);
    
    // 重置 input 以支持重复选择同一文件
    e.target.value = '';
  });
});

// 加载所有会话
async function loadSessions() {
  const result = await chrome.storage.local.get('sessions');
  allSessions = result.sessions || [];
  renderTabBar(allSessions);

  if (allSessions.length > 0) {
    currentSessionId = allSessions[0].id;
    renderSessionDetail(allSessions[0]);
  } else {
    currentSessionId = null;
    renderEmptyState();
  }
}

// 渲染 Tab 标签栏
function renderTabBar(sessions) {
  const tabBar = document.getElementById('tabBar');

  if (sessions.length === 0) {
    tabBar.style.display = 'none';
    return;
  }

  tabBar.style.display = 'flex';
  tabBar.innerHTML = sessions.map((session, index) => {
    const isActive = session.id === currentSessionId || (currentSessionId === null && index === 0);
    return `
      <div class="tab-item-nav${isActive ? ' active' : ''}" data-session-id="${session.id}">
        <span class="tab-date">${formatTabDate(session.savedAt)}</span>
        <span class="tab-count">${session.tabs.length}个</span>
      </div>
    `;
  }).join('');
}

// 渲染单个会话详情
function renderSessionDetail(session) {
  const container = document.getElementById('sessionsContainer');

  container.innerHTML = `
    <div class="session-card" data-session-id="${session.id}">
      <div class="session-header">
        <div class="session-info">
          <span class="session-time">${formatTime(session.savedAt)}</span>
          <span class="session-count">${session.tabs.length} 个标签页</span>
        </div>
        <div class="session-actions">
          <button class="btn-restore" data-action="restore" data-session-id="${session.id}" title="恢复全部">
            🔄 恢复全部
          </button>
          <button class="btn-delete-session" data-action="delete-session" data-session-id="${session.id}" title="删除会话">
            🗑️ 删除
          </button>
        </div>
      </div>
      <div class="tab-list">
        ${session.tabs.map((tab, tabIndex) => `
          <div class="tab-item" data-url="${escapeHtml(tab.url)}">
            <img class="tab-favicon" src="${tab.favIconUrl || 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><rect fill=%22%23ddd%22 width=%2216%22 height=%2216%22 rx=%222%22/></svg>'}" 
                 onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 16 16%22><rect fill=%22%23ddd%22 width=%2216%22 height=%2216%22 rx=%222%22/></svg>'" 
                 alt="">
            <a class="tab-title" href="${escapeHtml(tab.url)}" title="${escapeHtml(tab.url)}">${escapeHtml(tab.title)}</a>
            <span class="tab-url">${getDomain(tab.url)}</span>
            <button class="btn-delete-tab" data-action="delete-tab" data-session-id="${session.id}" data-tab-index="${tabIndex}" title="删除">×</button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// 渲染空状态
function renderEmptyState() {
  const container = document.getElementById('sessionsContainer');
  container.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">📋</div>
      <h2>暂无收录的标签页</h2>
      <p>点击浏览器工具栏中的 TabSaver 图标，一键收录当前打开的标签页</p>
    </div>
  `;
}

// Tab 日期格式化 — 用于 Tab 标签显示
function formatTabDate(isoString) {
  const date = new Date(isoString);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hours}:${mins}`;
}

// 格式化时间 - 友好显示
function formatTime(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return '刚刚';
  if (diffMins < 60) return `${diffMins} 分钟前`;
  if (diffHours < 24) return `${diffHours} 小时前`;
  if (diffDays < 7) return `${diffDays} 天前`;

  // 超过7天显示具体日期
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const dayStr = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const mins = String(date.getMinutes()).padStart(2, '0');

  if (year === now.getFullYear()) {
    return `${month}-${dayStr} ${hours}:${mins}`;
  }
  return `${year}-${month}-${dayStr} ${hours}:${mins}`;
}

// 获取域名
function getDomain(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

// HTML 转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}

// 恢复整个会话（打开所有标签页）
async function restoreSession(sessionId) {
  const result = await chrome.storage.local.get('sessions');
  const sessions = result.sessions || [];
  const session = sessions.find(s => s.id === sessionId);

  if (!session) return;

  // 打开所有标签页
  for (const tab of session.tabs) {
    await chrome.tabs.create({ url: tab.url, active: false });
  }
}

// 删除整个会话
async function deleteSession(sessionId) {
  if (!confirm('确定要删除这个会话吗？')) return;

  const result = await chrome.storage.local.get('sessions');
  const sessions = result.sessions || [];
  const newSessions = sessions.filter(s => s.id !== sessionId);
  await chrome.storage.local.set({ sessions: newSessions });
  allSessions = newSessions;

  // 如果删除的是当前选中的会话，切换到下一个
  if (sessionId === currentSessionId) {
    if (allSessions.length > 0) {
      currentSessionId = allSessions[0].id;
      renderTabBar(allSessions);
      renderSessionDetail(allSessions[0]);
    } else {
      currentSessionId = null;
      renderTabBar(allSessions);
      renderEmptyState();
    }
  } else {
    renderTabBar(allSessions);
  }
}

// 删除单个标签页
async function deleteTab(sessionId, tabIndex) {
  const result = await chrome.storage.local.get('sessions');
  const sessions = result.sessions || [];
  const sessionIndex = sessions.findIndex(s => s.id === sessionId);

  if (sessionIndex === -1) return;

  sessions[sessionIndex].tabs.splice(tabIndex, 1);

  // 如果会话中没有标签页了，删除整个会话
  if (sessions[sessionIndex].tabs.length === 0) {
    sessions.splice(sessionIndex, 1);
  }

  await chrome.storage.local.set({ sessions });
  allSessions = sessions;

  // 更新 Tab 栏
  renderTabBar(allSessions);

  // 如果当前会话还存在，刷新详情
  const currentSession = allSessions.find(s => s.id === currentSessionId);
  if (currentSession) {
    renderSessionDetail(currentSession);
  } else if (allSessions.length > 0) {
    // 当前会话被删除了（标签页清空），切换到第一个
    currentSessionId = allSessions[0].id;
    renderTabBar(allSessions);
    renderSessionDetail(allSessions[0]);
  } else {
    currentSessionId = null;
    renderEmptyState();
  }
}

// 监听 storage 变化，实时更新
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local' && changes.sessions) {
    allSessions = changes.sessions.newValue || [];
    renderTabBar(allSessions);

    // 如果当前选中的会话还存在，刷新其详情
    const currentSession = allSessions.find(s => s.id === currentSessionId);
    if (currentSession) {
      renderSessionDetail(currentSession);
    } else if (allSessions.length > 0) {
      // 当前会话不存在了，切到第一个
      currentSessionId = allSessions[0].id;
      renderTabBar(allSessions);
      renderSessionDetail(allSessions[0]);
    } else {
      currentSessionId = null;
      renderEmptyState();
    }
  }
});
