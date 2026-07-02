with open('src/app/reading/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

content = content.replace('localStorage.getItem("reading-streak)', 'localStorage.getItem("reading-streak")')

with open('src/app/reading/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed')
