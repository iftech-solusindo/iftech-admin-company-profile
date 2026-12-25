const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" });
const dateTime = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
});
const time = new Intl.DateTimeFormat("id-ID", { timeStyle: "medium" });
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
const relative = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });

export const formatDate = (value: string) => date.format(new Date(value));
export const formatDateTime = (value: string) =>
  dateTime.format(new Date(value));
export const formatTime = (value: string) => time.format(new Date(value));
export const formatNumber = (value: number) => number.format(value);

export function formatRelative(value: string): string {
  const seconds = (new Date(value).getTime() - Date.now()) / 1000;
  const minutes = Math.round(seconds / 60);
  if (minutes === 0) return "baru saja";
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(seconds / 3600);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  const days = Math.round(seconds / 86_400);
  return Math.abs(days) < 7 ? relative.format(days, "day") : formatDate(value);
}

export function formatBytes(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index =
    bytes < 1
      ? 0
      : Math.min(Math.floor(Math.log2(bytes) / 10), units.length - 1);
  return `${formatNumber(bytes / 1024 ** index)} ${units[index]}`;
}

export function formatDuration(since: string): string {
  const hours = Math.floor(
    (Date.now() - new Date(since).getTime()) / 3_600_000,
  );
  if (hours < 1) return "kurang dari 1 jam";
  return hours < 48 ? `${hours} jam` : `${Math.floor(hours / 24)} hari`;
}
