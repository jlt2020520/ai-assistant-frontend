<template>
  <div class="chat-wrapper">
    <!-- 头部添加导出按钮 -->
    <div class="chat-header">
      <div class="avatar">🤖</div>
      <div class="info">
        <h3>AI 助手</h3>
        <span class="status">在线</span>
      </div>
      <!-- 导出按钮 -->
      <div class="header-actions">
        <button @click="showExportMenu = !showExportMenu" class="export-btn" title="导出对话">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          导出
        </button>
        <!-- 导出格式下拉菜单 -->
        <div v-if="showExportMenu" class="export-menu">
          <button @click="exportChat('markdown')">导出为 Markdown</button>
          <button @click="exportChat('json')">导出为 JSON</button>
          <button @click="exportChat('txt')">导出为 TXT</button>
        </div>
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

    <!-- 消息列表 - 使用虚拟滚动（消息超过100条时） -->
    <div class="messages" ref="messagesRef">
      <!-- 普通渲染（消息少于100条） -->
      <template v-if="messages.length < 100">
        <div v-for="(msg, index) in messages" :key="index" :class="['message-row', msg.role]">
          <!-- AI头像在左 -->
          <div class="avatar ai-avatar" v-if="msg.role === 'ai'">🤖</div>
          <!-- 消息内容 -->
          <div class="message-content">
            <div class="bubble" :class="{ 'streaming': loading && index === messages.length - 1 && msg.role === 'ai' }">
              <!-- 模式标签 -->
              <span v-if="msg.mode && msg.role === 'ai'" class="mode-tag" :class="msg.mode">{{ msg.mode }}</span>
              <!-- 工具调用卡片 -->
              <div v-if="msg.toolCalls && msg.toolCalls.length > 0" class="tool-calls">
                <div v-for="(tc, ti) in msg.toolCalls" :key="ti" class="tool-call-card">
                  <span class="tool-name">{{ tc.tool }}</span>
                  <span class="tool-params">{{ JSON.stringify(tc.params) }}</span>
                  <span v-if="tc.corrected" class="tool-badge corrected">已修正</span>
                  <span v-if="tc.retry" class="tool-badge retry">重试</span>
                </div>
              </div>
              <span v-html="msg.role === 'ai' ? renderMarkdown(msg.content) : msg.content"></span>
              <span v-if="loading && index === messages.length - 1 && msg.role === 'ai'" class="cursor">|</span>
            </div>
          </div>
          <!-- 用户头像在右 -->
          <div class="avatar user-avatar" v-if="msg.role === 'user'">👤</div>
        </div>
      </template>

      <!-- 虚拟滚动（消息超过100条） - 使用动态高度 -->
      <DynamicScroller v-else class="virtual-scroller" :items="messages" :min-item-size="60" key-field="id">
        <template v-slot="{ item, index, active }">
          <DynamicScrollerItem :item="item" :active="active" :size-dependencies="[item.content]">
            <div :class="['message-row', item.role]">
              <!-- AI头像在左 -->
              <div class="avatar ai-avatar" v-if="item.role === 'ai'">🤖</div>
              <!-- 消息内容 -->
              <div class="message-content">
                <div class="bubble"
                  :class="{ 'streaming': loading && index === messages.length - 1 && item.role === 'ai' }">
                  <span v-html="item.role === 'ai' ? renderMarkdown(item.content) : item.content"></span>
                  <span v-if="loading && index === messages.length - 1 && item.role === 'ai'" class="cursor">|</span>
                </div>
              </div>
              <!-- 用户头像在右 -->
              <div class="avatar user-avatar" v-if="item.role === 'user'">👤</div>
            </div>
          </DynamicScrollerItem>
        </template>
      </DynamicScroller>
    </div>
  </div>

  <!-- 输入区 -->
  <div class="input-area">
    <div class="input-wrapper">
      <input ref="inputRef" v-model="input" @keyup.enter="send" placeholder="输入消息..." :disabled="loading" type="text" />
      <button @click="send" :disabled="loading || !input.trim()" class="send-btn">
        <svg v-if="!loading" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
        </svg>
        <span v-else class="spinner"></span>
      </button>
      <VoiceInput @text="handleVoiceInput" @error="handleVoiceError" />
    </div>
    <button @click="reset" class="reset-btn" title="清空对话">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
      </svg>
    </button>
  </div>
