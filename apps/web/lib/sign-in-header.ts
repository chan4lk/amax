import { gate } from "@amax/auth/gate";

/** Set by the proxy on every page request, over anything the client sent: where this page's visitor signs in. */
export const SIGN_IN_HEADER = "x-amax-sign-in";

export function withSignIn(url: URL, from: Headers): Headers {
  const headers = new Headers(from);
  const to = gate(url, false);
  if (to) headers.set(SIGN_IN_HEADER, to.pathname + to.search);
  else headers.delete(SIGN_IN_HEADER);
  return headers;
}
