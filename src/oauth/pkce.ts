import { createHash, randomBytes } from "node:crypto";

export interface PkcePair {
  verifier: string;
  challenge: string;
  method: "S256";
}

export function base64Url(buffer: Buffer): string {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

export function createCodeVerifier(bytes = 32): string {
  return base64Url(randomBytes(bytes));
}

export function createCodeChallenge(verifier: string): string {
  return base64Url(createHash("sha256").update(verifier).digest());
}

export function createPkcePair(): PkcePair {
  const verifier = createCodeVerifier();
  return {
    verifier,
    challenge: createCodeChallenge(verifier),
    method: "S256",
  };
}

export function verifyPkce(verifier: string, challenge: string): boolean {
  return createCodeChallenge(verifier) === challenge;
}

export function createState(): string {
  return base64Url(randomBytes(16));
}
