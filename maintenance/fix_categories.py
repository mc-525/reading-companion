import re

with open('src/app/reading/views/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix missing quotes in ternary comparisons: category === "X ? "bg -> category === "X" ? "bg
content = re.sub(r'category === "([a-zA-Z]+) \? "', r'category === "\1" ? "', content)

with open('src/app/reading/views/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)

print('Fixed categories in reading/views/page.tsx')
