import os, re, glob

all_tsx_files = []
for root, dirs, files in os.walk('src'):
    for f in files:
        if f.endswith('.tsx'):
            all_tsx_files.append(os.path.join(root, f))

for path in all_tsx_files:
    with open(path, 'rb') as f:
        raw = f.read()
    
    text = raw.decode('utf-8')
    original = text

    # Fix 1: Unterminated string "something (no closing quote before newline)
    # Pattern: line has " but no closing " before end of line
    lines = text.split('\n')
    new_lines = []
    in_string = False
    for line in lines:
        stripped = line.rstrip('\r')
        # Simple check: if line has odd number of " and doesn't end with ", fix it
        count = stripped.count('"')
        if count % 2 == 1 and not stripped.endswith('"'):
            # Try to find the last " and add a closing "
            # But only if it looks like an unterminated string (followed by line break or EOF)
            stripped = stripped + '"'
        new_lines.append(stripped)
    text = '\n'.join(new_lines)
    
    # Fix 2: Missing quote before > in className attributes
    text = re.sub(r'className="([^"]*?)>', r'className="\1">', text)

    # Fix 3: Garbled ?/tag patterns
    text = re.sub(r'\?/([a-zA-Z]+)>', r'</\1>', text)
    
    # Fix 4: Garbled ? followed by </tag  
    text = re.sub(r'\? </([a-zA-Z]+)>', r'(placeholder)</\1>', text)
    
    # Fix 5: Unterminated template literal with backtick and garbled text
    text = re.sub(r'`([^`]*?)$', r'`\1`', text, flags=re.MULTILINE)
    
    # Fix 6: ?/> patterns (garbled self-closing)
    text = re.sub(r'\?/>', r'/>', text)
    
    # Fix 7: Double [[ in CSS class names with var()
    text = re.sub(r'\[\[var\(', r'[var(', text)
    
    # Fix 8: LocalStorage getItem/setItem patterns with missing quote
    text = re.sub(r'getItem\("([^"]+?)\)', r'getItem("\1")', text)
    text = re.sub(r'setItem\("([^"]+?)", "([^"]+)"\)', r'setItem("\1", "\2")', text)
    
    # Fix 9: Specific pattern - "user ? "user" -> "user" ? "user"
    text = re.sub(r'=== "([a-zA-Z]+) \? "([a-zA-Z]+)"', r'=== "\1" ? "\2"', text)
    
    # Fix 10: icon: garbled -> icon: "(placeholder)" in object literals
    text = re.sub(r', icon: ([a-zA-Z一-龥?]+),', r', icon: "(placeholder)",', text)
    
    # Fix 11: Corrupted JSX comment closing
    text = re.sub(r'\? ?\*/}', r'*/}', text)
    
    if text != original:
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text)

print(f'Processed {len(all_tsx_files)} files')
