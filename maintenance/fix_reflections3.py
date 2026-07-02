import re

with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the entire corrupted reviewType line
content = re.sub(
    r'reviewType: linkedNote \? "[^"]*" : [^,]+?,',
    'reviewType: linkedNote ? "(placeholder)" : "(placeholder)",',
    content
)

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done')
