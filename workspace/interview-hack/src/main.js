const { app, BrowserWindow, ipcMain, screen, systemPreferences } = require('electron');
const path = require('path');
const ScreenCapture = require('./screen-capture');
const OpenAIService = require('./openai-service');

let mainWindow;
let settingsWindow;
let screenCapture;
let openaiService;
let appSettings = {
  alwaysOnTop: true,
  windowOpacity: 0.85,
  skipTaskbar: false,
  showInScreenShare: false, // 控制是否在屏幕共享中显示
  // 语音设置
  voiceLanguage: 'zh-CN',
  autoVoiceDetection: true,
  volumeThreshold: 30,
  // 智能分析设置
  autoAnswer: true,
  answerDetail: 'normal',
  profession: 'general',
  // 隐私设置
  saveChatHistory: true,
  dataEncryption: true,
  autoCleanupDays: 30,
  // OpenAI设置
  openaiApiKey: '',
  openaiBaseUrl: '',
  useOpenAI: false
};

function createWindow() {
  // 获取主屏幕尺寸
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  // 创建浏览器窗口
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    // 窗口样式设置
    transparent: true,
    frame: false,
    alwaysOnTop: appSettings.alwaysOnTop,
    skipTaskbar: appSettings.skipTaskbar,
    // 控制是否被屏幕共享捕获
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
      webSecurity: false
    },
    // 窗口位置
    x: Math.floor((width - 1200) / 2),
    y: Math.floor((height - 800) / 2),
    // 半透明背景
    backgroundColor: '#00000000',
    titleBarStyle: 'hidden',
    vibrancy: 'ultra-dark', // macOS毛玻璃效果
    opacity: appSettings.windowOpacity
  });

  // 加载应用的HTML文件
  mainWindow.loadFile('src/index.html');

  // 开发环境下打开开发者工具
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }

  // 窗口关闭时的处理
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // 请求麦克风权限
  requestMicrophonePermission();
  
  // 初始化屏幕截图功能
  screenCapture = new ScreenCapture();
  
  // 初始化OpenAI服务
  openaiService = new OpenAIService();
  
  // 设置窗口是否在屏幕共享中显示
  updateWindowShareVisibility();
}

// 创建设置窗口
function createSettingsWindow() {
  // 如果设置窗口已经存在，直接显示
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }

  // 获取主屏幕尺寸
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  // 创建设置窗口
  settingsWindow = new BrowserWindow({
    width: 800,
    height: 700,
    minWidth: 600,
    minHeight: 500,
    // 窗口样式设置
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    // 设置为模态窗口
    parent: mainWindow,
    modal: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
      webSecurity: false
    },
    // 窗口位置（相对于主窗口居中）
    x: Math.floor((width - 800) / 2),
    y: Math.floor((height - 700) / 2),
    // 半透明背景
    backgroundColor: '#00000000',
    titleBarStyle: 'hidden',
    vibrancy: 'ultra-dark' // macOS毛玻璃效果
  });

  // 加载设置页面
  settingsWindow.loadFile('src/settings.html');

  // 开发环境下打开开发者工具
  if (process.env.NODE_ENV === 'development') {
    settingsWindow.webContents.openDevTools();
  }

  // 窗口关闭时的处理
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// 请求麦克风权限
async function requestMicrophonePermission() {
  if (process.platform === 'darwin') {
    try {
      const status = await systemPreferences.askForMediaAccess('microphone');
      console.log('麦克风权限状态:', status);
    } catch (error) {
      console.error('请求麦克风权限失败:', error);
    }
  }
}

// 应用准备就绪时创建窗口
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// 所有窗口关闭时退出应用
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC通信处理
ipcMain.handle('toggle-always-on-top', () => {
  if (mainWindow) {
    const isAlwaysOnTop = mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(!isAlwaysOnTop);
    return !isAlwaysOnTop;
  }
  return false;
});

ipcMain.handle('minimize-window', () => {
  if (mainWindow) {
    mainWindow.minimize();
  }
});

ipcMain.handle('close-window', () => {
  if (mainWindow) {
    mainWindow.close();
  }
});

// 屏幕截图相关IPC处理
ipcMain.handle('capture-screen', async () => {
  try {
    const screenshot = await screenCapture.captureScreen();
    return screenshot;
  } catch (error) {
    console.error('截图失败:', error);
    throw error;
  }
});

ipcMain.handle('capture-window', async (event, windowTitle) => {
  try {
    const screenshot = await screenCapture.captureWindow(windowTitle);
    return screenshot;
  } catch (error) {
    console.error('窗口截图失败:', error);
    throw error;
  }
});

