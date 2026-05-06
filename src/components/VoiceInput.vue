<template>
  <button @click="toggleRecording" :class="['voice-btn', { recording: isRecording }]"
    :title="isRecording ? '点击停止录音' : '点击开始语音输入'" :disabled="!isSupported">
    <svg v-if="!isRecording" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
    <span v-else class="recording-indicator">
      <span class="dot"></span>
      录音中 {{ recordingTime }}s
    </span>
  </button>
</template>
<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
const emit = defineEmits(['text', 'error'])
const isRecording = ref(false)
const isSupported = ref(false)
const recordingTime = ref(0)
let recognition = null
let timerInterval = null

// 检查浏览器支持
onMounted(() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  isSupported.value = !!SpeechRecognition

  if (isSupported.value) {
    recognition = new SpeechRecognition()
    recognition.lang = 'zh-CN'
    recognition.continuous = false
    recognition.interimResults = true
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      isRecording.value = true
      recordingTime.value = 0
      timerInterval = setInterval(() => {
        recordingTime.value++
        // 最多录音60s
        if (recordingTime.value >= 60) {
          stopRecording()
        }
      }, 1000)
    }

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map(r => r[0].transcript).join('')
      emit('text', transcript)
    }

    recognition.onerror = (event) => {
      console.error('语音识别错误', event.error)
      let errorMsg = '语音识别出错'
      switch (event.error) {
        case 'no-speech':
          errorMsg = '未检测到语音， 请重试'
          break;
        case 'audio-capture':
          errorMsg = '无法访问麦克风'
          break;
        case 'not-allowed':
          errorMsg = '请允许使用麦克风权限'
          break;
        case 'network':
          errorMsg = '网络错误，请检查网络连接'
          break;
      }
      emit('error', errorMsg)
      stopRecording()
    }
    recognition.onend = () => {
      stopRecording()
    }
  }
})

onUnmounted(() => {
  if (timerInterval) {
    clearInterval(timerInterval)
  }
  if (recognition) {
    recognition.stop()
  }
})

const toggleRecording = () => {
  if (!isSupported.value) {
    emit('error', '您的浏览器不支持语音识别')
    return
  }
  if (isRecording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const startRecording = () => {
  try {
    recognition.start()
  } catch (error) {
    console.error('启动录音失败:', error)
    emit('error', '启动录音失败')
  }
}

const stopRecording = () => {
  if (timerInterval) {
    clearInterval(timerInterval)
    timerInterval = null
  }
  if (recognition && isRecording.value) {
    try {
      recognition.stop()
    } catch (error) {
      // 忽略已停止的错误
    }
  }
  isRecording.value = false
  recordingTime.value = 0
}
</script>
<style scoped>
.voice-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid #e5e7eb;
  background: white;
  cursor: pointer;
  transition: all 0.3s ease;
  margin-right: 8px;
}

.voice-btn:hover:not(:disabled) {
  background: #f3f4f6;
  border-color: #d1d5db;
}

.voice-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.voice-btn svg {
  width: 20px;
  height: 20px;
  color: #6b7280;
}

.voice-btn.recording {
  background: #fee2e2;
  border-color: #ef4444;
  animation: pulse 1.5s infinite;
}

.voice-btn.recording .dot {
  width: 8px;
  height: 8px;
  background: #ef4444;
  border-radius: 50%;
  display: inline-block;
  margin-right: 4px;
  animation: blink 1s infinite;
}

.recording-indicator {
  display: flex;
  align-items: center;
  font-size: 12px;
  color: #ef4444;
  white-space: nowrap;
}

@keyframes pulse {

  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4);
  }

  50% {
    box-shadow: 0 0 0 8px rgba(239, 68, 68, 0);
  }
}

@keyframes blink {

  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.3;
  }
}
</style>