import { NextRequest, NextResponse } from "next/server"
import { callAgent, GatewayOfflineError } from "@/lib/agents/client"
import { enhancePrompt } from "@/lib/ai-enhance"

export async function POST(request: NextRequest) {
  try {
    const { action, data } = await request.json()

    if (action === "generate_plan") {
      return await generateStudyPlan(data)
    } else if (action === "analyze_weakness") {
      return await analyzeWeakness(data)
    } else if (action === "generate_points") {
      return await generateKnowledgePoints(data)
    } else if (action === "quiz") {
      return await generateQuiz(data)
    } else if (action === "extract_from_text") {
      return await extractFromText(data)
    } else if (action === "classify_material") {
      return await classifyMaterial(data)
    } else if (action === "ask") {
      return await askAboutMaterial(data)
    } else if (action === "generate_knowledge_tree") {
      return await generateKnowledgeTree(data)
    }

    return NextResponse.json({ error: "未知操作" }, { status: 400 })
  } catch (error) {
    if (error instanceof GatewayOfflineError) {
      return NextResponse.json({ error: "AI 服务暂时不可用" }, { status: 503 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "请求失败" },
      { status: 500 }
    )
  }
}

// ─── 生成学习计划 ──────────────────────

async function generateStudyPlan(data: {
  examType: string
  examDate: string
  dailyGoal: number
  subjects: { name: string; chapters: { name: string; points: { title: string; mastery: string }[] }[] }[]
  weakAreas?: string[]
}) {
  const { examType, examDate, dailyGoal, subjects, weakAreas } = data

  const daysLeft = Math.ceil(
    (new Date(examDate).getTime() - Date.now()) / 86400000
  )

  const subjectSummary = subjects.map(s => {
    const totalPoints = s.chapters.reduce((sum, c) => sum + c.points.length, 0)
    const mastered = s.chapters.reduce(
      (sum, c) => sum + c.points.filter(p => p.mastery === "mastered").length, 0
    )
    return `${s.name}：${totalPoints}个知识点，已掌握${mastered}个（${totalPoints > 0 ? Math.round(mastered / totalPoints * 100) : 0}%）`
  }).join("\n")

  const systemPrompt = `你是一个专业的考试辅导专家，擅长制定高效的学习计划。

请根据以下信息生成一份详细的学习计划，返回 JSON 格式：
{
  "plan_summary": "整体策略概述（2-3句话）",
  "phases": [
    {
      "name": "阶段名称",
      "duration": "时间范围（如：第1-2周）",
      "goal": "阶段目标",
      "tasks": ["具体任务1", "具体任务2", "具体任务3"],
      "daily_focus": "每日重点"
    }
  ],
  "daily_schedule": {
    "morning": "上午安排",
    "afternoon": "下午安排",
    "evening": "晚上安排"
  },
  "tips": ["备考建议1", "备考建议2", "备考建议3", "备考建议4"]
}`

  const userPrompt = `考试类型：${examType}
距离考试：${daysLeft}天
考试日期：${examDate}
每日学习目标：${dailyGoal}分钟

当前各科目进度：
${subjectSummary}

${weakAreas && weakAreas.length > 0 ? `薄弱环节：${weakAreas.join("、")}` : ""}

请生成一份科学的、可执行的学习计划。计划要：
1. 根据剩余天数合理分配各科目时间
2. 优先攻克薄弱环节
3. 留出复习和模考的时间
4. 每日任务具体可执行`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.6,
      maxTokens: 4096,
    })

    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const plan = JSON.parse(jsonMatch[0])
      if (plan.plan_summary) plan.plan_summary = plan.plan_summary
      return NextResponse.json({ success: true, data: plan })
    }

    return NextResponse.json({ success: true, data: { plan_summary: result } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "计划生成失败" }, { status: 500 })
  }
}

// ─── 薄弱点分析 ──────────────────────

