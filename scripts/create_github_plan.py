"""Create Quittie's milestones, labels and issues on GitHub from github-plan.json.

Usage (needs the GitHub CLI, logged in with `gh auth login`):
    python scripts/create_github_plan.py            # dry run: prints what it would create
    python scripts/create_github_plan.py --apply    # creates them

Safe to re-run: skips milestones, labels and issues whose titles already exist.
"""
import json
import subprocess
import sys
from pathlib import Path

REPO = "abduljalilmemon/quittie"
PLAN = Path(__file__).with_name("github-plan.json")


def gh(*args, data=None):
    cmd = ["gh", "api", *args]
    if data is not None:
        cmd += ["--input", "-"]
    res = subprocess.run(cmd, input=json.dumps(data) if data is not None else None,
                         capture_output=True, text=True, check=True)
    return json.loads(res.stdout) if res.stdout.strip() else None


def get_all(path):
    items, page = [], 1
    while True:
        batch = gh(f"{path}{'&' if '?' in path else '?'}per_page=100&page={page}")
        items += batch
        if len(batch) < 100:
            return items
        page += 1


def main():
    apply = "--apply" in sys.argv
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    base = f"repos/{REPO}"

    labels = {l["name"] for l in get_all(f"{base}/labels")}
    for l in plan["labels"]:
        if l["name"] in labels:
            continue
        print("label    ", l["name"])
        if apply:
            gh(f"{base}/labels", data=l)

    milestones = {m["title"]: m["number"] for m in get_all(f"{base}/milestones?state=all")}
    for m in plan["milestones"]:
        if m["title"] in milestones:
            continue
        print("milestone", m["title"])
        if apply:
            milestones[m["title"]] = gh(f"{base}/milestones", data=m)["number"]

    existing = {i["title"] for i in get_all(f"{base}/issues?state=all")}
    for i in plan["issues"]:
        if i["title"] in existing:
            continue
        print("issue    ", f'[{i["milestone"]}]', i["title"])
        if apply:
            gh(f"{base}/issues", data={
                "title": i["title"],
                "body": i["body"],
                "labels": i["labels"],
                "milestone": milestones[i["milestone"]],
            })

    if not apply:
        print("\nDry run. Re-run with --apply to create these.")


if __name__ == "__main__":
    main()
