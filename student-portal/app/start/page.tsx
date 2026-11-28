import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthenticatedSession, getHomePath } from "../../lib/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// The mobile apps open this address on launch: signed-in people go straight to their portal, everyone else to sign in.
export default async function StartPage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect("/change-password");
  redirect(getHomePath(session.role));
}
