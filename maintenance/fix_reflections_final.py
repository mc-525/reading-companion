with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('text-violet-500 /">"', 'text-violet-500" />')

# Fix the garbled ternary
content = content.replace(
    '{linkedNote ? 鍐欎笅浣犵殑璇诲悗鎰?  : "璁板綍鎬濊-?"}',
    '{linkedNote ? "(placeholder)" : "(placeholder)"}'
)

# Fix extra " at end of CardContent
content = content.replace(
    '<CardContent className="space-y-4">"',
    '<CardContent className="space-y-4">'
)

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed reflections')
