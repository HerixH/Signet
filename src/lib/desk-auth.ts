import { secp256k1 } from "@noble/curves/secp256k1";
import { keccak_256 } from "@noble/hashes/sha3";
import { bytesToHex } from "@noble/hashes/utils";

export function recoverAddress(message: string, signature: string): string | null {
  const compact = signature.trim().toLowerCase().replace(/^0x/, "");
  if (!/^[0-9a-f]{130}$/.test(compact)) return null;
  const parity = Number.parseInt(compact.slice(128), 16);
  const recovery = parity >= 27 ? parity - 27 : parity;
  if (recovery !== 0 && recovery !== 1) return null;
  try {
    const hash = personalHash(message);
    const point = secp256k1.Signature.fromCompact(compact.slice(0, 128)).addRecoveryBit(recovery).recoverPublicKey(hash);
    const uncompressed = point.toRawBytes(false);
    const digest = keccak_256(uncompressed.subarray(1));
    return `0x${bytesToHex(digest.subarray(12))}`;
  } catch {
    return null;
  }
}

function personalHash(message: string): Uint8Array {
  const body = new TextEncoder().encode(message);
  const prefix = new TextEncoder().encode(`\u0019Ethereum Signed Message:\n${body.length}`);
  const joined = new Uint8Array(prefix.length + body.length);
  joined.set(prefix);
  joined.set(body, prefix.length);
  return keccak_256(joined);
}
