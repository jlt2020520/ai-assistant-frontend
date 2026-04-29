import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

const API = axios.create({
  baseURL: API_URL,
  timeout: 30000
})

// 普通请求
export const sendMessage = async (message) => {
  const response = await API.post(`/chat?message=${encodeURIComponent(message)}&stream=false`)
  return response.data
}

// 流式请求：使用 fetch + ReadableStream
export const sendMessageStream = async (message, onChunk) => {
  const response = await fetch(`${API_URL}/chat?message=${encodeURIComponent(message)}&stream=true`, {
    method: 'POST'
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true })
    
    // SSE 消息以 \n\n 分隔
    const parts = buffer.split('\n\n')
    buffer = parts.pop() || ''  // 保留未完整的部分
    
    for (const part of parts) {
      const lines = part.split('\n')
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6)  // 去掉 "data: "
          if (data) onChunk(data)
        }
      }
    }
  }
}

// 获取文件列表
export const getFiles = async () => {
  const response = await API.get('/files')
  return response.data
}

// 上传文件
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

// 重置对话
export const resetChat = async () => {
  const response = await API.post('/reset')
  return response.data
}
