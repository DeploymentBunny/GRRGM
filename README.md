# GRRGM

**Great Rides Require Great Maintenance**

*Maintenance Made Simple for Harley-Davidson Motorcycles*

Repository: `https://github.com/DeploymentBunny/GRRGM`  
Planned GitHub Pages URL: `https://deploymentbunny.github.io/GRRGM/`

A free, independent, local-first Progressive Web App for Harley-Davidson maintenance. Profile years are selectable from 1998; verified schedule coverage remains limited to the specific years and models below.

> **Not affiliated with or endorsed by Harley-Davidson Motor Company.** This is a planning and educational reference, not a replacement for the official manual or a qualified technician.

## What works

- Select the model year followed by a verified Twin Cam or Milwaukee-Eight model, or one of the manually reviewed legacy exceptions: 2001 Sportster 1200 Custom (XL1200C) and 2012 Ultra Classic CVO (FLHTCUSE7). Other unverified engine families and model-name candidates are hidden. If your model is missing, enter its name manually; no service schedule appears until the exact model and year are verified. Reviewed entries also cover 2017 Touring, CVO, Police and Trike; selected 2018 Softail, Touring, Police, CVO and Trike models; 2019 Touring outside Japan; 2020 Touring and selected Softail models; all 12 Touring models listed in the supplied 2022 owner's manual and selected 2022 Softail models; selected 2023–2025 Softail, Touring and Trike models; and the four 2026 Touring models in the supplied owner's manual: FLHXL, FLHX, FLTRXL and FLTRX. Some equipment details remain unknown and are marked accordingly.
- If your model is not listed, save its name and odometer without displaying a guessed schedule. Existing profiles and imported backups without a matching verified model need a new model selection; their history is retained.
- Enter the odometer in miles or kilometers and view service intervals in miles with approximate kilometers.
- Keep each scheduled checklist active from 100 mi (about 161 km) before through 100 mi after its milestone, and show the full window in both units. This app buffer does not alter the official service schedule.
- If an interval's window has passed before the next begins, choose to work from the previous interval's checklist or do the next scheduled service early. Recording the service advances the checklist from the interval selected.
- View verified maintenance intervals through 50,000 miles, including the 2,500-mile cadence in the 2001 Sportster owner's manual and the 2012 FLHTCUSE7's first service at 1,000 mi followed by 5,000-mi intervals. The 2001 schedule stops at 50,000 mi; the 2012 manual explicitly repeats its schedule from 5,000 mi after the final listed interval.
- Source charts for additional years and families are stored in the app, but are not shown for a motorcycle until its exact model mapping has been reviewed.
- Find matching procedure steps, tools, warnings, verified specifications and schedule references in the checklist. Model-specific information starts collapsed; expand it when needed. There is no separate Procedures view.
- Service intervals show milestones and let you preview the names of all checklist actions for a selected service. The preview has no checkboxes, details or links, and does not change the active checklist. Only matching recorded services are marked completed; mileage, checked items, or legacy history entries without an interval do not prove completion. Repeating schedules also show recorded and current intervals beyond their listed milestones.
- The 2001 XL1200C checklist includes owner-manual oil, primary chaincase, transmission, tire-pressure and spark-plug specifications. The 2012 FLHTCUSE7 checklist includes its manual's engine-oil, primary and transmission capacities, tire sizes and pressures, and spark-plug specifications. Selected Touring models include owner-manual fluid, oil plug torque, tire pressure and brake-pad information; the 2025 FLHX, FLHXU and FLTRX and the four listed 2026 Touring models include owner-manual tire pressures. The 2026 Touring models also include owner-manual capacities and spark-plug specifications. Missing details remain marked unverified.
- For 2017–2019 M8 schedules, annual items are also listed separately from distance milestones; time and distance intervals are recurring, not service-completion reminders.
- The 2017 Touring recall task links directly to Harley-Davidson's official recall information rather than showing a model-specific information panel.
- Model-specific service information is shown only when verified values are available. Every supported 2017–2026 schedule for ECM-equipped motorcycles asks a Harley-Davidson dealer to check for applicable ECM software updates.
- Save multiple motorcycles in a local garage, each with an optional name and photo, its own checklist and service history. A fixed-size image area shows a motorcycle silhouette when no photo is saved; photos remain on the device.
- Delete the selected motorcycle after confirmation; its photo, checklist and service history are deleted as well. Deleting the last motorcycle leaves an empty garage where you can add another, including after reloading the app. Export a backup first if you may need deleted data later.
- Export/import a JSON backup of the entire garage, including photos. Existing single-motorcycle data and backups remain supported.
- Install and use offline as a PWA.
- Report suspected data errors through a GitHub Issue form.

