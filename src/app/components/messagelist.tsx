"use client";

import { useState } from "react";
import {
  Check,
  Download,
  Mail,
  MessageCircle,
  Phone,
  Trash2,
} from "lucide-react";
import { downloadCsv } from "@/lib/csv";
import { formatDateTime, formatRelative } from "@/lib/format";
import { api, sendJson, toastError } from "@/lib/request";
import { MESSAGE_STATUSES, type MessageStatus } from "@/lib/validation";
import { useSession } from "./adminlayout";
import { Dialog, useConfirmDelete } from "./dialog";
import {
  Badge,
  Empty,
  Filters,
  LoadError,
  PageHeader,
  RefreshButton,
  RowSkeletons,
  SearchInput,
} from "./ui";
import { useApi } from "./useapi";

interface Message {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string | null;
  message: string;
  status: MessageStatus;
  createdAt: string;
}

const tones = { NEW: "warn", READ: "neutral", REPLIED: "good" } as const;

function whatsappUrl(phone: string) {
  return `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "62")}`;
}

export default function MessageList() {
  const { data, setData, error, loading, reload } = useApi<{
    contactMessages: Message[];
  }>("/api/contact", 60_000);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Message | null>(null);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"ALL" | MessageStatus>("ALL");
  const { status: session } = useSession();
  const { ask, dialog } = useConfirmDelete();

  const messages = data?.contactMessages ?? [];
  const query = search.trim().toLowerCase();
  const shown = messages.filter(
    (message) =>
      (filter === "ALL" || message.status === filter) &&
      [
        message.name,
        message.email,
        message.phone,
        message.subject,
        message.message,
      ].some((text) => text?.toLowerCase().includes(query)),
  );

  async function setStatus(message: Message, status: MessageStatus) {
    try {
      await sendJson(`/api/contact/${message.id}`, "PATCH", { status });
      setSelected((current) =>
        current?.id === message.id ? { ...current, status } : current,
      );
      setData(
        (current) =>
          current && {
            contactMessages: current.contactMessages.map((item) =>
              item.id === message.id ? { ...item, status } : item,
            ),
          },
      );
      session.reload();
    } catch (problem) {
      toastError("Status pesan gagal disimpan", problem);
    }
  }

  function openMessage(message: Message) {
    setSelected(message);
    setOpen(true);
    if (message.status === "NEW") setStatus(message, "READ");
  }

  function exportCsv() {
    downloadCsv(`pesan-iftech-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["Diterima", "Status", "Nama", "Email", "Telepon", "Subjek", "Pesan"],
      ...shown.map((message) => [
        formatDateTime(message.createdAt),
        MESSAGE_STATUSES[message.status],
        message.name,
        message.email,
        message.phone ?? "",
        message.subject ?? "",
        message.message,
      ]),
    ]);
  }

  function askRemoval(message: Message) {
    ask({
      title: "Hapus pesan?",
      message: `Anda bisa memulihkan pesan dari ${message.name} lewat Tempat Sampah selama 30 hari.`,
      done: "Pesan dipindahkan ke tempat sampah",
      confirmLabel: "Pindahkan ke sampah",
      run: async () => {
        await api(`/api/contact/${message.id}`, { method: "DELETE" });
        setOpen(false);
        session.reload();
        setData(
          (current) =>
            current && {
              contactMessages: current.contactMessages.filter(
                (item) => item.id !== message.id,
              ),
            },
        );
      },
    });
  }

  return (
    <>
      <PageHeader
        title="Pesan Masuk"
        description="Pesan yang dikirim pengunjung lewat formulir kontak website."
      >
        <RefreshButton loading={loading} onClick={reload} />
        <button
          type="button"
          onClick={exportCsv}
          disabled={shown.length === 0}
          className="button button-secondary"
        >
          <Download aria-hidden="true" size={16} />
          Ekspor CSV
        </button>
      </PageHeader>

      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Filters
          label="Saring status pesan"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "ALL", label: "Semua", count: messages.length },
            ...Object.entries(MESSAGE_STATUSES).map(([value, label]) => ({
              value: value as MessageStatus,
              label,
              count: messages.filter((message) => message.status === value)
                .length,
            })),
          ]}
        />
        <SearchInput
          value={search}
          onChange={setSearch}
          label="Cari nama, email, isi pesan"
        />
      </div>

      <div className="panel overflow-hidden">
        {error && !data ? (
          <LoadError message={error} onRetry={reload} />
        ) : !data ? (
          <RowSkeletons />
        ) : shown.length === 0 ? (
          <Empty
            icon={Mail}
            title={messages.length ? "Tidak ada yang cocok" : "Belum ada pesan"}
          >
            {messages.length
              ? "Ubah kata pencarian atau pilih saringan Semua."
              : "Pesan dari formulir kontak website akan muncul di sini."}
          </Empty>
        ) : (
          <ul>
            {shown.map((message) => (
              <li
                key={message.id}
                className="flex items-center border-b border-line pr-3 transition-colors duration-150 last:border-0 hover:bg-(--hover)"
              >
                <button
                  type="button"
                  onClick={() => openMessage(message)}
                  className="grid min-w-0 flex-1 gap-x-6 gap-y-1 px-4 py-3 text-left text-sm sm:px-5 md:grid-cols-[13rem_1fr_7.5rem]"
                >
                  <span className="min-w-0">
                    <span
                      className={`block truncate ${message.status === "NEW" ? "font-semibold" : "font-medium"}`}
                    >
                      {message.name}
                    </span>
                    <span className="mt-0.5 block truncate text-body">
                      {message.email}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {message.subject || "Tanpa subjek"}
                    </span>
                    <span className="mt-0.5 block truncate text-body">
                      {message.message}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 md:flex-col md:items-end md:gap-1">
                    <time
                      dateTime={message.createdAt}
                      className="text-[13px] text-body"
                    >
                      {formatRelative(message.createdAt)}
                    </time>
                    <Badge tone={tones[message.status]}>
                      {MESSAGE_STATUSES[message.status]}
                    </Badge>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => askRemoval(message)}
                  aria-label={`Hapus pesan dari ${message.name}`}
                  title="Hapus"
                  className="icon-button icon-button-danger"
                >
                  <Trash2 aria-hidden="true" size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={selected?.subject || "Tanpa subjek"}
        variant="dialog-wide"
      >
        {selected && (
          <>
            <dl className="grid gap-4 border-b border-line pb-5 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="text-body">Pengirim</dt>
                <dd className="mt-0.5 break-words font-semibold">
                  {selected.name}
                </dd>
              </div>
              <div>
                <dt className="text-body">Diterima</dt>
                <dd className="mt-0.5 font-semibold">
                  {formatDateTime(selected.createdAt)}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-body">Email</dt>
                <dd className="mt-0.5 break-words font-semibold">
                  {selected.email}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-body">Telepon</dt>
                <dd className="mt-0.5 break-words font-semibold">
                  {selected.phone || "Tidak diisi"}
                </dd>
              </div>
            </dl>

            <p className="max-h-[45vh] overflow-y-auto whitespace-pre-line break-words py-5 leading-7">
              {selected.message}
            </p>

            <div className="flex flex-wrap gap-2">
              <a
                href={`mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(`Re: ${selected.subject || "Pesan Anda ke IFTECH Solusindo"}`)}`}
                className="button button-primary"
              >
                <Mail aria-hidden="true" size={16} />
                Balas lewat email
              </a>
              {selected.phone &&
                /\d{8}/.test(selected.phone.replace(/\D/g, "")) && (
                  <>
                    <a
                      href={whatsappUrl(selected.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="button button-secondary"
                    >
                      <MessageCircle aria-hidden="true" size={16} />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${selected.phone.replace(/[^\d+]/g, "")}`}
                      className="button button-secondary"
                    >
                      <Phone aria-hidden="true" size={16} />
                      Telepon
                    </a>
                  </>
                )}
              <button
                type="button"
                onClick={() =>
                  setStatus(
                    selected,
                    selected.status === "REPLIED" ? "READ" : "REPLIED",
                  )
                }
                className="button button-secondary sm:ml-auto"
              >
                <Check aria-hidden="true" size={16} />
                {selected.status === "REPLIED"
                  ? "Batal tandai dibalas"
                  : "Tandai sudah dibalas"}
              </button>
              <button
                type="button"
                onClick={() => askRemoval(selected)}
                className="button button-secondary"
              >
                <Trash2 aria-hidden="true" size={16} />
                Hapus
              </button>
            </div>
          </>
        )}
      </Dialog>
      {dialog}
    </>
  );
}
