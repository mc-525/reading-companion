import fs from "fs"
import path from "path"

const AGENTS_DIR = path.join(process.cwd(), "personal-research-os")

function readFileSafe(filePath: string): string {
  try {
    return fs.readFileSync(filePath, "utf-8")
  } catch {
    return ""
  }
}

export function getSkillDefinition(skillName: string): string {
  const filePath = path.join(
    AGENTS_DIR,
    "openclaw-skills",
    skillName,
    "SKILL.md"
  )
  return readFileSafe(filePath)
}

export function getAllMemoryProfiles(): string {
  const memoryDir = path.join(AGENTS_DIR, "memory")
  const files = [
    "reading_profile.md",
    "research_interests.md",
    "writing_profile.md",
    "value_system.md",
    "growth_profile.md",
    "life_themes.md",
  ]

  return files
    .map((file) => {
      const content = readFileSafe(path.join(memoryDir, file))
      const title = file.replace(".md", "")
      return `---\n${title}\n---\n${content}`
    })
    .join("\n\n")
}

export function getPromptTemplate(templateName: string): string {
  const filePath = path.join(AGENTS_DIR, "prompts", `${templateName}.md`)
  return readFileSafe(filePath)
}

export function getSchema(schemaName: string): Record<string, unknown> {
  const filePath = path.join(AGENTS_DIR, "schemas", `${schemaName}.schema.json`)
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"))
  } catch {
    return {}
  }
}
