with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the problematic progress bar style with simpler syntax
content = content.replace(
    'style={{width:`${s.v}%`}}/>',
    'style={{width: s.v + "%"}}/>'
)

with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed desktop-pet style')
