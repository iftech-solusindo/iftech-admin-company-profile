"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import ImageExtension from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Code,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  LoaderCircle,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { compressImage } from "@/lib/compress";
import { addArticleImage } from "@/lib/upload";
import { checkImage } from "@/lib/validation";

const extensions = [
  StarterKit.configure({
    link: { openOnClick: false, protocols: ["mailto", "tel"] },
  }),
  ImageExtension,
];

interface Tool {
  label: string;
  icon: LucideIcon;
  run: (editor: Editor) => void;
  active?: (editor: Editor) => boolean;
  enabled?: (editor: Editor) => boolean;
}

// The public site shows h1 as h2, so the editor offers h2 and h3.
const groups: Tool[][] = [
  [
    {
      label: "Judul bagian",
      icon: Heading2,
      run: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
      active: (editor) => editor.isActive("heading", { level: 2 }),
    },
    {
      label: "Subjudul",
      icon: Heading3,
      run: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
      active: (editor) => editor.isActive("heading", { level: 3 }),
    },
  ],
  [
    {
      label: "Tebal",
      icon: Bold,
      run: (editor) => editor.chain().focus().toggleBold().run(),
      active: (editor) => editor.isActive("bold"),
    },
    {
      label: "Miring",
      icon: Italic,
      run: (editor) => editor.chain().focus().toggleItalic().run(),
      active: (editor) => editor.isActive("italic"),
    },
    {
      label: "Garis bawah",
      icon: Underline,
      run: (editor) => editor.chain().focus().toggleUnderline().run(),
      active: (editor) => editor.isActive("underline"),
    },
    {
      label: "Coret",
      icon: Strikethrough,
      run: (editor) => editor.chain().focus().toggleStrike().run(),
      active: (editor) => editor.isActive("strike"),
    },
  ],
  [
    {
      label: "Daftar poin",
      icon: List,
      run: (editor) => editor.chain().focus().toggleBulletList().run(),
      active: (editor) => editor.isActive("bulletList"),
    },
    {
      label: "Daftar bernomor",
      icon: ListOrdered,
      run: (editor) => editor.chain().focus().toggleOrderedList().run(),
      active: (editor) => editor.isActive("orderedList"),
    },
    {
      label: "Kutipan",
      icon: Quote,
      run: (editor) => editor.chain().focus().toggleBlockquote().run(),
      active: (editor) => editor.isActive("blockquote"),
    },
    {
      label: "Blok kode",
      icon: Code,
      run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
      active: (editor) => editor.isActive("codeBlock"),
    },
    {
      label: "Garis pemisah",
      icon: Minus,
      run: (editor) => editor.chain().focus().setHorizontalRule().run(),
    },
  ],
  [
    {
      label: "Urungkan",
      icon: Undo2,
      run: (editor) => editor.chain().focus().undo().run(),
      enabled: (editor) => editor.can().undo(),
    },
    {
      label: "Ulangi",
      icon: Redo2,
      run: (editor) => editor.chain().focus().redo().run(),
      enabled: (editor) => editor.can().redo(),
    },
  ],
];

const toolClass =
  "flex h-9 w-9 items-center justify-center rounded-md text-body transition-colors duration-150 hover:bg-(--hover) hover:text-ink pointer-coarse:h-10 pointer-coarse:w-10 disabled:cursor-not-allowed disabled:opacity-35 aria-pressed:bg-brand/15 aria-pressed:text-accent";

