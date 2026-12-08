import json
import unittest
from issue_vacancy import extract

class TestIssueVacancy(unittest.TestCase):
    def event(self):
        return {"repository":{"private":True},"issue":{"author_association":"OWNER","labels":[{"name":"type:vacancy"},{"name":"action:prepare-cv"}],"body":"```json\n"+json.dumps({"url":"https://jobs.example.org/1","description":"text; $(not executed)"})+"\n```"}}
    def test_valid(self):
        self.assertEqual(extract(self.event())["url"],"https://jobs.example.org/1")
    def test_public(self):
        e=self.event(); e["repository"]["private"]=False
        with self.assertRaises(ValueError): extract(e)
    def test_non_owner(self):
        e=self.event(); e["issue"]["author_association"]="NONE"
        with self.assertRaises(ValueError): extract(e)
    def test_missing_label(self):
        e=self.event(); e["issue"]["labels"]=[]
        with self.assertRaises(ValueError): extract(e)
    def test_multiple_blocks(self):
        e=self.event(); e["issue"]["body"]+="\n"+e["issue"]["body"]
        with self.assertRaises(ValueError): extract(e)
    def test_synthetic(self):
        e=self.event(); e["issue"]["body"]=e["issue"]["body"].replace("jobs.example.org","example.invalid")
        with self.assertRaises(ValueError): extract(e)

if __name__=="__main__": unittest.main()
