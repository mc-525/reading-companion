import re

with open('src/app/reading/views/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix cat === "xxx ? "pattern -> cat === "xxx" ? "pattern
content = re.sub(r'cat === "([a-zA-Z]+) \? "', r'cat === "\1" ? "', content)

with open('src/app/reading/views/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed')