</template>

<script setup>
import { watch, ref, nextTick, onMounted, computed, onUnmounted } from 'vue'
import { marked } from 'marked'
import { sendMessageStream, resetChat, uploadFile, getFiles, getConversationHistory, clearConversation, getSessionId } from '../api/chat.js'
import VoiceInput from './VoiceInput.vue'
import { exportConversation } from '../utils/export.js'

import { DynamicScroller, DynamicScrollerItem } from 'vue-virtual-scroller'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
// 配置 marked
marked.setOptions({
  breaks: true,
  gfm: true
})
// ========== 1. 响应式状态定义 ==========
const messages = ref([])
const input = ref('')
const loading = ref(false)
const sessionId = ref('test-session-001')
const messagesRef = ref(null)
const fileInput = ref(null)
const uploading = ref(false)
const files = ref([])
const showExportMenu = ref(false)

// ========== 2. 工具函数 ==========
// 预处理文本：确保换行符正确显示
const renderMarkdown = (text) => {
  if (!text) return ''
  const withBreaks = text.replace(/\n/g, '<br>')
  return marked.parse(withBreaks)
}

// 滚动到底部
const scrollToBottom = () => {
  nextTick(() => {
    if (messagesRef.value) {
      messagesRef.value.scrollTop = messagesRef.value.scrollHeight
    }
  })
}

// 为消息添加唯一ID（虚拟滚动需要）
const addMessageId = (msgs) => {
  return msgs.map((m, idx) => ({
    ...m,
    id: `${m.role}-${idx}-${Date.now()}`
  }))
}

// 清理旧消息（保留最近100条）
const cleanupOldMessages = () => {
  if (messages.value.length > 150) {
    messages.value = messages.value.slice(-100)
  }
}

// ========== 3. 初始化方法 ==========
// 初始化会话ID
const initSession = async () => {
  let savedSessionId = localStorage.getItem('chat_session_id')
  if (!savedSessionId) {
    savedSessionId = await getSessionId()
    localStorage.setItem('chat_session_id', savedSessionId)
  }
  sessionId.value = savedSessionId
}

// 加载对话历史
const loadConversationHistory = async () => {
  if (!sessionId.value) return
  try {
    const data = await getConversationHistory(sessionId.value, 100)
    if (data.messages && data.messages.length > 0) {
      messages.value = data.messages.map(m => ({
        id: m.id,
        role: m.role,
        content: m.content
      }))
    } else {
      messages.value = [{ id: 'msg-welcome', role: 'ai', content: '你好！我是 AI 助手，有什么可以帮你的？' }]
    }
  } catch (err) {
    console.error('加载对话历史失败:', err)
    messages.value = [{ id: 'msg-welcome', role: 'ai', content: '你好！我是 AI 助手，有什么可以帮你的？' }]
  }
}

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
      await loadFiles()
    }
  } catch (err) {
    alert('上传失败: ' + err.message)
  }
  uploading.value = false
  event.target.value = ''
}

// 清空对话
const reset = async () => {
  if (sessionId.value) {
    try {
      await clearConversation(sessionId.value)
    } catch (err) {
      console.error('清空对话历史失败:', err)
    }
  }
  messages.value = [{ role: 'ai', content: '对话已重置，有什么可以帮你的？' }]
  const newSessionId = await getSessionId()
  sessionId.value = newSessionId
  localStorage.setItem('chat_session_id', newSessionId)
}

// ========== 4. 事件处理方法 ==========
// 导出对话
const exportChat = (format) => {
  const success = exportConversation(messages.value, format)
  if (success) {
    showExportMenu.value = false
    alert(`已导出为 ${format.toUpperCase()} 格式`)
  }
}

// 点击外部关闭菜单
const closeExportMenu = (e) => {
  if (!e.target.closest('.header-actions')) {
    showExportMenu.value = false
  }
}

