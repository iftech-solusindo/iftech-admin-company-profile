import type { ComponentProps } from "react";
import { Circle, CircleCheck } from "lucide-react";
import { passwordRules, type Errors } from "@/lib/validation";
import PasswordInput from "./passwordinput";
import { Field } from "./ui";

/** Error for the second field, to spread into a form's own errors. */
export function checkRepeat(values: {
  password: string;
  repeat: string;
}): Errors {
  return values.password !== values.repeat
    ? { repeat: "Isi sama persis dengan password di atas." }
    : {};
}

export default function NewPasswordFields({
  value,
  field,
  errors,
  optional,
}: {
  value: string;
  field: (name: "password" | "repeat") => ComponentProps<"input">;
  errors: Errors;
  /** When editing, an empty password keeps the current one. */
  optional: boolean;
}) {
  return (
    <>
      <Field
        name="password"
        label={optional ? "Password baru" : "Password"}
        required={!optional}
        error={errors.password}
        hint={
          optional && !value ? (
            "Kosongkan kalau password tidak diganti."
          ) : (
            <ul className="space-y-1">
              {passwordRules.map((rule) => {
                const met = rule.test(value);
                const Icon = met ? CircleCheck : Circle;
                return (
                  <li
                    key={rule.label}
                    className={`flex items-center gap-1.5 transition-colors duration-200 ${met ? "text-good" : ""}`}
                  >
                    <Icon aria-hidden="true" size={15} />
                    {rule.label}
                    {met && <span className="sr-only">, terpenuhi</span>}
                  </li>
                );
              })}
            </ul>
          )
        }
      >
        <PasswordInput {...field("password")} autoComplete="new-password" />
      </Field>

      <Field
        name="repeat"
        label="Ulangi password"
        required={!optional}
        error={errors.repeat}
      >
        <PasswordInput {...field("repeat")} autoComplete="new-password" />
      </Field>
    </>
  );
}
