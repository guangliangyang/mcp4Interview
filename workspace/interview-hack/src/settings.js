const { ipcRenderer } = require('electron');

// 设置项映射
const settingsMap = {
  // 窗口设置
  'screen-share-toggle': 'showInScreenShare',
  'always-on-top-toggle': 'alwaysOnTop',
  'opacity-slider': 'windowOpacity',
  
  // 语音设置
  'voice-language-select': 'voiceLanguage',
  'auto-voice-toggle': 'autoVoiceDetection',
  'volume-threshold-slider': 'volumeThreshold',
  
  // OpenAI设置
  'use-openai-toggle': 'useOpenAI',
  'openai-api-key': 'openaiApiKey',
  'openai-base-url': 'openaiBaseUrl',
  
  // 智能分析设置
  'auto-answer-toggle': 'autoAnswer',
  'answer-detail-select': 'answerDetail',
  'profession-select': 'profession',
  
  // 隐私设置
  'save-chat-toggle': 'saveChatHistory',
  'data-encryption-toggle': 'dataEncryption',
  'auto-cleanup-select': 'autoCleanupDays'
};

// 默认设置
const defaultSettings = {
  // 窗口设置
  showInScreenShare: false,
  alwaysOnTop: true,
  windowOpacity: 0.85,
  
  // 语音设置
  voiceLanguage: 'zh-CN',
  autoVoiceDetection: true,
  volumeThreshold: 30,
  
  // OpenAI设置
  useOpenAI: false,
  openaiApiKey: '',
  openaiBaseUrl: '',
  
  // 智能分析设置
  autoAnswer: true,
  answerDetail: 'normal',
  profession: 'general',
  
  // 隐私设置
  saveChatHistory: true,
  dataEncryption: true,
  autoCleanupDays: 30
};

let currentSettings = { ...defaultSettings };

// 初始化设置页面
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  setupEventListeners();
  updateUI();
});

// 加载设置
async function loadSettings() {
  try {
    const settings = await ipcRenderer.invoke('get-settings');
    currentSettings = { ...defaultSettings, ...settings };
    console.log('已加载设置:', currentSettings);
  } catch (error) {
    console.error('加载设置失败:', error);
  }
}

// 设置事件监听器
function setupEventListeners() {
  // 关闭设置按钮
  document.getElementById('close-settings-btn').addEventListener('click', () => {
    window.close();
  });

  // 保存设置按钮
  document.getElementById('save-settings-btn').addEventListener('click', saveSettings);

  // 重置设置按钮
  document.getElementById('reset-settings-btn').addEventListener('click', resetSettings);

  // 取消按钮
  document.getElementById('cancel-settings-btn').addEventListener('click', () => {
    window.close();
  });

  // OpenAI测试连接按钮
  document.getElementById('test-openai-btn').addEventListener('click', testOpenAIConnection);

  // OpenAI输入框事件
  setupOpenAIInputs();

  // 开关切换事件
  setupToggleSwitches();

  // 滑块事件
  setupSliders();

  // 下拉框事件
  setupSelects();
}

// 设置OpenAI输入框事件
function setupOpenAIInputs() {
  const apiKeyInput = document.getElementById('openai-api-key');
  const baseUrlInput = document.getElementById('openai-base-url');

  if (apiKeyInput) {
    apiKeyInput.addEventListener('input', (e) => {
      currentSettings.openaiApiKey = e.target.value;
    });
  }

  if (baseUrlInput) {
    baseUrlInput.addEventListener('input', (e) => {
      currentSettings.openaiBaseUrl = e.target.value;
    });
  }
}

