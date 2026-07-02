import os, re

# Read all source files and fix known patterns
for root, dirs, files in os.walk('src'):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                content = fp.read()
            
            changes = []
            original = content
            
            # Fix: missing quotes in condition strings like "user ? "user" -> "user" ? "user"
            content = re.sub(r'=== "([a-zA-Z]+) \? "', r'=== "\1" ? "', content)
            
            # Fix: unclosed className (quotes closed by /> instead of ")
            content = re.sub(r'className="([^"]*?)/>', r'className="\1"/>', content)
            
            # Fix: border-[[var pattern (double bracket)
            content = re.sub(r'\[\[var\(', r'[var(', content)
            
            # Fix: garbled Chinese text with ?/ or ?< patterns
            content = re.sub(r'(\?)/>', r'\1"/>', content)
            
            # Fix: unterminated string where Chinese text contains what looks like closing quote
            # Find patterns like "text? or "text? more text"
            # These are Chinese characters that got corrupted to include ? in the middle of strings
            
            if content != original:
                with open(path, 'w', encoding='utf-8') as fp:
                    fp.write(content)
                print(f'Fixed {path}')

print('Round 1 done')
