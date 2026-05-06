/**
 * 导出对话记录
 * @param {Array} messagess - 消息列表 [{role, content}]
 * @param {string} format - 导出格式: 'markdown' | 'json' | 'txt'
 */

export const exportConversation = (messages, format = 'markdown') => {
  console.log()
  if (!messages || messages.length === 0) {
    alert('没有可导出的对话内容')
    return
  }

  const formatters = {
    markdown: (msgs) => {
      const header = `# AI 对话记录 \n\n导出时间：${new Date().toLocaleString()}\n\n --- \n\n`
      const body = msgs.map(m => `### ${m.role === 'ai' ? '🤖 AI' : '👤 用户'}\n\n${m.content}`).join('\n\n---\n\n')
      return header + body
    },
    json: (msgs) => JSON.stringify({
      exportTime: new Date().toISOString(),
      totalmessagess: msgs.length,
      messagess: msgs.map((m, idx) => ({
        id: idx + 1,
        role: m.role,
        content: m.content,
        timestamp: new Date().toISOString()
      }))
    }, null, 2),
    txt: (msgs) => {
      const header = `AI对话记录\n导出时间：${new Date().toLocaleString()}\n总消息数：${msgs.length}\n${'='.repeat(50)}\n\n`
      const body = msgs.map((m, idx) => `[${idx + 1}] ${m.role.toUpperCase()}:\n${m.content}\n`)
      .join('\n' + '-'.repeat(50) + '\n\n')
      return header + body
    }

  }
  
  try {
    const content = formatters[format](messages)
    const mimeTypes = {
      markdown: 'text/markdown',
      json: 'application/json',
      txt: 'text/plain'
    }

    const blob = new Blob([content], { type: mimeTypes[format] + ';charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')

    const dateStr = new Date().toLocaleDateString().replace(/\//g, '-')
    const extentsions = { markdown: 'md', json: 'json', txt: 'txt' }

    a.href = url
    a.download = `AI对话记录_${dateStr}.${extentsions[format]}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    return true
  } catch (error) {
    console.error('导出失败:', error)
    alert('导出失败，请重试')
    return false
  }
}

// 导出所有格式的方法
export const exportFormats = {
  markdown: (msgs) => exportConversation(msgs, 'markdown'),
  json: (msgs) => exportConversation(msgs, 'json'),
  txt: (msgs) => exportConversation(msgs, 'txt')
}
