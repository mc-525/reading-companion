with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

old = 'content: `(placeholder) ${food.emoji} ${food.name}`'
new = 'content: "Ate " + food.emoji + " " + food.name'
content = content.replace(old, new)

with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed last error')
