import sys

# Scan profile page for stray quotes
with open('src/app/profile/page.tsx', 'rb') as f:
    lines = f.read().split(b'\n')

for i, line in enumerate(lines):
    # Look for >" (stray quote after closing tag)
    if b'>"' in line:
        idx = line.find(b'>"')
        # Check if it's a className value (should have ="className")
        # or just a stray quote after a tag
        if idx > 0:
            before = line[:idx]
            # If there's no '=' before the >, it's a stray quote
            last_equals = before.rfind(b'=')
            last_open = before.rfind(b'<')
            if last_open > last_equals:
                # The > is a tag closer, and " after it is stray
                print(f'Line {i+1} (col {idx}): possible stray quote: {repr(line.strip())}')

# Also scan reflections page line 173
print('\n--- Reflections page line 173 ---')
with open('src/app/reflections/page.tsx', 'rb') as f:
    lines = f.read().split(b'\n')
for i, line in enumerate(lines):
    if i == 172:  # 0-indexed
        print(f'Line 173: {repr(line)}')

# Scan for the specific garbled ternary on reflections
with open('src/app/reflections/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()
import re
matches = re.findall(r'{linkedNote \? [^}]+}', content)
for m in matches:
    print(f'Found: {repr(m)}')
