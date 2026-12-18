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

/** Sends a same-origin officer photo to the API for validation and storage. */
async function relayPhoto(request, response) {
  response.set('Cache-Control', 'no-store');
  const origin = request.get('origin');
  if (origin !== portalOrigin || request.get('sec-fetch-site') === 'cross-site') {
    return failure(response, 403, 'ACCESS_FORBIDDEN', 'Asal tidak diizinkan.');
  }
  const session = request.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('sipfas_admin_session='));
  if (!session) {
    return failure(response, 401, 'AUTHENTICATION_REQUIRED', 'Masuk kembali.');
  }
  const contentType = request.get('content-type');
  if (!contentType?.toLowerCase().startsWith('multipart/form-data;')) {
    return failure(response, 415, 'VALIDATION_ERROR', 'Format tidak valid.');
  }
  try {
    const chunks = [];
    let byteLength = 0;
    for await (const chunk of request) {
      byteLength += chunk.byteLength;
      if (byteLength > maxBodyBytes) {
        return failure(response, 413, 'VALIDATION_ERROR', 'Foto terlalu besar.');
      }
      chunks.push(chunk);
    }
    const upstream = await fetch(`${gatewayOrigin}/api/v1/internal/media`, {
      method: 'POST',
      headers: { 'Content-Type': contentType, Cookie: session, Origin: origin },
      body: Buffer.concat(chunks, byteLength),
      redirect: 'error',
      signal: AbortSignal.timeout(40_000),
    });
    response.type(upstream.headers.get('content-type') ?? 'application/json');
    return response.status(upstream.status).send(await upstream.text());
  } catch {
    return failure(response, 502, 'UPLOAD_UNAVAILABLE', 'Unggah ulang foto.');
  }
}

app.post('/api/v1/internal/media/relay', relayPhoto);

export default app;
