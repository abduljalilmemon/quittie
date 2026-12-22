# GitHub settings checklist

Owner: `area:platform`. Do this once, after the repo foundation PR is merged (so the CI checks exist). Tick each box.

## Before you start

- [ ] **Check the repo plan.** Branch protection on a **private** repo needs GitHub Pro, Team, or the free education plan ([GitHub Education](https://education.github.com/), which BTU students can get). On a **public** repo it is free. Without it, the rules below are only a promise.
- [ ] Both teammates are added as collaborators with **Write** access (Settings → Collaborators).
- [ ] CI has run at least once on a PR, so the checks `backend` and `frontend` show up in the list.

## Branch protection on `main`

Settings → Branches → Add branch ruleset (or "Add classic branch protection rule"), target `main`:

- [ ] **Require a pull request before merging**
  - [ ] Required approvals: **1**
  - [ ] Dismiss stale approvals when new commits are pushed
  - [ ] Require approval of the most recent push (so you can't approve and then push something else)
- [ ] **Require status checks to pass**
  - [ ] Required checks: **`backend`** and **`frontend`** (the two jobs in `.github/workflows/ci.yml`)
  - [ ] Require branches to be up to date before merging
- [ ] **Block force pushes**
- [ ] **Restrict deletions**
- [ ] **No bypass**, including for admins. The repo owner follows the same rules.

General settings (Settings → General → Pull Requests):

- [ ] Allow **squash merging** only (turn off merge commits and rebase merging), with "Default to pull request title"
- [ ] **Automatically delete head branches**

### Check that it works

- [ ] `git push origin main` from your laptop is rejected.
- [ ] A PR without an approval can't be merged.
- [ ] A PR with failing CI can't be merged.

## Labels, milestones and issues

- [ ] Install the GitHub CLI and log in: `gh auth login`
- [ ] Dry run: `python scripts/create_github_plan.py`
- [ ] Create them: `python scripts/create_github_plan.py --apply`

## Project board

Create a project (Projects → New project → **Board**), named "Quittie", linked to this repo.

- [ ] Columns (the Status field): **To do**, **In progress**, **Done**
- [ ] Add all issues. Turn on the workflow "Item added to project → set Status to To do".
- [ ] Turn on built-in workflows: "Item closed → Done" and "Pull request merged → Done"
- [ ] Group or filter by label (`area:frontend`, `area:backend`, `area:platform`) so each person sees their own work
- [ ] Show the **Milestone** field, so each week is visible

## Later (week 2, with the staging deploy)

- [ ] Repository secrets for deploys (Settings → Secrets and variables → Actions). Never commit them.
- [ ] Turn on Dependabot alerts and secret scanning (Settings → Code security).
