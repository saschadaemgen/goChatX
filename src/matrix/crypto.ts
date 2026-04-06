// Dynamic import - NOT included in the initial bundle
export async function initCrypto(): Promise<unknown> {
  const { OlmMachine } = await import("@matrix-org/matrix-sdk-crypto-wasm");
  return OlmMachine;
}
