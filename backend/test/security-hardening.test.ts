import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateSafeUrl, assertSafeUrl } from '../src/lib/security/safeUrl';
import { validateSafePath } from '../src/lib/security/safePath';
import { safeFetch } from '../src/lib/security/safeHttp';
import {
  brotliShield,
  payloadSizeGuard,
  headerSanitizer,
  standardSecurityHeaders,
  defenseInDepthSecurityMiddleware,
} from '../src/middleware/securityMiddleware';
import { Request, Response, NextFunction } from 'express';

describe('Security Hardening & Defense-in-Depth Verification', () => {
  describe('CVE-2026-105482: DNS NUL Byte Injection & Truncation Guard', () => {
    it('rejects URLs containing raw NUL byte in domain or path', () => {
      const res1 = validateSafeUrl('https://example.com\0.evil.com');
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NUL_BYTE_DETECTED');

      const res2 = validateSafeUrl('https://example.com/\u0000admin');
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, 'NUL_BYTE_DETECTED');
    });

    it('rejects URLs containing URL-encoded NUL byte (%00 or %2500)', () => {
      const res1 = validateSafeUrl('https://example.com%00.evil.com');
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NUL_BYTE_DETECTED');

      const res2 = validateSafeUrl('https://example.com%2500.evil.com');
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, 'NUL_BYTE_DETECTED');
    });

    it('throws via assertSafeUrl when NUL byte is detected', () => {
      assert.throws(
        () => assertSafeUrl('https://example.com\0'),
        /Unsafe URL rejected: NUL_BYTE_DETECTED/
      );
    });
  });

  describe('CVE-2026-105483 & CVE-2026-106069: Unicode Fullwidth & Separator Hostname Bypass', () => {
    it('rejects URLs containing fullwidth Unicode numbers in domain or query', () => {
      const res = validateSafeUrl('http://１２７.０.０.１');
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'FULLWIDTH_NUMBERS_DETECTED');
    });

    it('rejects URLs containing percent-encoded fullwidth Unicode digits', () => {
      const res = validateSafeUrl('http://%EF%BC%91%EF%BC%92%EF%BC%97.0.0.1');
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'FULLWIDTH_NUMBERS_DETECTED');
    });

    it('rejects URLs containing non-standard Unicode dot separators', () => {
      const resIdeographic = validateSafeUrl('http://127\u30020\u30020\u30021');
      assert.equal(resIdeographic.isValid, false);
      assert.equal(resIdeographic.error, 'UNICODE_DOTS_DETECTED');

      const resFullwidthDot = validateSafeUrl('http://127\uFF0E0\uFF0E0\uFF0E1');
      assert.equal(resFullwidthDot.isValid, false);
      assert.equal(resFullwidthDot.error, 'UNICODE_DOTS_DETECTED');

      const resHalfwidthDot = validateSafeUrl('http://127\uFF610\uFF610\uFF611');
      assert.equal(resHalfwidthDot.isValid, false);
      assert.equal(resHalfwidthDot.error, 'UNICODE_DOTS_DETECTED');
    });

    it('rejects URLs containing percent-encoded Unicode dot separators', () => {
      const resPercentDot = validateSafeUrl('https://example%E3%80%82com');
      assert.equal(resPercentDot.isValid, false);
      assert.equal(resPercentDot.error, 'UNICODE_DOTS_DETECTED');

      const resPercentFullDot = validateSafeUrl('http://127%EF%BC%8E0%EF%BC%8E0%EF%BC%8E1');
      assert.equal(resPercentFullDot.isValid, false);
      assert.equal(resPercentFullDot.error, 'UNICODE_DOTS_DETECTED');

      const resPercentHalfDot = validateSafeUrl('http://127%EF%BD%A10%EF%BD%A10%EF%BD%A11');
      assert.equal(resPercentHalfDot.isValid, false);
      assert.equal(resPercentHalfDot.error, 'UNICODE_DOTS_DETECTED');
    });
  });

  describe('CVE-2026-106072: IPv4 Non-Canonical Formats & SSRF Protection', () => {
    it('rejects octal IPv4 notations', () => {
      const res1 = validateSafeUrl('http://0177.0.0.1');
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NON_CANONICAL_IPV4');
    });

    it('rejects hexadecimal IPv4 notations', () => {
      const res1 = validateSafeUrl('http://0x7f000001');
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NON_CANONICAL_IPV4');

      const res2 = validateSafeUrl('http://0x7f.0.0.1');
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, 'NON_CANONICAL_IPV4');
    });

    it('rejects single integer dword IPv4 notations', () => {
      const res = validateSafeUrl('http://2130706433');
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'NON_CANONICAL_IPV4');
    });

    it('rejects non-canonical IPv4 formats embedded with user credentials', () => {
      const res1 = validateSafeUrl('http://user:pass@0x08.0x08.0x08.0x08');
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NON_CANONICAL_IPV4');

      const res2 = validateSafeUrl('http://user:pass@0104.0.0.1');
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, 'NON_CANONICAL_IPV4');

      const res3 = validateSafeUrl('http://user:pass@2130706433');
      assert.equal(res3.isValid, false);
      assert.equal(res3.error, 'NON_CANONICAL_IPV4');

      const res4 = validateSafeUrl('http://user:pass@0x7f000001:8080/endpoint');
      assert.equal(res4.isValid, false);
      assert.equal(res4.error, 'NON_CANONICAL_IPV4');
    });

    it('rejects incomplete IPv4 notations', () => {
      const res = validateSafeUrl('http://127.1');
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'NON_CANONICAL_IPV4');
    });

    it('rejects leading zeros in IPv4 octets', () => {
      const res = validateSafeUrl('http://127.000.000.001');
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'NON_CANONICAL_IPV4');
    });

    it('blocks private and loopback IPv4 addresses (SSRF)', () => {
      const targets = [
        'http://127.0.0.1',
        'http://127.0.0.2',
        'http://10.0.0.1',
        'http://172.16.0.1',
        'http://172.31.255.254',
        'http://192.168.1.1',
        'http://169.254.169.254',
        'http://0.0.0.0',
        'http://100.64.0.1',
      ];

      for (const target of targets) {
        const res = validateSafeUrl(target);
        assert.equal(res.isValid, false, `Expected ${target} to be blocked`);
        assert.equal(res.error, 'SSRF_PRIVATE_IP');
      }
    });

    it('blocks IPv4-mapped and IPv4-compatible IPv6 private/loopback addresses', () => {
      const targets = [
        'http://[::ffff:127.0.0.1]',
        'http://[::ffff:7f00:1]',
        'http://[::ffff:169.254.169.254]',
        'http://[::ffff:a9fe:a9fe]',
        'http://[::ffff:10.0.0.1]',
        'http://[::ffff:192.168.1.1]',
        'http://[::127.0.0.1]',
        'http://[::1]',
      ];

      for (const target of targets) {
        const res = validateSafeUrl(target);
        assert.equal(res.isValid, false, `Expected ${target} to be blocked`);
        assert.equal(res.error, 'SSRF_PRIVATE_IP');
      }
    });

    it('blocks internal hostnames and localhost aliases', () => {
      const targets = [
        'http://localhost',
        'http://localhost:8080',
        'http://sub.localhost',
        'http://backend.internal',
        'http://printer.local',
      ];

      for (const target of targets) {
        const res = validateSafeUrl(target);
        assert.equal(res.isValid, false, `Expected ${target} to be blocked`);
        assert.equal(res.error, 'SSRF_INTERNAL_HOST');
      }
    });

    it('blocks dangerous protocols', () => {
      assert.equal(validateSafeUrl('ftp://example.com').error, 'UNSUPPORTED_PROTOCOL');
      assert.equal(validateSafeUrl('file:///etc/passwd').error, 'UNSUPPORTED_PROTOCOL');
      assert.equal(validateSafeUrl('gopher://example.com').error, 'UNSUPPORTED_PROTOCOL');
    });

    it('allows legitimate public internet URLs', () => {
      const res1 = validateSafeUrl('https://api.github.com/repos');
      assert.equal(res1.isValid, true);
      assert.ok(res1.parsedUrl);
      assert.equal(res1.parsedUrl?.hostname, 'api.github.com');

      const res2 = validateSafeUrl('https://bossquh.web.app');
      assert.equal(res2.isValid, true);

      const res3 = validateSafeUrl('http://93.184.216.34/index.html');
      assert.equal(res3.isValid, true);
    });
  });

  describe('CVE-2026-106073: Filesystem Path Hardening', () => {
    const allowedRoot = process.cwd();

    it('rejects paths containing raw or encoded NUL bytes', () => {
      const res1 = validateSafePath('/app/data\0.json', allowedRoot);
      assert.equal(res1.isValid, false);
      assert.equal(res1.error, 'NUL_BYTE_IN_PATH');

      const res2 = validateSafePath('/app/data%00.json', allowedRoot);
      assert.equal(res2.isValid, false);
      assert.equal(res2.error, 'NUL_BYTE_IN_PATH');
    });

    it('rejects directory traversal attempts outside allowed root', () => {
      const traversalPath = '../../../../etc/passwd';
      const res = validateSafePath(traversalPath, allowedRoot);
      assert.equal(res.isValid, false);
      assert.equal(res.error, 'PATH_TRAVERSAL_DETECTED');
    });

    it('permits valid paths located within allowed root directory', () => {
      const validPath = 'package.json';
      const res = validateSafePath(validPath, allowedRoot);
      assert.equal(res.isValid, true);
      assert.ok(res.resolvedPath?.endsWith('package.json'));
    });
  });

  describe('CVE-2026-111497: Brotli RCE & Decompression Bomb Shield Middleware', () => {
    it('blocks requests with Content-Encoding: br with HTTP 415', () => {
      let statusCode = 200;
      let responseBody: unknown = null;
      let nextCalled = false;

      const req = {
        headers: { 'content-encoding': 'br' },
      } as unknown as Request;

      const res = {
        status: (code: number) => {
          statusCode = code;
          return {
            json: (body: unknown) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;

      const next: NextFunction = () => {
        nextCalled = true;
      };

      brotliShield(req, res, next);

      assert.equal(statusCode, 415);
      assert.equal(nextCalled, false);
      assert.deepEqual(responseBody, {
        error: 'UNSUPPORTED_MEDIA_TYPE',
        message: "Content-Encoding 'br' (Brotli) is not permitted for incoming requests.",
        details: { encoding: 'br' },
      });
    });

    it('blocks requests with Transfer-Encoding: br with HTTP 415', () => {
      let statusCode = 200;
      let nextCalled = false;

      const req = {
        headers: { 'transfer-encoding': 'br' },
      } as unknown as Request;

      const res = {
        status: (code: number) => {
          statusCode = code;
          return { json: () => {} };
        },
      } as unknown as Response;

      const next: NextFunction = () => {
        nextCalled = true;
      };

      brotliShield(req, res, next);
      assert.equal(statusCode, 415);
      assert.equal(nextCalled, false);
    });

    it('allows normal requests without brotli encoding to proceed', () => {
      let nextCalled = false;
      const req = {
        headers: { 'content-encoding': 'gzip' },
      } as unknown as Request;
      const res = {} as unknown as Response;
      const next: NextFunction = () => {
        nextCalled = true;
      };

      brotliShield(req, res, next);
      assert.equal(nextCalled, true);
    });
  });

  describe('Payload Size & Header Sanitization Middleware', () => {
    it('rejects POST request exceeding 1MB content-length with HTTP 413', () => {
      let statusCode = 200;
      let responseBody: unknown = null;
      let nextCalled = false;

      const req = {
        method: 'POST',
        headers: { 'content-length': '2097152' },
      } as unknown as Request;

      const res = {
        status: (code: number) => {
          statusCode = code;
          return {
            json: (body: unknown) => {
              responseBody = body;
            },
          };
        },
      } as unknown as Response;

      const next: NextFunction = () => {
        nextCalled = true;
      };

      payloadSizeGuard(req, res, next);

      assert.equal(statusCode, 413);
      assert.equal(nextCalled, false);
      assert.equal((responseBody as { error: string }).error, 'PAYLOAD_TOO_LARGE');
    });

    it('rejects POST request with negative content-length with HTTP 413', () => {
      let statusCode = 200;
      let nextCalled = false;

      const req = {
        method: 'POST',
        headers: { 'content-length': '-1' },
      } as unknown as Request;

      const res = {
        status: (code: number) => {
          statusCode = code;
          return { json: () => {} };
        },
      } as unknown as Response;

      const next: NextFunction = () => {
        nextCalled = true;
      };

      payloadSizeGuard(req, res, next);
      assert.equal(statusCode, 413);
      assert.equal(nextCalled, false);
    });

    it('allows POST request within 1MB limit', () => {
      let nextCalled = false;
      const req = {
        method: 'POST',
        headers: { 'content-length': '5000' },
      } as unknown as Request;
      const res = {} as unknown as Response;
      const next: NextFunction = () => {
        nextCalled = true;
      };

      payloadSizeGuard(req, res, next);
      assert.equal(nextCalled, true);
    });

    it('strips dangerous internal headers from request', () => {
      let nextCalled = false;
      const req = {
        headers: {
          'x-middleware-subrequest': '1',
          'x-invoke-path': '/secret',
          'authorization': 'Bearer valid-token',
        },
      } as unknown as Request;
      const res = {} as unknown as Response;
      const next: NextFunction = () => {
        nextCalled = true;
      };

      headerSanitizer(req, res, next);

      assert.equal(nextCalled, true);
      assert.equal(req.headers['x-middleware-subrequest'], undefined);
      assert.equal(req.headers['x-invoke-path'], undefined);
      assert.equal(req.headers['authorization'], 'Bearer valid-token');
    });

    it('attaches standard security headers to response', () => {
      const headersSet: Record<string, string> = {};
      let nextCalled = false;

      const req = {} as unknown as Request;
      const res = {
        setHeader: (name: string, value: string) => {
          headersSet[name] = value;
        },
      } as unknown as Response;
      const next: NextFunction = () => {
        nextCalled = true;
      };

      standardSecurityHeaders(req, res, next);

      assert.equal(nextCalled, true);
      assert.equal(headersSet['X-Content-Type-Options'], 'nosniff');
      assert.equal(headersSet['Strict-Transport-Security'], 'max-age=31536000; includeSubDomains');
      assert.equal(headersSet['X-Frame-Options'], 'DENY');
    });

    it('executes combined defenseInDepthSecurityMiddleware pipeline successfully', () => {
      const headersSet: Record<string, string> = {};
      let nextCalled = false;

      const req = {
        method: 'GET',
        headers: {
          'x-middleware-subrequest': 'spoofed',
        },
      } as unknown as Request;

      const res = {
        setHeader: (name: string, value: string) => {
          headersSet[name] = value;
        },
      } as unknown as Response;

      const next: NextFunction = () => {
        nextCalled = true;
      };

      defenseInDepthSecurityMiddleware(req, res, next);

      assert.equal(nextCalled, true);
      assert.equal(req.headers['x-middleware-subrequest'], undefined);
      assert.equal(headersSet['X-Content-Type-Options'], 'nosniff');
      assert.equal(headersSet['X-Frame-Options'], 'DENY');
    });
  });
});
