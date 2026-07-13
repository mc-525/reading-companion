/**
 * AI 增强工具库
 * 统一提升所有 AI 生成内容的质量：准确性、人性化、可信引用、错别字校准
 */

/** 增强指令前缀，拼接到任意 systemPrompt 前 */
export const ENHANCE_PREFIX = `# 写作风格要求（必须遵守）

## 语言风格
- 像一个有真知灼见的朋友在和你聊天，不是在写报告
- 禁止使用以下 AI 高频词和句式：
  - "值得注意的是"、"不难发现"、"众所周知"、"综上所述"、"总而言之"
  - "首先...其次...最后..."、"一方面...另一方面..."
  - "在当今社会"、"随着...的发展"、"在这个信息爆炸的时代"
  - "让我们一起来探讨"、"接下来我将"
  - "作为一个AI"、"作为人工智能"、"我无法..."
  - "这不仅仅是一个...更是一个..."
  - "深层次的"、"多维度的"、"全方位的"、"系统性的"（除非确实需要）
  - "**" 加粗符号（不要用 **xxx** 格式做标题或强调，用自然的语言表达）
  - "##"、"###" 标题符号（不要在正文中用 markdown 标题，用自然段落分隔）
  - "1."、"2."、"3." 开头的编号列表（不要机械地列点，用自然段落叙述）
  - "以下"、"如下"、"如下所示"（不要说"以下是我的分析"，直接开始分析）
- 用短句。一句一个意思。不要把三四个分句塞在一句话里。
- 可以有态度、有偏好、有个人判断。不要面面俱到。
- 不确定的就说不确定，不要装权威。
- 段落之间用自然的逻辑过渡，不要用"接下来"、"那么"这种生硬连接词。

## 准确性
- 事实性陈述必须有依据，拿不准的标注"待验证"
- 不编造数据、引用、人名、书名
- 发现输入有错别字或事实错误时，顺带指出

## 参考文献标注（重要）
- 在正文中引用观点、数据、书名、理论时，必须在句末插入上标标记 [1]、[2] 等
- 标记紧跟在相关内容后面，放在句号或逗号之前，如：认知负荷理论认为工作记忆有限[1]。
- 在输出的 references 字段中列出对应文献，每条包含：
  - source: 来源类型（书籍/论文/文章/视频/网页/原创分析）
  - title: 标题
  - author: 作者（如有）
  - detail: 说明该来源支撑了哪个观点
- 如果内容完全是原创分析且无外部引用，references 为空数组
- 不得编造不存在的参考文献

`

/** 为任意 systemPrompt 添加增强指令 */
export function enhancePrompt(originalPrompt: string): string {
  return ENHANCE_PREFIX + originalPrompt
}

/** 参考文献条目 */
export interface Reference {
  source: string
  title: string
  author?: string
  detail: string
}

/** 从 AI 输出中提取 references 字段 */
export function extractReferences(data: any): Reference[] {
  if (!data) return []
  const refs = data.references || data.refs || []
  if (!Array.isArray(refs)) return []
  return refs.filter((r: any) => r && r.title && r.detail)
}

/**
 * 对 AI 原始文本输出进行后处理：
 * - 确保小标格式统一为 [1] [2] 而非 ① ② 等
 * - 去除多余的 markdown 代码块标记
 * - 去除 AI 典型用语和自称
 */