// 处理语音输入
const handleVoiceInput = (text) => {
  input.value = text
  send()
}

const handleVoiceError = (error) => {
  alert(error)
}

// ========== 5. 核心交互方法 ==========
// 发送消息
const send = async () => {
  if (!input.value.trim() || loading.value) return

  const timestamp = Date.now()
  messages.value.push({ id: `msg-user-${timestamp}`, role: 'user', content: input.value })
  const userMsg = input.value
  input.value = ''
  loading.value = true

  const aiMessageIndex = messages.value.length
  messages.value.push({ id: `msg-ai-${timestamp}`, role: 'ai', content: '', mode: '', toolCalls: [] })

  try {
    await sendMessageStream(userMsg, async (chunk) => {
      // chunk 可能是字符串（文本内容）或对象（模式/工具调用）
      if (typeof chunk === 'object') {
        if (chunk.mode) {
          messages.value[aiMessageIndex].mode = chunk.mode
        }
        if (chunk.tool_calls) {
          messages.value[aiMessageIndex].toolCalls = chunk.tool_calls
        }
      } else {
        messages.value[aiMessageIndex].content += chunk
      }
      await nextTick()
      scrollToBottom()
    }, sessionId.value)
  } catch (err) {
    messages.value[aiMessageIndex].content = '抱歉，服务出错了'
  }

  loading.value = false
}

// ========== 6. 生命周期钩子 ==========
onMounted(() => {
  loadFiles()
  document.addEventListener('click', closeExportMenu)
  initSession().then(() => {
    loadConversationHistory()
  })
})

onUnmounted(() => {
  document.removeEventListener('click', closeExportMenu)
})
// ========== 7. 监听器 ==========
watch(messages, () => {
  cleanupOldMessages()
}, { deep: true })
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

.header-actions {
  position: relative;
  margin-left: auto;
}

/**
 * 虚拟滚动器样式
 * 
 * 使用 vue-virtual-scroller 实现高性能长列表渲染
 * 只渲染可见区域的消息，大幅提升性能（支持万条消息不卡顿）
 */
.virtual-scroller {
  height: 100%;
  overflow-y: auto;
}

/**
 * 消息行样式
 * 
 * DynamicScroller 使用动态高度，自动计算每条消息的实际高度
 * min-height 作为基础值，防止内容为空时高度为0
 */
.message-row {
  min-height: 60px;
  padding: 8px 0;
}

.export-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: 1px solid rgba(255, 255, 255, 0.3);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.1);
  color: white;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.3s;
}

.export-btn:hover {
  background: rgba(255, 255, 255, 0.2);
}

.export-btn svg {
  width: 16px;
  height: 16px;
}

.export-menu {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  overflow: hidden;
  z-index: 100;
  min-width: 160px;
}

.export-menu button {
  display: block;
  width: 100%;
  padding: 12px 16px;
  text-align: left;
  border: none;
  background: none;
  cursor: pointer;
  font-size: 14px;
  color: #374151;
  transition: background 0.2s;
}

.export-menu button:hover {
  background: #f3f4f6;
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
  padding: 24px 16px;
  background: #f8f9fa;
  padding-bottom: 100px;
}

.message-row {
  display: flex;
  align-items: flex-end;
  margin-bottom: 20px;
  gap: 12px;
}

