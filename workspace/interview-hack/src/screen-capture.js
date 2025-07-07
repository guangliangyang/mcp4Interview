const { screen, desktopCapturer } = require('electron');
const Tesseract = require('tesseract.js');

class ScreenCapture {
  constructor() {
    this.isCapturing = false;
  }

  // 获取屏幕截图
  async captureScreen() {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: { width: 1920, height: 1080 }
      });

      if (sources.length > 0) {
        const screenSource = sources[0];
        return screenSource.thumbnail.toPNG();
      }
    } catch (error) {
      console.error('屏幕截图失败:', error);
      throw error;
    }
  }

  // 获取特定窗口截图
  async captureWindow(windowTitle) {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width: 1920, height: 1080 }
      });

      const targetWindow = sources.find(source => 
        source.name.toLowerCase().includes(windowTitle.toLowerCase())
      );

      if (targetWindow) {
        return targetWindow.thumbnail.toPNG();
      } else {
        throw new Error(`未找到包含 "${windowTitle}" 的窗口`);
      }
    } catch (error) {
      console.error('窗口截图失败:', error);
      throw error;
    }
  }

  // OCR文字识别
  async recognizeText(imageBuffer, language = 'chi_sim+eng') {
    try {
      const { data: { text } } = await Tesseract.recognize(imageBuffer, language, {
        logger: m => console.log(m)
      });
      return text.trim();
    } catch (error) {
      console.error('OCR识别失败:', error);
      throw error;
    }
  }

  // 监控特定区域的文字变化
  async monitorTextArea(x, y, width, height, callback, interval = 2000) {
    if (this.isCapturing) {
      return;
    }

    this.isCapturing = true;
    let lastText = '';

    const monitor = async () => {
      try {
        const screenshot = await this.captureScreen();
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        canvas.width = width;
        canvas.height = height;
        
        const img = new Image();
        img.onload = async () => {
          ctx.drawImage(img, x, y, width, height, 0, 0, width, height);
          const imageData = canvas.toDataURL('image/png');
          
          try {
            const text = await this.recognizeText(imageData);
            if (text !== lastText && text.length > 0) {
              lastText = text;
              callback(text);
            }
          } catch (error) {
            console.error('文字识别错误:', error);
          }
          
          if (this.isCapturing) {
            setTimeout(monitor, interval);
          }
        };
        
        img.src = `data:image/png;base64,${screenshot.toString('base64')}`;
      } catch (error) {
        console.error('监控错误:', error);
        if (this.isCapturing) {
          setTimeout(monitor, interval);
        }
      }
    };

    monitor();
  }

  // 停止监控
  stopMonitoring() {
    this.isCapturing = false;
  }

  // 检测屏幕上的面试软件窗口
  async detectInterviewApps() {
    try {
      const sources = await desktopCapturer.getSources({
        types: ['window'],
        thumbnailSize: { width: 300, height: 200 }
      });

      const interviewApps = [
        'zoom', 'teams', 'skype', 'tencent meeting', 'dingtalk', 
        'wechat work', 'feishu', 'webex', 'google meet', 'qq'
      ];

      const detectedApps = sources.filter(source => 
        interviewApps.some(app => 
          source.name.toLowerCase().includes(app.toLowerCase())
        )
      );

      return detectedApps.map(app => ({
        name: app.name,
        id: app.id,
        thumbnail: app.thumbnail.toPNG()
      }));
    } catch (error) {
      console.error('检测面试软件失败:', error);
      return [];
    }
  }

  // 自动检测并提取面试问题
  async autoDetectQuestions() {
    try {
      const interviewApps = await this.detectInterviewApps();
      
      if (interviewApps.length === 0) {
        throw new Error('未检测到面试软件');
      }

      // 选择第一个检测到的面试软件
      const targetApp = interviewApps[0];
      console.log(`检测到面试软件: ${targetApp.name}`);

      // 截取该窗口的内容
      const windowImage = await this.captureWindow(targetApp.name);
      
      // 识别文字
      const text = await this.recognizeText(windowImage);
      
      // 简单的问题检测逻辑
      const questions = this.extractQuestions(text);
      
      return {
        app: targetApp.name,
        fullText: text,
        questions: questions
      };
    } catch (error) {
      console.error('自动检测问题失败:', error);
      throw error;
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

    // 去重并清理
    return [...new Set(questions)]
      .map(q => q.trim())
      .filter(q => q.length > 3 && q.length < 200);
  }
}

module.exports = ScreenCapture;