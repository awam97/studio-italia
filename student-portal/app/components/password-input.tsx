"use client";

import { useState, type InputHTMLAttributes } from "react";
import Icon from "./portal-icon";
import { useT } from "./i18n-provider";

/** Password field with a show/hide toggle. */
export default function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const t = useT();
  return <span className="password-input">
    <input {...props} type={visible ? "text" : "password"} />
    <button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? t("Hide password") : t("Show password")} aria-pressed={visible}><Icon name="eye" size={18} /></button>
  </span>;
}