async function analyzeWeakness(data: {
  subjects: { name: string; chapters: { name: string; points: { title: string; mastery: string }[] }[] }[]
  wrongQuestions: { question: string; subjectId: string }[]
  mockExams: { name: string; scores: { subjectId: string; score: number; total: number }[] }[]
  subjectNames: Record<string, string>
}) {
  const { subjects, wrongQuestions, mockExams, subjectNames } = data

  const weakPoints = subjects.flatMap(s =>
    s.chapters.flatMap(c =>
      c.points
        .filter(p => p.mastery === "needs_review" || p.mastery === "learning")
        .map(p => `${s.name} > ${c.name} > ${p.title}（${p.mastery === "needs_review" ? "需复习" : "学习中"}）`)
    )
  )

  const wrongBySubject: Record<string, number> = {}
  for (const wq of wrongQuestions) {
    const name = subjectNames[wq.subjectId] || "未知"
    wrongBySubject[name] = (wrongBySubject[name] || 0) + 1
  }

  const systemPrompt = `你是一个考试分析专家。请分析学生的学习薄弱点并给出针对性建议。

返回 JSON 格式：
{
  "weakness_summary": "薄弱点总结（3-5句话）",
  "priority_subjects": ["需要优先复习的科目1", "科目2"],
  "suggestions": [
    {
      "area": "薄弱领域",
      "problem": "存在的问题",
      "action": "具体改进行动"
    }
  ],
  "review_plan": "未来一周的复习重点建议（3-5句话）"
}`

  const userPrompt = `薄弱知识点：
${weakPoints.join("\n") || "暂无"}

各科目错题数量：
${Object.entries(wrongBySubject).map(([k, v]) => `${k}：${v}题`).join("\n") || "暂无"}

模考成绩：
${mockExams.map(m => `${m.name}：${m.scores.map(s => `${subjectNames[s.subjectId] || "未知"} ${s.score}/${s.total}`).join("，")}`).join("\n") || "暂无"}

请分析薄弱点并给出建议。`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.6,
      maxTokens: 2048,
    })

    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const analysis = JSON.parse(jsonMatch[0])
      if (analysis.weakness_summary) analysis.weakness_summary = analysis.weakness_summary
      return NextResponse.json({ success: true, data: analysis })
    }

    return NextResponse.json({ success: true, data: { weakness_summary: result } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "分析失败" }, { status: 500 })
  }
}

// ─── AI 生成知识点 ───────────────────

async function generateKnowledgePoints(data: {
  examType: string
  subjectName: string
  chapterName?: string
}) {
  const { examType, subjectName, chapterName } = data

  const systemPrompt = `你是一个${examType}考试辅导专家。请为指定科目${chapterName ? "的章节" : ""}生成知识点清单。

返回 JSON 格式：
{
  "chapters": [
    {
      "name": "章节名",
      "points": [
        {
          "title": "知识点标题",
          "content": "知识点内容摘要（2-3句话）"
        }
      ]
    }
  ]
}

要求：
- 按照实际考试大纲组织
- 每个章节包含5-15个核心知识点
- 知识点内容要精炼准确`

  const userPrompt = `考试类型：${examType}
科目：${subjectName}
${chapterName ? `章节：${chapterName}` : "请列出该科目的所有主要章节"}

请生成${chapterName ? "该章节的" : "该科目的"}知识点清单。`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.5,
      maxTokens: 4096,
    })

    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const data = JSON.parse(jsonMatch[0])
      return NextResponse.json({ success: true, data })
    }

    return NextResponse.json({ success: true, data: { chapters: [] } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "知识点生成失败" }, { status: 500 })
  }
}

// ─── AI 抽查测验 ─────────────────────

async function generateQuiz(data: {
  examType?: string
  source: "knowledge_points" | "uploaded_text" | "mixed"
  knowledgePoints?: { subject: string; chapter: string; title: string; content: string }[]
  uploadedText?: string
  questionCount?: number
  questionTypes?: string[] // choice, fill_blank, short_answer
}) {
  const { source, knowledgePoints, uploadedText, questionCount = 5 } = data

  let contentSource = ""
  if (source === "knowledge_points" || source === "mixed") {
    if (knowledgePoints && knowledgePoints.length > 0) {
      contentSource += "知识点清单：\n"
      contentSource += knowledgePoints.map(kp =>
        `【${kp.subject} > ${kp.chapter}】${kp.title}：${kp.content}`
      ).join("\n")
    }
  }
  if (source === "uploaded_text" || source === "mixed") {
    if (uploadedText && uploadedText.length > 0) {
      contentSource += `\n\n上传文件内容：\n${uploadedText.slice(0, 5000)}`
    }
  }

  if (!contentSource.trim()) {
    return NextResponse.json({ error: "没有可用的内容来生成测验题" }, { status: 400 })
  }

  const systemPrompt = `你是一个考试出题专家。请根据提供的学习内容生成测验题，用于抽查学生的掌握情况。

返回 JSON 格式：
{
  "questions": [
    {
      "type": "choice",
      "question": "题目内容",
      "options": ["选项A", "选项B", "选项C", "选项D"],
      "answer": "正确选项的字母（如A）",
      "explanation": "答案解析",
      "knowledge_point": "关联的知识点标题"
    },
    {
      "type": "fill_blank",
      "question": "题目内容（用___表示空格）",
      "answer": "正确答案",
      "explanation": "答案解析",
      "knowledge_point": "关联的知识点标题"
    },
    {
      "type": "short_answer",
      "question": "简答题题目",
      "answer": "参考答案",
      "explanation": "答题要点",
      "knowledge_point": "关联的知识点标题"
    }
  ]
}

要求：
- 生成 ${questionCount} 道题
- 题型包括选择题、填空题、简答题
- 题目必须基于提供的内容，不能编造
- 选择题提供4个选项，标注正确答案
- 每道题都提供解析
- 尽量覆盖不同的知识点`

  const userPrompt = `请根据以下内容生成测验题：

${contentSource}

生成 ${questionCount} 道题，涵盖选择题、填空题和简答题。`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.7,
      maxTokens: 4096,
    })

    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const quiz = JSON.parse(jsonMatch[0])
      return NextResponse.json({ success: true, data: quiz })
    }

    return NextResponse.json({ success: true, data: { questions: [] } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "测验生成失败" }, { status: 500 })
  }
}

