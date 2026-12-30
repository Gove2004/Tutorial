import os, re, json
from datetime import datetime

root = os.path.dirname(os.path.abspath(__file__))
courses = []

def scan_depth(base, max_depth):
    for name in sorted(os.listdir(base)):
        dirpath = os.path.join(base, name)
        if not os.path.isdir(dirpath):
            continue
        idx = os.path.join(dirpath, 'index.html')
        rel = os.path.relpath(dirpath, root).replace(os.sep, '/')
        depth = rel.count('/') + 1
        if os.path.isfile(idx):
            with open(idx, encoding='utf-8') as f:
                content = f.read()
            m = re.search(r'<title>(.*?)</title>', content)
            title = m.group(1).strip() if m else name
            chapters = len([fn for fn in os.listdir(dirpath) if re.match(r'\d{2}-.*\.html$', fn)])
            mtimes = []
            for fn in os.listdir(dirpath):
                fp = os.path.join(dirpath, fn)
                if os.path.isfile(fp):
                    mtimes.append(os.path.getmtime(fp))
            updated = datetime.fromtimestamp(max(mtimes)).strftime('%Y-%m-%d') if mtimes else ''
            courses.append({
                'dir': rel,
                'title': title,
                'chapters': chapters,
                'updated': updated
            })
        if depth < max_depth:
            scan_depth(dirpath, max_depth)

scan_depth(root, 2)

courses.sort(key=lambda c: c['dir'])

with open(os.path.join(root, 'courses.json'), 'w', encoding='utf-8') as f:
    json.dump(courses, f, ensure_ascii=False, indent=2)

# Keep an inline snapshot in index.html so the hub also works when opened via file://
index_path = os.path.join(root, 'index.html')
if os.path.isfile(index_path):
    with open(index_path, encoding='utf-8') as f:
        html = f.read()
    start = '/* COURSE_DATA_START */'
    end = '/* COURSE_DATA_END */'
    if start in html and end in html:
        payload = json.dumps(courses, ensure_ascii=False, indent=4).replace('</', '<\\/')
        block = f'{start}\n    const FALLBACK_COURSES = {payload};\n    {end}'
        html = html[:html.index(start)] + block + html[html.index(end) + len(end):]
        with open(index_path, 'w', encoding='utf-8') as f:
            f.write(html)

for c in courses:
    print(f'  Found: {c["title"]} ({c["chapters"]} chapters, {c["updated"]}) [{c["dir"]}]')
print(f'  Total: {len(courses)} -> courses.json')