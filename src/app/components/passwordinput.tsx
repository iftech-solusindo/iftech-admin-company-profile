"use client";

import { useState, type ComponentProps } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordInput(props: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <>
      <div className="relative">
        <input
          {...props}
          type={visible ? "text" : "password"}
          onKeyUp={(event) => setCapsLock(event.getModifierState("CapsLock"))}
          className="input pr-11"
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? "Sembunyikan password" : "Tampilkan password"}
          aria-pressed={visible}
          className="icon-button absolute right-0.5 top-1/2 pointer-coarse:right-0 -translate-y-1/2"
        >
          <Icon aria-hidden="true" size={18} />
        </button>
      </div>
      {capsLock && (
        <p role="status" className="note-enter mt-2 text-sm text-warn">
          Caps Lock menyala.
        </p>
      )}
    </>
  );
}
