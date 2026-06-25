import axios from 'axios'

/**
 * 聊天 API 模块
 * 
 * 提供与后端 AI 服务的通信接口，包括：
 * - 普通聊天（一次性返回）
 * - 流式聊天（打字机效果）
 * - 文件上传管理
 * - 对话历史管理
 * - 会话管理
 */

// ========== 1. 基础配置 ==========
// API 基础 URL，从环境变量读取，默认为本地开发地址
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

// 创建 axios 实例，统一配置请求参数
const API = axios.create({
  baseURL: API_URL,
  timeout: 30000
})

// ========== 2. 聊天接口 ==========
/**
 * 发送普通聊天消息（非流式）
 * 
 * 一次性返回完整 AI 回复，适合短消息场景
 * 
 * @param {string} message - 用户输入的消息
 * @param {string} sessionId - 会话 ID（可选）
 * @returns {Promise<Object>} 包含 response 和 session_id 的响应对象
 */
export const sendMessage = async (message, sessionId = '') => {
  const response = await API.post('/chat', { 
    message, 
    stream: false,
    session_id: sessionId 
  })
  return response.data
}

/**
 * 发送流式聊天消息（打字机效果）
 * 
 * 逐字返回 AI 回复，适合长消息场景
 * 
 * @param {string} message - 用户输入的消息
 * @param {function} onChunk - 回调函数，处理每个字符的回复
 * @param {string} sessionId - 会话 ID（可选）
 * @returns {Promise<void>}
 */
export const sendMessageStream = async (message, onChunk, sessionId = '') => {
  // 包装回调，添加延迟实现打字机效果
  const asyncOnChunk = async (chunk) => {
    onChunk(chunk)
    // 关键：添加延迟让浏览器有时间渲染
    await new Promise(resolve => setTimeout(resolve, 30))
  }

  const response = await fetch(`${API_URL}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      message, 
      stream: true,
      session_id: sessionId 
    })
  })

  // 检查响应状态
  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  // 创建读取器和解码器
  const reader = response.body.getReader()  // 获取响应体的流读取器
  const decoder = new TextDecoder()          // 用于将二进制数据解码为文本

  // 读取流数据
  let buffer = ''  // 缓冲区，用于存储未完整的消息
  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    // 解码二进制数据为文本
    buffer += decoder.decode(value, { stream: true })
    
    // SSE 消息以 \n\n 分隔（协议规定）
    const parts = buffer.split('\n\n')
    buffer = parts.pop() || ''  // 保留未完整的部分到下一次处理
    
    // 处理每个完整的消息
    for (const part of parts) {
      const lines = part.split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6)  // 去掉 "data: " 前缀
          // 跳过结束标记
          if (data === '[DONE]') continue
          
          // 解析 JSON 格式的数据
          try {
            const parsed = JSON.parse(data)
            if (parsed.text) {
              await asyncOnChunk(parsed.text)  // 调用回调显示字符
            }
            if (parsed.mode) {
              // 新增: 模式标签（工具调用/知识库/对话）
              onChunk({ mode: parsed.mode })
            }
            if (parsed.tool_calls) {
              // 新增: 工具调用详情
              onChunk({ tool_calls: parsed.tool_calls })
            }
            if (parsed.done) break  // 流结束标记
          } catch (e) {
            // 兼容旧格式（非 JSON，直接返回原始数据）
            if (data) onChunk(data)
          }
        }
      }
    }
  }
}

// ========== 3. 文件管理接口 ==========
/**
 * 获取已上传文件列表
 * 
 * @returns {Promise<Object>} 包含 files 数组的响应
 */
export const getFiles = async () => {
  const response = await API.get('/files')
  return response.data
}

/**
 * 上传文件到知识库
 * 
 * 支持 .txt, .md, .pdf, .docx 格式
 * 上传后会自动重建 RAG 知识库
 * 
 * @param {File} file - 文件对象
 * @returns {Promise<Object>} 上传结果
 */
export const uploadFile = async (file) => {
  const formData = new FormData()
  formData.append('file', file)
  const response = await API.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
  return response.data
}

// ========== 4. 对话管理接口 ==========
/**
 * 重置 AI 对话上下文
 * 
 * 清除机器人的对话历史记忆
 * 
 * @returns {Promise<Object>} 重置结果
 */
export const resetChat = async () => {
  const response = await API.post('/reset')
  return response.data
}

/**
 * 获取对话历史记录
 * 
 * 按时间倒序返回指定会话的消息列表
 * 
 * @param {string} sessionId - 会话 ID
 * @param {number} limit - 返回消息数量上限（默认 50）
 * @returns {Promise<Object>} 包含 messages 数组的响应
 */
export const getConversationHistory = async (sessionId, limit = 50) => {
  const response = await API.get(`/conversations/${sessionId}?limit=${limit}`)
  return response.data
}

/**
 * 手动保存单条消息
 * 
 * 通常不需要直接调用，聊天接口会自动保存
 * 
 * @param {string} sessionId - 会话 ID
 * @param {string} role - 角色 ('user' 或 'ai')
 * @param {string} content - 消息内容
 * @returns {Promise<Object>} 保存结果
 */
export const saveMessage = async (sessionId, role, content) => {
  const response = await API.post(`/conversations/${sessionId}/save`, { role, content })
  return response.data
}

/**
 * 清空指定会话的所有历史消息
 * 
 * @param {string} sessionId - 要清空的会话 ID
 * @returns {Promise<Object>} 清空结果
 */
export const clearConversation = async (sessionId) => {
  const response = await API.delete(`/conversations/${sessionId}`)
  return response.data
}

// ========== 5. 会话管理接口 ==========
/**
 * 获取新的会话 ID
 * 
 * 用于初始化新的对话会话
 * 
 * @returns {Promise<string>} UUID 格式的会话 ID
 */
export const getSessionId = async () => {
  const response = await API.get('/session')
  return response.data.session_id
}