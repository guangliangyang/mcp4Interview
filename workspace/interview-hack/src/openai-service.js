const OpenAI = require('openai');

class OpenAIService {
  constructor() {
    this.client = null;
    this.apiKey = null;
    this.isConfigured = false;
    this.conversationHistory = [];
    this.userProfile = {
      profession: 'general',
      experience: 'mid-level',
      skills: [],
      resume: ''
    };
  }

  // 配置OpenAI API
  configure(apiKey, baseURL = null) {
    try {
      this.apiKey = apiKey;
      this.client = new OpenAI({
        apiKey: apiKey,
        baseURL: baseURL || 'https://api.openai.com/v1'
      });
      this.isConfigured = true;
      console.log('OpenAI服务配置成功');
      return true;
    } catch (error) {
      console.error('OpenAI服务配置失败:', error);
      this.isConfigured = false;
      return false;
    }
  }

  // 设置用户档案
  setUserProfile(profile) {
    this.userProfile = { ...this.userProfile, ...profile };
    console.log('用户档案已更新:', this.userProfile);
  }

  // 分析面试问题并生成智能回应
  async analyzeInterviewQuestion(question, context = {}) {
    if (!this.isConfigured) {
      throw new Error('OpenAI服务未配置，请先设置API Key');
    }

    try {
      const systemPrompt = this.buildSystemPrompt();
      const userPrompt = this.buildUserPrompt(question, context);

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        temperature: 0.7,
        max_tokens: 2000,
        response_format: { type: 'json_object' }
      });

      const result = JSON.parse(response.choices[0].message.content);
      
      // 保存到对话历史
      this.conversationHistory.push({
        timestamp: new Date().toISOString(),
        question: question,
        analysis: result,
        context: context
      });

      return result;
    } catch (error) {
      console.error('OpenAI API调用失败:', error);
      throw new Error(`AI分析失败: ${error.message}`);
    }
  }

  // 构建系统提示词
  buildSystemPrompt() {
    const professionContext = this.getProfessionContext();
    
    return `你是一个专业的面试顾问AI助手，专门帮助求职者在面试中表现出色。

用户档案：
- 专业领域：${this.userProfile.profession}
- 经验水平：${this.userProfile.experience}
- 技能：${this.userProfile.skills.join(', ') || '未设置'}

${professionContext}

你的任务是分析面试官的问题，并提供以下信息（必须以JSON格式返回）：

{
  "questionType": "问题类型（如：技术问题、行为问题、情景问题、压力测试等）",
  "questionAnalysis": "问题深度分析，包括面试官的真实意图和考察点",
  "keyPoints": ["回答要点1", "回答要点2", "回答要点3"],
  "suggestedAnswer": "建议的完整回答，要专业、真实、有说服力",
  "followUpQuestions": ["可能的追问1", "可能的追问2"],
  "tips": ["回答技巧1", "回答技巧2"],
  "examples": "具体例子或案例（如果适用）",
  "pitfalls": ["需要避免的回答陷阱1", "需要避免的回答陷阱2"],
  "confidence": "回答时的建议语气和自信程度（1-10分）",
  "timeEstimate": "建议回答时长（秒）"
}

要求：
1. 回答要真实、具体，避免空泛的套话
2. 结合用户的专业背景给出针对性建议
3. 提供STAR法则（情境、任务、行动、结果）的回答结构
4. 考虑文化背景和面试习惯
5. 回答要有逻辑性和说服力`;
  }

  // 构建用户提示词
  buildUserPrompt(question, context) {
    let prompt = `面试官问题：\n"${question}"\n\n`;
    
    if (context.company) {
      prompt += `公司：${context.company}\n`;
    }
    
    if (context.position) {
      prompt += `职位：${context.position}\n`;
    }
    
    if (context.interviewStage) {
      prompt += `面试阶段：${context.interviewStage}\n`;
    }
    
    if (context.previousQuestions && context.previousQuestions.length > 0) {
      prompt += `\n之前的问题：\n`;
      context.previousQuestions.forEach((q, index) => {
        prompt += `${index + 1}. ${q}\n`;
      });
    }
    
    prompt += `\n请分析这个问题并提供最佳的回答策略。`;
    
    return prompt;
  }

  // 获取专业领域的上下文
  getProfessionContext() {
    const contexts = {
      'software': '用户是软件工程师，面试可能涉及算法、数据结构、系统设计、编程语言等技术问题。',
      'frontend': '用户是前端开发工程师，面试重点在于HTML/CSS/JavaScript、框架使用、性能优化、用户体验等。',
      'backend': '用户是后端开发工程师，面试涉及服务器架构、数据库、API设计、性能优化等。',
      'data': '用户是数据科学家，面试可能包括统计学、机器学习、数据分析、编程等内容。',
      'ai': '用户是AI工程师，面试涉及机器学习、深度学习、算法优化、模型部署等。',
      'product': '用户是产品经理，面试重点在于产品思维、用户需求分析、项目管理等。',
      'design': '用户是设计师，面试涉及设计理念、用户体验、设计工具、创意思维等。',
      'marketing': '用户是市场营销专员，面试包括营销策略、用户增长、数据分析等。',
      'finance': '用户是金融专业人士，面试涉及财务分析、风险管理、投资理论等。',
      'general': '用户是通用职位候选人，面试主要考察通用能力和基础素质。'
    };
    
    return contexts[this.userProfile.profession] || contexts['general'];
  }

  // 获取对话历史
  getConversationHistory() {
    return this.conversationHistory;
  }

  // 清除对话历史
  clearConversationHistory() {
    this.conversationHistory = [];
  }

  // 生成面试准备建议
  async generateInterviewPreparation(jobDescription, company) {
    if (!this.isConfigured) {
      throw new Error('OpenAI服务未配置');
    }

    try {
      const prompt = `基于以下信息，为面试做准备建议：

公司：${company}
职位描述：${jobDescription}
用户专业：${this.userProfile.profession}

请提供：
1. 可能的面试问题
2. 需要准备的知识点
3. 公司研究要点
4. 面试策略建议

以JSON格式返回。`;

      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.7,
        max_tokens: 1500,
        response_format: { type: 'json_object' }
      });

      return JSON.parse(response.choices[0].message.content);
    } catch (error) {
      console.error('生成面试准备建议失败:', error);
      throw error;
    }
  }

  // 检查API配置状态
  isReady() {
    return this.isConfigured && this.client !== null;
  }

  // 测试API连接
  async testConnection() {
    if (!this.isConfigured) {
      return { success: false, error: 'API未配置' };
    }

    try {
      const response = await this.client.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [{ role: 'user', content: '你好，请回复"连接成功"' }],
        max_tokens: 10
      });
      
      return { 
        success: true, 
        message: response.choices[0].message.content 
      };
    } catch (error) {
      return { 
        success: false, 
        error: error.message 
      };
    }
  }
}

module.exports = OpenAIService;