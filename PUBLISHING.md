# Publish to GitHub Pages

This repository is ready for branch-based GitHub Pages and needs no build step.

```bash
git init
git add .
git commit -m "Initial GRRGM release"
git branch -M main
git remote add origin https://github.com/DeploymentBunny/GRRGM.git
git push -u origin main
```

Then open **Repository Settings → Pages**:

- Source: **Deploy from a branch**
- Branch: **main**
- Folder: **/ (root)**

The public URL will normally be:

`https://deploymentbunny.github.io/GRRGM/`

The included `.github/workflows/pages.yml` workflow can deploy the static site. In **Repository Settings → Pages**, set the source to **GitHub Actions**.

After Pages is active, verify:

1. the first-run disclaimer cannot be dismissed without acknowledgment;
2. a profile and history item survive a reload;
3. Export Backup creates JSON and Import restores it;
4. installation/offline loading works after one online visit;
5. **Report incorrect information** opens this repository's new-Issue page;
6. GitHub Actions shows the `Validate data and app` workflow as green.