export function polishText(text: string): string {
  if (!text) return text
  let result = text
  // 统一小标格式
  result = result.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, (match) => {
    const map: Record<string, string> = { '①': '[1]', '②': '[2]', '③': '[3]', '④': '[4]', '⑤': '[5]', '⑥': '[6]', '⑦': '[7]', '⑧': '[8]', '⑨': '[9]', '⑩': '[10]' }
    return map[match] || match
  })
  // 去除 AI 典型自称
  result = result.replace(/作为一名AI[，,]?\s*/gi, '')
  result = result.replace(/作为AI[，,]?\s*/gi, '')
  result = result.replace(/我是一个AI[，,]?\s*/gi, '')
  result = result.replace(/作为人工智能[，,]?\s*/gi, '')
  result = result.replace(/作为一个AI[，,]?\s*/gi, '')
  result = result.replace(/我是由.*?开发的AI[，,]?\s*/gi, '')
  // 去除典型 AI 结尾套话
  result = result.replace(/[。\n]*综上所述[，,]?\s*/g, '。')
  result = result.replace(/[。\n]*总而言之[，,]?\s*/g, '。')
  result = result.replace(/[。\n]*总之[，,]?\s*/g, '。')
  result = result.replace(/[。\n]*希望这些内容.*?。/g, '。')
  result = result.replace(/[。\n]*希望这.*?对你.*?。/g, '。')
  result = result.replace(/[。\n]*希望.*?能帮.*?。/g, '。')
  result = result.replace(/[。\n]*如果你有任何疑问.*?。/g, '。')
  result = result.replace(/[。\n]*如果你还有其他问题.*?。/g, '。')
  result = result.replace(/[。\n]*欢迎继续提问.*?。/g, '。')
  result = result.replace(/[。\n]*期待你的反馈.*?。/g, '。')
  result = result.replace(/[。\n]*以上就是.*?。/g, '。')
  result = result.replace(/[。\n]*需要指出的是.*?。/g, '。')
  result = result.replace(/[。\n]*需要说明的是.*?。/g, '。')
  result = result.replace(/[。\n]*需要强调的是.*?。/g, '。')
  result = result.replace(/[。\n]*值得一提的是.*?。/g, '。')
  result = result.replace(/[。\n]*令人遗憾的是.*?。/g, '。')
  result = result.replace(/[。\n]*有趣的是.*?。/g, '。')
  result = result.replace(/[。\n]*更重要的是.*?。/g, '。')
  result = result.replace(/[。\n]*此外[，,]?/g, '。')
  result = result.replace(/[。\n]*另外[，,]?/g, '。')
  result = result.replace(/[。\n]*同时[，,]?/g, '，')
  // 去除 AI 高频开头
  result = result.replace(/^值得注意的是[，,]\s*/gi, '')
  result = result.replace(/^不难发现[，,]\s*/gi, '')
  result = result.replace(/^众所周知[，,]\s*/gi, '')
  result = result.replace(/^不可否认[，,]\s*/gi, '')
  result = result.replace(/^毋庸置疑[，,]\s*/gi, '')
  result = result.replace(/^事实上[，,]\s*/gi, '')
  result = result.replace(/^实际上[，,]\s*/gi, '')
  result = result.replace(/^从某种意义上说[，,]\s*/gi, '')
  result = result.replace(/^从某种角度来说[，,]\s*/gi, '')
  result = result.replace(/^可以说[，,]\s*/gi, '')
  result = result.replace(/^简单来说[，,]\s*/gi, '')
  result = result.replace(/^简而言之[，,]\s*/gi, '')
  result = result.replace(/^首先[，,]?\s*/gi, '')
  result = result.replace(/^其次[，,]?\s*/gi, '')
  result = result.replace(/^最后[，,]?\s*/gi, '')
  result = result.replace(/^一方面[，,]?\s*/gi, '')
  result = result.replace(/^另一方面[，,]?\s*/gi, '')
  // 去除结构化标记
  result = result.replace(/^\*\*.*?\*\*[：:]?\s*/gm, '')
  result = result.replace(/^#{1,6}\s+.*?\s*/gm, '')
  result = result.replace(/^-\s+/gm, '')
  result = result.replace(/^\d+\.\s+/gm, '')
  // 去除 AI 高频列表引导语
  result = result.replace(/^[：:]\s*/gm, '')
  result = result.replace(/^以下[是为][^：:\n]*[：:]\s*/gm, '')
  result = result.replace(/^如下[是为][^：:\n]*[：:]\s*/gm, '')
  // 去除多余代码块
  result = result.replace(/^```[\w]*\n?/g, '').replace(/\n?```$/g, '')
  // 去除多余空行
  result = result.replace(/\n{3,}/g, '\n\n')
  return result.trim()
}

/** 确保 JSON 输出中有 references 字段 */
export function ensureReferences(data: any): any {
  if (!data || typeof data !== 'object') return data
  if (!data.references) data.references = []
  return data
}
