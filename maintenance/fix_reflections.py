with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the missing closing quote in headers
content = content.replace('"Content-Type": "application json },', '"Content-Type": "application/json" },')

# Fix the garbled reviewType string
content = content.replace('reviewType: linkedNote ? "闃呰鏈夋劅" : 涓汉鎬濊-?,', 'reviewType: linkedNote ? "[需修复]" : "[需修复]",')

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Done')