## Safety/data status

Published torque values are limited to the documented oil drain and transmission filler plug values for the twelve 2017, fifteen 2018, thirteen 2019, ten 2020 and eleven 2021 Touring models, plus model-scoped spark-plug torque from the 2001 XL1200C, 2012 FLHTCUSE7 and 2026 Touring owner manuals. Other torque values remain blocked. Always check the exact model, fastener and installation procedure in the official manual; the source register is in `data/sources.json`.

2001 XL1200C and 2012 FLHTCUSE7 owner-manual details, 2017–2021 M8 technical details, 2025 FLHX/FLHXU/FLTRX tire pressures, and the four listed 2026 Touring models' owner-manual specifications are maintained in year-specific `data/specifications-*.json` files. Each published entry must name the topic and field, exact applicable model codes, value with units and relevant conditions, and a reviewed primary source and page or section. The shared source metadata is in `data/sources.json`. User-supplied manuals are not distributed with the app; their document numbers and filenames are recorded in the source register. Add or correct entries in these version-controlled files, review the source and applicability, run `npm test`, and update the service-worker cache version before publishing. Until approved for publication, omit the entry; the app displays the field as not verified. Torque entries are limited to approved oil-plug and spark-plug topics, with the corresponding year's manual and installation conditions. Changes are distributed with the app, while garage data stays in the browser; there is no in-app editor for shared specifications.

The year selector begins at 1998 to allow older profiles; it does not assert that every selected model and engine existed in that year. Unlisted or unverified profiles do not display a baseline, service milestones, procedures or specifications. The reviewed models use source-documented factory defaults; check equipment actually fitted, aftermarket changes, and official documentation for the motorcycle and market. Wheel-spoke checks remain visible unless the user confirms that spoked wheels are not fitted. Legacy support is limited to the exact 2001 XL1200C and 2012 FLHTCUSE7 documented in their supplied owner's manuals; this does not enable other models or years from those engine families.

