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
