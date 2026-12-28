/**
 * Cloudflare Pages Function: /api/tts
 * Proxies Microsoft Cognitive / Translator Neural Speech to stream MP3 audio.
 * Free, crystal-clear human neural voices for Finnish (Noora), Estonian (Anu), Spanish (Elvira), English (Ryan).
 */


// Default high-quality neural voices
const DEFAULT_VOICES = {
  fi: "fi-FI-NooraNeural",
  et: "et-EE-AnuNeural",
  ne: "ne-NP-HemkalaNeural",
  es: "es-ES-ElviraNeural",
  az: "az-AZ-BanuNeural",
  en: "en-GB-RyanNeural"
};

const VOICE_ALIASES = {
  "fi-female": "fi-FI-NooraNeural",
  "fi-male": "fi-FI-HarriNeural",
  "et-female": "et-EE-AnuNeural",
  "et-male": "et-EE-KertNeural",
  "ne-female": "ne-NP-HemkalaNeural",
  "ne-male": "ne-NP-SagarNeural",
  "es-female": "es-ES-ElviraNeural",
  "es-male": "es-ES-AlvaroNeural",
  "az-female": "az-AZ-BanuNeural",
  "az-male": "az-AZ-BabekNeural",
  "en-uk-male": "en-GB-RyanNeural",
  "en-us-female": "en-US-JennyNeural"
};

/* Neural speech uses an owner-controlled Azure AI Speech resource.
   Without configured credentials the client falls back to device speech. */
function hasCredential(env) {
  const key = (env && (env.TTS_KEY || env.AZURE_SPEECH_KEY)) || "";
  const region = (env && (env.TTS_REGION || env.AZURE_SPEECH_REGION)) || "";
  return !!key && /^[a-z0-9-]+$/i.test(region);
}

/* A request with no Origin is a same-origin call, a plain HTTP client, or a no-cors media GET
   (`<audio src>`). The last one is what a third-party page hotlinking this endpoint sends, so a
   cross-site request without Origin is refused when its Referer names a foreign site. The app's
   own `file://` copies send no Referer and stay allowed. Before 2026-12-08 the `*.pages.dev`
   pattern also had an optional `tongueblock` label, so any `*.pages.dev` site passed. */
function isForeignHotlink(request) {
  if (request.headers.get("origin")) return false;
  if (request.headers.get("sec-fetch-site") !== "cross-site") return false;
  const referer = request.headers.get("referer");
  if (!referer) return false;
  let refOrigin = "";
  try { refOrigin = new URL(referer).origin; } catch (e) { return true; }
  return !(/^https:\/\/([a-z0-9-]+\.)?tongueblock\.pages\.dev$/.test(refOrigin) ||
           /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(refOrigin));
}

/* Same-origin app calls carry no Origin header. An offline single-file copy is opened from
   `file://` and posts here cross-origin; Chrome sends the literal `file://`, browsers that keep
   the file origin opaque send `null`, so both are accepted. Any other site is refused, so the
   proxy is not a free public TTS endpoint for third parties. */
function isAllowedCaller(request) {
  if (isForeignHotlink(request)) return false;
  const origin = request.headers.get("origin");
  if (!origin) return true;
  /* The deployment's own origin is always allowed, whatever its hostname: browsers attach
     Origin to same-origin POSTs, so a fixed `*.pages.dev` allowlist alone would refuse the
     app's own voice calls once it is served from a custom domain. */
  try { if (origin === new URL(request.url).origin) return true; } catch (e) { }
  if (origin === "null" || origin === "file://") return true;
  return /^https:\/\/([a-z0-9-]+\.)?tongueblock\.pages\.dev$/.test(origin) ||
         /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

function makeCORSHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400"
  };
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: makeCORSHeaders()
  });
}

