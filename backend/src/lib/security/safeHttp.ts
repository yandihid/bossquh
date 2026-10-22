import { assertSafeUrl } from './safeUrl';

export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
  maxResponseSizeBytes?: number;
}

const DEFAULT_TIMEOUT_MS = 15000;
const DEFAULT_MAX_RESPONSE_SIZE = 10 * 1024 * 1024; // 10 MB limit for decompression bomb defense

export async function safeFetch(
  targetUrl: string,
  options: SafeFetchOptions = {}
): Promise<Response> {
  const safeUrl = assertSafeUrl(targetUrl);

  const {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxResponseSizeBytes = DEFAULT_MAX_RESPONSE_SIZE,
    headers: userHeaders,
    ...restOptions
  } = options;

  const headers = new Headers(userHeaders);
  if (!headers.has('Accept-Encoding')) {
    headers.set('Accept-Encoding', 'gzip, deflate');
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(safeUrl.toString(), {
      ...restOptions,
      headers,
      signal: controller.signal,
    });

    const contentLength = response.headers.get('content-length');
    if (contentLength) {
      const length = parseInt(contentLength, 10);
      if (!isNaN(length) && length > maxResponseSizeBytes) {
        throw new Error(
          `[SecurityException] Response content length (${length} bytes) exceeds maximum allowable limit (${maxResponseSizeBytes} bytes).`
        );
      }
    }

    if (response.body) {
      let bytesRead = 0;
      const byteLimitStream = new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, streamController) {
          bytesRead += chunk.byteLength;
          if (bytesRead > maxResponseSizeBytes) {
            streamController.error(
              new Error(
                `[SecurityException] Stream decompression limit exceeded (${maxResponseSizeBytes} bytes).`
              )
            );
            return;
          }
          streamController.enqueue(chunk);
        },
      });

      const boundedStream = response.body.pipeThrough(byteLimitStream);
      return new Response(boundedStream, response);
    }

    return response;
  } catch (err: unknown) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`[SecurityException] Outbound request to ${safeUrl.hostname} timed out after ${timeoutMs}ms.`);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
