# GRRGM

**Great Rides Require Great Maintenance**

*Maintenance Made Simple for Harley-Davidson Motorcycles*

Repository: `https://github.com/DeploymentBunny/GRRGM`  
Planned GitHub Pages URL: `https://deploymentbunny.github.io/GRRGM/`

A free, independent, local-first Progressive Web App for Harley-Davidson maintenance. Profile years are selectable from 1998; verified schedule coverage remains limited to the specific years and models below.

> **Not affiliated with or endorsed by Harley-Davidson Motor Company.** This is a planning and educational reference, not a replacement for the official manual or a qualified technician.

## What works

- Select the model year followed by a verified Twin Cam or Milwaukee-Eight model. Unverified model-name candidates and other engine families are hidden. If your model is missing, enter its name manually; no service schedule appears until the exact model and year are verified. Reviewed entries currently cover 2017 Touring, CVO, Police and Trike; selected 2018 Softail, Touring, Police, CVO and Trike models; 2019 Touring outside Japan; 2020 Touring and selected Softail models; all 12 Touring models listed in the supplied 2022 owner's manual and selected 2022 Softail models; and selected 2023–2025 Softail, Touring and Trike models. Some equipment details remain unknown and are marked accordingly.
- If your model is not listed, save its name and odometer without displaying a guessed schedule. Existing profiles and imported backups without a matching verified model need a new model selection; their history is retained.
- Enter the odometer in miles or kilometers and view service intervals in miles with approximate kilometers.
- View the 1,000-mile break-in service, 5,000-mile recurring schedule through 50,000 miles and longer time/distance items.
- Source charts for additional years and families are stored in the app, but are not shown for a motorcycle until its exact model mapping has been reviewed.
- Read original high-level procedure summaries with risk level and explicit manual gates.
- Open 2017–2021 M8 service actions for model-specific technical details. Selected Touring models include owner-manual fluid, oil plug torque, tire pressure and brake-pad information; the 2025 FLHX, FLHXU and FLTRX include owner-manual tire pressures. Missing details remain marked unverified. Fork and spark plug service intervals remain in the schedule without technical details.
- For 2017–2019 M8 schedules, annual items are also listed separately from distance milestones; time and distance intervals are recurring, not service-completion reminders.
- The 2017 Touring recall task links directly to Harley-Davidson's official recall information rather than showing a model-specific information panel.
- Model-specific service information is shown only when verified values are available. Every supported 2017–2025 schedule for ECM-equipped motorcycles asks a Harley-Davidson dealer to check for applicable ECM software updates.
- Save multiple motorcycles in a local garage, each with an optional name and photo, its own checklist and service history. A fixed-size image area shows a motorcycle silhouette when no photo is saved; photos remain on the device.
- Delete the selected motorcycle after confirmation; its photo, checklist and service history are deleted as well. Deleting the last motorcycle leaves an empty garage where you can add another, including after reloading the app. Export a backup first if you may need deleted data later.
- Export/import a JSON backup of the entire garage, including photos. Existing single-motorcycle data and backups remain supported.
- Install and use offline as a PWA.
- Report suspected data errors through a GitHub Issue form.

## Safety/data status

Only the documented oil drain and transmission filler plug torque values for the twelve 2017, fifteen 2018, thirteen 2019, ten 2020 and eleven 2021 Touring models are published. Other torque values remain blocked. Always check the exact model, fastener and installation procedure in the official manual; the source register is in `data/sources.json`.

2017–2021 M8 technical details and 2025 FLHX, FLHXU and FLTRX tire pressures are maintained in year-specific `data/specifications-*.json` files. Each published entry must name the topic and field, exact applicable model codes, value with units and relevant conditions, and a reviewed primary source and page or section. The shared source metadata is in `data/sources.json`. The Touring owner's manuals are user-supplied documents, not distributed with the app; their document numbers and filenames are recorded in the source register. Add or correct entries in these version-controlled files, review the source and applicability, run `npm test`, and update the service-worker cache version before publishing. Until approved for publication, omit the entry; the app displays the field as not verified. Validation permits torque entries only for the specified oil plugs with the corresponding year's manual and installation conditions. Changes are distributed with the app, while garage data stays in the browser; there is no in-app editor for shared specifications.

