<template>
  <div class="chat-wrapper">
    <!-- 头部 -->
    <div class="chat-header">
      <div class="avatar">🤖</div>
      <div class="info">
        <h3>AI 助手</h3>
        <span class="status">在线</span>
      </div>
    </div>

    <!-- 文件上传区域 -->
    <div class="file-section">
      <div class="file-upload">
        <input type="file" ref="fileInput" @change="handleFileUpload" accept=".txt,.md,.pdf,.docx"
          style="display: none" />
        <button @click="$refs.fileInput.click()" class="upload-btn" :disabled="uploading">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12" />
          </svg>
          {{ uploading ? '上传中...' : '上传知识库' }}
        </button>
        <span class="file-hint">支持 .txt, .md （PDF需额外依赖）</span>
      </div>
      <div v-if="files.length > 0" class="file-list">
        <span class="file-tag" v-for="file in files" :key="file">📄 {{ file }}</span>
      </div>
    </div>

    <!-- 消息列表 -->
    <div class="messages" ref="messagesRef">
      <div v-for="(msg, index) in messages" :key="index" :class="['message-row', msg.role]">
        <div class="avatar" v-if="msg.role === 'ai'">🤖</div>
        <div class="message-content">
          <div class="bubble" :class="{ 'streaming': loading && index === messages.length - 1 && msg.role === 'ai' }">
            {{ msg.content }}
            <span v-if="loading && index === messages.length - 1 && msg.role === 'ai'" class="cursor">|</span>
          </div>
        </div>
        <div class="avatar" v-if="msg.role === 'user'">👤</div>
      </div>
    </div>

    <!-- 输入区 -->
    <div class="input-area">
      <div class="input-wrapper">
        <input v-model="input" @keyup.enter="send" placeholder="输入消息..." :disabled="loading" type="text" />
        <button @click="send" :disabled="loading || !input.trim()" class="send-btn">
          <svg v-if="!loading" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
          </svg>
          <span v-else class="spinner"></span>
        </button>
      </div>
      <button @click="reset" class="reset-btn" title="清空对话">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
        </svg>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick, onMounted } from 'vue'
import { sendMessageStream, resetChat, uploadFile, getFiles } from '../api/chat.js'

const messages = ref([
  { role: 'ai', content: '你好！我是 AI 助手，有什么可以帮你的？' }
])
const input = ref('')
const loading = ref(false)
const messagesRef = ref(null)
const fileInput = ref(null)
const uploading = ref(false)
const files = ref([])

// 加载文件列表
const loadFiles = async () => {
  try {
    const res = await getFiles()
    files.value = res.data.files || []
  } catch (err) {
    console.error('获取文件列表失败:', err)
  }
}

// 处理文件上传
const handleFileUpload = async (event) => {
  const file = event.target.files[0]
  if (!file) return

  uploading.value = true
  try {
    const res = await uploadFile(file)
    if (res.data.error) {
      alert(res.data.error)
    } else {
      alert(res.data.message)
      await loadFiles() // 刷新文件列表
    }
  } catch (err) {
    alert('上传失败: ' + err.message)
  }
  uploading.value = false
  // 清空 input 以便可以重复选择同一文件
  event.target.value = ''
}

onMounted(() => {
  loadFiles()
})

const send = async () => {
  if (!input.value.trim() || loading.value) return

  // 添加用户消息
  messages.value.push({ role: 'user', content: input.value })
  const userMsg = input.value
  input.value = ''
  loading.value = true

  // 添加空的 AI 消息占位
  const aiMessageIndex = messages.value.length
  messages.value.push({ role: 'ai', content: '' })

  try {
    // 使用流式接口：逐字接收
    await sendMessageStream(userMsg, (chunk) => {
      messages.value[aiMessageIndex].content += chunk
      scrollToBottom()
    })
  } catch (err) {
    messages.value[aiMessageIndex].content = '抱歉，服务出错了'
  }

  loading.value = false
}

const reset = async () => {
  await resetChat()
  messages.value = [{ role: 'ai', content: '对话已重置，有什么可以帮你的？' }]
}

const scrollToBottom = () => {
  nextTick(() => {
    messagesRef.value.scrollTop = messagesRef.value.scrollHeight
  })
}
</script>

<style scoped>
/* ===== 整体布局 ===== */
.chat-wrapper {
  max-width: 900px;
  margin: 20px auto;
  height: calc(100vh - 40px);
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border-radius: 20px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.08);
  overflow: hidden;
}