// ─── 从上传文本中提取知识点/错题 ──────

async function extractFromText(data: {
  text: string
  examType?: string
  extractType: "knowledge_points" | "wrong_questions" | "both"
  subjectName?: string
}) {
  const { text, extractType, subjectName } = data

  if (!text || text.length < 50) {
    return NextResponse.json({ error: "文本内容太少，无法提取" }, { status: 400 })
  }

  let systemPrompt: string

  if (extractType === "knowledge_points") {
    systemPrompt = `你是一个学习内容分析专家。请从以下文本中提取知识点。

返回 JSON 格式：
{
  "points": [
    {
      "title": "知识点标题（简短）",
      "content": "知识点内容摘要（2-3句话）"
    }
  ]
}

要求：
- 提取5-15个核心知识点
- 标题简洁明了
- 内容准确概括`
  } else if (extractType === "wrong_questions") {
    systemPrompt = `你是一个错题整理专家。请从以下文本中识别和提取可能的错题或练习题。

返回 JSON 格式：
{
  "questions": [
    {
      "question": "题目内容",
      "answer": "正确答案",
      "analysis": "解析说明"
    }
  ]
}

要求：
- 识别文本中的题目和答案
- 如果文本中没有明确题目，则根据内容生成可能的易错点
- 每道题都要有答案和解析`
  } else {
    systemPrompt = `你是一个学习内容分析专家。请从以下文本中同时提取知识点和可能的错题/易错点。

返回 JSON 格式：
{
  "points": [
    {
      "title": "知识点标题",
      "content": "知识点内容摘要（2-3句话）"
    }
  ],
  "questions": [
    {
      "question": "题目内容",
      "answer": "正确答案",
      "analysis": "解析说明"
    }
  ]
}

要求：
- 提取5-10个核心知识点
- 识别或生成3-5道易错题
- 内容准确，基于原文`
  }

  const userPrompt = `${subjectName ? `科目：${subjectName}\n` : ""}请分析以下文本内容：

${text.slice(0, 6000)}`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.5,
      maxTokens: 4096,
    })

    const jsonMatch = result.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      const extracted = JSON.parse(jsonMatch[0])
      return NextResponse.json({ success: true, data: extracted })
    }

    return NextResponse.json({ success: true, data: { points: [], questions: [] } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "提取失败" }, { status: 500 })
  }
}

// ─── 资料自动分类 ──────────────────────

async function classifyMaterial(data: {
  fileName: string
  text: string
  subjects: { id: string; name: string; chapters: { id: string; name: string }[] }[]
}) {
  const { fileName, text, subjects } = data

  if (!subjects || subjects.length === 0) {
    return NextResponse.json({
      success: true,
      data: { subjectId: undefined, chapterId: undefined, confidence: 0 },
    })
  }

  const subjectList = subjects.map(s =>
    `科目：${s.name}（subjectId: "${s.id}"）` +
    (s.chapters.length > 0
      ? "\n  章节：" + s.chapters.map(c => `${c.name}（chapterId: "${c.id}"）`).join("、")
      : "")
  ).join("\n")

  const systemPrompt = `你是一个资料分类助手。根据文件名和内容，判断这份资料属于哪个科目和章节。
从给定的科目和章节列表中选择最匹配的，返回它们的 ID。

返回 JSON 格式：
{"subjectId": "从列表中选择的科目ID", "chapterId": "从列表中选择的章节ID，若没有合适章节则为null", "confidence": 0.0-1.0, "reason": "分类理由"}
不要加 markdown 代码块标记。subjectId 和 chapterId 必须是列表中真实存在的 ID。`

  const userPrompt = `文件名：${fileName}
资料内容（前2000字）：
${(text || "").substring(0, 2000)}

可选科目和章节列表：
${subjectList}`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.2,
      maxTokens: 1024,
    })

    const match = result.match(/\{[\s\S]*\}/)
    if (match) {
      const parsed = JSON.parse(match[0])
      return NextResponse.json({ success: true, data: parsed })
    }
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
  }

  // 回退：返回第一个科目
  return NextResponse.json({
    success: true,
    data: {
      subjectId: subjects[0].id,
      chapterId: subjects[0].chapters[0]?.id,
      confidence: 0.5,
    },
  })
}

