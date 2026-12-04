import { ShieldCheckIcon } from "@/components/icons/Icons";

interface AgeRestrictionNoticeProps {
  message?: string | null;
}

export default function AgeRestrictionNotice({
  message,
}: AgeRestrictionNoticeProps) {
  return (
    <div
      role="status"
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/55 p-5 text-center text-white backdrop-blur-md"
    >
      <div className="flex max-w-xs flex-col items-center gap-2">
        <ShieldCheckIcon className="h-8 w-8 text-white" />
        <p className="font-heading text-sm font-bold">
          {message || "You cannot view this content because of your age. You must be 18 or older."}
        </p>
      </div>
    </div>
  );
}