// 测试OpenAI连接
async function testOpenAIConnection() {
  const statusElement = document.getElementById('openai-status');
  const testButton = document.getElementById('test-openai-btn');
  
  if (!currentSettings.openaiApiKey) {
    updateOpenAIStatus('请先输入API Key', 'warning');
    return;
  }

  // 更新按钮状态
  testButton.textContent = '🔄 测试中...';
  testButton.disabled = true;
  updateOpenAIStatus('正在测试连接...', 'warning');

  try {
    // 先配置OpenAI
    const configResult = await ipcRenderer.invoke('configure-openai', 
      currentSettings.openaiApiKey, 
      currentSettings.openaiBaseUrl || null
    );

    if (!configResult.success) {
      throw new Error(configResult.message);
    }

    // 测试连接
    const testResult = await ipcRenderer.invoke('test-openai-connection');
    
    if (testResult.success) {
      updateOpenAIStatus('✓ 连接成功', 'success');
      currentSettings.useOpenAI = true;
      
      // 更新开关状态
      const toggle = document.getElementById('use-openai-toggle');
      if (toggle) {
        toggle.classList.add('active');
      }
    } else {
      throw new Error(testResult.error);
    }
  } catch (error) {
    updateOpenAIStatus(`❌ 连接失败: ${error.message}`, 'warning');
    currentSettings.useOpenAI = false;
    
    // 更新开关状态
    const toggle = document.getElementById('use-openai-toggle');
    if (toggle) {
      toggle.classList.remove('active');
    }
  } finally {
    // 恢复按钮状态
    testButton.textContent = '🔗 测试连接';
    testButton.disabled = false;
  }
}

// 更新OpenAI状态显示
function updateOpenAIStatus(message, type) {
  const statusElement = document.getElementById('openai-status');
  if (statusElement) {
    statusElement.className = `setting-status ${type}`;
    statusElement.textContent = message;
  }
}

// 设置开关切换事件
function setupToggleSwitches() {
  const toggles = [
    'screen-share-toggle',
    'always-on-top-toggle',
    'auto-voice-toggle',
    'use-openai-toggle',
    'auto-answer-toggle',
    'save-chat-toggle',
    'data-encryption-toggle'
  ];

  toggles.forEach(toggleId => {
    const toggle = document.getElementById(toggleId);
    if (toggle) {
      toggle.addEventListener('click', () => {
        const isActive = toggle.classList.contains('active');
        const settingKey = settingsMap[toggleId];
        
        if (isActive) {
          toggle.classList.remove('active');
          currentSettings[settingKey] = false;
        } else {
          toggle.classList.add('active');
          currentSettings[settingKey] = true;
        }

        // 特殊处理：屏幕共享显示设置
        if (toggleId === 'screen-share-toggle') {
          handleScreenShareToggle(currentSettings[settingKey]);
        }
        
        // 特殊处理：置顶设置实时应用
        if (toggleId === 'always-on-top-toggle') {
          ipcRenderer.invoke('set-window-always-on-top', currentSettings[settingKey]);
        }

        console.log(`${settingKey} 设置为:`, currentSettings[settingKey]);
      });
    }
  });
}

// 设置滑块事件
function setupSliders() {
  // 透明度滑块
  const opacitySlider = document.getElementById('opacity-slider');
  const opacityValue = document.getElementById('opacity-value');
  
  if (opacitySlider && opacityValue) {
    opacitySlider.addEventListener('input', (e) => {
      const value = parseFloat(e.target.value);
      currentSettings.windowOpacity = value;
      opacityValue.textContent = Math.round(value * 100) + '%';
      
      // 实时更新窗口透明度
      ipcRenderer.invoke('set-window-opacity', value);
    });
  }

  // 音量阈值滑块
  const volumeSlider = document.getElementById('volume-threshold-slider');
  const volumeValue = document.getElementById('volume-threshold-value');
  
  if (volumeSlider && volumeValue) {
    volumeSlider.addEventListener('input', (e) => {
      const value = parseInt(e.target.value);
      currentSettings.volumeThreshold = value;
      volumeValue.textContent = value + '%';
    });
  }
}

