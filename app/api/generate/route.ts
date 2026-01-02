import { NextRequest, NextResponse } from "next/server";

type GenerationMode = "image" | "video";

type GeneratePayload = {
  prompt: string;
  negativePrompt?: string;
  mode: GenerationMode;
  aspectRatio?: string;
  guidanceScale?: number;
  seed?: number;
};

const IMAGE_ENDPOINT =
  process.env.STABILITY_IMAGE_ENDPOINT ??
  "https://api.stability.ai/v2beta/stable-image/generate/core";

const VIDEO_POLL_INTERVAL = parseInt(
  process.env.REPLICATE_POLL_INTERVAL_MS ?? "3500",
  10
);
const VIDEO_TIMEOUT = parseInt(
  process.env.REPLICATE_TIMEOUT_MS ?? `${2 * 60 * 1000}`,
  10
);

async function handleImageGeneration({
  prompt,
  negativePrompt,
  aspectRatio,
  guidanceScale,
  seed
}: GeneratePayload) {
  const apiKey = process.env.STABILITY_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "STABILITY_API_KEY env var is not configured." },
      { status: 500 }
    );
  }

  const payload = {
    prompt,
    aspect_ratio: aspectRatio ?? "16:9",
    negative_prompt: negativePrompt ?? "",
    output_format: "png",
    cfg_scale: guidanceScale ?? 7,
    seed
  };

  const request = await fetch(IMAGE_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "image/png",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify(payload)
  });

  if (!request.ok) {
    const error = await request.text();
    return NextResponse.json(
      {
        error:
          error ||
          `Image generation failed with status ${request.status}. Check your Stability endpoint or parameters.`
      },
      { status: 502 }
    );
  }

  const arrayBuffer = await request.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  const mimeType = request.headers.get("content-type") ?? "image/png";

  return NextResponse.json({
    type: "image",
    mimeType,
    base64
  });
}

async function pollReplicatePrediction(url: string, token: string) {
  const start = Date.now();

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(
        error ||
          `Replicate polling failed with status ${response.status} (${response.statusText}).`
      );
    }

    const prediction = (await response.json()) as {
      status: string;
      output?: string[] | string;
      error?: string;
      urls?: { get?: string };
    };

    if (prediction.status === "succeeded") {
      const outputs = prediction.output;
      const firstOutput = Array.isArray(outputs) ? outputs[0] : outputs;
      if (!firstOutput) {
        throw new Error("Replicate returned success but no output payload.");
      }
      return firstOutput;
    }

    if (prediction.status === "failed" || prediction.status === "canceled") {
      throw new Error(
        prediction.error ||
          `Replicate generation ended with status ${prediction.status}.`
      );
    }

    if (Date.now() - start > VIDEO_TIMEOUT) {
      throw new Error("Replicate polling timed out. Try again with a shorter prompt.");
    }

    await new Promise((resolve) => setTimeout(resolve, VIDEO_POLL_INTERVAL));
  }
}

async function handleVideoGeneration({ prompt }: GeneratePayload) {
  const replicateToken = process.env.REPLICATE_API_TOKEN;
  const replicateVersion =
    process.env.REPLICATE_TEXT_TO_VIDEO_MODEL_VERSION ||
    process.env.REPLICATE_MODEL_VERSION;

  if (!replicateToken) {
    return NextResponse.json(
      { error: "REPLICATE_API_TOKEN env var is not configured." },
      { status: 500 }
    );
  }

  if (!replicateVersion) {
    return NextResponse.json(
      {
        error:
          "REPLICATE_TEXT_TO_VIDEO_MODEL_VERSION env var is not set. Provide a valid model version from replicate.com."
      },
      { status: 500 }
    );
  }

  const createResponse = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${replicateToken}`,
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({
      version: replicateVersion,
      input: {
        prompt,
        fps: 24,
        max_frames: 75,
        guidance_scale: 7.5,
        num_inference_steps: 40
      }
    })
  });

  if (!createResponse.ok) {
    const error = await createResponse.text();
    return NextResponse.json(
      {
        error:
          error ||
          `Replicate generation failed to start with status ${createResponse.status}.`
      },
      { status: 502 }
    );
  }

  const payload = (await createResponse.json()) as {
    id: string;
    urls: { get: string };
  };

  try {
    const videoUrl = await pollReplicatePrediction(payload.urls.get, replicateToken);
    return NextResponse.json({
      type: "video",
      url: videoUrl
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown Replicate polling error.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as GeneratePayload;
  const { prompt, mode } = body;

  if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
    return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
  }

  if (mode !== "image" && mode !== "video") {
    return NextResponse.json(
      { error: "Mode must be either 'image' or 'video'." },
      { status: 400 }
    );
  }

  if (mode === "image") {
    return handleImageGeneration(body);
  }

  return handleVideoGeneration(body);
}
