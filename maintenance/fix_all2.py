import os, re

# Fix remaining corruption across all tsx files
for root, dirs, files in os.walk('src'):
    for f in files:
        if f.endswith('.tsx'):
            path = os.path.join(root, f)
            with open(path, 'rb') as fp:
                raw = fp.read()
            
            # Replace any remaining garbled Chinese pages/scenes content with safe text
            # Strategy: find any occurence of ? followed by space before closing tags
            # These happen because garbled multibyte chars were decoded as ?
            
            decoded = raw.decode('utf-8')
            original = decoded
            
            # Fix: garbled text with ? followed by space before </tag>
            decoded = re.sub(r' ? </([a-zA-Z]+)>', r' [需修复]</\1>', decoded)
            
            # Fix: garbled text with ? followed by space before />
            decoded = re.sub(r' ? />', r' [需修复]/>', decoded)
            
            # Fix: stray ?\ before something
            decoded = re.sub(r' -?\?', r' [需修复]', decoded)
            
            # Fix: incomplete strings ending with ? - unterminated
            # A string that ends with ? and has no closing quote
            # This is hard to do generically, but let's look for patterns
            decoded = re.sub(r'"([^"]*?)\?([^"]*)$', r'"\1[需修复]\2"', decoded, flags=re.MULTILINE)
            
            if decoded != original:
                with open(path, 'w', encoding='utf-8') as fp:
                    fp.write(decoded)
                print(f'Fixed {path}')

print('Done')
