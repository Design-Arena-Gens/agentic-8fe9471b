"use client";

import { useCallback, useMemo, useState } from "react";
import clsx from "clsx";

type GenerationMode = "image" | "video";

type GenerationRecord = {
  id: string;
  prompt: string;
  mode: GenerationMode;
  createdAt: number;
  status: "loading" | "success" | "error";
  payload?: {
    mimeType?: string;
    base64?: string;
    url?: string;
  };
  error?: string;
};

const aspectRatios = [
  { label: "Square 1:1", value: "1:1" },
  { label: "Portrait 3:4", value: "3:4" },
  { label: "Portrait 9:16", value: "9:16" },
  { label: "Landscape 16:9", value: "16:9" },
  { label: "Cinematic 21:9", value: "21:9" }
];

export default function Page() {
  const [prompt, setPrompt] = useState("");
  const [negativePrompt, setNegativePrompt] = useState("");
  const [mode, setMode] = useState<GenerationMode>("image");
  const [aspectRatio, setAspectRatio] = useState("16:9");
  const [guidanceScale, setGuidanceScale] = useState(7);
  const [history, setHistory] = useState<GenerationRecord[]>([]);

  const isImageMode = mode === "image";

  const currentGeneration = useMemo(
    () => history.find((item) => item.status === "loading"),
    [history]
  );

  const handleSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const trimmedPrompt = prompt.trim();
      if (!trimmedPrompt) {
        return;
      }

      const newEntry: GenerationRecord = {
        id: crypto.randomUUID(),
        prompt: trimmedPrompt,
        mode,
        createdAt: Date.now(),
        status: "loading"
      };

      setHistory((prev) => [newEntry, ...prev]);
      setPrompt("");

      try {
        const response = await fetch("/api/generate", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            prompt: trimmedPrompt,
            negativePrompt: negativePrompt.trim() || undefined,
            mode,
            aspectRatio,
            guidanceScale
          })
        });

        if (!response.ok) {
          const errorPayload = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            errorPayload?.error ||
              `Generation failed with status ${response.status} (${response.statusText}).`
          );
        }

        const data = (await response.json()) as {
          type: GenerationMode;
          mimeType?: string;
          base64?: string;
          url?: string;
        };

        setHistory((prev) =>
          prev.map((item) =>
            item.id === newEntry.id
              ? {
                  ...item,
                  status: "success",
                  payload: {
                    mimeType: data.mimeType,
                    base64: data.base64,
                    url: data.url
                  }
                }
              : item
          )
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "The Gonet AI agent encountered an unknown issue.";
        setHistory((prev) =>
          prev.map((item) =>
            item.id === newEntry.id
              ? {
                  ...item,
                  status: "error",
                  error: message
                }
              : item
          )
        );
      }
    },
    [prompt, negativePrompt, mode, aspectRatio, guidanceScale]
  );

  const buildImageSrc = (record: GenerationRecord) => {
    if (!record.payload?.base64 || !record.payload.mimeType) {
      return "";
    }
    return `data:${record.payload.mimeType};base64,${record.payload.base64}`;
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-10 px-6 pb-24 pt-16">
      <header className="flex flex-col gap-3 text-center sm:text-left">
        <span className="text-sm uppercase tracking-[0.35em] text-indigo-300">
          Powered by Gonet AI
        </span>
        <h1 className="text-4xl font-semibold sm:text-5xl">
          Imagine with <span className="text-indigo-400">Gonet AI</span>
        </h1>
        <p className="max-w-2xl text-balance text-base text-slate-300 sm:text-lg">
          Describe your vision and let the agent craft cinematic videos or photorealistic images
          instantly. Switch modes, refine with negative prompts, and iterate fast.
        </p>
      </header>

      <section className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
        <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-2">
            <label htmlFor="prompt" className="text-sm text-indigo-200">
              Prompt
            </label>
            <textarea
              id="prompt"
              name="prompt"
              rows={4}
              required
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="A neon-lit cyberpunk cityscape reflecting on rain-soaked streets, volumetric lighting and vivid colors"
              className="w-full resize-none rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/20"
            />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="flex flex-col gap-2">
              <span className="text-sm text-indigo-200">Mode</span>
              <div className="grid grid-cols-2 gap-3">
                {(["image", "video"] as GenerationMode[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setMode(value)}
                    className={clsx(
                      "rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                      mode === value
                        ? "border-indigo-400 bg-indigo-500/20 text-indigo-100 shadow-[0_0_35px_-10px_rgba(129,140,248,0.8)]"
                        : "border-white/10 bg-slate-900/70 text-slate-300 hover:border-indigo-300/60 hover:text-indigo-100"
                    )}
                  >
                    {value === "image" ? "Text → Image" : "Text → Video"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-slate-400">
                Gonet AI will automatically route your request to the optimal diffusion or generative
                video model.
              </p>
            </div>

            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="negativePrompt" className="text-sm text-indigo-200">
                  Negative prompt
                </label>
                <input
                  id="negativePrompt"
                  name="negativePrompt"
                  value={negativePrompt}
                  onChange={(event) => setNegativePrompt(event.target.value)}
                  placeholder="deformed, blurry, low quality"
                  className="rounded-2xl border border-white/10 bg-slate-900/70 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/20"
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="text-sm text-indigo-200">Guidance</span>
                  <span className="text-xs text-slate-400">
                    Higher values follow the prompt more closely.
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={20}
                  step={1}
                  value={guidanceScale}
                  onChange={(event) => setGuidanceScale(Number(event.target.value))}
                  className="h-1 w-40 accent-indigo-400"
                />
                <span className="w-10 text-right text-sm text-indigo-100">{guidanceScale}</span>
              </div>

              {isImageMode && (
                <div className="flex flex-col gap-2">
                  <span className="text-sm text-indigo-200">Aspect ratio</span>
                  <div className="grid grid-cols-2 gap-2">
                    {aspectRatios.map((ratio) => (
                      <button
                        key={ratio.value}
                        type="button"
                        onClick={() => setAspectRatio(ratio.value)}
                        className={clsx(
                          "rounded-xl border px-3 py-2 text-xs font-semibold uppercase tracking-wide transition",
                          aspectRatio === ratio.value
                            ? "border-indigo-400 bg-indigo-500/20 text-indigo-100"
                            : "border-white/10 bg-slate-900/70 text-slate-300 hover:border-indigo-300/60 hover:text-indigo-100"
                        )}
                      >
                        {ratio.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="submit"
              disabled={!!currentGeneration}
              className={clsx(
                "flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 px-6 py-3 text-base font-semibold text-slate-900 transition hover:from-indigo-400 hover:via-purple-400 hover:to-cyan-300 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-400/40",
                currentGeneration && "cursor-not-allowed opacity-60"
              )}
            >
              {currentGeneration ? "Generating..." : "Generate with Gonet AI"}
            </button>
            <span className="text-xs text-slate-500">
              Gonet AI orchestrates multiple foundation models. Provide API credentials via environment
              variables before deploying.
            </span>
          </div>
        </form>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-indigo-100">Recent generations</h2>
          <span className="text-xs text-slate-400">
            {history.length ? `${history.length} result${history.length === 1 ? "" : "s"}` : "None yet"}
          </span>
        </div>

        {!history.length && (
          <div className="rounded-3xl border border-dashed border-white/10 bg-white/5 p-10 text-center text-sm text-slate-400">
            Your creations will appear here. Describe something magical to begin.
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          {history.map((record) => (
            <article
              key={record.id}
              className="flex flex-col gap-4 rounded-3xl border border-white/10 bg-slate-900/60 p-5 shadow-[0_0_45px_-20px_rgba(129,140,248,0.5)] backdrop-blur"
            >
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="rounded-full border border-white/10 px-3 py-1 text-indigo-200">
                  {record.mode === "image" ? "Image" : "Video"}
                </span>
                <span>{new Date(record.createdAt).toLocaleTimeString()}</span>
              </div>

              <p className="text-sm text-slate-200">{record.prompt}</p>

              {record.status === "loading" && (
                <div className="h-64 animate-pulse rounded-2xl border border-white/10 bg-slate-800/60" />
              )}

              {record.status === "error" && (
                <div className="rounded-2xl border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
                  {record.error}
                </div>
              )}

              {record.status === "success" && record.mode === "image" && (
                <>
                  <img
                    src={buildImageSrc(record)}
                    alt={record.prompt}
                    className="h-64 w-full rounded-2xl border border-white/10 object-cover"
                  />
                  <div className="flex gap-3">
                    <a
                      download={`gonet-ai-${record.id}.png`}
                      href={buildImageSrc(record)}
                      className="flex-1 rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-center text-sm font-medium text-indigo-100 transition hover:border-indigo-300/70 hover:bg-indigo-500/20"
                    >
                      Download PNG
                    </a>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(record.prompt)}
                      className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-indigo-100 transition hover:border-indigo-300/70 hover:bg-indigo-500/20"
                    >
                      Copy prompt
                    </button>
                  </div>
                </>
              )}

              {record.status === "success" && record.mode === "video" && record.payload?.url && (
                <>
                  <video
                    controls
                    loop
                    className="h-64 w-full rounded-2xl border border-white/10 bg-black object-cover"
                    src={record.payload.url}
                  />
                  <div className="flex gap-3">
                    <a
                      href={record.payload.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-center text-sm font-medium text-indigo-100 transition hover:border-indigo-300/70 hover:bg-indigo-500/20"
                    >
                      Open video
                    </a>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(record.prompt)}
                      className="rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-medium text-indigo-100 transition hover:border-indigo-300/70 hover:bg-indigo-500/20"
                    >
                      Copy prompt
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      </section>

      <footer className="rounded-3xl border border-white/5 bg-white/5 p-6 text-sm text-slate-400">
        <p>
          <strong className="text-indigo-200">Tip:</strong> Provide high-level cinematic language to
          unlock the best results. Configure API credentials locally via <code>.env.local</code>:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-xs text-indigo-100">
{`STABILITY_API_KEY=sk_your_stability_token
REPLICATE_API_TOKEN=r8_your_replicate_token
REPLICATE_TEXT_TO_VIDEO_MODEL_VERSION=<model-version-hash>`}
        </pre>
      </footer>
    </main>
  );
}
