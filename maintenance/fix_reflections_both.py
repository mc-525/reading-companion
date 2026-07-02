import re

with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Find all {linkedNote ? ...} patterns and replace them
content = re.sub(
    r'{linkedNote \? [^}]+?}',
    '{linkedNote ? "(placeholder)" : "(placeholder)"}',
    content
)

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed both reflections ternaries')
