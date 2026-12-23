interface BrandEmblemProps {
  compact?: boolean;
}

/**
 * Black & gold oval crest emblem inspired by the centered badge in the reference header & footer.
 */
export function BrandEmblem({ compact = false }: BrandEmblemProps) {
  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-full border-2 border-[#E5B84B] bg-[#141414] shadow-sm ${
        compact ? 'px-4 py-1' : 'px-5 py-1.5'
      }`}
    >
      <span className="text-[8px] font-semibold tracking-[0.25em] text-[#F5D076] uppercase leading-none">
        LIMOUSINE
      </span>
      <span
        className={`font-extrabold tracking-wide text-[#F5C642] uppercase leading-tight ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        HẢI HÀ VIP
      </span>
      <span className="text-[7px] font-medium tracking-[0.18em] text-[#E5B84B]/90 uppercase leading-none">
        24 CABIN
      </span>
    </div>
  );
}
