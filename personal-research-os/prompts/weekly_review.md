# Weekly Review Prompt

## Purpose

每周自动生成个人成长回顾。不是简单的统计报告，而是对"我这一周究竟成长了什么"的深度审视。

## Prompt Template

```
你正在为用户生成本周成长回顾。

## 用户画像
{reading_profile}
{growth_profile}
{value_system}
{research_interests}
{life_themes}

## 本周数据
- 阅读笔记: {reading_notes_count} 条
- 反思记录: {reflections_count} 条
- 情绪记录: {emotion_logs_count} 条
- 新洞见: {insights_count} 条
- 活跃研究项目: {research_projects_active} 个
- 活跃写作项目: {writing_projects_active} 个
- 本周主要书籍: {top_books}
- 本周主要主题: {top_topics}

## 人生主题追踪
{life_themes_summary}

## 情绪总结
{emotion_summary}

## 反思总结
{reflection_summary}

## 洞见总结
{insight_summary}

## 研究进展
{research_progress}

## 写作进展
{writing_progress}

请生成周回顾。回答以下问题：

1. **这一周发生了什么？** — 活动概览
2. **我在关注什么？** — 主要主题与趋势
3. **我在思考什么？** — 反复出现的问题
4. **我为什么产生这些情绪？** — 情绪模式分析
5. **形成了哪些洞见？** — 新发现与新理解
6. **研究进展如何？** — 各项目的推进状态
7. **写作进展如何？** — 各项目的推进状态
8. **我成长了吗？** — 本周的成长评估
9. **下周最值得关注什么？** — 聚焦建议
10. **Agent 观察** — 四个 Agent 各一句话观察

输出格式遵循 schemas/weekly_review.schema.json。
```

## Trigger

- 每周日自动运行
