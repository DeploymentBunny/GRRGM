# GRRGM

**Great Rides Require Great Maintenance**

*Maintenance Made Simple for Harley-Davidson Milwaukee-Eight Motorcycles*

Repository: `https://github.com/DeploymentBunny/GRRGM`  
Planned GitHub Pages URL: `https://deploymentbunny.github.io/GRRGM/`

A free, independent, local-first Progressive Web App for owners of Harley-Davidson motorcycles equipped with Milwaukee-Eight engines, model years 2017–2026.

> **Not affiliated with or endorsed by Harley-Davidson Motor Company.** This is a planning and educational reference, not a replacement for the official manual or a qualified technician.

## What works

- Select model year, family, M8 variant and installed equipment without the app guessing from a model name.
- Enter the odometer in miles or kilometers and view the previous and next schedule milestones in miles.
- View the 1,000-mile break-in service, 5,000-mile recurring schedule through 50,000 miles and longer time/distance items.
- Use the 2017 Touring, Police Touring, Trike, CVO Ultra and CVO Street Glide schedule from the supplied 2017 maintenance tables. Select the specific CVO model in the profile.
- Use the 2018 Softail, Touring, Police Touring, Trike and CVO Touring schedules from the supplied 2018 maintenance tables. The same schedule is used for 2019 based on user-provided information. Select Ultra, Street Glide or Road Glide for a CVO Touring profile.
- Use the 2023 Softail, Touring, Police Touring, Trike and CVO Touring schedules from the supplied 2023 maintenance charts. Select the exact 2023 CVO model; CVO Trike, Pan America and Sportster RH schedules are not included.
- Use the 2024 Softail, Touring, Police Touring, Trike and CVO Touring schedules from the supplied 2024 maintenance charts. Select FL or FX for Softail and the exact CVO model; CVO Trike, Pan America and Sportster RH schedules are not included.
- Use the 2025 Softail, Touring, Police Touring, Trike and CVO Touring schedules from the supplied 2025 maintenance charts. Select FL or FX for Softail and the exact CVO model; CVO Trike, Pan America and Sportster RH schedules are not included.
- Read original high-level procedure summaries with risk level and explicit manual gates.
- Save one motorcycle profile, checklist state and service history in IndexedDB with no sign-in.
- Export/import a JSON backup.
- Install and use offline as a PWA.
- Report suspected data errors through a GitHub Issue form.

## Safety/data status

The public data layer intentionally contains **no numerical torque values** yet. Safety-critical specifications are blocked until exact model/year/joint conditions are double-verified. The source register is in `data/sources.json`; presentation code never embeds maintenance facts.

The year/family selector covers M8 families through 2026. It does not claim that every engine or equipment option applies to every named model. Users select the equipment actually fitted, then verify the official documentation for that motorcycle and market.

The 2017 document applies only to 2017. The 2018 document is also used for 2019 based on user-provided information, not a supplied 2019 document; verify it against the correct model-year schedule. The 2023, 2024 and 2025 charts are model-specific through 50,000 miles; the app's post-50,000-mile cycle and years other than 2017–2019 and 2023–2025 must be verified against the correct model-year schedule. The supplied 2017, 2018, 2023, 2024 and 2025 documents also cover non-M8 families, which are outside this app's current coverage. These documents do not provide fluid quantities or numerical fastener torques; consult the exact service manual, including Shop Practices for torque instructions. CVO profiles for supported years must select the correct model, and 2024 and 2025 Softail profiles must select FL or FX, before their verified checklist is shown.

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
