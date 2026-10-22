export interface SafeUrlValidationResult {
  isValid: boolean;
  parsedUrl?: URL;
  error?: string;
  reason?: string;
}

const FULLWIDTH_DIGIT_REGEX = /[\uFF10-\uFF19]/;
const UNICODE_DOT_SEPARATOR_REGEX = /[\u3002\uFF0E\uFF61]/;

function iterativelyDecode(str: string): string {
  let curr = str;
  for (let i = 0; i < 3; i++) {
    try {
      const next = decodeURIComponent(curr);
      if (next === curr) break;
      curr = next;
    } catch {
      break;
    }
  }
  return curr;
}

function hasNulByte(str: string): boolean {
  if (str.includes('\0') || str.includes('\u0000')) return true;
  const decoded = iterativelyDecode(str);
  return decoded.includes('\0') || decoded.includes('\u0000') || /%00/i.test(str) || /%00/i.test(decoded);
}

function isPrivateOrReservedIpv4(o1: number, o2: number, o3: number): boolean {
  if (o1 === 0) return true; // 0.0.0.0/8
  if (o1 === 10) return true; // 10.0.0.0/8
  if (o1 === 100 && o2 >= 64 && o2 <= 127) return true; // 100.64.0.0/10
  if (o1 === 127) return true; // 127.0.0.0/8
  if (o1 === 169 && o2 === 254) return true; // 169.254.0.0/16
  if (o1 === 172 && o2 >= 16 && o2 <= 31) return true; // 172.16.0.0/12
  if (o1 === 192 && o2 === 0 && o3 === 0) return true; // 192.0.0.0/24
  if (o1 === 192 && o2 === 0 && o3 === 2) return true; // 192.0.2.0/24
  if (o1 === 192 && o2 === 88 && o3 === 99) return true; // 192.88.99.0/24
  if (o1 === 192 && o2 === 168) return true; // 192.168.0.0/16
  if (o1 === 198 && (o2 === 18 || o2 === 19)) return true; // 198.18.0.0/15
  if (o1 === 198 && o2 === 51 && o3 === 100) return true; // 198.51.100.0/24
  if (o1 === 203 && o2 === 0 && o3 === 113) return true; // 203.0.113.0/24
  if (o1 >= 224 && o1 <= 239) return true; // 224.0.0.0/4
  if (o1 >= 240) return true; // 240.0.0.0/4
  return false;
}

function extractIpv4FromMappedIpv6(ipv6Host: string): [number, number, number, number] | null {
  const normalized = ipv6Host.toLowerCase().replace(/^(0:)+ffff:/, '::ffff:').replace(/^(0:)+/, '::');
  let rest = '';
  if (normalized.startsWith('::ffff:')) {
    rest = normalized.slice('::ffff:'.length);
  } else if (normalized.startsWith('::')) {
    rest = normalized.slice(2);
  } else {
    return null;
  }

  const dotMatch = rest.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (dotMatch) {
    return [
      parseInt(dotMatch[1], 10),
      parseInt(dotMatch[2], 10),
      parseInt(dotMatch[3], 10),
      parseInt(dotMatch[4], 10),
    ];
  }

  const hexParts = rest.split(':');
  if (hexParts.length === 2 && /^[0-9a-f]{1,4}$/i.test(hexParts[0]) && /^[0-9a-f]{1,4}$/i.test(hexParts[1])) {
    const w1 = parseInt(hexParts[0], 16);
    const w2 = parseInt(hexParts[1], 16);
    const o1 = (w1 >> 8) & 0xff;
    const o2 = w1 & 0xff;
    const o3 = (w2 >> 8) & 0xff;
    const o4 = w2 & 0xff;
    return [o1, o2, o3, o4];
  }
  return null;
}

