import "server-only";

const encode = (data: Uint8Array | string) => Buffer.from(data).toString("base64url");

// A push with no message body needs only a signed header, so no extra library is required.
export async function vapidHeader(endpoint: string, publicKey: string, privateKey: string, subject: string) {
  const point = Buffer.from(publicKey, "base64url");
  const key = await crypto.subtle.importKey("jwk",
    { kty: "EC", crv: "P-256", d: privateKey, x: encode(point.subarray(1, 33)), y: encode(point.subarray(33, 65)) },
    { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const body = `${encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))}.${encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: subject }))}`;
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body));
  return `vapid t=${body}.${encode(new Uint8Array(signature))}, k=${publicKey}`;
}

// Never throws: an alert that fails must not undo or hide an order.
export async function alertOtherParty(
  supabase: { rpc: (name: string, args: { p_order: string }) => PromiseLike<{ data: unknown }> }, order: string,
) {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  if (!publicKey || !privateKey || !subject) return;
  try {
    const { data } = await supabase.rpc("push_targets", { p_order: order });
    await Promise.allSettled(((data ?? []) as string[]).map(async (endpoint) => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { Authorization: await vapidHeader(endpoint, publicKey, privateKey, subject), TTL: "3600", Urgency: "high" },
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) console.warn("push rejected", response.status);
    }));
  } catch (error) {
    console.warn("push failed", error);
  }
}
