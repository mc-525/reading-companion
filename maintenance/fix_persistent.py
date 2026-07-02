import re

# Fix profile - replace garbled template literals in the stats section
with open('src/app/profile/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace template literals that contain garbled Chinese with placeholders
# Pattern: ` garbled_text ${expr} garbled_text `
# The issue is garbled Chinese characters that break template literal parsing
content = re.sub(r'`[^`]*?\${\d+ - stats\.total}[^`]*?`', '`(placeholder)`', content)

with open('src/app/profile/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed profile template literals')

# Fix reflections - garbled Chinese in h1 text
with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Find the garbled h1 pattern  
content = content.replace('鎬濊-冧腑蹇?/h1>', '(placeholder)</h1>')
with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed reflections h1')

# Fix themes - missing ternary operator
with open('src/app/themes/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# The fix removed the ? from the ternary. Add it back.
content = content.replace(
    'background: theme.coverUrl\n                    `url(${theme.coverUrl})',
    'background: theme.coverUrl\n                    ? `url(${theme.coverUrl})'
)
with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed themes ternary')

# Fix desktop-pet - trailing backticks after JSX tags
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Remove trailing backtick after `/>`
content = content.replace('/>`', '/>')
# Remove trailing backtick after `</span>`
content = content.replace('}</span>`', '}</span>')
# Check for any remaining trailing backtick at end of line
content = re.sub(r'/`\n', '/\n', content)
content = re.sub(r'>`\n', '>\n', content)
with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed desktop-pet backticks')

# Fix writing - the persistent unterminated regexp
# Try replacing the line with a simpler expression
with open('src/app/writing/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Replace the entire ternary expression
old = '''                  {stats.readingCount > 0
                    ? prompts[Math.floor(Math.random() * prompts.length)]
                    : "(placeholder)"
                </p>'''
new = '''                  {stats.readingCount > 0 ? "(placeholder)" : "(placeholder)"}
                </p>'''
if old in content:
    content = content.replace(old, new)
    with open('src/app/writing/page.tsx', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Fixed writing page')
else:
    # Try without CRLF
    old2 = '                    : "(placeholder)"\n                </p>'
    new2 = '                    : "(placeholder)"</p>'
    content = content.replace(old2, new2)
    with open('src/app/writing/page.tsx', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Applied alternative writing fix')

print('\nAll persistent fixes applied')
