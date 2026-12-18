const portalOrigin = 'https://sipfas.vercel.app';
const gatewayOrigin = 'https://sipfas-api-production.up.railway.app';
const maxBodyBytes = 4_490_000;

/** Returns an upload error without exposing details of the upstream call. */
function failure(status, code, message) {
  return Response.json({ error: { code, message } }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

/** Forwards a same-origin officer photo to the API for validation and storage. */
export async function POST(request) {
  const origin = request.headers.get('origin');
  if (new URL(request.url).origin !== portalOrigin || origin !== portalOrigin) {
    return failure(403, 'ACCESS_FORBIDDEN', 'Asal permintaan tidak diizinkan.');
  }
  const session = request.headers.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith('sipfas_admin_session='));
  if (!session) {
    return failure(401, 'AUTHENTICATION_REQUIRED', 'Silakan masuk kembali.');
  }
  const contentType = request.headers.get('content-type');
  if (!contentType?.toLowerCase().startsWith('multipart/form-data;')) {
    return failure(415, 'VALIDATION_ERROR', 'Format unggahan tidak valid.');
  }
  try {
    const body = await request.arrayBuffer();
    if (body.byteLength > maxBodyBytes) {
      return failure(413, 'VALIDATION_ERROR', 'Ukuran foto terlalu besar.');
    }
    const upstream = await fetch(`${gatewayOrigin}/api/v1/internal/media`, {
      method: 'POST',
      headers: { 'Content-Type': contentType, Cookie: session, Origin: origin },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(40_000),
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Cache-Control': 'no-store',
        'Content-Type': upstream.headers.get('content-type') ??
          'application/json',
      },
    });
  } catch {
    return failure(502, 'UPLOAD_UNAVAILABLE', 'Unggahan gagal. Coba lagi.');
  }
}
