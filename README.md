# Gonet AI Studio

Generate vivid images and cinematic videos from natural language prompts with the Gonet AI agent. The app routes requests to leading diffusion and generative video models via Stability AI and Replicate APIs.

## Prerequisites

- Node.js 18+
- npm 9+ (or pnpm/yarn)
- API credentials:
  - `STABILITY_API_KEY` for text-to-image
  - `REPLICATE_API_TOKEN` and `REPLICATE_TEXT_TO_VIDEO_MODEL_VERSION` for text-to-video

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local`:
   ```bash
   STABILITY_API_KEY=sk_your_stability_key
   REPLICATE_API_TOKEN=r8_your_replicate_key
   REPLICATE_TEXT_TO_VIDEO_MODEL_VERSION=<replicate-model-version>
   ```

   Obtain the model version hash from the Replicate model detail page you plan to use for text-to-video (for example, a Flux or Zeroscope variant).

3. Run the dev server:
   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` – start Next.js dev server.
- `npm run build` – create an optimized production build.
- `npm run start` – run the production build.
- `npm run lint` – lint the codebase.
- `npm run typecheck` – validate TypeScript types.

## Deployment

Deploy directly to Vercel:
```bash
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-8fe9471b
```

Ensure the environment variables are configured in the Vercel project before deploying.

## License

MIT © 2024
