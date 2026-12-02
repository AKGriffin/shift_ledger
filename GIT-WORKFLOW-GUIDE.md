# Git & Repository Management Guide

## Your Current Situation

You have **TWO separate repositories** on your computer:

### Repository 1: flat_map_framework
- **Location:** `C:\Users\DEV\Documents\flat_map_framework`
- **Status:** Existing project with remote (GitHub)
- **Current State:** 56 commits ahead of origin (needs push)
- **Branch:** main
- **Action Needed:** Push commits to GitHub

### Repository 2: shift_ledger (Our current work)
- **Location:** `C:\Users\DEV\Documents\shift_ledger`
- **Status:** NEW - we just created this
- **Current State:** 1 commit (91aab9f with foundational modules)
- **Branch:** master (default for new repos)
- **Action Needed:** Decide: keep local only, or push to GitHub?

---

## Key Git Concepts (Simple Explanation)

### What is Git?
Git is a version control system that tracks changes to your code:
- **Local repository:** Your copy on your computer
- **Remote repository:** Your copy on GitHub (the cloud)
- **Branch:** A separate line of development (like a bookmark)
- **Commit:** A snapshot of your code at a point in time

### What is a Branch?
Think of branches like parallel timelines:
```
main (production-ready)
  │
  └─ v1.0-refactor (experimental work)
       │
       └─ feature/new-auth (new feature)
```

Each branch is independent - changes in one don't affect others.

### Workflow: Local → Commit → Push → GitHub

```
1. Make changes to files
   │
   ▼
2. Stage changes (git add)
   │
   ▼
3. Create a commit (git commit -m "message")
   │
   ▼
4. Push to GitHub (git push)
   │
   ▼
5. Create a Pull Request (optional, for review)
   │
   ▼
6. Merge into main (when ready)
```

---

## Recommended Workflow for shift_ledger

### Current Status
```
Your Computer (Local)
└─ shift_ledger/
   └─ .git/ (git repository)
   └─ 1 commit: "Workstream C Phase 1..."
```

### Option A: Keep Local Only (Simplest)
**When to use:** If you're experimenting and don't need backup

```powershell
# Just keep working locally
cd C:\Users\DEV\Documents\shift_ledger
git status  # Check what changed
git add -A  # Stage all changes
git commit -m "Description of changes"
git log     # View history
```

**Pros:** Simple, no GitHub complexity
**Cons:** No backup if computer crashes, can't share with others

---

### Option B: Push to GitHub (Recommended)
**When to use:** If you want backup + share + collaboration

```
Step 1: Create repository on GitHub
  - Go to github.com
  - Click "New repository"
  - Name it: "shift_ledger"
  - Choose: Private (if personal) or Public (if sharing)
  - DO NOT initialize with README/license
  - Click "Create repository"

Step 2: Connect your local repo to GitHub
  cd C:\Users\DEV\Documents\shift_ledger
  git remote add origin https://github.com/YOUR_USERNAME/shift_ledger.git
  git branch -M main  # Rename master to main
  git push -u origin main  # Send commits to GitHub

Step 3: Continue working locally
  git add -A
  git commit -m "Description"
  git push  # Push to GitHub
```

**Pros:** Backup in cloud, shareable, professional workflow
**Cons:** Need GitHub account, slightly more complex

---

## Branching Strategy for shift_ledger

### Branch Naming Convention
```
main                    ← Production-ready code
├─ v1.0-refactor       ← Refactoring work
│  ├─ c-phase-2         ← Phase 2 specific work
│  ├─ c-phase-3         ← Phase 3 specific work
│  └─ c-phase-4         ← Phase 4 specific work
│
├─ feature/new-auth    ← New feature
└─ bugfix/login-crash  ← Bug fix
```

### Create a Branch for Phase 2

**Current situation:**
- You're on `master` branch
- It has the foundational modules from Phase 1

**Next step:**
```powershell
# Create a branch for Phase 2
cd C:\Users\DEV\Documents\shift_ledger
git branch v1.0-refactor  # Create branch
git checkout v1.0-refactor  # Switch to it
# OR in one command:
git checkout -b v1.0-refactor

# Now all your work goes on this branch
# Changes won't affect master (the original)
```

### Visual representation:
```
Before branching:
  master (1 commit: Workstream C Phase 1)
    │

After branching:
  master (1 commit: Workstream C Phase 1)
    │
    └─ v1.0-refactor (copy of master, ready for Phase 2 work)
         │
         ├─ Phase 2 commits
         ├─ Phase 3 commits
         └─ Phase 4 commits
```

---

## Comparison: flat_map_framework vs shift_ledger

| Aspect | flat_map_framework | shift_ledger |
|--------|------------------|--------------|
| Repository Type | Existing project | New project |
| Remote (GitHub) | YES (origin) | NO (local only) |
| Branches | On main | On master |
| Commits | 56 ahead of origin | 1 total |
| Status | Needs push | Ready to decide |
| Next Action | Push to GitHub | Create branch OR push to GitHub |

