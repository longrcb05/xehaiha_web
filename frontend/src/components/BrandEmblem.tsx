import { COMPANY_INFO } from '../data/busData';

interface BrandEmblemProps {
  variant?: 'header' | 'mobile' | 'footer';
  compact?: boolean;
}

export function BrandEmblem({ variant, compact = false }: BrandEmblemProps) {
  const resolvedVariant = variant ?? (compact ? 'mobile' : 'header');

  if (resolvedVariant === 'mobile') {
    return (
      <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 shadow-sm">
        <img
          src={COMPANY_INFO.logoUrl}
          alt="Logo Hải Hà Limousine"
          className="h-7 w-7 object-contain"
        />
        <span className="text-xs font-extrabold tracking-wide text-[#D60B15] uppercase">
          Hải Hà
        </span>
      </div>
    );
  }

  if (resolvedVariant === 'footer') {
    return (
      <div className="inline-flex items-center gap-2.5">
        <img
          src={COMPANY_INFO.logoUrl}
          alt="Logo Hộ kinh doanh xe khách Hải Hà"
          className="h-14 w-14 object-contain mix-blend-multiply"
        />
        <div className="flex flex-col leading-tight">
          <span className="text-base font-extrabold tracking-wide text-[#D60B15] uppercase">
            Hải Hà
          </span>
          <span className="text-[11px] font-semibold tracking-[0.16em] text-[#637280] uppercase">
            Limousine
          </span>
        </div>
      </div>
    );
  }

  // Desktop Header Notch (sits directly on the pure white centered shield notch)
  return (
    <div className="inline-flex items-center gap-2.5">
      <img
        src={COMPANY_INFO.logoUrl}
        alt="Logo Hải Hà Limousine"
        className="h-11 w-11 object-contain"
      />
      <div className="flex flex-col leading-none">
        <span className="text-[17px] font-extrabold tracking-wide text-[#D60B15] uppercase">
          HẢI HÀ
        </span>
        <span className="mt-0.5 text-[10px] font-semibold tracking-[0.2em] text-[#4A4A4A] uppercase">
          LIMOUSINE
        </span>
      </div>
    </div>
  );
}