export function validateSafeUrl(inputUrl: string): SafeUrlValidationResult {
  if (!inputUrl || typeof inputUrl !== 'string') {
    return { isValid: false, error: 'INVALID_INPUT', reason: 'URL must be a non-empty string.' };
  }

  const trimmed = inputUrl.trim();

  if (hasNulByte(trimmed)) {
    return { isValid: false, error: 'NUL_BYTE_DETECTED', reason: 'URL contains forbidden NUL character or encoding.' };
  }

  const decodedUrl = iterativelyDecode(trimmed);

  if (FULLWIDTH_DIGIT_REGEX.test(trimmed) || FULLWIDTH_DIGIT_REGEX.test(decodedUrl)) {
    return { isValid: false, error: 'FULLWIDTH_NUMBERS_DETECTED', reason: 'URL contains forbidden fullwidth Unicode digits.' };
  }

  if (UNICODE_DOT_SEPARATOR_REGEX.test(trimmed) || UNICODE_DOT_SEPARATOR_REGEX.test(decodedUrl)) {
    return { isValid: false, error: 'UNICODE_DOTS_DETECTED', reason: 'URL contains non-standard Unicode dot separators.' };
  }

  const authorityMatch = trimmed.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/([^/?#\\]+)/);
  if (authorityMatch) {
    let auth = authorityMatch[1];
    const atIndex = auth.lastIndexOf('@');
    if (atIndex !== -1) {
      auth = auth.slice(atIndex + 1);
    }

    let rawHost = auth;
    if (rawHost.startsWith('[')) {
      const closeBracket = rawHost.indexOf(']');
      if (closeBracket !== -1) {
        rawHost = rawHost.slice(1, closeBracket);
      }
    } else {
      const colonIndex = rawHost.indexOf(':');
      if (colonIndex !== -1) {
        rawHost = rawHost.slice(0, colonIndex);
      }
    }

    const hostsToCheck = [rawHost.toLowerCase()];
    const decodedHost = iterativelyDecode(rawHost).toLowerCase();
    if (decodedHost !== hostsToCheck[0]) {
      hostsToCheck.push(decodedHost);
    }

    for (const h of hostsToCheck) {
      if (/^0x[0-9a-f]+$/i.test(h)) {
        return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Hexadecimal IPv4 representations are forbidden.' };
      }

      if (/^\d+$/.test(h)) {
        return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Single integer IPv4 representations are forbidden.' };
      }

      if (h.includes('.')) {
        const segments = h.split('.');
        const allNumericLike = segments.every((seg) => /^(0x[0-9a-f]+|\d+)$/i.test(seg));

        if (allNumericLike) {
          if (segments.length !== 4) {
            return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Non-canonical IPv4 segment count.' };
          }

          for (const seg of segments) {
            if (/^0x/i.test(seg)) {
              return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Hexadecimal IPv4 segment detected.' };
            }
            if (seg.length > 1 && seg.startsWith('0')) {
              return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Octal or leading zero IPv4 segment detected.' };
            }
          }
        }
      }
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { isValid: false, error: 'MALFORMED_URL', reason: 'Input cannot be parsed as a valid URL.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { isValid: false, error: 'UNSUPPORTED_PROTOCOL', reason: `Protocol "${parsed.protocol}" is not permitted. Only HTTP/HTTPS are allowed.` };
  }

  let host = parsed.hostname.toLowerCase();
  if (host.startsWith('[') && host.endsWith(']')) {
    host = host.slice(1, -1);
  }

  const decodedHost = iterativelyDecode(host);
  if (
    hasNulByte(host) ||
    hasNulByte(decodedHost) ||
    FULLWIDTH_DIGIT_REGEX.test(host) ||
    FULLWIDTH_DIGIT_REGEX.test(decodedHost) ||
    UNICODE_DOT_SEPARATOR_REGEX.test(host) ||
    UNICODE_DOT_SEPARATOR_REGEX.test(decodedHost)
  ) {
    return { isValid: false, error: 'HOSTNAME_ANOMALY', reason: 'Hostname contains illegal characters.' };
  }

  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa') ||
    host.endsWith('.lan') ||
    host.endsWith('.home') ||
    host.endsWith('.corp')
  ) {
    return { isValid: false, error: 'SSRF_INTERNAL_HOST', reason: 'Requests to internal hostnames or local domains are forbidden.' };
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const octets = [ipv4Match[1], ipv4Match[2], ipv4Match[3], ipv4Match[4]];
    for (const octet of octets) {
      if (octet.length > 1 && octet.startsWith('0')) {
        return { isValid: false, error: 'NON_CANONICAL_IPV4', reason: 'Leading zeros in IPv4 octet.' };
      }
      const num = parseInt(octet, 10);
      if (num < 0 || num > 255) {
        return { isValid: false, error: 'INVALID_IPV4_RANGE', reason: 'IPv4 octet outside valid range.' };
      }
    }

    const [o1, o2, o3] = octets.map((o) => parseInt(o, 10));
    if (isPrivateOrReservedIpv4(o1, o2, o3)) {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: `Access to private/reserved IP "${host}" is forbidden.` };
    }
  }

  if (host.includes(':')) {
    if (host === '::1' || host === '0:0:0:0:0:0:0:1') {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 loopback is forbidden.' };
    }
    if (host === '::' || host === '0:0:0:0:0:0:0:0') {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 unspecified address is forbidden.' };
    }
    if (/^fe[89ab][0-9a-f]?::?/i.test(host)) {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 link-local address is forbidden.' };
    }
    if (/^f[cd][0-9a-f]{2}:/i.test(host)) {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 unique local address is forbidden.' };
    }
    if (/^ff[0-9a-f]{2}:/i.test(host)) {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 multicast address is forbidden.' };
    }
    if (/^fec[0-9a-f]:/i.test(host)) {
      return { isValid: false, error: 'SSRF_PRIVATE_IP', reason: 'IPv6 site-local address is forbidden.' };
    }

    const mappedIpv4 = extractIpv4FromMappedIpv6(host);
    if (mappedIpv4) {
      const [o1, o2, o3] = mappedIpv4;
      if (isPrivateOrReservedIpv4(o1, o2, o3)) {
        return {
          isValid: false,
          error: 'SSRF_PRIVATE_IP',
          reason: `IPv4-mapped IPv6 address maps to private/reserved IP "${mappedIpv4.join('.')}".`,
        };
      }
    }
  }

  return { isValid: true, parsedUrl: parsed };
}

export function assertSafeUrl(inputUrl: string): URL {
  const result = validateSafeUrl(inputUrl);
  if (!result.isValid || !result.parsedUrl) {
    throw new Error(`[SecurityException] Unsafe URL rejected: ${result.error} - ${result.reason}`);
  }
  return result.parsedUrl;
}
