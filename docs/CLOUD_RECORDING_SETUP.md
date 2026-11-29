# ICF Gambia cloud recording setup

The Worship Studio uses LiveKit Web Egress to capture the public programme page and save an MP4 to a private Backblaze B2 bucket. The recording runs in LiveKit's cloud egress worker, not in the operator's laptop browser.

## Backblaze B2

1. Enable B2 Cloud Storage and create a **private** bucket dedicated to ICF service recordings.
2. Create a bucket-restricted application key. It must allow object uploads and downloads (at minimum, the S3-compatible equivalent of `writeFiles` and `readFiles`). If the S3 client needs bucket discovery, include `listAllBucketNames` as Backblaze documents.
3. Copy the application key ID and application key when Backblaze displays them. Do not use the master key.
4. Note the bucket's region and S3 endpoint. The endpoint format is `https://s3.<region>.backblazeb2.com`.

## Render environment variables

Add these to the existing ICF web service environment in Render. Do not put these secrets in GitHub or browser JavaScript.

| Variable | Value |
| --- | --- |
| `B2_KEY_ID` | Backblaze application key ID |
| `B2_APPLICATION_KEY` | Backblaze application key secret |
| `B2_BUCKET_NAME` | Private ICF recordings bucket name |
| `B2_REGION` | Bucket region, e.g. the region shown in Backblaze |
| `B2_ENDPOINT` | Exact S3 endpoint for that region |
| `ICF_PUBLIC_URL` | Optional; defaults to `https://icf-website.onrender.com` |

After saving the variables, restart/redeploy the Render service so the process receives them.

## LiveKit requirements

- The existing `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` must remain configured.
- The LiveKit project must have Egress enabled and permitted for the account/plan.
- Egress needs outbound access to the ICF public site and the Backblaze S3 endpoint.
- The cloud recorder captures `/live.html?slug=<active-public-slug>`, so it records the public programme composition, not the private operator preview.
- Output is MP4 at the H.264 720p/30 preset for a more stable recording pipeline. It is stored privately; downloads are streamed through an authenticated admin endpoint.

## Operator workflow

1. Publish a **public** service.
2. Start Cloud Recording, or enable automatic cloud recording in the service setup before going live.
3. Confirm the Worship Studio reports that cloud recording is active.
4. Stop and save the cloud recording before ending the service. End Service also attempts to stop it first.
5. Open the Cloud Recording Archive in Worship Studio to download completed MP4 files.

If the cloud credentials or LiveKit Egress are not configured, the API rejects the start request with an explicit error. The local browser recorder is not a substitute for a verified cloud recording.
