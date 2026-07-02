import os, re

# Fix corrupted closing tags where garbled ? replaces <
corrupted_tags = [
    (r'\?/p>', '</p>'),
    (r'\?/span>', '</span>'),
    (r'\?/Button>', '</Button>'),
    (r'\?/CardTitle>', '</CardTitle>'),
]

for root, dirs, files in os.walk('src'):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                content = fp.read()
            changed = False
            for pattern, replacement in corrupted_tags:
                if re.search(pattern, content):
                    content = re.sub(pattern, replacement, content)
                    changed = True
                    print(f'Fixed {pattern} in {path}')
            if changed:
                with open(path, 'w', encoding='utf-8') as fp:
                    fp.write(content)

print('Done fixing tags')
