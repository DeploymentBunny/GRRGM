# GRRGM

**Great Rides Require Great Maintenance**

*Maintenance Made Simple for Harley-Davidson Motorcycles*

Repository: `https://github.com/DeploymentBunny/GRRGM`  
Planned GitHub Pages URL: `https://deploymentbunny.github.io/GRRGM/`

A free, independent, local-first Progressive Web App for Harley-Davidson maintenance. Profile years are selectable from 1998; verified schedule coverage remains limited to the specific years and models below.

> **Not affiliated with or endorsed by Harley-Davidson Motor Company.** This is a planning and educational reference, not a replacement for the official manual or a qualified technician.

## What works

- Select the model year followed by a verified Twin Cam or Milwaukee-Eight model. Unverified model-name candidates and other engine families are hidden. If your model is missing, enter its name manually; no service schedule appears until the exact model and year are verified. Reviewed US-market entries currently cover 2017 Touring, CVO, Police and Trike; selected 2018 Softail, Touring, Police, CVO and Trike models; selected 2020 and 2022 Softail and Touring models; and selected 2023–2025 Softail, Touring and Trike models. Some equipment details remain unknown and are marked accordingly.
- If your model is not listed, save its name and odometer without displaying a guessed schedule. Existing profiles and imported backups without a matching verified model need a new model selection; their history is retained.
- Enter the odometer in miles or kilometers and view the previous and next schedule milestones in miles.
- View the 1,000-mile break-in service, 5,000-mile recurring schedule through 50,000 miles and longer time/distance items.
- Source charts for additional years and families are stored in the app, but are not shown for a motorcycle until its exact model mapping has been reviewed.
- Read original high-level procedure summaries with risk level and explicit manual gates.
- Save multiple motorcycles in a local garage, each with an optional name and photo, its own checklist and service history. A fixed-size image area shows a motorcycle silhouette when no photo is saved; photos remain on the device.
- Delete the selected motorcycle after confirmation; its photo, checklist and service history are deleted as well. Export a backup first if you may need them later.
- Export/import a JSON backup of the entire garage, including photos. Existing single-motorcycle data and backups remain supported.
- Install and use offline as a PWA.
- Report suspected data errors through a GitHub Issue form.

## Safety/data status

The public data layer intentionally contains **no numerical torque values** yet. Safety-critical specifications are blocked until exact model/year/joint conditions are double-verified. The source register is in `data/sources.json`; presentation code never embeds maintenance facts.

The year selector begins at 1998 to allow older profiles; it does not assert that every selected model and engine existed in that year. Unlisted or unverified profiles do not display a baseline, service milestones, procedures or specifications. The reviewed models use US-market factory defaults from the sources. Check equipment actually fitted, aftermarket changes, and official documentation for the motorcycle and market. Wheel-spoke checks remain visible unless the user confirms that spoked wheels are not fitted.

The offline model-name list is a snapshot from [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/), sourced from manufacturer submissions. Names can include duplicates, other engine families, unavailable market variants, or incorrect year associations; they do not establish a model code, equipment, or service coverage. Refresh the snapshot with `node scripts/import-nhtsa-models.mjs`; the script stops without writing if any year's response is missing or invalid.

The 2017 document applies only to 2017. Its Dyna chart is imported but no individual Twin Cam model has yet been reviewed and made selectable. Other imported charts similarly require reviewed model mappings before use. The 2018 chart is not used for 2019 without a verified 2019 source. The 2020 Touring and Softail charts were transcribed from a provided Harley-Davidson PDF; no public link to that exact document has been verified. The 2022 Softail and Touring checklists cover intervals through 50,000 miles; later intervals remain unavailable until verified. The documents do not provide fluid quantities or numerical fastener torques; consult the exact service manual, including Shop Practices for torque instructions.

The schedule uses miles as its reference. Kilometer readings are converted using 1 mile = 1.609344 kilometers; previous and next milestones indicate scheduled intervals, not proof of completed service. Existing profiles, checklists and backups retain their kilometer-based readings.

## Run locally

On Windows, start the local server from PowerShell:

```powershell
.\scripts\serve.ps1
```

The app opens automatically at `http://localhost:4173`. Press Ctrl+C in PowerShell to stop the server. No Python, Node.js or .NET SDK installation is required to serve the app.

To run the data and JavaScript checks, install Node.js and run `npm test`.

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
