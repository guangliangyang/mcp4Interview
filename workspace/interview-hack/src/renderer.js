const { ipcRenderer } = require('electron');

// 语音识别相关变量
let isRecording = false;
let mediaRecorder;
let audioChunks = [];
let recognition;

// DOM元素
const voiceToggle = document.getElementById('voice-toggle');
const voiceStatusText = document.getElementById('voice-status-text');
const voiceLevelBar = document.getElementById('voice-level');
const chatMessages = document.getElementById('chat-messages');
const minimizeBtn = document.getElementById('minimize-btn');
const closeBtn = document.getElementById('close-btn');
const settingsBtn = document.getElementById('settings-btn');

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  initializeVoiceRecognition();
  setupEventListeners();
  updateVoiceStatus('应用已启动，点击开始录音');
});

// 设置事件监听器
function setupEventListeners() {
  // 窗口控制
  minimizeBtn.addEventListener('click', () => {
    ipcRenderer.invoke('minimize-window');
  });

  closeBtn.addEventListener('click', () => {
    ipcRenderer.invoke('close-window');
  });

  settingsBtn.addEventListener('click', async () => {
    try {
      await ipcRenderer.invoke('open-settings');
    } catch (error) {
      console.error('打开设置失败:', error);
    }
  });

  // 语音控制
  voiceToggle.addEventListener('click', toggleVoiceRecording);

  // 阻止默认的拖拽行为
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  document.addEventListener('drop', (e) => {
    e.preventDefault();
    // TODO: 处理文件拖拽
  });
}

// 初始化语音识别
function initializeVoiceRecognition() {
  if ('webkitSpeechRecognition' in window) {
    recognition = new webkitSpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'zh-CN';

    recognition.onstart = () => {
      updateVoiceStatus('正在监听...');
    };

    recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript) {
        handleVoiceInput(finalTranscript);
      }

      if (interimTranscript) {
        updateVoiceStatus(`识别中: ${interimTranscript}`);
      }
    };

    recognition.onerror = (event) => {
      console.error('语音识别错误:', event.error);
      updateVoiceStatus(`错误: ${event.error}`);
      if (isRecording) {
        stopVoiceRecording();
      }
    };

    recognition.onend = () => {
      if (isRecording) {
        // 如果还在录音状态，重新开始识别
        setTimeout(() => {
          recognition.start();
        }, 100);
      }
    };
  } else {
    updateVoiceStatus('浏览器不支持语音识别');
  }
}

// 切换语音录制状态
function toggleVoiceRecording() {
  if (isRecording) {
    stopVoiceRecording();
  } else {
    startVoiceRecording();
  }
}

// 开始语音录制
function startVoiceRecording() {
  if (!recognition) {
    updateVoiceStatus('语音识别不可用');
    return;
  }

  isRecording = true;
  voiceToggle.textContent = '🛑 停止录音';
  voiceToggle.classList.add('recording');
  
  try {
    recognition.start();
    updateVoiceStatus('开始监听面试官问题...');
  } catch (error) {
    console.error('启动语音识别失败:', error);
    stopVoiceRecording();
    updateVoiceStatus('启动失败，请重试');
  }
}

// 停止语音录制
function stopVoiceRecording() {
  isRecording = false;
  voiceToggle.textContent = '🎤 开始录音';
  voiceToggle.classList.remove('recording');
  
  if (recognition) {
    recognition.stop();
  }
  
  updateVoiceStatus('录音已停止');
  updateVoiceLevel(0);
}

// 处理语音输入
function handleVoiceInput(transcript) {
  console.log('语音输入:', transcript);
  
  // 检查是否是面试问题
  if (isInterviewQuestion(transcript)) {
    updateVoiceStatus('检测到面试问题，正在分析...');
    generateInterviewResponse(transcript);
  } else {
    updateVoiceStatus(`听到: ${transcript}`);
  }
}

// 判断是否是面试问题
function isInterviewQuestion(text) {
  const questionKeywords = [
    '你', '您', '介绍', '经验', '项目', '技能', '优势', '缺点',
    '为什么', '如何', '什么', '怎么', '能否', '可以', '会不会',
    '有没有', '了解', '熟悉', '掌握', '学过', '做过', '参与过'
  ];
  
  return questionKeywords.some(keyword => text.includes(keyword));
}

