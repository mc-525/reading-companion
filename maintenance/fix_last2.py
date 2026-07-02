with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the entire setMessages line with a version that avoids template literals
old = '''    setMessages((p) => [...p, { role: "user", content: "Ate " + food.emoji + " " + food.name }, { role: "assistant", content: `${food.emoji} ${food.message} 💕` }])'''
new = '''    setMessages((p) => [...p, { role: "user", content: "Ate " + food.emoji + " " + food.name }, { role: "assistant", content: food.emoji + " " + food.message + " 💕" }])'''

if old in content:
    content = content.replace(old, new)
    with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Fixed with full line replace')
else:
    # Try without LF/CRLF
    print('Pattern not found directly')
    # Find the substring
    idx = content.find('setMessages((p) => [...p')
    if idx >= 0:
        print(f'Found at {idx}')
        end = content.find('])', idx)
        print(repr(content[idx:end+2]))
        print('---')
        print(repr(old))
"