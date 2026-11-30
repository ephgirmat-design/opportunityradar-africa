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
Google Sheets and Google AI Studio are not connected yet. The site currently provides a source directory and an honest empty state; it does not claim to have verified live listings. AI output must enter a verification queue, never publish directly. Do not activate billed APIs. No paid service is required for the website.

## Master database
Agreed tabs: Funding Opportunities; Job Opportunities; Funding and Job Sources; Verification Queue; Publication Log; Automation Log.
