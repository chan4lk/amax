import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Viewer } from "@amax/auth";
import { authEnabled } from "./server";
import { SIGN_IN_HEADER } from "./sign-in-header";
import { getViewer } from "./viewer";

/**
 * 214 AC-4: the signed-in viewer for an app page or its layout. A cookie can outlive its session (a request in flight at
 * sign-out sets it again), and the proxy trusts it for up to a minute; such a page goes to sign-in, by the address the
 * proxy worked out. null only in the guest preview, without a database.
 */
export async function pageViewer(): Promise<Viewer | null> {
  const viewer = await getViewer();
  if (viewer || !authEnabled()) return viewer;
  redirect((await headers()).get(SIGN_IN_HEADER) ?? "/signin");
}
