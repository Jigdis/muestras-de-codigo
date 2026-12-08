"""Check documentation path parity and relative Markdown links."""
from pathlib import Path
import re
import sys

root = Path(__file__).resolve().parents[1]
trees = {lang: {p.relative_to(root / lang) for p in (root / lang).rglob('*.md')} for lang in ('es', 'en')}
errors = []
if not trees['es'] or trees['es'] != trees['en']:
    errors.append('Missing pairs: ' + str(sorted(str(p) for p in trees['es'] ^ trees['en'])))
for file in [root / 'README.md', root / 'AGENTS.md', root / 'CHANGELOG.md'] + [root / lang / p for lang in trees for p in sorted(trees[lang])]:
    for target in re.findall(r'\]\(([^)\s]+)\)', file.read_text(encoding='utf-8')):
        if target.startswith(('#', 'https://', 'http://', 'mailto:')):
            continue
        dest = (file.parent / target.split('#', 1)[0]).resolve()
        if not dest.is_relative_to(root) or not dest.exists():
            errors.append(f'{file.relative_to(root)}: invalid link {target}')
if errors:
    print('\n'.join(errors))
    sys.exit(1)
print(f'Document parity: {len(trees["es"])} pairs; relative links OK. Semantic translation still requires human review.')
