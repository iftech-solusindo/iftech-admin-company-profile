import Image from "next/image";

export default function Brand() {
  return (
    <span className="flex items-center gap-2.5">
      <Image
        src="/logo/iftech-logo.png"
        alt=""
        width={34}
        height={34}
        className="h-[34px] w-[34px] object-contain"
      />
      <span className="flex flex-col leading-none">
        <span className="text-lg font-semibold tracking-[-0.03em] text-brand">
          IFTECH
        </span>
        <span className="mt-[3px] text-[9px] font-medium tracking-[0.15em] text-ink">
          SOLUSINDO
        </span>
      </span>
    </span>
  );
}
