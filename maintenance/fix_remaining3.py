import re

# Fix bookshelf/page.tsx - Loader2 className
with open('src/app/bookshelf/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    if 'text-emerald-400 /' in line:
        lines[i] = line.replace('text-emerald-400 /', 'text-emerald-400"')
with open('src/app/bookshelf/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(lines)
print('Fixed bookshelf')

# Fix research/page.tsx - Lightbulb className 
with open('src/app/research/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    if 'text-amber-500 /' in line:
        lines[i] = line.replace('text-amber-500 /', 'text-amber-500"')
with open('src/app/research/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(lines)
print('Fixed research')

# Fix themes/page.tsx - label className with missing quote
with open('src/app/themes/page.tsx', 'r', encoding='utf-8') as f:
    lines = f.readlines()
for i, line in enumerate(lines):
    # Fix: mb-2> (no closing ") -> mb-2">
    if 'mb-2>' in line and 'className=' in line:
        # Check if it's already properly closed with "
        stripped = line.strip()
        if 'mb-2>' in stripped and not stripped.endswith('"'):
            lines[i] = line.replace('mb-2>', 'mb-2">')
with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
    f.writelines(lines)
print('Fixed themes')

# Fix profile/page.tsx - template literals with `` 
with open('src/app/profile/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Fix template literals with double backticks at end: ``\n -> \n
content = re.sub(r'``\n', '`\n', content)
with open('src/app/profile/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed profile')

# Fix desktop-pet.tsx - const A = `` with CSS outside
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# The error shows @keyframes at line 79, which means the const A = `` was empty
# and the CSS is outside. The CSS keyframes should be inside the template literal.
# Let me check what's on line 78-79
print('Reading desktop-pet.tsx...')
lines = content.split('\n')
if len(lines) >= 79:
    print(f'Line 78: {repr(lines[77])}')
    print(f'Line 79: {repr(lines[78])}')
    print(f'Line 80: {repr(lines[79])}')

with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Checked desktop-pet')

print('\nAll done')
