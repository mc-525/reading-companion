import re

# === Fix desktop-pet: replace ALL template literals in className with concatenation ===
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Replace the problematic template literal on line 413
content = content.replace(
    '`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${msg.role==="user"?"bg-[var(--sage-dark)] text-white rounded-br-md":"bg-[var(--bg-soft)] text-[var(--text)] rounded-bl-md"}`',
    '"max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed " + (msg.role==="user"?"bg-[var(--sage-dark)] text-white rounded-br-md":"bg-[var(--bg-soft)] text-[var(--text)] rounded-bl-md")'
)

with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed desktop-pet')

# === Fix reflections: find ALL garbled icon className patterns ===
with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix ALL occurrences of garbled icon className with / instead of "
content = re.sub(r'className="h-4 w-4[^"]*/">"', 'className="h-4 w-4" />', content)

# Also fix trailing " after JSX closing tags
content = re.sub(r'</CardTitle>"', '</CardTitle>', content)

with open('src/app/reflections/page.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed reflections')

# === Fix desktop-pet more: check for remaining template literal className issues ===
with open('src/components/desktop-pet.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
# Remove any remaining template literal className with [] brackets
content = re.sub(r'`([^`]*\[[^`]*)`', r'"\1"', content)
with open('src/components/desktop-pet.tsx', 'w', encoding='utf-8') as f:
    f.write(content)
print('Fixed desktop-pet remaining template literals')

print('\nDone')