function Toolbar({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const [address, setAddress] = useState<string | null>(null);
  const [picture, setPicture] = useState<{ file: File; alt: string } | null>(
    null,
  );
  const [preparing, setPreparing] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      tools: groups.map((group) =>
        group.map((tool) => ({
          active: tool.active?.(editor) ?? false,
          enabled: tool.enabled?.(editor) ?? true,
        })),
      ),
      link: editor.isActive("link"),
      canLink: editor.isActive("link") || !editor.state.selection.empty,
    }),
  });

  const valid = /^(https?:\/\/|mailto:|tel:)\S+$/i.test(address?.trim() ?? "");

  function applyLink() {
    const chain = editor.chain().focus().extendMarkRange("link");
    if (!address?.trim()) chain.unsetLink().run();
    else if (valid) chain.setLink({ href: address.trim() }).run();
    else return;
    setAddress(null);
  }

  async function pickPicture(picked: File | undefined) {
    if (!picked) return;
    setPreparing(true);
    const file = await compressImage(picked);
    setPreparing(false);
    const problem = checkImage(file);
    if (problem) {
      toast.error("Gambar tidak bisa dipakai", { description: problem });
      return;
    }
    setAddress(null);
    setPicture({ file, alt: "" });
  }

  function insertPicture() {
    if (!picture) return;
    const src = addArticleImage(picture.file);
    editor
      .chain()
      .focus()
      // The paragraph takes the cursor, so typing does not replace the image.
      .insertContent([
        { type: "image", attrs: { src, alt: picture.alt.trim() } },
        { type: "paragraph" },
      ])
      .run();
    setPicture(null);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      applyLink();
    } else if (event.key === "Escape") {
      setAddress(null);
      editor.commands.focus();
    }
  }

  return (
    <fieldset
      disabled={disabled}
      className="sticky top-14 z-10 min-w-0 border-b border-line bg-surface"
    >
      <div
        role="toolbar"
        aria-label="Format tulisan"
        className="flex flex-wrap gap-x-3 gap-y-1 px-3 py-2"
      >
        {groups.map((group, groupIndex) => (
          <div key={groupIndex} className="flex">
            {group.map(({ label, icon: Icon, run, active }, index) => {
              const current = state.tools[groupIndex][index];
              return (
                <button
                  key={label}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={active ? current.active : undefined}
                  disabled={!current.enabled}
                  onClick={() => run(editor)}
                  className={toolClass}
                >
                  <Icon aria-hidden="true" size={17} />
                </button>
              );
            })}
            {groupIndex === 1 && (
              <>
                <button
                  type="button"
                  title="Tautan (pilih teks dulu)"
                  aria-label="Tautan"
                  aria-pressed={state.link}
                  disabled={!state.canLink}
                  onClick={() => {
                    setPicture(null);
                    setAddress(editor.getAttributes("link").href ?? "https://");
                  }}
                  className={toolClass}
                >
                  <Link2 aria-hidden="true" size={17} />
                </button>
                <button
                  type="button"
                  title="Sisipkan gambar"
                  aria-label="Sisipkan gambar"
                  disabled={preparing}
                  onClick={() => fileInput.current?.click()}
                  className={toolClass}
                >
                  {preparing ? (
                    <LoaderCircle
                      aria-hidden="true"
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <ImagePlus aria-hidden="true" size={17} />
                  )}
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Pilih gambar artikel"
                  onChange={(event) => {
                    pickPicture(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </>
            )}
          </div>
        ))}
      </div>

      {picture && (
        <div className="note-enter flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
          <input
            autoFocus
            value={picture.alt}
            maxLength={200}
            onChange={(event) =>
              setPicture({ ...picture, alt: event.target.value })
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                insertPicture();
              } else if (event.key === "Escape") setPicture(null);
            }}
            aria-label="Keterangan gambar"
            placeholder="Keterangan gambar, untuk pembaca layar dan mesin pencari"
            className="input min-w-0 flex-1 basis-56"
          />
          <button
            type="button"
            onClick={() => setPicture(null)}
            className="button button-secondary"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={insertPicture}
            className="button button-primary"
          >
            Sisipkan
          </button>
        </div>
      )}

      {address !== null && (
        <div className="note-enter flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
          <input
            autoFocus
            type="url"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            onKeyDown={onKeyDown}
            aria-label="Alamat tautan"
            aria-invalid={address.trim() !== "" && !valid}
            placeholder="https://contoh.com"
            className="input min-w-0 flex-1 basis-56"
          />
          <button
            type="button"
            onClick={applyLink}
            disabled={address.trim() !== "" && !valid}
            className="button button-secondary"
          >
            {address.trim() ? "Pasang tautan" : "Lepas tautan"}
          </button>
        </div>
      )}
    </fieldset>
  );
}

export default function BlogEditor({
  id,
  initialContent,
  onChange,
  invalid,
  disabled,
}: {
  id: string;
  initialContent: string;
  onChange: (content: string) => void;
  invalid: boolean;
  disabled: boolean;
}) {
  const editor = useEditor({
    extensions,
    content: initialContent,
    immediatelyRender: false,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Isi artikel",
        class: "article min-h-96 px-4 py-4 leading-7 outline-none sm:px-5",
      },
    },
  });

  // Text typed while the article is being saved would be lost.
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  if (!editor) return <div className="skeleton h-96 rounded-none" />;

  return (
    <div
      aria-invalid={invalid}
      tabIndex={-1}
      onFocus={(event) => {
        if (event.target === event.currentTarget) editor.commands.focus();
      }}
      className={`border-t outline-none transition-colors duration-200 ${invalid ? "border-bad" : "border-line"}`}
    >
      <Toolbar editor={editor} disabled={disabled} />
      <EditorContent editor={editor} />
    </div>
  );
}

/** Read-only view. The editor schema drops markup the article cannot hold. */
export function ArticlePreview({ content }: { content: string }) {
  const editor = useEditor({
    extensions,
    content,
    editable: false,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "article break-words leading-8 outline-none" },
    },
  });
  return <EditorContent editor={editor} />;
}