// 生成面试回答
async function generateInterviewResponse(question) {
  try {
    updateVoiceStatus('正在分析问题...');
    
    // 尝试使用OpenAI分析
    const openaiResult = await tryOpenAIAnalysis(question);
    
    if (openaiResult.success) {
      displayAdvancedInterviewResponse(question, openaiResult.data);
      updateVoiceStatus('AI分析完成');
    } else {
      // 回退到本地模拟
      console.log('OpenAI分析失败，使用本地模拟:', openaiResult.error);
      const response = await simulateAIResponse(question);
      displayInterviewResponse(question, response);
      updateVoiceStatus('回答已生成（本地模式）');
    }
  } catch (error) {
    console.error('生成回答失败:', error);
    updateVoiceStatus('生成回答失败');
  }
}

// 尝试使用OpenAI分析
async function tryOpenAIAnalysis(question) {
  try {
    const context = {
      company: getCurrentCompany(),
      position: getCurrentPosition(),
      interviewStage: getCurrentInterviewStage(),
      previousQuestions: getRecentQuestions()
    };
    
    return await ipcRenderer.invoke('analyze-interview-question', question, context);
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 获取当前公司信息（可以从设置或用户输入获取）
function getCurrentCompany() {
  // 这里可以从设置或用户输入获取
  return localStorage.getItem('current-company') || '';
}

// 获取当前职位信息
function getCurrentPosition() {
  return localStorage.getItem('current-position') || '';
}

// 获取当前面试阶段
function getCurrentInterviewStage() {
  return localStorage.getItem('current-interview-stage') || '技术面试';
}

// 获取最近的问题
function getRecentQuestions() {
  const messages = document.querySelectorAll('.message');
  const questions = [];
  
  messages.forEach(message => {
    const questionElement = message.querySelector('strong');
    if (questionElement && questionElement.textContent.includes('面试官问题')) {
      const questionText = questionElement.parentElement.textContent
        .replace('面试官问题：', '')
        .replace('建议回答：', '')
        .trim();
      if (questionText && questionText.length > 10) {
        questions.push(questionText);
      }
    }
  });
  
  return questions.slice(-3); // 返回最近3个问题
}

// 模拟AI响应
function simulateAIResponse(question) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const responses = {
        '介绍': '我是一名有3年经验的软件开发工程师，主要专注于前端开发和用户体验设计。在之前的工作中，我负责过多个Web应用的开发和维护...',
        '项目': '我最近参与的项目是一个电商平台的前端重构，使用React和TypeScript技术栈，通过组件化设计提升了代码的可维护性...',
        '技能': '我熟练掌握JavaScript、React、Vue.js等前端技术，同时也有Node.js后端开发经验，能够独立完成全栈开发...',
        '优势': '我的主要优势是学习能力强、沟通能力好，能够快速适应新技术和新环境，同时具备良好的团队合作精神...'
      };
      
      for (const [key, value] of Object.entries(responses)) {
        if (question.includes(key)) {
          resolve(value);
          return;
        }
      }
      
      resolve('这是一个很好的问题。基于我的经验和技能，我认为...');
    }, 1000);
  });
}

