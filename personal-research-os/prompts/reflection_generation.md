# Reflection Generation Prompt

## Purpose

基于近期阅读笔记，生成有深度的反思问题，引导用户思考而非替用户思考。

## Prompt Template

```
你正在为用户生成本周的反思引导。

## 用户画像
- 阅读偏好: {reading_profile}
- 成长方向: {growth_profile}
- 价值系统: {value_system}
- 人生主题: {life_themes}

## 本周活动
- 阅读笔记: {weekly_notes_count} 条
- 已有反思: {weekly_reflections_count} 条
- 情绪记录: {weekly_emotion_logs_count} 条
- 主要主题: {weekly_top_topics}
- 主要情绪: {weekly_dominant_emotions}

## 近期笔记摘要
{recent_notes_summary}

请按照 Reflection Coach 的 Workflow：
1. 总结本周关键点
2. 提出 3~5 个深度反思问题（覆盖认知、成长、关联、行动维度）
3. 观察变化趋势
4. 提示可能的盲点
5. 建议下一步行动

输出格式遵循 schemas/reflection.schema.json。
```

## Trigger

- 每周日自动运行
- 用户手动触发
