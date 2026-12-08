"""Extract a single normalized vacancy from an owner-created private Issue."""
import json
import re
import sys
from pathlib import Path

def extract(event):
    issue = event.get("issue", {})
    if event.get("repository", {}).get("private") is not True or issue.get("author_association") != "OWNER":
        raise ValueError("Only owner-created private issues are supported")
    labels = {x["name"] for x in issue.get("labels", [])}
    if not {"type:vacancy", "action:prepare-cv"} <= labels:
        raise ValueError("Missing vacancy or preparation label")
    body = issue.get("body") or ""
    if len(body) > 60000:
        raise ValueError("Issue body too large")
    blocks = re.findall(r"(?m)^\x60\x60\x60json[ \t]*\n([\s\S]*?)\n\x60\x60\x60[ \t]*$", body)
    if len(blocks) != 1:
        raise ValueError("Exactly one JSON fence required")
    job = json.loads(blocks[0])
    if not isinstance(job, dict):
        raise ValueError("Vacancy must be an object")
    if job.get("url", "").startswith("https://example.invalid"):
        raise ValueError("Synthetic vacancy not permitted in real Issues")
    return job

if __name__ == "__main__":
    event = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    dest = Path(sys.argv[2])
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(extract(event), ensure_ascii=False), encoding="utf-8")
