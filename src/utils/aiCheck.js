// src/utils/aiCheck.js
// AI or Not integration (free tier available). Checks if an image is AI-generated / deepfake.
// Docs: https://docs.aiornot.com  (endpoint + payload shape)
// Endpoint: POST https://api.aiornot.com/v2/image/sync  (multipart/form-data, field name: "image")
// Auth: Authorization: Bearer <AIORNOT_API_KEY>
//
// Env vars you need:
//   AIORNOT_API_KEY=...             // from AI or Not dashboard (API tab)
//
// Accepts one of:
//   - req.file.buffer            (multer upload; field name e.g. 'photo')
//   - req.body.imageBase64       (data URL or plain base64)
//   - req.body.imageUrl          (server downloads the image then forwards)
//
// Sets:
//   req.moderation = { status: 'OK' | 'REVIEW', details: <raw API response + summary> }

const axios = require('axios');
const FormData = require('form-data');

const API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjU5ZDA5ZjllLWQ3MzUtNGI4NS04ODZjLTIzZDgzZjliNmFlMiIsInVzZXJfaWQiOiJiM2M0MDk4NS1kMzcyLTQ3ZGYtODQ2Yy03NzBmMTBiMTlmYTgiLCJhdWQiOiJhY2Nlc3MiLCJleHAiOjE5MTk0ODA0OTQsInNjb3BlIjoiYWxsIn0.KoH315_nQFGme1k1w0Ear9NdrZwCFYIsfUCiVva9wuM";
const ENDPOINT = 'https://api.aiornot.com/v2/image/sync';

// helper: download image bytes when only a URL is provided
async function fetchBytesFromUrl(url) {
  const resp = await axios.get(url, { responseType: 'arraybuffer', timeout: 20000 });
  return Buffer.from(resp.data);
}

// decide moderation status from AI or Not response
function decideFromReport(report) {
  // report.ai_generated.verdict is usually 'ai' or 'human'
  const verdict = report?.ai_generated?.verdict || 'unknown';
  const isAI = verdict === 'ai' || report?.ai_generated?.ai?.is_detected === true;
  const deepfake = report?.deepfake?.is_detected === true;

  // mark REVIEW if AI or deepfake flagged; otherwise OK
  const needsReview = !!(isAI || deepfake);

  // pull a confidence for UI
  const aiConf = report?.ai_generated?.ai?.confidence ?? null;
  const humanConf = report?.ai_generated?.human?.confidence ?? null;

  // best-guess generator from provided scores (flux, midjourney, etc.)
  let topGen = null, topScore = -1;
  const gens = report?.ai_generated?.generator || {};
  for (const [name, maybe] of Object.entries(gens)) {
    const score = typeof maybe === 'number' ? maybe : maybe?.confidence;
    if (typeof score === 'number' && score > topScore) {
      topScore = score;
      topGen = name;
    }
  }

  return {
    status: needsReview ? 'REVIEW' : 'OK',
    summary: {
      verdict,
      isAI,
      deepfake,
      aiConfidence: aiConf,
      humanConfidence: humanConf,
      likelyGenerator: topGen,
      generatorScore: topScore > 0 ? topScore : null,
    },
  };
}

async function checkPropertyImageAI(req, _res, next) {
  try {
    if (!API_KEY) {
      throw new Error('Missing AIORNOT_API_KEY env var. Get it from AI or Not dashboard (API tab).');
    }

    // --- gather bytes ---
    let bytes = null, filename = 'image.jpg';
    if (req.file?.buffer) {
      bytes = req.file.buffer;
      filename = req.file.originalname || filename;
    } else if (req.body?.imageBase64) {
      const base64 = String(req.body.imageBase64).replace(/^data:.*?;base64,/, '');
      bytes = Buffer.from(base64, 'base64');
    } else if (req.body?.imageUrl || req.query?.imageUrl) {
      const imageUrl = req.body.imageUrl || req.query.imageUrl;
      if (!/^https?:\/\//i.test(imageUrl)) throw new Error('imageUrl must be an http(s) URL');
      bytes = await fetchBytesFromUrl(imageUrl);
      // try to infer filename from URL
      try { filename = new URL(imageUrl).pathname.split('/').pop() || filename; } catch {}
    } else {
      throw new Error('No image provided: expected req.file, imageBase64, or imageUrl');
    }

    // (AI or Not default max is 10MB on this endpoint; keep uploads reasonable) :contentReference[oaicite:0]{index=0}
    if (bytes.length > 10 * 1024 * 1024) {
      throw new Error('Image too large for AI or Not (max 10MB).');
    }

    // --- build multipart form ---
    const form = new FormData();
    form.append('image', bytes, { filename });
    // optional: run defaults (ai_generated, deepfake, nsfw, quality). To exclude deepfake:
    // form.append('excluding', 'deepfake'); // can repeat for multiple
    // optional tracking id:
    // form.append('external_id', `listing-${Date.now()}`);

    // --- call API ---
    const { status, data } = await axios.post(ENDPOINT, form, {
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        ...form.getHeaders(),
      },
      timeout: 45000,
      // Let us see non-200s in data for better error messages
      validateStatus: () => true,
      params: {
        // You can pass 'only' / 'excluding' here too (Mintlify shows as query params) :contentReference[oaicite:1]{index=1}
        // only: ['ai_generated','deepfake'],
        // excluding: ['nsfw'],
      },
    });

    if (status !== 200) {
      throw new Error(`AI or Not error ${status}: ${typeof data === 'string' ? data : JSON.stringify(data)}`);
    }

    const decision = decideFromReport(data?.report || {});
    req.moderation = {
      status: decision.status,
      details: {
        provider: 'aiornot',
        raw: data,
        ...decision.summary,
      },
    };
    return next();
  } catch (err) {
    console.error('[aiCheck.aiornot] error:', err?.message || err);
    req.moderation = {
      status: 'REVIEW',
      details: {
        provider: 'aiornot',
        error: err?.message || String(err),
      },
    };
    return next();
  }
}

module.exports = { checkPropertyImageAI };
