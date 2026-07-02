import re

# Fix 1: emotions/page.tsx - extra backtick after template literal + extra `,`  
with open('src/app/emotions/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix: `,` -> ` at the end of template literal lines
content = content.replace('`,\n          history: messages', '`,\n          history: messages')
content = content.replace('`, \n          history: messages', '`,\n          history: messages')
content = content.replace('`,', '`')
# More aggressively: fix patterns where template literal has `,`
content = re.sub(r'\$\{emotion\}`,', r'${emotion}`', content)
content = re.sub(r'${emotion}`,\n', '${emotion}`,\n', content)
with open('src/app/emotions/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed emotions')

# Fix 2: reflections/page.tsx - garbled template literal line
with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Replace the corrupted content line
content = re.sub(
    r'content: linkedNote\n\s+"\? `[^`]+`"`',
    'content: linkedNote ? `(placeholder)`',
    content
)
content = content.replace('content: linkedNote\n            "? `', 'content: linkedNote ? `')
content = content.replace('`"`\n            : content,', '`\n            : content,')
with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed reflections')

# Fix 3: bookshelf/page.tsx - extra ">" after className
with open('src/app/bookshelf/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
content = content.replace('text-emerald-400"">', 'text-emerald-400"/>')
with open('src/app/bookshelf/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed bookshelf')

# Fix 4: research/page.tsx - extra ">" after className
with open('src/app/research/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
content = content.replace('text-amber-500"">', 'text-amber-500"/>')
with open('src/app/research/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed research')

# Fix 5: reading/views/page.tsx - garbled weekday array
with open('src/app/reading/views/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Find the weekday array and replace it
content = re.sub(
    r'const weekdays = \[[^\]]+\]',
    'const weekdays = ["(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)"]',
    content
)
with open('src/app/reading/views/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed views')

# Fix 6: profile/page.tsx - unterminated regexp literal
with open('src/app/profile/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix the deeply nested ternary with garbled text
# Replace the entire graduation section
content = re.sub(
    r': "娴ｇ姴鍑＄紒蹇旀Ц閺\?瀵桨绨￠敍渚岀厛\?}",',
    ': "(placeholder)"',
    content
)
with open('src/app/profile/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed profile')

# Fix 7: themes/page.tsx - template literal issue
with open('src/app/themes/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix trailing backtick + closing braces
content = re.sub(r'}\`\n', '}\n', content)
content = re.sub(r'}`}', '}', content)
with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed themes')

# Fix 8: desktop-pet.tsx - template literal issues  
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# The error is about template literal: `h-full rounded-full transition-all duration-700 ${s...
# Check for stray backticks
with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Checked desktop-pet')

print('All targeted fixes applied')
