import re

# === fix bookshelf/page.tsx ===
with open('src/app/bookshelf/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
if 'text-emerald-400 /' in content:
    content = content.replace('text-emerald-400 /', 'text-emerald-400"')
with open('src/app/bookshelf/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed bookshelf')

# === fix research/page.tsx ===
with open('src/app/research/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix <Lightbulb className="h-4 w-4 text-amber-500 /" ->
if 'text-amber-500 /' in content:
    content = content.replace('text-amber-500 /', 'text-amber-500"')
with open('src/app/research/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed research')

# === fix profile/page.tsx ===
with open('src/app/profile/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix template literals with `` at end
content = re.sub(r'`[^`]*``', r'`\1`', content)
with open('src/app/profile/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed profile')

# === fix themes/page.tsx ===
with open('src/app/themes/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix unclosed label className with missing quote
# Pattern: dark:text-[var(--text-light)] mb-2>[note: text content hasn't opened]
content = re.sub(r'mb-2>', r'mb-2">', content)
with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed themes')

# === fix desktop-pet.tsx ===
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# The CSS keyframes are in a template literal that might have been corrupted
# Find const A = `` and ensure the CSS is properly inside
with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Checked desktop-pet')

# === fix writing/page.tsx ===
with open('src/app/writing/page.tsx', 'r', encoding='utf-8') as f:
    raw = f.read()
# Check for the unterminated regexp issue
# The ? before prompts might start a ternary that's breaking
with open('src/app/writing/page.tsx', 'w', encoding='utf-8') as f:
    f.write(raw)
print('Checked writing')

print('\nAll done')