// ─── 基于资料的 AI 问答 ──────────────────────

async function askAboutMaterial(data: {
  materialName: string
  materialText: string
  question: string
  history?: { role: string; content: string }[]
}) {
  const { materialName, materialText, question, history = [] } = data

  if (!question?.trim()) {
    return NextResponse.json({ success: false, error: "请输入问题" }, { status: 400 })
  }

  // 截取资料内容（最多 6000 字，避免超出 token 限制）
  const contextText = (materialText || "").substring(0, 6000)

  const systemPrompt = `你是一个学习助手，用户正在阅读一份学习资料，遇到了不懂的问题来问你。

## 回答原则
- 基于资料内容回答，资料里有的要准确引用
- 资料里没有的，可以用你的知识补充，但要说明"资料里没提到，我补充一下"
- 用通俗易懂的语言解释，像老师给学生讲题一样
- 如果用户问的是具体知识点，要讲清楚是什么、为什么、怎么用
- 不要用 "**粗体**" 做强调
- 不要列编号列表，用段落自然展开
- 回答要详尽但有重点，问到什么答什么

## 返回格式
返回 JSON：{"reply": "回答内容"}
不要加 markdown 代码块标记`

  let historyStr = ""
  if (history.length > 0) {
    historyStr = `## 之前的对话\n\n${history.map(m =>
      `${m.role === "user" ? "用户" : "助手"}: ${m.content}`
    ).join("\n\n")}\n\n`
  }

  const userInput = `## 当前阅读的资料
资料名称：${materialName}

资料内容：
${contextText || "（该资料暂无可提取的文本内容）"}

${historyStr}## 用户问题
${question}`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput,
      temperature: 0.4,
      maxTokens: 4096,
    })

    let reply = result
    try {
      const parsed = JSON.parse(result)
      if (parsed.reply) reply = parsed.reply
    } catch {
      // 非 JSON 格式直接使用原文
    }

    return NextResponse.json({ success: true, data: { reply } })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "AI 回答失败" }, { status: 500 })
  }
}

// ─── 从资料内容生成知识树 ──────────────────────

async function generateKnowledgeTree(data: {
  fileName: string
  text: string
  existingSubjects?: { id: string; name: string }[]
}) {
  const { fileName, text, existingSubjects = [] } = data

  if (!text?.trim()) {
    return NextResponse.json({ error: "资料无文本内容" }, { status: 400 })
  }

  const excerpt = text.substring(0, 8000)
  const existingStr = existingSubjects.length > 0
    ? `已有科目：${existingSubjects.map(s => s.name).join("、")}\n如果资料内容与已有科目相关，可以归入现有科目，也可以新建科目。`
    : "当前没有任何科目，请根据资料内容创建合适的科目。"

  const systemPrompt = `你是一个学习资料分析专家。请仔细阅读一份学习资料的内容，为它构建一个完整的知识树。

知识树结构：科目 → 章节 → 知识点

要求：
1. 科目：1个主要科目（如果资料涵盖多门科目，最多3个）
2. 章节：每个科目下3-8个章节，按逻辑顺序排列
3. 知识点：每个章节下3-6个核心知识点，每个知识点包含标题和简短内容说明（1-2句话）
4. 章节和知识点名称要准确反映资料内容，不要编造
5. 知识点内容要基于资料原文，用简洁的语言概括

返回 JSON 格式：
{
  "subjects": [
    {
      "name": "科目名称",
      "chapters": [
        {
          "name": "章节名称",
          "points": [
            { "title": "知识点标题", "content": "知识点内容简要说明" }
          ]
        }
      ]
    }
  ]
}
不要加 markdown 代码块标记，只返回纯 JSON。`

  const userPrompt = `资料文件名：${fileName}

${existingStr}

资料内容（前8000字）：
${excerpt}`

  try {
    const result = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: userPrompt,
      temperature: 0.3,
      maxTokens: 8192,
    })

    let parsed: any
    const match = result.match(/\{[\s\S]*\}/)
    if (match) {
      parsed = JSON.parse(match[0])
    } else {
      throw new Error("AI 返回格式不正确")
    }

    return NextResponse.json({ success: true, data: parsed })
  } catch (err) {
    if (err instanceof GatewayOfflineError) throw err
    return NextResponse.json({ error: "知识树生成失败" }, { status: 500 })
  }
}
