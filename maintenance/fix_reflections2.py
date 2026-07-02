with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix: "Content-Type": "application/json } -> "Content-Type": "application/json" }
content = content.replace('"Content-Type": "application/json },', '"Content-Type": "application/json" },')

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed reflections headers')
