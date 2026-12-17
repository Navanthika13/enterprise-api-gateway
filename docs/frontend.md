# Dashboard

The React/TypeScript/Vite dashboard runs independently from the API:

```powershell
npm run dev --workspace frontend
```

Set `VITE_API_URL` in the frontend environment to the backend origin when it is not `http://localhost:4000`. The dashboard login obtains a JWT from `/api/v1/auth/login`, stores it in the current browser session, and sends it through an Axios request interceptor. Dashboard routes require a session token; the backend continues to enforce admin permissions on monitoring/cache APIs.

Overview and monitoring pages load gateway health, Redis state, metrics, and recent request events from real backend endpoints. API access failures (including non-admin authorization failures) appear as errors rather than placeholder values.
