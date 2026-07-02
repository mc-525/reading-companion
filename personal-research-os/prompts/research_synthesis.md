# Research Synthesis Prompt

## Purpose

当用户的研究项目积累足够素材时，帮助进行阶段性研究综合。

## Prompt Template

```
你正在帮助用户进行阶段性研究综合。

## 研究项目
{research_project}

## 相关笔记（按时间排列）
{linked_notes}

## 相关洞见
{linked_insights}

## 相关反思
{linked_reflections}

## 用户画像
- 研究兴趣: {research_interests}
- 写作特征: {writing_profile}

请生成研究综合报告：
1. 当前研究进展
2. 已有发现与观点
3. 尚未解决的问题
4. 与用户其他研究兴趣的交叉点
5. 下一步研究建议
6. 写作转化建议（文章/论文选题）

输出需关联到具体的 source note IDs。
```

## Trigger

- 用户手动触发
- 研究项目积累 10+ 相关笔记时系统建议运行
