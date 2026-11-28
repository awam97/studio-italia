import { headers } from "next/headers";

// The Android and iOS apps (mobile/ in this repository) load the portal in a web view and add this marker to
// the browser's user agent, so pages can leave out what does not work inside an app.
export const NATIVE_APP_USER_AGENT_MARKER = "StudioItaliaApp";

export function isNativeAppUserAgent(userAgent: string | null | undefined) {
  return Boolean(userAgent && userAgent.includes(NATIVE_APP_USER_AGENT_MARKER));
}

export async function isNativeAppRequest() {
  return isNativeAppUserAgent((await headers()).get("user-agent"));
}