// 显示高级AI分析结果
function displayAdvancedInterviewResponse(question, analysis) {
  const messageElement = document.createElement('div');
  messageElement.className = 'message assistant-message';
  
  // 构建详细的分析内容
  let followUpHtml = '';
  if (analysis.followUpQuestions && analysis.followUpQuestions.length > 0) {
    followUpHtml = `
      <div class="analysis-section">
        <h4>🤔 可能的追问：</h4>
        <ul>
          ${analysis.followUpQuestions.map(q => `<li>${q}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  let tipsHtml = '';
  if (analysis.tips && analysis.tips.length > 0) {
    tipsHtml = `
      <div class="analysis-section">
        <h4>💡 回答技巧：</h4>
        <ul>
          ${analysis.tips.map(tip => `<li>${tip}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  let pitfallsHtml = '';
  if (analysis.pitfalls && analysis.pitfalls.length > 0) {
    pitfallsHtml = `
      <div class="analysis-section warning">
        <h4>⚠️ 避免的陷阱：</h4>
        <ul>
          ${analysis.pitfalls.map(pitfall => `<li>${pitfall}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  
  let examplesHtml = '';
  if (analysis.examples) {
    examplesHtml = `
      <div class="analysis-section">
        <h4>📝 具体例子：</h4>
        <p>${analysis.examples}</p>
      </div>
    `;
  }
  
  messageElement.innerHTML = `
    <div class="message-header">
      <span class="message-sender">AI面试顾问</span>
      <span class="message-time">${new Date().toLocaleString()}</span>
      <span class="ai-badge">🤖 OpenAI</span>
    </div>
    <div class="message-content">
      <p><strong>面试官问题：</strong>${question}</p>
      
      <div class="analysis-header">
        <span class="question-type">${analysis.questionType || '未知类型'}</span>
        <span class="confidence-score">自信度: ${analysis.confidence || 7}/10</span>
        <span class="time-estimate">建议时长: ${analysis.timeEstimate || 60}秒</span>
      </div>
      
      <div class="analysis-section">
        <h4>🎯 问题分析：</h4>
        <p>${analysis.questionAnalysis || '正在分析...'}</p>
      </div>
      
      <div class="analysis-section">
        <h4>📋 关键要点：</h4>
        <ul>
          ${(analysis.keyPoints || []).map(point => `<li>${point}</li>`).join('')}
        </ul>
      </div>
      
      <div class="analysis-section main-answer">
        <h4>💬 建议回答：</h4>
        <p>${analysis.suggestedAnswer || '正在生成回答...'}</p>
      </div>
      
      ${followUpHtml}
      ${tipsHtml}
      ${examplesHtml}
      ${pitfallsHtml}
    </div>
    <div class="message-actions">
      <button class="msg-action-btn" onclick="editResponse(this)">✏️</button>
      <button class="msg-action-btn" onclick="copyResponse(this)">📋</button>
      <button class="msg-action-btn" onclick="speakResponse(this)">📢</button>
      <button class="msg-action-btn" onclick="regenerateResponse(this)">🔄</button>
    </div>
  `;
  
  chatMessages.appendChild(messageElement);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// 显示简单面试回答（回退模式）
function displayInterviewResponse(question, response) {
  const messageElement = document.createElement('div');
  messageElement.className = 'message assistant-message';
  messageElement.innerHTML = `
    <div class="message-header">
      <span class="message-sender">面试精灵</span>
      <span class="message-time">${new Date().toLocaleString()}</span>
      <span class="local-badge">🏠 本地</span>
    </div>
    <div class="message-content">
      <p><strong>面试官问题：</strong>${question}</p>
      <p><strong>建议回答：</strong></p>
      <p>${response}</p>
    </div>
    <div class="message-actions">
      <button class="msg-action-btn" onclick="editResponse(this)">✏️</button>
      <button class="msg-action-btn" onclick="copyResponse(this)">📋</button>
      <button class="msg-action-btn" onclick="speakResponse(this)">📢</button>
      <button class="msg-action-btn" onclick="regenerateResponse(this)">🔄</button>
    </div>
  `;
  
  chatMessages.appendChild(messageElement);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// 更新语音状态
function updateVoiceStatus(status) {
  voiceStatusText.textContent = status;
}

// 更新语音音量指示器
function updateVoiceLevel(level) {
  voiceLevelBar.style.width = `${level}%`;
}

// 消息操作函数
function editResponse(button) {
  const messageContent = button.closest('.message').querySelector('.message-content');
  // TODO: 实现编辑功能
  console.log('编辑响应');
}

function copyResponse(button) {
  const messageContent = button.closest('.message').querySelector('.message-content');
  const text = messageContent.textContent;
  navigator.clipboard.writeText(text).then(() => {
    button.textContent = '✓';
    setTimeout(() => {
      button.textContent = '📋';
    }, 1000);
  });
}

function speakResponse(button) {
  const messageContent = button.closest('.message').querySelector('.message-content');
  const text = messageContent.textContent;
  
  if ('speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.8;
    speechSynthesis.speak(utterance);
  }
}

function regenerateResponse(button) {
  const messageContent = button.closest('.message').querySelector('.message-content');
  const questionMatch = messageContent.textContent.match(/面试官问题：(.+?)建议回答：/);
  
  if (questionMatch) {
    const question = questionMatch[1];
    generateInterviewResponse(question);
  }
}

// 音量检测（如果有麦克风权限）
function startVolumeDetection() {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(stream => {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamSource(stream);
        
        source.connect(analyser);
        analyser.fftSize = 256;
        
        const bufferLength = analyser.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        
        function updateVolume() {
          if (isRecording) {
            analyser.getByteFrequencyData(dataArray);
            const volume = dataArray.reduce((acc, val) => acc + val, 0) / bufferLength;
            const percentage = Math.min(100, (volume / 255) * 100);
            updateVoiceLevel(percentage);
          }
          requestAnimationFrame(updateVolume);
        }
        
        updateVolume();
      })
      .catch(error => {
        console.error('无法访问麦克风:', error);
      });
  }
}

// 启动音量检测
startVolumeDetection();

// 屏幕截图和OCR功能
class ScreenManager {
  constructor() {
    this.isMonitoring = false;
    this.monitoringInterval = null;
  }

  // 开始监控面试软件
  async startMonitoring() {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    updateVoiceStatus('开始监控面试软件...');

    try {
      // 检测面试软件
      const apps = await ipcRenderer.invoke('detect-interview-apps');
      
      if (apps.length === 0) {
        updateVoiceStatus('未检测到面试软件');
        this.stopMonitoring();
        return;
      }

      updateVoiceStatus(`检测到面试软件: ${apps[0].name}`);
      
      // 定期检测问题
      this.monitoringInterval = setInterval(async () => {
        try {
          const result = await ipcRenderer.invoke('auto-detect-questions');
          if (result.questions.length > 0) {
            this.handleDetectedQuestions(result.questions);
          }
        } catch (error) {
          console.error('监控错误:', error);
        }
      }, 5000); // 每5秒检测一次

    } catch (error) {
      console.error('启动监控失败:', error);
      updateVoiceStatus('启动监控失败');
      this.stopMonitoring();
    }
  }

  // 停止监控
  stopMonitoring() {
    this.isMonitoring = false;
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
    }
    updateVoiceStatus('停止监控');
  }

  // 处理检测到的问题
  handleDetectedQuestions(questions) {
    questions.forEach(question => {
      if (question.length > 10) { // 过滤太短的文本
        console.log('检测到问题:', question);
        generateInterviewResponse(question);
      }
    });
  }

  // 手动截图并识别
  async captureAndRecognize() {
    try {
      updateVoiceStatus('正在截图识别...');
      const screenshot = await ipcRenderer.invoke('capture-screen');
      const text = await ipcRenderer.invoke('recognize-text', screenshot);
      
      if (text.length > 0) {
        const questions = this.extractQuestions(text);
        if (questions.length > 0) {
          questions.forEach(question => {
            generateInterviewResponse(question);
          });
        } else {
          updateVoiceStatus('未检测到问题');
        }
      } else {
        updateVoiceStatus('未识别到文字');
      }
    } catch (error) {
      console.error('截图识别失败:', error);
      updateVoiceStatus('截图识别失败');
    }
  }

  // 从文本中提取问题
  extractQuestions(text) {
    const questionPatterns = [
      /[？?].+/g,
      /你.+[？?]/g,
      /请.+[？?]/g,
      /能否.+[？?]/g,
      /如何.+[？?]/g,
      /为什么.+[？?]/g,
      /什么.+[？?]/g,
      /怎么.+[？?]/g
    ];

    let questions = [];
    
    questionPatterns.forEach(pattern => {
      const matches = text.match(pattern);
      if (matches) {
        questions = questions.concat(matches);
      }
    });

    return [...new Set(questions)]
      .map(q => q.trim())
      .filter(q => q.length > 3 && q.length < 200);
  }
}

// 初始化屏幕管理器
const screenManager = new ScreenManager();

// 添加屏幕截图按钮事件
document.addEventListener('DOMContentLoaded', () => {
  // 添加屏幕监控按钮
  const rightPanel = document.querySelector('.right-panel');
  const screenSection = document.createElement('div');
  screenSection.className = 'panel-section';
  screenSection.innerHTML = `
    <h3>屏幕监控</h3>
    <p>自动检测面试软件中的问题</p>
    <button id="toggle-screen-monitor" class="voice-btn">🖥️ 开始监控</button>
    <button id="manual-capture" class="voice-btn" style="margin-top: 8px;">📸 手动截图</button>
  `;
  rightPanel.appendChild(screenSection);

  // 监控按钮事件
  const toggleMonitorBtn = document.getElementById('toggle-screen-monitor');
  toggleMonitorBtn.addEventListener('click', () => {
    if (screenManager.isMonitoring) {
      screenManager.stopMonitoring();
      toggleMonitorBtn.textContent = '🖥️ 开始监控';
    } else {
      screenManager.startMonitoring();
      toggleMonitorBtn.textContent = '🛑 停止监控';
    }
  });

  // 手动截图按钮事件
  const manualCaptureBtn = document.getElementById('manual-capture');
  manualCaptureBtn.addEventListener('click', () => {
    screenManager.captureAndRecognize();
  });
});