The year selector begins at 1998 to allow older profiles; it does not assert that every selected model and engine existed in that year. Unlisted or unverified profiles do not display a baseline, service milestones, procedures or specifications. The reviewed models use US-market factory defaults from the sources. Check equipment actually fitted, aftermarket changes, and official documentation for the motorcycle and market. Wheel-spoke checks remain visible unless the user confirms that spoked wheels are not fitted.

The offline model-name list is a snapshot from [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/), sourced from manufacturer submissions. Names can include duplicates, other engine families, unavailable market variants, or incorrect year associations; they do not establish a model code, equipment, or service coverage. Refresh the snapshot with `node scripts/import-nhtsa-models.mjs`; the script stops without writing if any year's response is missing or invalid.

The 2017 document applies only to 2017. Its Dyna chart is imported but no individual Twin Cam model has yet been reviewed and made selectable. Other imported charts similarly require reviewed model mappings before use. The 2018 chart is not used for 2019. The 2019 Touring schedule is based on the supplied owner's manual, table 43; its empty JPN applicability box indicates exclusion, consistent with model-specific checked and unchecked boxes elsewhere in the manual. Confirm local requirements and fitted equipment. Engine displacement and equipment for the 2019 presets remain unverified; the Shrine variant's tire pressures are omitted because it is not separately listed in the tire table. The 2020 Touring schedule and model-specific details use the supplied Touring owner's manual, including table 45; the 2020 Softail chart remains sourced to a separate provided PDF with no public link verified. The 2020 Shrine model's engine and equipment details remain unknown, and its tire pressures are omitted because it is not listed in the tire table. The 2021 Touring schedule and model details are sourced to the supplied owner's manual, Table 49; engine and equipment mappings remain unverified, and Shrine tire pressures are omitted because the Shrine is not listed in the tire table. The separate 2021 FLHXS checklist PDF supplied for review contained only an index and blank page, so it was not used as a schedule source. The 2022 Touring model list is from the supplied owner's manual; engine and equipment details for the newly added Road Glide Special, Road Glide ST and Shrine variants remain unknown. The 2023 Touring list and service schedule are verified against the supplied owner's manual (94001074EN), Table 52; engine and equipment details for the Shrine, Anniversary and Highway King variants remain unknown. The 2022 Softail and Touring checklists cover intervals through 50,000 miles; later intervals remain unavailable until verified. Consult the exact service manual, including Shop Practices for torque instructions.

The schedule uses miles as its reference. Displayed kilometer equivalents are rounded to the nearest kilometer; calculations use 1 mile = 1.609344 kilometers without that display rounding. Previous and next milestones indicate scheduled intervals, not proof of completed service. Existing profiles, checklists and backups retain their kilometer-based readings.

The 2022 Touring models use model-scoped quantities, oil plug torques, transmission filler torque and brake pad limits from the supplied owner's manual. Cold tire pressures are recorded only for the models named in its tire table; the Shrine model's tire pressures remain unverified.

The 2024 Touring models FLHTK, FLTRK and FLHRXS and the 2024 maintenance schedule have been cross-referenced to the supplied owner's manual (94001151), including Table 45. The 2024 Street Glide (FLHX) and Road Glide (FLTRX) are cross-referenced to owner's manual 94000986, including its Table 48 maintenance schedule. Verified engine, cooling, drain-plug torque and cold tire-pressure details for FLHX and FLTRX are recorded; clutch and wheel details remain unverified.

The 2025 Street Glide Ultra (FLHXU), Road Glide (FLTRX) and Street Glide (FLHX) are cross-referenced to the supplied owner's manual (94001311EN). The model records include the manual's 1,923 cc Center-Cooled Milwaukee-Eight 117, six-speed transmission, VIN model code, running weight and GVWR; cold tire pressures are model-scoped in `data/specifications-2025.json`. Clutch and wheel details remain unverified.

The 2023 Touring owner's manual also supplies model-scoped fluid quantities, oil plug torques and brake pad limits. Cold tire pressures are recorded only for models explicitly listed in its tire table; Shrine and Anniversary tire pressures remain unverified.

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
