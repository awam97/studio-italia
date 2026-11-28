import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./i18n/config";
import { prisma } from "./prisma";

// Each person's portal language, stored on their account so emails and other
// messages sent while they are away use it too.

export async function saveUserLocale(userId: string, locale: Locale) {
  if (process.env.NODE_ENV === "production") {
    await prisma.user.updateMany({ where: { id: userId, NOT: { locale } }, data: { locale } });
    return;
  }
  const { readLocalData, saveLocalData } = await import("./local-repository");
  const data = await readLocalData();
  const user = data.users.find((item) => item.id === userId);
  if (!user || user.locale === locale) return;
  user.locale = locale;
  await saveLocalData(data);
}

/** On sign-in, keeps the language the person is browsing in. Never blocks the sign-in. */
export async function rememberRequestLocale(userId: string) {
  try {
    const value = (await cookies()).get(LOCALE_COOKIE)?.value;
    if (isLocale(value)) await saveUserLocale(userId, value);
  } catch (error) {
    console.error("[locale] Could not save the language:", error);
  }
}

export const toLocale = (value: string | null | undefined): Locale => isLocale(value) ? value : DEFAULT_LOCALE;
