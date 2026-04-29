import axios from 'axios'

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 30000
})

export const sendMessage = (message, stream = false) => {
  return API.post('/chat', null, {
    params: {message, stream}
  })
}

export const resetChat = () => API.post('/reset')

// 流式请求：使用 fetch + ReadableStream
export const sendMessageStream = async (message, onChunk) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/chat?message=${encodeURIComponent(message)}&stream=true`, {
    method: 'POST'
  })

  const reader = response.body.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    const chunk = decoder.decode(value)
    // 处理 "data: xxx\n\n" 格式
    const lines = chunk.split('\n')
    for (const line of lines) {
      if (line.startsWith('data: ')) {
        onChunk(line.slice(6))
      }
    }
  }
}

// 文件上传
export const uploadFile = (file) => {
  const formData = new FormData()
  formData.append('file', file)
  
  return API.post('/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}

// 获取文件列表
export const getFiles = () => API.get('/files')
