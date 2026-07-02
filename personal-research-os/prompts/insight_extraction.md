# Insight Extraction Prompt

## Purpose

从累积的笔记、反思和情绪记录中，提取新的洞见（Insight）。这是系统从"记录工具"升级为"思考伙伴"的关键步骤。

## Prompt Template

```
你正在为用户提取本周的新洞见。

## 用户背景
- 研究兴趣: {research_interests}
- 写作特征: {writing_profile}
- 人生主题: {life_themes}

## 本周输入
### 新笔记
{new_notes_summary}

### 新反思
{new_reflections_summary}

### 情绪模式
{emotion_patterns}

### Idea Connector 发现的关联
{new_connections}

## 历史上下文
- 重复出现的主题: {recurring_topics}
- 已有洞见: {existing_insights}

请提取：
1. 新形成的洞见（至少 3 条）
2. 正在浮现的模式
3. 值得深入研究的主题
4. 可能转化为写作选题的方向

输出格式遵循 schemas/insight.schema.json。

重要原则：
- 不是所有观察都是洞见。洞见必须是新的理解或之前未发现的连接。
- 如果本周没有真正的洞见，诚实说明，不要强行制造。
```

## Trigger

- 每周回顾时自动运行
- Idea Connector 发现强关联时触发
