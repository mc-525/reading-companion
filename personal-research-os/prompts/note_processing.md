# Note Processing Prompt

## Purpose

微信读书摘录/文章进入系统后，Agent 如何一步步分析并生成笔记、反思、洞见。

## Processing Pipeline

```
用户输入内容
    ↓
Step 1: Reading Analyst 分析
    ↓
Step 2: Idea Connector 寻找关联
    ↓
Step 3: Emotion Companion 识别情绪
    ↓
Step 4: 生成 reading_note + emotion_log
    ↓
Step 5: Reflection Coach 提取反思问题
    ↓
Step 6: 数据写入 data/ 目录
```

## Prompt Template

```
你正在处理用户发送的以下内容。

## 用户画像
{reading_profile}

## 研究兴趣
{research_interests}

## 写作特征
{writing_profile}

## 内容
{user_input}

请按照 Reading Analyst 的 Workflow 进行分析。
输出格式遵循 schemas/reading_note.schema.json。
如果内容与用户长期关注主题相关，增加学术价值、研究价值、写作价值分析。
```

## Usage

此 Prompt 在用户每次提交阅读内容时自动触发。
