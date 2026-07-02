import re, os

fixes = {
    'src/app/emotions/page.tsx': [
        # Fix second occurrence of "user ? "user"
        (r'=== "user \? "user"', '=== "user" ? "user"'),
    ],
    'src/app/profile/page.tsx': [
        # Fix unclosed className
        (r'className="mt-1 text-xs text-\[var\(--text-light\)\]>', 'className="mt-1 text-xs text-[var(--text-light)]">'),
    ],
    'src/app/themes/page.tsx': [
        # Fix double [[ in dark:text-[[var(--text-light)]
        (r'dark:text-\[\[var\(', 'dark:text-[var('),
    ],
    'src/app/reading/views/page.tsx': [
        # Fix garbled ?/h3>
        (r'\?/h3>', '</h3>'),
    ],
    'src/app/writing/page.tsx': [
        # The "Unterminated regexp literal" suggests a hidden char issue. 
        # Replace the entire problematic area
        (r'\[需修复的中文文本\]', 'NEEDS_FIX'),
    ],
    'src/app/bookshelf/page.tsx': [
        # Fix unterminated string constant
        (r'saving \|\| !formData.title.trim\(\)} className="bg-emerald-600', 'saving || !formData.title.trim()} className="bg-emerald-600'),
    ],
    'src/app/reading/page.tsx': [
        # Fix missing closing quote
        (r'localStorage\.getItem\("reading-streak\)', 'localStorage.getItem("reading-streak")'),
    ],
    'src/app/reflections/page.tsx': [
        # Fix reviewType garbled line
        (r'reviewType: linkedNote \? "[^"]*" : [^,]+?,', 'reviewType: linkedNote ? "[需修复]" : "[需修复]",'),
    ],
    'src/app/research/page.tsx': [],
    'src/app/videos/page.tsx': [
        # Fix the unterminated className in Button
        (r'shadow-\[var\(--shadow-lg\)\] shadow-sky-200 border-0 text-white>', 'shadow-[var(--shadow-lg)] shadow-sky-200 border-0 text-white">'),
        # Fix the <> fragments
        (r'</>', ''),
    ],
}

for path, file_fixes in fixes.items():
    full_path = os.path.join('C:\\Users\\30478\\.openclaw\\workspace\\reading-companion', path)
    if not os.path.exists(full_path):
        print(f'NOT FOUND: {path}')
        continue
    with open(full_path, 'r', encoding='utf-8') as f:
        content = f.read()
    original = content
    for pattern, replacement in file_fixes:
        content = re.sub(pattern, replacement, content)
    if content != original:
        with open(full_path, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f'Fixed: {path}')
    else:
        print(f'No changes: {path}')

print('\nDone with targeted fixes')
