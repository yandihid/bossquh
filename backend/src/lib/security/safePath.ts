import * as path from 'path';

export interface SafePathValidationResult {
  isValid: boolean;
  resolvedPath?: string;
  error?: string;
}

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

export function validateSafePath(
  userInputPath: string,
  allowedRootDirs: string | string[]
): SafePathValidationResult {
  if (!userInputPath || typeof userInputPath !== 'string') {
    return { isValid: false, error: 'INVALID_PATH_INPUT' };
  }

  if (hasNulByte(userInputPath)) {
    return { isValid: false, error: 'NUL_BYTE_IN_PATH' };
  }

  const resolved = path.resolve(userInputPath);
  const bases = Array.isArray(allowedRootDirs) ? allowedRootDirs : [allowedRootDirs];

  const isAllowed = bases.some((base) => {
    const resolvedBase = path.resolve(base);
    const rel = path.relative(resolvedBase, resolved);
    return !rel.startsWith('..') && !path.isAbsolute(rel);
  });

  if (!isAllowed) {
    return { isValid: false, error: 'PATH_TRAVERSAL_DETECTED', resolvedPath: resolved };
  }

  return { isValid: true, resolvedPath: resolved };
}

export function assertSafePath(userInputPath: string, allowedRootDirs: string | string[]): string {
  const result = validateSafePath(userInputPath, allowedRootDirs);
  if (!result.isValid || !result.resolvedPath) {
    throw new Error(`[SecurityException] Unsafe path rejected: ${result.error}`);
  }
  return result.resolvedPath;
}
