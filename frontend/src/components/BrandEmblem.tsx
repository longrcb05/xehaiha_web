import { COMPANY_INFO } from '../data/busData';

interface BrandEmblemProps {
  variant?: 'header' | 'mobile' | 'footer';
  compact?: boolean;
}

export function BrandEmblem({ variant, compact = false }: BrandEmblemProps) {
  const resolvedVariant = variant ?? (compact ? 'mobile' : 'header');

  if (resolvedVariant === 'mobile') {
    return (
      <div className="inline-flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white p-0.5 shadow-xs">
          <img
            src={COMPANY_INFO.logoUrl}
            alt="Logo Hải Hà Limousine"
            className="h-full w-full object-contain"
          />
        </span>
        <div className="flex flex-col leading-none">
          <span className="text-sm font-extrabold tracking-tight text-[#1c1917] uppercase">
            Hải Hà
          </span>
          <span className="mt-0.5 text-[8.5px] font-bold tracking-[0.04em] whitespace-nowrap text-[#991b1b] uppercase">
            {COMPANY_INFO.slogan}
          </span>
        </div>
      </div>
    );
  }

  if (resolvedVariant === 'footer') {
    return (
      <div className="inline-flex items-center gap-3">
        <span className="flex h-13 w-13 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-md">
          <img
            src={COMPANY_INFO.logoUrl}
            alt="Logo Hộ kinh doanh xe khách Hải Hà"
            className="h-full w-full object-contain"
          />
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-xl font-extrabold tracking-tight text-white uppercase">
            Hải Hà
          </span>
          <span className="mt-0.5 text-[11px] font-semibold tracking-[0.1em] text-red-300 uppercase">
            {COMPANY_INFO.slogan}
          </span>
        </div>
      </div>
    );
  }

  // Desktop Sticky Glass Navbar Logo
  return (
    <div className="inline-flex items-center gap-2.5">
      <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl border border-stone-200 bg-white p-0.5 shadow-xs">
        <img
          src={COMPANY_INFO.logoUrl}
          alt="Logo Hải Hà Limousine"
          className="h-full w-full object-contain"
        />
      </span>
      <div className="flex flex-col leading-none">
        <span className="text-[18px] font-extrabold tracking-tight text-[#1c1917] uppercase">
          Hải Hà
        </span>
        <span className="mt-0.5 text-[9.5px] font-bold tracking-[0.06em] whitespace-nowrap text-[#991b1b] uppercase">
          {COMPANY_INFO.slogan}
        </span>
      </div>
    </div>
  );
}
