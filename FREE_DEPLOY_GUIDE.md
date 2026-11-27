# Publish Gemi AI for Free on All 3 Platforms (`ai.studio`, `Cloudflare Pages`, & `Netlify`)

This repository is pre-configured to deploy and run simultaneously across all three platforms with **$0 billing**:

1. **Cloudflare Pages** (`https://gemiai.pages.dev`) — Uses `wrangler.toml` + `functions/api/[[path]].ts`
2. **Google AI Studio** (`https://*.ai.studio`) — Uses `server.ts` (`npm run build` + `npm start`)
3. **Netlify Free Starter Tier** (`https://*.netlify.app`) — Uses `netlify.toml` + `netlify/functions/api.ts`

---

## 1. Cloudflare Pages (`gemiai.pages.dev`)

On the **Cloudflare Workers & Pages → Configure deployments** screen shown in your screenshot:

1. **Project name:** `gemiai`
2. **Production branch:** `main`
3. **Framework preset:** `Vite` (or `None`)
4. **Build command:** `npm run build`
5. **Build output directory:** `dist`
6. **Environment variables (advanced):** *(Optional — works out of the box even before adding keys, or add for direct edge execution)*
   - `GEMINI_API_KEY` = *(your free Gemini API key)*
   - `NODE_VERSION` = `20`
   - *(Optional)* `GROQ_API_KEY` = *(your Groq API key)*
7. Tap **Save and Deploy**.

*(Note: Make sure you push/sync the latest code from AI Studio to your GitHub repository so Cloudflare builds the latest commit with `wrangler.toml` and `functions/api/[[path]].ts`.)*

---

## 2. Google AI Studio Free `.ai.studio` URL (Using Your Small Google Account)

1. Open the shared link (`https://ais-pre-pz6ep4h7uze56jw2ps4x66-264013010481.asia-southeast1.run.app`) or import your GitHub repo while signed in to `aistudio.google.com` with your **small Google account** (the one with active Starter Tier eligibility).
2. Save/copy the app in your small account's workspace and tap **Publish**.
3. In **Step 2: Domain and URL**, choose your **Free `.ai.studio` URL** (e.g., `gemiai-1.ai.studio`) and tap **Continue with free URL**.

---

## 3. Netlify Free Starter Tier (`*.netlify.app`)

1. Sign in to [app.netlify.com](https://app.netlify.com/) (free account, no credit card required).
2. Click **Add new site → Import an existing project → GitHub** and select your repository.
3. Netlify automatically detects `netlify.toml` (`npm run build`, `dist`, and `netlify/functions`).
4. Under **Environment variables**, add `GEMINI_API_KEY` (and optional `GROQ_API_KEY`), then click **Deploy site**.
