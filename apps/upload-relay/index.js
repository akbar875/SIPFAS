import express from 'express';

const portalOrigin = 'https://sipfas.vercel.app';
const gatewayOrigin = 'https://sipfas-api-production.up.railway.app';
const maxBodyBytes = 4_490_000;
const app = express();
app.disable('x-powered-by');

/** Returns an upload error without exposing details of the upstream call. */
function failure(response, status, code, message) {
  return response.status(status).json({ error: { code, message } });
}

/** Collects a multipart body within the Vercel upload limit. */
async function readUpload(request) {
  const chunks = [];
  let byteLength = 0;
  for await (const chunk of request) {
    byteLength += chunk.byteLength;
    if (byteLength > maxBodyBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, byteLength);
}

/** Sends a resident or officer photo to the corresponding gateway endpoint. */
async function relayPhoto(request, response, isPublic) {
  response.set('Cache-Control', 'no-store');
  const origin = request.get('origin');
  if (origin !== portalOrigin || request.get('sec-fetch-site') === 'cross-site') {
    return failure(response, 403, 'ACCESS_FORBIDDEN', 'Asal tidak diizinkan.');
  }
  const session = isPublic ? undefined : request.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('sipfas_admin_session='));
  if (!isPublic && !session) {
    return failure(response, 401, 'AUTHENTICATION_REQUIRED', 'Masuk kembali.');
  }
  const contentType = request.get('content-type');
  if (!contentType?.toLowerCase().startsWith('multipart/form-data;')) {
    return failure(response, 415, 'VALIDATION_ERROR', 'Format tidak valid.');
  }
  try {
    const binary = await readUpload(request);
    if (!binary) {
      return failure(response, 413, 'VALIDATION_ERROR', 'Foto terlalu besar.');
    }
    const headers = { 'Content-Type': contentType, Origin: origin };
    let body = binary;
    if (isPublic) {
      const form = await new Response(binary, { headers }).formData()
        .catch(() => null);
      const files = form?.getAll('file') ?? [];
      if (files.length !== 1 || !(files[0] instanceof File)) {
        return failure(response, 400, 'VALIDATION_ERROR', 'Pilih satu foto.');
      }
      const [file] = files;
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify({
        purpose: 'REPORT_INITIAL',
        mimeType: file.type,
        fileName: file.name,
        bytesBase64: Buffer.from(await file.arrayBuffer()).toString('base64'),
      });
    } else {
      headers.Cookie = session;
    }
    const audience = isPublic ? 'public' : 'internal';
    const upstream = await fetch(`${gatewayOrigin}/api/v1/${audience}/media`, {
      method: 'POST',
      headers,
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(40_000),
    });
    response.type(upstream.headers.get('content-type') ?? 'application/json');
    return response.status(upstream.status).send(await upstream.text());
  } catch {
    return failure(response, 502, 'UPLOAD_UNAVAILABLE', 'Unggah ulang foto.');
  }
}

/** Relays an officer upload with the officer's existing session. */
function relayOfficerPhoto(request, response) {
  return relayPhoto(request, response, false);
}

/** Relays an anonymous photo for a resident's new report. */
function relayPublicPhoto(request, response) {
  return relayPhoto(request, response, true);
}

app.post('/api/v1/internal/media/relay', relayOfficerPhoto);
app.post('/api/v1/public/media/relay', relayPublicPhoto);

export default app;
