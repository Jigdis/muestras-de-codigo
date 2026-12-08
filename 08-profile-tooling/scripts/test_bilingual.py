"""New tests for the original standalone script, using disposable documents."""
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

class BilingualTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'scripts').mkdir()
        shutil.copyfile(Path(__file__).with_name('check_bilingual.py'), self.root / 'scripts/check_bilingual.py')
        for name in ('README.md', 'AGENTS.md', 'CHANGELOG.md'):
            (self.root / name).write_text('# Synthetic\n', encoding='utf-8')
        for lang in ('es','en'):
            (self.root/lang).mkdir()
            (self.root/lang/'README.md').write_text('[Guide](guide.md)\n[External](https://example.org)\n',encoding='utf-8')
            (self.root/lang/'guide.md').write_text('# Guide\n',encoding='utf-8')

    def run_checker(self):
        return subprocess.run([sys.executable, str(self.root/'scripts/check_bilingual.py')], capture_output=True,text=True)

    def test_matching_trees(self):
        result=self.run_checker(); self.assertEqual(result.returncode,0,result.stderr); self.assertIn('2 pairs',result.stdout)

    def test_missing_translation(self):
        (self.root/'en/guide.md').unlink(); result=self.run_checker(); self.assertEqual(result.returncode,1); self.assertIn('Missing pairs',result.stdout)

    def test_broken_relative_link(self):
        (self.root/'es/guide.md').write_text('[Missing](absent.md)',encoding='utf-8'); result=self.run_checker(); self.assertEqual(result.returncode,1); self.assertIn('invalid link absent.md',result.stdout)

    def test_external_root_escape(self):
        (self.root/'es/guide.md').write_text('[Outside](../../outside.md)',encoding='utf-8'); result=self.run_checker(); self.assertEqual(result.returncode,1); self.assertIn('invalid link',result.stdout)

    def test_empty_trees_rejected(self):
        for lang in ('es','en'):
            for f in (self.root/lang).glob('*.md'): f.unlink()
        result=self.run_checker(); self.assertEqual(result.returncode,1); self.assertIn('Missing pairs',result.stdout)

if __name__=='__main__': unittest.main()
