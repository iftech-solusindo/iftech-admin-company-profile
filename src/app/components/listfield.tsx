"use client";

import { useRef } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "./ui";

export default function ListField({
  name,
  label,
  hint,
  items,
  onChange,
  error,
  disabled,
  addLabel,
  placeholder,
  suggestions = [],
}: {
  name: string;
  label: string;
  hint?: string;
  items: string[];
  onChange: (items: string[]) => void;
  error?: string;
  disabled?: boolean;
  addLabel: string;
  placeholder: string;
  suggestions?: string[];
}) {
  const list = useRef<HTMLUListElement>(null);
  const rows = items.length > 0 ? items : [""];

  function add() {
    onChange([...rows, ""]);
    setTimeout(() =>
      list.current
        ?.querySelector<HTMLInputElement>("li:last-child input")
        ?.focus(),
    );
  }

  return (
    <Field name={name} label={label} hint={hint} error={error}>
      <ul ref={list} className="space-y-2">
        {rows.map((item, index) => (
          <li key={index} className="note-enter flex gap-1">
            <input
              id={index === 0 ? name : undefined}
              aria-label={`${label}, baris ${index + 1}`}
              aria-invalid={Boolean(error)}
              aria-describedby={`${name}-note`}
              value={item}
              disabled={disabled}
              placeholder={placeholder}
              list={suggestions.length > 0 ? `${name}-options` : undefined}
              onChange={(event) =>
                onChange(
                  rows.map((row, at) =>
                    at === index ? event.target.value : row,
                  ),
                )
              }
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                if (item.trim()) add();
              }}
              className="input"
            />
            <button
              type="button"
              disabled={disabled || (rows.length === 1 && !item)}
              onClick={() => onChange(rows.filter((_, at) => at !== index))}
              aria-label={`Hapus baris ${index + 1}`}
              className="icon-button icon-button-danger"
            >
              <Trash2 aria-hidden="true" size={17} />
            </button>
          </li>
        ))}
      </ul>

      {suggestions.length > 0 && (
        <datalist id={`${name}-options`}>
          {suggestions.map((option) => (
            <option key={option} value={option} />
          ))}
        </datalist>
      )}

      <button
        type="button"
        onClick={add}
        disabled={disabled}
        className="mt-1 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-accent hover:underline disabled:opacity-60"
      >
        <Plus aria-hidden="true" size={16} />
        {addLabel}
      </button>
    </Field>
  );
}
