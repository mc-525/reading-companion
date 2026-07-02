with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

old = 'content: `${food.emoji} ${food.message} [heart]`'
new = 'content: food.emoji + " " + food.message + " [heart]"'
content = content.replace(old, new)

with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed')
