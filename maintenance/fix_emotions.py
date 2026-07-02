with open('src/app/emotions/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the second occurence of "user ? 
count = 0
def fix_second(m):
    global count
    count += 1
    if count == 2:
        # This is the second occurrence with different context
        return 'role: m.role === "user" ? "user" : "assistant"'
    return m.group(0)

import re
content = re.sub(r'role: m\.role === "user \? "user" : "assistant"', fix_second, content)

with open('src/app/emotions/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed emotions second occurrence')
