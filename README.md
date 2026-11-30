# OpportunityRadar Africa

Free public funding and development-sector opportunities across Africa, prioritising Ethiopia. Non-commercial: no advertisements, paywalls or paid dependencies.

## Run checks and build
Requires Node.js 22 or later. No package installation required.

`node --test`
`node scripts/build.mjs`

The public site is built into dist. GitHub Actions validates all changes before deploying to GitHub Pages.

## Publication rules
Only records with status Published and verification_status Verified, an HTTPS original URL, verification date and valid type reach the public dataset. Expired records are removed at build time and hidden in the browser. Drafts and verification notes must remain in the private master spreadsheet, never committed to this public repository. Do not put API keys, contact details or credentials in the repository.

## Integration status
The master database remains private. Three initial listings were checked against original providers on 30 November 2026. Updates are currently published through reviewed repository commits; automatic Sheets synchronisation and AI collection are not activated. AI output must enter a verification queue, never publish directly. Do not activate billed APIs. No paid service is required for the website.

## Master database
Agreed tabs: Funding Opportunities; Job Opportunities; Funding and Job Sources; Verification Queue; Publication Log; Automation Log.

## Private database publishing
The repository includes integrations/google-sheets.gs, a bound Apps Script publisher. It is prepared but not installed or authorised. It reads only the two opportunity tabs, exports an explicit public field whitelist (never review_notes), rejects invalid reviewed rows and duplicate IDs, and commits the public snapshot with a SHA guard. Add it as a bound script and store a fine-grained GitHub token scoped to this repository with Contents read/write in Script Properties. This installation and new credential require the owner's participation. Publication triggers the existing validated Pages workflow. No automatic trigger has been installed.

AI Studio extraction instructions are in integrations/ai-studio-extraction-prompt.txt. Runtime AI is not needed for public access, and no AI API key or billing has been activated. ReliefWeb automated ingestion additionally needs an approved appname: https://apidoc.reliefweb.int/ .