---

## Recommended Action Plan for You

### IMMEDIATE (This week):

**Step 1: Decide on GitHub**
- [ ] Do you want shift_ledger on GitHub? (Recommend: YES)
  - YES → Go to Step 2
  - NO → Keep working locally (jump to Step 4)

**Step 2: Create GitHub Repository**
- [ ] Go to github.com (create account if needed)
- [ ] Create new repository named "shift_ledger"
- [ ] Copy the GitHub URL

**Step 3: Connect Local to GitHub**
```powershell
cd C:\Users\DEV\Documents\shift_ledger
git remote add origin https://github.com/YOUR_USERNAME/shift_ledger.git
git branch -M main
git push -u origin main
```

**Step 4: Create a Branch for Ongoing Work**
```powershell
git checkout -b v1.0-refactor
# All Phase 2, 3, 4 work goes here
```

### ONGOING (For future work):

**Before starting new work:**
```powershell
cd C:\Users\DEV\Documents\shift_ledger
git status  # Check current state
git branch  # See which branch you're on
```

**After making changes:**
```powershell
git add -A              # Stage all changes
git commit -m "Description of work done"  # Create snapshot
git push                # Send to GitHub (if connected)
```

**When Phase 2 is complete:**
```powershell
# Option 1: Keep working on same branch
git commit -m "Phase 2 complete"

# Option 2: Create new branch for Phase 3
git checkout -b c-phase-3
```

---

## Common Git Commands You'll Need

### Status & Information
```powershell
git status          # What changed?
git log             # Show commit history
git branch          # Which branch am I on?
git diff            # Show what changed in files
```

### Making Changes
```powershell
git add -A          # Stage all changes
git add file.js     # Stage specific file
git commit -m "msg" # Create a snapshot
git push            # Send to GitHub
git pull            # Get updates from GitHub
```

### Working with Branches
```powershell
git branch name         # Create new branch
git checkout name       # Switch to branch
git checkout -b name    # Create and switch
git branch -d name      # Delete branch (after merging)
git merge other-branch  # Merge another branch into current
```

### Undoing Changes
```powershell
git restore file.js        # Undo changes to file (not committed)
git revert commitID        # Undo a commit (creates new commit)
git reset --hard commitID  # Dangerous! Goes back to old commit
```

---

## Branching Best Practice for Workstream C

**Goal:** Keep work organized by phases

```
main (always production-ready)
  │
  └─ v1.0-refactor (refactoring branch)
     │
     ├─ 91aab9f (Phase 1: Foundational modules) ✓
     ├─ [Phase 2 commits here]
     ├─ [Phase 3 commits here]
     └─ [Phase 4 commits here]
```

**When Phase 1-4 complete:**
```
# Review all changes
git checkout main
git merge v1.0-refactor

# Optional: Clean up
git branch -d v1.0-refactor
```

---

## Dealing with Two Repositories

### For flat_map_framework:
```powershell
cd C:\Users\DEV\Documents\flat_map_framework
git push origin main  # Send your 56 commits to GitHub
```

### For shift_ledger:
```powershell
cd C:\Users\DEV\Documents\shift_ledger
# Decide: local only or GitHub?
# Then follow appropriate workflow above
```

**Important:** Always `cd` to the correct directory before running git commands!

---

## Git Troubleshooting

### "I'm in the wrong directory"
```powershell
pwd  # Shows current directory
cd path/to/repository  # Change directory
```

### "I don't know what branch I'm on"
```powershell
git status  # First line shows current branch
# OR
git branch  # Branch with * is current
```

### "I made a commit I didn't mean to"
```powershell
git revert HEAD  # Undo last commit (creates new commit)
# OR for unpushed commits only:
git reset --soft HEAD~1  # Undo last commit but keep changes
```

### "I need to see my commit history"
```powershell
git log --oneline       # Show commits
git log --graph --all   # Show with branches
git show commitID       # Show specific commit
```

---

## Summary: What You Should Do

**TODAY:**
1. ✅ Decide: GitHub or local only for shift_ledger?
2. ✅ If GitHub: Create repo and push (5 minutes)
3. ✅ If local: Keep as is, work locally

**BEFORE PHASE 2:**
1. Create branch: `git checkout -b v1.0-refactor`
2. Continue building new modules on this branch

**AFTER EACH SESSION:**
1. Commit changes: `git add -A && git commit -m "..."`
2. Push if on GitHub: `git push`

**AFTER WORKSTREAM COMPLETE:**
1. All phases committed on v1.0-refactor branch
2. Merge to main when ready: `git checkout main && git merge v1.0-refactor`

---

## Need Help?

If you get stuck:
```powershell
git help command    # Show help for specific command
git status          # Always check this first
```

Common resources:
- GitHub's Git Guide: https://guides.github.com/
- Interactive tutorial: https://learngitbranching.js.org/
- Visual explanations: https://www.atlassian.com/git/tutorials
