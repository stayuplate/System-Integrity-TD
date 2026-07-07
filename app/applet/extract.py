import re

with open('dist/assets/index-BNcEXFvQ.js', 'r') as f:
    content = f.read()

# Find occurrences of SYSTEM INTEGRITY TD
idx = content.find("SYSTEM INTEGRITY TD")
if idx != -1:
    print(f"Found at index {idx}")
    # Let's print from idx - 25000 to idx + 25000
    start = max(0, idx - 45000)
    end = min(len(content), idx + 25000)
    
    with open('extracted_app_part.js', 'w') as out:
        out.write(content[start:end])
    print("Saved extracted part to extracted_app_part.js")
else:
    print("Not found")
