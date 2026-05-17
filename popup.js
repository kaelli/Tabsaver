// TabSaver Popup Script
document.addEventListener('DOMContentLoaded', () => {
  const saveBtn = document.getElementById('saveAndCloseBtn');
  const tabCountEl = document.getElementById('tabCount');
  const statusEl = document.getElementById('status');
  
  // 获取当前标签页数量
  chrome.runtime.sendMessage({ action: 'getTabCount' }, (response) => {
    if (response && response.count !== undefined) {
      tabCountEl.textContent = response.count;
      // 如果没有可收录的标签页，禁用按钮
      if (response.count === 0) {
        saveBtn.disabled = true;
        saveBtn.querySelector('.btn-text').textContent = '没有可收录的标签页';
      }
    }
  });

  // 获取统计信息
  chrome.storage.local.get('sessions', (result) => {
    const sessions = result.sessions || [];
    const totalTabs = sessions.reduce((sum, s) => sum + s.tabs.length, 0);
    const statsEl = document.getElementById('stats');
    if (sessions.length > 0) {
      statsEl.textContent = `已收录 ${sessions.length} 个会话，共 ${totalTabs} 个标签页`;
    } else {
      statsEl.textContent = '暂无收录';
    }
  });

  // 查看已收录按钮
  document.getElementById('viewSavedBtn').addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') });
    window.close();
  });
  
  // 一键收录并关闭
  saveBtn.addEventListener('click', () => {
    saveBtn.disabled = true;
    saveBtn.querySelector('.btn-text').textContent = '正在收录...';
    statusEl.textContent = '';
    statusEl.className = 'status';
    
    chrome.runtime.sendMessage({ action: 'saveAndClose' }, (response) => {
      if (response && response.success) {
        statusEl.textContent = response.message;
        statusEl.className = 'status success';
      } else {
        statusEl.textContent = response ? response.message : '操作失败';
        statusEl.className = 'status error';
        saveBtn.disabled = false;
        saveBtn.querySelector('.btn-text').textContent = '一键收录并关闭';
      }
    });
  });

  // 导出数据（直接读取 storage，避免依赖 background service worker）
  document.getElementById('exportBtn').addEventListener('click', () => {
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
});