ipcMain.handle('recognize-text', async (event, imageBuffer, language) => {
  try {
    const text = await screenCapture.recognizeText(imageBuffer, language);
    return text;
  } catch (error) {
    console.error('文字识别失败:', error);
    throw error;
  }
});

ipcMain.handle('detect-interview-apps', async () => {
  try {
    const apps = await screenCapture.detectInterviewApps();
    return apps;
  } catch (error) {
    console.error('检测面试软件失败:', error);
    throw error;
  }
});

ipcMain.handle('auto-detect-questions', async () => {
  try {
    const result = await screenCapture.autoDetectQuestions();
    return result;
  } catch (error) {
    console.error('自动检测问题失败:', error);
    throw error;
  }
});

// 设置相关IPC处理
ipcMain.handle('get-settings', () => {
  return appSettings;
});

ipcMain.handle('update-settings', (event, newSettings) => {
  appSettings = { ...appSettings, ...newSettings };
  applySettings();
  return appSettings;
});

ipcMain.handle('toggle-screen-share-visibility', () => {
  appSettings.showInScreenShare = !appSettings.showInScreenShare;
  updateWindowShareVisibility();
  return appSettings.showInScreenShare;
});

ipcMain.handle('set-window-always-on-top', (event, value) => {
  appSettings.alwaysOnTop = value;
  if (mainWindow) {
    mainWindow.setAlwaysOnTop(value);
  }
  return value;
});

ipcMain.handle('set-window-opacity', (event, opacity) => {
  appSettings.windowOpacity = opacity;
  if (mainWindow) {
    mainWindow.setOpacity(opacity);
  }
  return opacity;
});

ipcMain.handle('open-settings', () => {
  createSettingsWindow();
});

// OpenAI相关IPC处理
ipcMain.handle('configure-openai', (event, apiKey, baseUrl) => {
  try {
    const success = openaiService.configure(apiKey, baseUrl);
    if (success) {
      appSettings.openaiApiKey = apiKey;
      appSettings.openaiBaseUrl = baseUrl;
      appSettings.useOpenAI = true;
    }
    return { success, message: success ? 'OpenAI配置成功' : 'OpenAI配置失败' };
  } catch (error) {
    return { success: false, message: error.message };
  }
});

ipcMain.handle('test-openai-connection', async () => {
  try {
    return await openaiService.testConnection();
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('analyze-interview-question', async (event, question, context) => {
  try {
    if (!openaiService.isReady()) {
      throw new Error('OpenAI服务未配置，请先在设置中配置API Key');
    }
    
    const analysis = await openaiService.analyzeInterviewQuestion(question, context);
    return { success: true, data: analysis };
  } catch (error) {
    console.error('分析面试问题失败:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('set-user-profile', (event, profile) => {
  try {
    openaiService.setUserProfile(profile);
    
    // 更新应用设置中的专业领域
    if (profile.profession) {
      appSettings.profession = profile.profession;
    }
    
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-conversation-history', () => {
  return openaiService.getConversationHistory();
});

ipcMain.handle('clear-conversation-history', () => {
  openaiService.clearConversationHistory();
  return { success: true };
});

ipcMain.handle('generate-interview-preparation', async (event, jobDescription, company) => {
  try {
    if (!openaiService.isReady()) {
      throw new Error('OpenAI服务未配置');
    }
    
    const preparation = await openaiService.generateInterviewPreparation(jobDescription, company);
    return { success: true, data: preparation };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 应用设置
function applySettings() {
  if (!mainWindow) return;
  
  mainWindow.setAlwaysOnTop(appSettings.alwaysOnTop);
  mainWindow.setOpacity(appSettings.windowOpacity);
  mainWindow.setSkipTaskbar(appSettings.skipTaskbar);
  updateWindowShareVisibility();
}

// 更新窗口在屏幕共享中的可见性
function updateWindowShareVisibility() {
  if (!mainWindow) return;
  
  try {
    if (process.platform === 'darwin') {
      // macOS: 使用 setContentProtection 控制屏幕共享可见性
      mainWindow.setContentProtection(!appSettings.showInScreenShare);
    } else if (process.platform === 'win32') {
      // Windows: 使用 setSkipTaskbar 和其他方法
      mainWindow.setSkipTaskbar(!appSettings.showInScreenShare);
      
      // Windows特定的隐藏方法
      if (!appSettings.showInScreenShare) {
        // 设置窗口为工具窗口，减少在屏幕共享中的可见性
        mainWindow.setMenuBarVisibility(false);
      }
    }
    
    console.log(`窗口共享可见性已设置为: ${appSettings.showInScreenShare}`);
  } catch (error) {
    console.error('设置窗口共享可见性失败:', error);
  }
}