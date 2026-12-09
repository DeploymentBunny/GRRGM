# GRRGM

**Great Rides Require Great Maintenance**

*Maintenance Made Simple for Harley-Davidson Milwaukee-Eight Motorcycles*

Repository: `https://github.com/DeploymentBunny/GRRGM`  
Planned GitHub Pages URL: `https://deploymentbunny.github.io/GRRGM/`

A free, independent, local-first Progressive Web App for owners of Harley-Davidson motorcycles equipped with Milwaukee-Eight engines, model years 2017–2026.

> **Not affiliated with or endorsed by Harley-Davidson Motor Company.** This is a planning and educational reference, not a replacement for the official manual or a qualified technician.

## What works

- Select model year, family, M8 variant and installed equipment without the app guessing from a model name.
- View the 1,600 km running-in service, 8,000 km recurring schedule through 80,000 km and longer time/distance items.
- Read original high-level procedure summaries with risk level and explicit manual gates.
- Save one motorcycle profile, checklist state and service history in IndexedDB with no sign-in.
- Export/import a JSON backup.
- Install and use offline as a PWA.
- Report suspected data errors through a GitHub Issue form.

## Safety/data status

The public data layer intentionally contains **no numerical torque values** yet. Safety-critical specifications are blocked until exact model/year/joint conditions are double-verified. The source register is in `data/sources.json`; presentation code never embeds maintenance facts.

The year/family selector covers M8 families through 2026. It does not claim that every engine or equipment option applies to every named model. Users select the equipment actually fitted, then verify the official documentation for that motorcycle and market.

## Run locally

```bash
npm test
npm run serve
# open http://localhost:4173
```

## GitHub Pages

1. Create a public repository and push this directory to its default branch.
2. In **Settings → Pages**, select **Deploy from a branch**, default branch, `/ (root)`.
3. The report button derives the repository Issues URL automatically when running on `*.github.io/<repo>/`.

No build step is required.

## Structure

- `data/` — model coverage, schedules, procedures, verified specifications and source provenance.
- `js/` — rendering and IndexedDB storage.
- `css/` — original black/orange industrial design inspired by the supplied prototype, without the official logo.
- `.github/` — validation workflow and data-correction issue form.

## License

Code is MIT licensed. Harley-Davidson and related model names are trademarks of their respective owners. Source facts remain subject to their source terms; do not copy original manual expression or artwork.
