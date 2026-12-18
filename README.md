# JobPilot (flat version, no folders)
1. Upload every file in this zip to the top level of your GitHub repo (no folders needed).
2. Add the workflow: Add file > Create new file, name it .github/workflows/fetch-jobs.yml, paste the contents of fetch-jobs.yml from this zip, commit.
3. Settings > Pages > Deploy from a branch > main > / (root).
4. Settings > Secrets > Actions: RAPIDAPI_KEY, NTFY_TOPIC, APP_URL.
5. Actions > Fetch jobs daily > Run workflow.