export async function onRequest(context) {
  const { request, env } = context;

  if (request.method === "OPTIONS") {
    return onRequestOptions();
  }

  if (!isAllowedCaller(request)) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...makeCORSHeaders(), "Content-Type": "application/json" }
    });
  }

  /* Cheap capability probe so the Settings voice picker can say what it will actually do
     instead of promising a neural voice the deployment cannot deliver. */
  if (new URL(request.url).searchParams.has("probe")) {
    return new Response(JSON.stringify({ configured: hasCredential(env) }), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...makeCORSHeaders() }
    });
  }

  let text = "";
  let voice = "";
  let lang = "fi";
  let speed = 1.0;
  let pitch = 0;

  if (request.method === "GET") {
    const url = new URL(request.url);
    text = url.searchParams.get("text") || "";
    voice = url.searchParams.get("voice") || "";
    lang = url.searchParams.get("lang") || "fi";
    speed = parseFloat(url.searchParams.get("speed") || "1.0");
    pitch = parseFloat(url.searchParams.get("pitch") || "0");
  } else if (request.method === "POST") {
    try {
      const body = await request.json();
      text = body.text || body.input || "";
      voice = body.voice || "";
      lang = body.lang || "fi";
      speed = parseFloat(body.speed || "1.0");
      pitch = parseFloat(body.pitch || "0");
    } catch (e) {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
        status: 400,
        headers: { "Content-Type": "application/json", ...makeCORSHeaders() }
      });
    }
  } else {
    return new Response("Method not allowed", { status: 405 });
  }

  text = text.trim();
  if (!text) {
    return new Response(JSON.stringify({ error: "Text parameter is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...makeCORSHeaders() }
    });
  }

  // Security & Resource Quota: Cap maximum prompt length to 500 characters
  if (text.length > 500) {
    return new Response(JSON.stringify({ error: "Text exceeds maximum limit of 500 characters" }), {
      status: 400,
      headers: { "Content-Type": "application/json", ...makeCORSHeaders() }
    });
  }

  // Resolve voice
  if (voice && VOICE_ALIASES[voice]) {
    voice = VOICE_ALIASES[voice];
  }
  if (!voice) {
    voice = DEFAULT_VOICES[lang] || DEFAULT_VOICES.fi;
  }

  // Security: Prevent SSML injection by strictly validating voice name format
  if (!/^[a-zA-Z0-9-]+$/.test(voice)) {
    voice = DEFAULT_VOICES[lang] || DEFAULT_VOICES.fi;
  }

  // Calculate rate in percent and clamp to safe boundaries
  const safeSpeed = isNaN(speed) ? 1.0 : Math.max(0.2, Math.min(2.0, speed));
  const safePitch = isNaN(pitch) ? 0 : Math.max(-50, Math.min(50, pitch));
  const ratePercent = Math.round((safeSpeed - 1) * 100);
  const pitchPercent = Math.round(safePitch);

  try {
    const audioBlob = await getAudio(text, voice, ratePercent, pitchPercent, env);
    return new Response(audioBlob, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=604800, immutable", // Cache for 7 days
        ...makeCORSHeaders()
      }
    });
  } catch (err) {
    console.error("TTS Synthesis Error:", err);
    /* A missing credential is a standing condition, not a transient failure: 503 tells the client
       to stop asking for the rest of the session instead of firing a doomed request per prompt. */
    const notConfigured = /credential|TTS_REGION/i.test(err.message || "");
    return new Response(JSON.stringify({ error: err.message || "Synthesis failed" }), {
      status: notConfigured ? 503 : 500,
      headers: { "Content-Type": "application/json", ...makeCORSHeaders() }
    });
  }
}

async function getAudio(text, voiceName, ratePercent, pitchPercent, env) {
  const auth = await getSpeechAuth(env);
  const url = `https://${auth.host}/cognitiveservices/v1`;

  // Escape XML characters
  const escapedText = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

  const rateStr = (ratePercent >= 0 ? `+${ratePercent}%` : `${ratePercent}%`);
  const pitchStr = (pitchPercent >= 0 ? `+${pitchPercent}%` : `${pitchPercent}%`);

  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">
    <voice name="${voiceName}">
      <prosody rate="${rateStr}" pitch="${pitchStr}">${escapedText}</prosody>
    </voice>
  </speak>`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      ...auth.headers,
      "Content-Type": "application/ssml+xml",
      /* Microsoft's speech edge rejects a request with no User-Agent (400) — Workers `fetch`
         sends none by default, which is why this has to be explicit. */
      "User-Agent": "okhttp/4.5.0",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3"
    },
    body: ssml
  });

  if (!response.ok) {
    const errText = await response.text();
    if (response.status === 401 || response.status === 403) {
      throw new Error(`Microsoft speech credential rejected (${response.status})`);
    }
    throw new Error(`Microsoft Speech error: ${response.status} - ${errText}`);
  }

  return response.blob();
}

/* Azure AI Speech authentication. Validate the region before using it as a hostname. */
async function getSpeechAuth(env) {
  const key = (env && (env.TTS_KEY || env.AZURE_SPEECH_KEY)) || "";
  const region = (env && (env.TTS_REGION || env.AZURE_SPEECH_REGION)) || "";
  if (!key) throw new Error("No speech credential configured - set TTS_KEY and TTS_REGION (Azure AI Speech)");
  if (!/^[a-z0-9-]+$/i.test(region)) {
    throw new Error("TTS_REGION is missing or invalid - expected the Azure region, e.g. westeurope");
  }
  return {
    host: `${region}.tts.speech.microsoft.com`,
    headers: { "Ocp-Apim-Subscription-Key": key }
  };
}
