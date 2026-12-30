# Quizbolt on Railway

Use a dedicated Free/Trial project, one Node 24 process, and one 500 MB persistent volume at /data. Completed quizzes are JSON files under /data/reports. The server creates that directory on startup and checks its permissions. There is no separate database or migration. On Railway, startup requires RAILWAY_VOLUME_MOUNT_PATH=/data, supplied by the mounted volume.

## Prepare locally

Extract the release in an empty directory. Run `npm ci --include=dev` and `npm run build`. Railpack runs the same Node build and starts `node dist/server.js`. The build copies an explicit list of runtime files. The CLI evaluates .railway/railway.ts locally. The source upload excludes .env files, configuration credentials, reports, test data, node_modules, dist, and the local IaC file. Keep secrets in Railway Variables. Keep the OpenAI key unset unless a paid API test is separately approved.

## First publication — approval required

1. After approval, run `railway login` locally. Complete the browser sign-in privately. Select a dedicated Free/Trial project with `railway link`, or create an empty project using `railway init`. Confirm the account tier and available credit before creating resources.
2. From this directory run `railway config plan`. Review one quizbolt service, one replica, /healthz, and one volume mounted at /data. After confirming the plan, use `railway config apply`. Stop if the plan proposes billing or destructive changes.
3. After public exposure is approved, generate the Railway HTTPS domain for the quizbolt service. In Railway Variables, enter FRONTEND_ORIGIN as that exact HTTPS origin and privately set TEACHER_PASSWORD to a unique password of at least 16 characters. Keep the AI key absent. Railway supplies PORT and terminates TLS. The browser selects WSS for the HTTPS origin.
4. From the extracted release root, run `railway up . --path-as-root --service quizbolt`. Use the deployment logs and request /healthz. Confirm the results directory is on the attached volume before starting a class.

## Redeploy and roll back

Finish active quizzes first. Redeploying a volume-backed service interrupts live rooms. Obtain restart approval before redeploying. Build the new release locally, confirm the target service and volume, then repeat the upload command. Check /healthz, sign in again, and open a completed report.

For rollback, obtain approval, open the service’s Deployments list, choose a known-good deployment, and select Rollback if available. Otherwise upload the retained known-good local release to the same service. Keep the same volume and verify stored reports after startup. Code rollback does not restore earlier file contents. Any data restoration requires its own backup and approval.

## Live acceptance

Test teacher access and student isolation, manual edits, join code and QR scanning, reconnect with a locked answer, pause/resume, early end, scores, and CSV export. After separate approval, restart between quizzes to verify saved reports. A separately approved single AI request checks provider connectivity. The 300-student load test uses one manually created room and synthetic nicknames.

[Railway CLI uploads](https://docs.railway.com/cli/up) · [Infrastructure configuration](https://docs.railway.com/infrastructure-as-code) · [Volumes](https://docs.railway.com/volumes/reference) · [Rollback](https://docs.railway.com/deployments/deployment-actions)

