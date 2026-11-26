"use client";

import { useState, type InputHTMLAttributes } from "react";
import Icon from "./portal-icon";

/** Password field with a show/hide toggle. */
export default function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  return <span className="password-input">
    <input {...props} type={visible ? "text" : "password"} />
    <button type="button" className="password-toggle" onClick={() => setVisible((value) => !value)} aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible}><Icon name="eye" size={18} /></button>
  </span>;
}
