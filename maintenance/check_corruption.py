import os, re

for root, dirs, files in os.walk('src'):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'r', encoding='utf-8') as fp:
                lines = fp.readlines()
            for i, line in enumerate(lines):
                stripped = line.strip()
                # Look for unclosed className attributes
                if 'className="' in stripped:
                    # Find all className attributes and check if they're closed
                    idx = 0
                    while True:
                        start = stripped.find('className="', idx)
                        if start == -1:
                            break
                        # Find the closing quote
                        end = stripped.find('"', start + 12)
                        if end == -1:
                            print(f'UNCLOSED className: {path}:{i+1}: {repr(stripped)}')
                            break
                        # Check if there's a > without a closing quote
                        gt_pos = stripped.find('>', start)
                        if gt_pos != -1 and gt_pos < end:
                            print(f'className > before ": {path}:{i+1}: {repr(stripped)}')
                            break
                        idx = end + 1
