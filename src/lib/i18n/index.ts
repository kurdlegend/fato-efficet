import { ckbMessages, type StudioMessages } from "./ckb";
import { enMessages } from "./en";
import type { Locale } from "@/types/studio";

export const MESSAGES: Record<Locale, StudioMessages> = {
  ckb: ckbMessages,
  en: enMessages,
};

export function getDirection(locale: Locale): "rtl" | "ltr" {
  return locale === "ckb" ? "rtl" : "ltr";
}

export function formatMsg(
  template: string,
  vars: Record<string, string | number>,
): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
