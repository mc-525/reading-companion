# Monthly Review Prompt

## Purpose

每月自动生成宏观成长报告。比周回顾更关注长期趋势：认知变化、价值观变化、研究方向收敛、人生主题演化。

## Prompt Template

```
你正在为用户生成本月成长回顾。

## 用户画像
{reading_profile}
{growth_profile}
{value_system}
{research_interests}
{writing_profile}
{life_themes}

## 本月周回顾摘要
{weekly_reviews_summary}

## 本月数据
- 完成的书籍: {books_completed}
- 阅读的文章/论文: {articles_or_papers}
- 新出现的主题: {emerging_topics}

## 成长评估
{cognitive_changes}
{skills_improved}
{challenges_faced}

## 阅读总结
{reading_summary}

## 研究进展
{research_summary}

## 写作进展
{writing_summary}

## 洞见总结
{insights_summary}

## 人生主题趋势
{life_themes_trends}

## 情绪总结
{emotion_summary}

## 价值观变化
{value_system_changes}

## 知识图谱演化
{knowledge_graph_evolution}

请生成月回顾。回答以下问题：

1. **这个月我成长了吗？** — 认知、技能、信心、挑战
2. **认知发生了什么变化？** — 思维方式的演变
3. **阅读方向有没有变化？** — 新出现的主题、消退的主题
4. **价值观有没有变化？** — 价值排序的变化
5. **研究方向是否收敛？** — 哪些方向更加聚焦
6. **知识图谱出现了哪些核心节点？** — 最重要的知识实体
7. **哪些主题正在成为人生长期主题？** — 人生主题演化
8. **本月亮点与低点** — 最有价值/最遗憾的事
9. **下月最值得关注什么？** — 聚焦建议
10. **推荐阅读/研究/写作方向**

输出格式遵循 schemas/monthly_review.schema.json。
```

## Trigger

- 每月最后一天自动运行
