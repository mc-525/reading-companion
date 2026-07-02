with open('src/app/themes/page.tsx', 'r', encoding='utf-8') as f:
    content = f.read()

# Fix the garbled ternary for background in themes page
old_section = '''background: theme.coverUrl
                    "? `url(${theme.coverUrl}) center/cover`"`
                    : `linear-gradient(135deg, ${theme.color}88 0%, ${theme.color}dd 100%)`,"`'''

new_section = '''background: theme.coverUrl
                    ? `url(${theme.coverUrl}) center/cover`
                    : `linear-gradient(135deg, ${theme.color}88 0%, ${theme.color}dd 100%)`,'''

if old_section in content:
    content = content.replace(old_section, new_section)
    with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
        f.write(content)
    print('Fixed themes cover background')
else:
    print('Could not find the exact pattern. Trying shorter match...')
    # Try with less context
    old = '"? `url(${theme.coverUrl}) center/cover`"`'
    new = '`url(${theme.coverUrl}) center/cover`'
    if old in content:
        content = content.replace(old, new)
        # Also fix the trailing "`
        content = content.replace(')`,"`', ')),')
        with open('src/app/themes/page.tsx', 'w', encoding='utf-8') as f:
            f.write(content)
        print('Fixed with shorter pattern')
    else:
        print(f'Pattern not found. Looking for "? in content...')
        # Debug: find the coverUrl section
        idx = content.find('coverUrl')
        if idx >= 0:
            print(f'Found coverUrl at {idx}')
            print(repr(content[idx:idx+200]))