// 设置下拉框事件
function setupSelects() {
  const selects = [
    'voice-language-select',
    'answer-detail-select',
    'profession-select',
    'auto-cleanup-select'
  ];

  selects.forEach(selectId => {
    const select = document.getElementById(selectId);
    if (select) {
      select.addEventListener('change', (e) => {
        const settingKey = settingsMap[selectId];
        currentSettings[settingKey] = e.target.value;
        console.log(`${settingKey} 设置为:`, e.target.value);
      });
    }
  });
}

// 处理屏幕共享显示切换
function handleScreenShareToggle(showInScreenShare) {
  const statusElement = document.getElementById('screen-share-status');
  
  if (statusElement) {
    // 清除之前的样式类
    statusElement.className = 'setting-status';
    
    // 设置新的样式和文本
    if (showInScreenShare) {
      statusElement.classList.add('success');
      statusElement.textContent = '✓ 窗口将在屏幕共享中显示';
    } else {
      statusElement.classList.add('warning');
      statusElement.textContent = '⚠ 窗口将对屏幕共享隐藏，保护隐私';
    }
  }
}

// 更新UI显示
function updateUI() {
  // 更新开关状态
  Object.entries(settingsMap).forEach(([elementId, settingKey]) => {
    const element = document.getElementById(elementId);
    if (!element) return;

    const value = currentSettings[settingKey];

    if (element.classList.contains('toggle-switch')) {
      // 开关类型
      if (value) {
        element.classList.add('active');
      } else {
        element.classList.remove('active');
      }
    } else if (element.type === 'range') {
      // 滑块类型
      element.value = value;
      
      // 更新显示值
      if (elementId === 'opacity-slider') {
        document.getElementById('opacity-value').textContent = Math.round(value * 100) + '%';
      } else if (elementId === 'volume-threshold-slider') {
        document.getElementById('volume-threshold-value').textContent = value + '%';
      }
    } else if (element.tagName === 'SELECT') {
      // 下拉框类型
      element.value = value;
    } else if (element.tagName === 'INPUT') {
      // 输入框类型
      element.value = value;
    }
  });

  // 更新屏幕共享警告文本
  handleScreenShareToggle(currentSettings.showInScreenShare);
}

// 保存设置
async function saveSettings() {
  try {
    const savedSettings = await ipcRenderer.invoke('update-settings', currentSettings);
    console.log('设置已保存:', savedSettings);
    
    // 显示保存成功消息
    showNotification('设置已保存成功！', 'success');
    
    // 延迟关闭窗口
    setTimeout(() => {
      window.close();
    }, 1500);
  } catch (error) {
    console.error('保存设置失败:', error);
    showNotification('保存设置失败：' + error.message, 'error');
  }
}

// 重置设置
function resetSettings() {
  if (confirm('确定要重置所有设置到默认值吗？')) {
    currentSettings = { ...defaultSettings };
    updateUI();
    showNotification('设置已重置为默认值', 'info');
  }
}

// 显示通知
function showNotification(message, type = 'info') {
  // 移除现有通知
  const existingNotification = document.querySelector('.notification');
  if (existingNotification) {
    existingNotification.remove();
  }

  // 创建新通知
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    padding: 12px 20px;
    border-radius: 6px;
    color: white;
    font-size: 14px;
    z-index: 10000;
    animation: slideIn 0.3s ease-out;
  `;

  // 设置背景色
  switch (type) {
    case 'success':
      notification.style.background = '#28a745';
      break;
    case 'error':
      notification.style.background = '#dc3545';
      break;
    case 'warning':
      notification.style.background = '#ffc107';
      notification.style.color = '#212529';
      break;
    default:
      notification.style.background = '#4078c0';
  }

  notification.textContent = message;
  document.body.appendChild(notification);

  // 自动移除通知
  setTimeout(() => {
    if (notification.parentNode) {
      notification.style.animation = 'slideOut 0.3s ease-in';
      setTimeout(() => {
        if (notification.parentNode) {
          notification.remove();
        }
      }, 300);
    }
  }, 3000);
}

// 添加动画样式
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOut {
    from {
      transform: translateX(0);
      opacity: 1;
    }
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;
document.head.appendChild(style);