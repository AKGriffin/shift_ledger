# Deployment Strategy: GitHub Pages + Hybrid Workflow

**Date:** December 2, 2026
**Target:** GitHub Pages (https://AKGriffin.github.io/shift_ledger/)
**Strategy:** Hybrid (Deploy now + Phase 2 improvements in parallel)

---

## 🎯 Deployment Plan

### Phase: IMMEDIATE DEPLOYMENT (Next 2 Hours)

#### Step 1: Create Production Branch
```bash
git checkout -b production
```

This branch will contain only production-ready code, separate from main.

#### Step 2: Set Up GitHub Pages
1. Go to your repository settings
2. GitHub Settings → Pages
3. Set source to: `gh-pages` branch
4. Enable auto-deployment

#### Step 3: Create Deployment Workflow
GitHub Actions will automatically build and deploy on every push to `production` branch.

**Workflow file:** `.github/workflows/deploy.yml`

This will:
- Run tests on every push
- If tests pass, build with Vite
- Deploy to `gh-pages` branch
- Site live at: https://AKGriffin.github.io/shift_ledger/

#### Step 4: Merge and Deploy
```bash
git merge main
git push origin production
```

GitHub Actions will automatically:
1. Run 287 tests
2. Build the app with Vite
3. Deploy to GitHub Pages
4. Your app is live!

---

## 🌳 Git Workflow

After deployment, you'll have this structure:

```
Branches:
├── main (development)
│   └─ Latest code + tests
│   └─ Always deployable
│   └─ Merge improvements here

├── production (live deployment)
│   └─ What's currently live
│   └─ Created from main
│   └─ GitHub Actions deploys this

├── improvement/phase-2 (new!)
│   └─ Phase 2 improvements
│   └─ Work in parallel
│   └─ Merge to main when ready

└── gh-pages (auto-managed)
    └─ Actual deployed code
    └─ GitHub Pages serves this
    └─ Created automatically by Actions
```

### Workflow Process

**For Phase 2 Improvements:**
```bash
# 1. Create feature branch from main
git checkout main
git pull origin main
git checkout -b improvement/phase-2

# 2. Work on improvements
# (Edit code, run tests, commit)
git add .
git commit -m "Phase 2: Consolidate entry state"

# 3. Push and create PR
git push origin improvement/phase-2
# Create PR on GitHub for review

# 4. Merge to main (after review)
git checkout main
git merge improvement/phase-2
git push origin main

# 5. Update production when ready
git checkout production
git merge main
git push origin production
# GitHub Actions auto-deploys!
```

---

## 📋 Deployment Checklist

### Pre-Deployment (Before production branch)
- [x] All 287 tests passing
- [x] No uncommitted changes on main
- [x] Latest version on GitHub main
- [x] Documentation updated
- [ ] Review commit history (verify content)

### Create Production Branch
- [ ] `git checkout -b production`
- [ ] Verify you're on production branch
- [ ] No local changes

### GitHub Pages Setup
- [ ] Go to repo settings
- [ ] Enable GitHub Pages
- [ ] Set source to `gh-pages` branch

### Create Deployment Workflow
- [ ] Create `.github/workflows/deploy.yml`
- [ ] Configure build steps (Vite build)
- [ ] Configure test steps (run all tests)
- [ ] Deploy to gh-pages on success

### Deploy
- [ ] `git merge main` (merge main into production)
- [ ] `git push origin production`
- [ ] Check GitHub Actions (should auto-run)
- [ ] Wait for build to complete
- [ ] Verify site is live

### Post-Deployment
- [ ] Visit https://AKGriffin.github.io/shift_ledger/
- [ ] Test new shift entry
- [ ] Test edit shift
- [ ] Test delete shift
- [ ] Check browser console for errors
- [ ] Mobile testing (responsive design)

---

## 🔄 Parallel Phase 2 Work

**While production deployment happens:**

```bash
# 1. Create improvement branch
git checkout main
git checkout -b improvement/phase-2

# 2. Start Priority 1: Entry State Consolidation
# Create new module: assets/js/entry-state.js
# Move entry-related state from:
#   - app-data.js (editingShiftId)
#   - script.js globals (entryMode, formDirty)
# Consolidate into one module

# 3. Run tests frequently
npm test

# 4. Commit as you go
git commit -m "Entry state: Create entry-state.js module"
git commit -m "Entry state: Migrate from app-data.js"
git commit -m "Entry state: Update subscribers"

# 5. When Priority 1 is done
# Push and create PR for review
git push origin improvement/phase-2
```

### Benefits
- Production is live and stable
- Team continues improving in parallel
- No time pressure on Phase 2
- Real user feedback shapes priorities
- Can merge improvements back to main when ready

---

## 📊 Timeline

| Time | Task | Status |
|------|------|--------|
| **Now** | Setup production branch | ⏳ Ready |
| **+15 min** | Create GitHub Actions workflow | ⏳ Ready |
| **+30 min** | Deploy to production | ⏳ Ready |
| **+45 min** | Verify site is live | ⏳ Ready |
| **+1 hour** | Create improvement/phase-2 branch | ⏳ Ready |
| **+2 hours** | Start Phase 2 Priority 1 | ⏳ Ready |

---

## 🚀 What Gets Deployed

GitHub Pages will deploy:
- index.html (main entry point)
- assets/ folder (CSS, JS, images)
- manifest.webmanifest (PWA support)
- sw.js (service worker)
- dist/ folder (Vite build output)

**What stays local:**
- node_modules/ (not needed in production)
- .git/ (not deployed)
- Tests (run before deploy, not shipped)
- Documentation .md files (optional to include)

---

## 📱 URL After Deployment

**Your app will be live at:**
```
https://AKGriffin.github.io/shift_ledger/
```

**To access from your machine:**
```
Local (while developing):  http://localhost:5173/
Production (everyone):     https://AKGriffin.github.io/shift_ledger/
```

---

## ✅ Alternative: Deploy Locally First (Optional)

Before pushing to GitHub Pages, you can test locally:

```bash
# 1. Build locally
cd shift_ledger
npm run build

# 2. Test the build
npx serve dist

# 3. Visit http://localhost:3000
# 4. Test all features
# 5. If good, push to production branch
```

This verifies everything works before deploying to GitHub Pages.

---

## 🔄 Future Updates (Continuous Deployment)

After initial setup, the workflow is automatic:

```bash
# Normal workflow:
git checkout main
git pull origin main
# ... make changes ...
git commit -m "Feature: Add new feature"
git push origin main

# When ready to deploy to production:
git checkout production
git merge main
git push origin production

# GitHub Actions automatically:
# 1. Runs all tests
# 2. Builds with Vite
# 3. Deploys to GitHub Pages
# 4. Site updated!
```

---

## 🆘 If Something Goes Wrong

### Build Fails
- Check GitHub Actions logs
- Look for test failures
- Fix issues on main
- Retry with `git push origin production`

### Deploy Fails
- Verify production branch is up-to-date
- Check workflow syntax
- Review recent commits
- Contact GitHub support if infrastructure issue

### Need to Rollback
```bash
# Revert to previous commit
git revert [commit-hash]
git push origin production
# GitHub Actions redeploys with the revert
```

---

## 📞 Support

If you have questions about:
- **GitHub Pages setup:** GitHub Docs - GitHub Pages
- **GitHub Actions:** GitHub Docs - GitHub Actions
- **Vite building:** Vite Docs - Build
- **Deployment workflow:** See step-by-step below

---

## 🎯 Next: Ready to Execute?

This plan covers both:
1. ✅ Immediate production deployment (2 hours)
2. ✅ Phase 2 improvements in parallel (1+ week)

**Ready to proceed? Say yes and I'll:**
1. Create the GitHub Actions workflow
2. Create production branch
3. Set up the first deployment
4. Create improvement/phase-2 branch
5. Start Phase 2 Priority 1 work