/* ===== 文件上传区域 ===== */
.file-section {
  padding: 12px 24px;
  background: #f9fafb;
  border-bottom: 1px solid #e5e7eb;
}

.file-upload {
  display: flex;
  align-items: center;
  gap: 12px;
}

.upload-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  background: white;
  border: 1px solid #d1d5db;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  color: #374151;
  transition: all 0.3s ease;
}

.upload-btn:hover:not(:disabled) {
  border-color: #667eea;
  color: #667eea;
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.1);
}

.upload-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.upload-btn svg {
  width: 18px;
  height: 18px;
}

.file-hint {
  font-size: 12px;
  color: #9ca3af;
}

.file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.file-tag {
  font-size: 12px;
  padding: 4px 10px;
  background: #e0e7ff;
  color: #4338ca;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

/* ===== 头部 ===== */
.chat-header {
  display: flex;
  align-items: center;
  padding: 16px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
}

.chat-header .avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  margin-right: 14px;
}

.chat-header .info h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.chat-header .status {
  font-size: 13px;
  opacity: 0.9;
  display: flex;
  align-items: center;
  gap: 6px;
}

.chat-header .status::before {
  content: '';
  width: 8px;
  height: 8px;
  background: #4ade80;
  border-radius: 50%;
  animation: pulse 2s infinite;
}

@keyframes pulse {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.5;
  }
}

/* ===== 消息区域 ===== */
.messages {
  flex: 1;
  overflow-y: auto;
  padding: 24px;
  background: #f8f9fa;
}

.message-row {
  display: flex;
  align-items: flex-end;
  margin-bottom: 20px;
  gap: 12px;
}

.message-row.user {
  flex-direction: row-reverse;
}

.message-row .avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  flex-shrink: 0;
  background: white;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.message-content {
  max-width: 70%;
}

.bubble {
  padding: 14px 18px;
  border-radius: 18px;
  font-size: 15px;
  line-height: 1.6;
  word-wrap: break-word;
  position: relative;
  transition: all 0.3s ease;
}

.message-row.ai .bubble {
  background: white;
  color: #1f2937;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  border-bottom-left-radius: 4px;
}

.message-row.user .bubble {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border-bottom-right-radius: 4px;
}

/* 打字机光标 */
.cursor {
  animation: blink 1s infinite;
  color: #667eea;
  font-weight: 300;
}

@keyframes blink {

  0%,
  50% {
    opacity: 1;
  }

  51%,
  100% {
    opacity: 0;
  }
}

/* ===== 输入区域 ===== */
.input-area {
  display: flex;
  align-items: center;
  padding: 20px 24px;
  gap: 12px;
  background: white;
  border-top: 1px solid #e5e7eb;
}

.input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  background: #f3f4f6;
  border-radius: 24px;
  padding: 4px 4px 4px 20px;
  transition: all 0.3s ease;
}

.input-wrapper:focus-within {
  background: #e5e7eb;
  box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
}

input {
  flex: 1;
  border: none;
  background: transparent;
  padding: 12px 0;
  font-size: 15px;
  color: #1f2937;
  outline: none;
}

input::placeholder {
  color: #9ca3af;
}

.send-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  flex-shrink: 0;
}

.send-btn:hover:not(:disabled) {
  transform: scale(1.05);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);
}

.send-btn:disabled {
  background: #d1d5db;
  cursor: not-allowed;
}

.send-btn svg {
  width: 20px;
  height: 20px;
  color: white;
}

/* 加载动画 */
.spinner {
  width: 18px;
  height: 18px;
  border: 2px solid rgba(255, 255, 255, 0.3);
  border-top-color: white;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 重置按钮 */
.reset-btn {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #f3f4f6;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
  flex-shrink: 0;
}

.reset-btn:hover {
  background: #fee2e2;
  transform: scale(1.05);
}

.reset-btn svg {
  width: 18px;
  height: 18px;
  color: #6b7280;
}

.reset-btn:hover svg {
  color: #ef4444;
}

/* ===== 滚动条美化 ===== */
.messages::-webkit-scrollbar {
  width: 6px;
}

.messages::-webkit-scrollbar-track {
  background: transparent;
}

.messages::-webkit-scrollbar-thumb {
  background: #d1d5db;
  border-radius: 3px;
}

.messages::-webkit-scrollbar-thumb:hover {
  background: #9ca3af;
}
</style>