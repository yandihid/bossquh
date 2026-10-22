import { Request, Response, NextFunction } from 'express';

const MAX_PAYLOAD_BYTES = 1 * 1024 * 1024; // 1 MB payload threshold

const DANGEROUS_INTERNAL_HEADERS = [
  'x-middleware-subrequest',
  'x-middleware-invoke',
  'x-invoke-path',
  'x-invoke-query',
  'x-forwarded-client-cert',
  'x-matched-path',
];

export const brotliShield = (req: Request, res: Response, next: NextFunction): void => {
  const contentEncoding = req.headers['content-encoding'];
  if (contentEncoding) {
    const encodings = Array.isArray(contentEncoding)
      ? contentEncoding.join(',').toLowerCase()
      : contentEncoding.toLowerCase();

    if (encodings.includes('br') || encodings.includes('brotli')) {
      res.status(415).json({
        error: 'UNSUPPORTED_MEDIA_TYPE',
        message: "Content-Encoding 'br' (Brotli) is not permitted for incoming requests.",
        details: { encoding: contentEncoding },
      });
      return;
    }
  }

  const transferEncoding = req.headers['transfer-encoding'];
  if (transferEncoding) {
    const te = Array.isArray(transferEncoding)
      ? transferEncoding.join(',').toLowerCase()
      : transferEncoding.toLowerCase();

    if (te.includes('br') || te.includes('brotli')) {
      res.status(415).json({
        error: 'UNSUPPORTED_MEDIA_TYPE',
        message: "Transfer-Encoding 'br' (Brotli) is not permitted for incoming requests.",
        details: { encoding: transferEncoding },
      });
      return;
    }
  }

  next();
};

export const payloadSizeGuard = (req: Request, res: Response, next: NextFunction): void => {
  const method = req.method.toUpperCase();
  if (['POST', 'PUT', 'PATCH'].includes(method)) {
    const contentLength = req.headers['content-length'];
    if (contentLength !== undefined) {
      const length = parseInt(contentLength, 10);
      if (isNaN(length) || length < 0 || length > MAX_PAYLOAD_BYTES) {
        res.status(413).json({
          error: 'PAYLOAD_TOO_LARGE',
          message: `Request payload exceeds maximum permitted size of ${MAX_PAYLOAD_BYTES} bytes.`,
          details: { contentLength, limit: MAX_PAYLOAD_BYTES },
        });
        return;
      }
    }
  }
  next();
};

export const headerSanitizer = (req: Request, _res: Response, next: NextFunction): void => {
  for (const header of DANGEROUS_INTERNAL_HEADERS) {
    if (header in req.headers) {
      delete req.headers[header];
    }
  }
  next();
};

export const standardSecurityHeaders = (_req: Request, res: Response, next: NextFunction): void => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
};

export const defenseInDepthSecurityMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  standardSecurityHeaders(req, res, () => {
    headerSanitizer(req, res, () => {
      payloadSizeGuard(req, res, () => {
        brotliShield(req, res, next);
      });
    });
  });
};