The offline model-name list is a snapshot from [NHTSA vPIC](https://vpic.nhtsa.dot.gov/api/), sourced from manufacturer submissions. Names can include duplicates, other engine families, unavailable market variants, or incorrect year associations; they do not establish a model code, equipment, or service coverage. Refresh the snapshot with `node scripts/import-nhtsa-models.mjs`; the script stops without writing if any year's response is missing or invalid.

The 2017 document applies only to 2017. Its Dyna chart is imported but no individual Twin Cam model has yet been reviewed and made selectable. Other imported charts similarly require reviewed model mappings before use. The 2018 chart is not used for 2019. The 2019 Touring schedule is based on the supplied owner's manual, table 43; its empty JPN applicability box indicates exclusion, consistent with model-specific checked and unchecked boxes elsewhere in the manual. Confirm local requirements and fitted equipment. Engine displacement and equipment for the 2019 presets remain unverified; the Shrine variant's tire pressures are omitted because it is not separately listed in the tire table. The 2020 Touring schedule and model-specific details use the supplied Touring owner's manual, including table 45; the 2020 Softail chart remains sourced to a separate provided PDF with no public link verified. The 2020 Shrine model's engine and equipment details remain unknown, and its tire pressures are omitted because it is not listed in the tire table. The 2021 Touring schedule and model details are sourced to the supplied owner's manual, Table 49; engine and equipment mappings remain unverified, and Shrine tire pressures are omitted because the Shrine is not listed in the tire table. The separate 2021 FLHXS checklist PDF supplied for review contained only an index and blank page, so it was not used as a schedule source. The 2022 Touring model list is from the supplied owner's manual; engine and equipment details for the newly added Road Glide Special, Road Glide ST and Shrine variants remain unknown. The 2023 Touring list and service schedule are verified against the supplied owner's manual (94001074EN), Table 52; engine and equipment details for the Shrine, Anniversary and Highway King variants remain unknown. The 2022 Softail and Touring checklists cover intervals through 50,000 miles; later intervals remain unavailable until verified. Consult the exact service manual, including Shop Practices for torque instructions.

The schedule uses miles as its reference. Displayed kilometer equivalents are rounded to the nearest kilometer; calculations use 1 mile = 1.609344 kilometers without that display rounding. Previous and next milestones indicate scheduled intervals, not proof of completed service. Existing profiles, checklists and backups retain their kilometer-based readings.

The 2022 Touring models use model-scoped quantities, oil plug torques, transmission filler torque and brake pad limits from the supplied owner's manual. Cold tire pressures are recorded only for the models named in its tire table; the Shrine model's tire pressures remain unverified.

The 2024 Touring models FLHTK, FLTRK and FLHRXS and the 2024 maintenance schedule have been cross-referenced to the supplied owner's manual (94001151), including Table 45. The 2024 Street Glide (FLHX) and Road Glide (FLTRX) are cross-referenced to owner's manual 94000986, including its Table 48 maintenance schedule. Verified engine, cooling, drain-plug torque and cold tire-pressure details for FLHX and FLTRX are recorded; clutch and wheel details remain unverified.

The 2025 Street Glide Ultra (FLHXU), Road Glide (FLTRX) and Street Glide (FLHX) are cross-referenced to the supplied owner's manual (94001311EN). The model records include the manual's 1,923 cc Center-Cooled Milwaukee-Eight 117, six-speed transmission, VIN model code, running weight and GVWR; cold tire pressures are model-scoped in `data/specifications-2025.json`. Clutch and wheel details remain unverified.

The 2026 Street Glide Limited (FLHXL), Street Glide (FLHX), Road Glide Limited (FLTRXL) and Road Glide (FLTRX) are cross-referenced to the supplied owner's manual (94001383EN). The 2026 Touring schedule covers those four models through 50,000 miles; the model records include VIN model codes, 1,923 cc Milwaukee-Eight 117/117 VVT engines, six-speed transmission, weights, dimensions and weight ratings. Official Harley-Davidson model pages verify 117 VVT engines and cast-aluminum wheels for the Limited models, and 117 engines and cast-aluminum wheels for the standard models. Cold tire pressures, capacities, spark-plug gap and the manual's spark-plug torque are model-scoped in `data/specifications-2026.json`; spoke checks are omitted for these verified cast wheels.

The 2001 Sportster 1200 Custom (XL1200C) data is extracted from the supplied XLH Models Owner's Manual (99467-01, `lib002.pdf`). Its schedule lists the manual's verified service intervals through 50,000 miles. The checklist includes a source-cited overview of engine, fuel capacity, weights, dimensions, engine-oil capacity and temperature-dependent grades, primary/transmission capacities, tire pressures, and spark-plug type, gap and torque. Available verified specifications also expand under the matching maintenance task (for example, oil grade and capacity under oil replacement). The manual identifies this model as carbureted, so its checklist includes ignition-timing checks rather than an ECM calibration task. No tire size, equipment, or post-50,000-mile interval is inferred where the source has not been verified.

The 2012 Ultra Classic CVO (FLHTCUSE7) checklist follows the supplied international owner's manual (99738-12I), Table 45 (printed pp. 244–246), including annual, two-year, tire-change and distance-based operations. It includes a separate recall link as an app addition, not a row from that table. The schedule repeats from the 5,000-mi service after the final listed interval.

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