.message-row.user {
  justify-content: flex-end;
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

/* 模式标签 */
.mode-tag {
  display: inline-block;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  margin-bottom: 8px;
  margin-right: 6px;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.mode-tag.\u5DE5\u5177\u8C03\u7528 {
  background: #e0f2fe;
  color: #0369a1;
}

.mode-tag.\u77E5\u8BC6\u5E93 {
  background: #fef3c7;
  color: #92400e;
}

.mode-tag.\u5BF9\u8BDD {
  background: #f0fdf4;
  color: #166534;
}

/* 工具调用卡片 */
.tool-calls {
  margin-bottom: 10px;
}

.tool-call-card {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 4px 10px;
  margin-right: 6px;
  margin-bottom: 4px;
  font-size: 12px;
}

.tool-name {
  font-weight: 600;
  color: #4f46e5;
}

.tool-params {
  color: #64748b;
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tool-badge {
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  font-weight: 600;
}

.tool-badge.corrected {
  background: #fef3c7;
  color: #92400e;
}

.tool-badge.retry {
  background: #fee2e2;
  color: #991b1b;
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

/**
 * 打字机光标样式
 * 
 * AI 回复时的闪烁光标，模拟打字机效果
 * 使用 CSS 动画实现 1 秒周期的闪烁
 */
.cursor {
  animation: blink 1s infinite;
  color: #667eea;
  font-weight: 300;
}

/* 光标闪烁动画：前半段显示，后半段隐藏 */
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
  position: fixed;
  bottom: 0;
  width: 100%;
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

/* ===== Markdown 渲染样式（DeepSeek 风格） ===== */
/* 标题样式 - DeepSeek 风格 */
.bubble :deep(h1),
.bubble :deep(h2),
.bubble :deep(h3),
.bubble :deep(h4) {
  margin: 20px 0 14px 0;
  font-weight: 600;
  line-height: 1.4;
  color: #1f2937;
  border-bottom: 1px solid #e5e7eb;
  padding-bottom: 8px;
}

.bubble :deep(h1) {
  font-size: 22px;
  color: #111827;
}

.bubble :deep(h2) {
  font-size: 19px;
  color: #1f2937;
}

.bubble :deep(h3) {
  font-size: 17px;
  color: #374151;
}

/* 段落样式 */
.bubble :deep(p) {
  margin: 12px 0;
  line-height: 1.8;
  color: #374151;
}

/* 第一个段落不加上边距 */
.bubble :deep(p:first-child) {
  margin-top: 0;
}

/* 最后一个段落不加下边距 */
.bubble :deep(p:last-child) {
  margin-bottom: 0;
}

/* 粗体样式 - DeepSeek 紫色强调 */
.bubble :deep(strong) {
  font-weight: 600;
  color: #5856d6;
  background: linear-gradient(120deg, rgba(88, 86, 214, 0.1) 0%, rgba(88, 86, 214, 0.1) 100%);
  padding: 2px 4px;
  border-radius: 4px;
}

.bubble :deep(em) {
  font-style: italic;
  color: #6b7280;
}

/* 列表样式 */
.bubble :deep(ul),
.bubble :deep(ol) {
  margin: 14px 0;
  padding-left: 28px;
}

.bubble :deep(li) {
  margin: 8px 0;
  line-height: 1.7;
  color: #374151;
}

.bubble :deep(ul) {
  list-style-type: disc;
}

.bubble :deep(ul ul) {
  list-style-type: circle;
}

.bubble :deep(ol) {
  list-style-type: decimal;
}

.bubble :deep(code) {
  background: #f3f4f6;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: 'Consolas', 'Monaco', monospace;
  font-size: 14px;
  color: #dc2626;
}

.bubble :deep(pre) {
  background: #1f2937;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
  margin: 12px 0;
}

.bubble :deep(pre code) {
  background: transparent;
  color: #e5e7eb;
  padding: 0;
}

.bubble :deep(blockquote) {
  border-left: 4px solid #667eea;
  margin: 12px 0;
  padding: 8px 16px;
  background: #f9fafb;
  border-radius: 0 8px 8px 0;
  color: #4b5563;
}

.bubble :deep(a) {
  color: #667eea;
  text-decoration: none;
  border-bottom: 1px dashed #667eea;
}

.bubble :deep(a:hover) {
  border-bottom: 1px solid #667eea;
}

.bubble :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 12px 0;
}

.bubble :deep(th),
.bubble :deep(td) {
  padding: 8px 12px;
  border: 1px solid #e5e7eb;
  text-align: left;
}

.bubble :deep(th) {
  background: #f9fafb;
  font-weight: 600;
}

.bubble :deep(hr) {
  border: none;
  border-top: 1px solid #e5e7eb;
  margin: 16px 0;
}
</style>