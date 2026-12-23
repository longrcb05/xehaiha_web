import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Calendar, Search } from 'lucide-react';
import { formatDateVi, formatVnd, getTodayIso, SCHEDULE_TRIPS } from '../data/busData';
import { useBooking } from '../context/BookingContext';
import type { ScheduleTrip } from '../types';

export function SchedulePage() {
  const [searchParams] = useSearchParams();
  const { openBooking, getOccupiedCabins } = useBooking();

  const [originQuery, setOriginQuery] = useState<string>(searchParams.get('origin') || '');
  const [destQuery, setDestQuery] = useState<string>(searchParams.get('destination') || '');
  const [selectedDate, setSelectedDate] = useState<string>(
    searchParams.get('date') || getTodayIso(),
  );

  const handleSwap = () => {
    setOriginQuery(destQuery);
    setDestQuery(originQuery);
  };

  const filteredTrips = useMemo(() => {
    const oq = originQuery.trim().toLowerCase();
    const dq = destQuery.trim().toLowerCase();

    return SCHEDULE_TRIPS.filter((trip) => {
      const routeOrigin =
        trip.direction === 'qb-dn' ? `quảng bình đồng hới ${trip.pickupPoint}` : `đà nẵng ${trip.pickupPoint}`;
      const routeDest =
        trip.direction === 'qb-dn' ? `đà nẵng ${trip.dropoffPoint}` : `quảng bình đồng hới ${trip.dropoffPoint}`;

      const matchOrigin = !oq || routeOrigin.toLowerCase().includes(oq);
      const matchDest = !dq || routeDest.toLowerCase().includes(dq);
      return matchOrigin && matchDest;
    });
  }, [originQuery, destQuery]);

  const qbToDn = filteredTrips.filter((t) => t.direction === 'qb-dn');
  const dnToQb = filteredTrips.filter((t) => t.direction === 'dn-qb');

  const renderGroupCard = (groupTitle: string, trips: ScheduleTrip[]) => {
    if (trips.length === 0) return null;
    return (
      <div className="mb-5 overflow-hidden rounded-xl border border-[#E5E7EB] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F3F4F6] bg-[#FFF7F5] px-5 py-2.5">
          <span className="text-sm font-semibold text-[#D60B15]">{groupTitle}</span>
          <span className="text-xs font-medium text-[#637280]">
            Ngày {formatDateVi(selectedDate)} · {trips.length} chuyến
          </span>
        </div>

        <div className="schedule-table-wrapper">
          <table className="schedule-table text-left text-[15px]">
            <caption className="sr-only">
              Lịch trình {groupTitle} ngày {formatDateVi(selectedDate)}
            </caption>
            <thead className="sr-only">
              <tr>
                <th>Tuyến xe &amp; Giờ chạy</th>
                <th>Điểm đón</th>
                <th>Điểm trả</th>
                <th>Loại xe</th>
                <th>Cabin trống</th>
                <th>Giá vé</th>
                <th>Đặt vé</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {trips.map((trip) => {
                const occupied = getOccupiedCabins(trip.id, selectedDate).size;
                const available = Math.max(0, trip.totalCabins - occupied);
                return (
                  <tr key={trip.id} className="transition-colors hover:bg-[#FFF7F5]/60">
                    <th scope="row" className="px-5 py-4 font-medium whitespace-nowrap">
                      <span className="block text-[15px] font-medium text-[#D60B15]">
                        {trip.pickupPoint} – {trip.direction === 'qb-dn' ? 'Đà Nẵng' : 'Đồng Hới'}
                      </span>
                      <span className="mt-0.5 block text-xs font-normal text-[#637280] tabular-nums">
                        Khởi hành: <strong className="text-[#111111]">{trip.departureTime}</strong> (Đến ~{trip.arrivalEstimate})
                      </span>
                    </th>
                    <td data-col="pickup" className="px-4 py-4 text-sm text-[#111111]">
                      {trip.pickupPoint}
                    </td>
                    <td data-col="dropoff" className="px-4 py-4 text-sm text-[#637280]">
                      {trip.dropoffPoint}
                    </td>
                    <td data-col="vehicle" className="px-4 py-4 text-sm text-[#111111] whitespace-nowrap">
                      {trip.vehicle}
                    </td>
                    <td data-col="seats" className="px-4 py-4 text-sm whitespace-nowrap tabular-nums">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          available > 0
                            ? 'bg-[#EEF6FF] text-[#1D4ED8]'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        Còn {available}/{trip.totalCabins}
                      </span>
                    </td>
                    <td
                      data-col="price"
                      className="px-4 py-4 text-[15px] font-semibold text-[#000000] whitespace-nowrap tabular-nums"
                    >
                      {formatVnd(trip.price)}
                    </td>
                    <td data-col="action" className="px-5 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={available === 0}
                        onClick={() => openBooking(trip, selectedDate)}
                        className="inline-flex min-h-9 w-full items-center justify-center rounded-full bg-[#F5232D] px-5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-[#D60B15] disabled:cursor-not-allowed disabled:bg-neutral-300 md:w-auto"
                      >
                        {available === 0 ? 'Hết cabin' : 'Chọn cabin'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white py-8 sm:py-10">
      <div className="mx-auto max-w-[1128px] px-4">
        {/* Top Pill Dual Search Bar matching /lich-trinh screenshot */}
        <search>
          <div className="mx-auto mb-6 flex max-w-[920px] flex-col items-center gap-3 md:flex-row">
            <div className="relative grid w-full flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#637280]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Nhập điểm đi"
                  placeholder="Nhập điểm đi (VD: Đồng Hới, Nhân Trạch...)"
                  value={originQuery}
                  onChange={(e) => setOriginQuery(e.target.value)}
                  className="h-11 w-full rounded-full border border-[#DDE2E8] bg-white pr-5 pl-11 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSwap}
                aria-label="Đổi điểm đi và điểm đến"
                className="z-10 mx-auto -my-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#DDE2E8] bg-white text-[#F5232D] shadow-xs transition-transform hover:scale-105 sm:absolute sm:top-1/2 sm:left-1/2 sm:my-0 sm:-translate-x-1/2 sm:-translate-y-1/2"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#637280] sm:left-6"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Nhập điểm đến"
                  placeholder="Nhập điểm đến (VD: Đà Nẵng, Đồng Hới...)"
                  value={destQuery}
                  onChange={(e) => setDestQuery(e.target.value)}
                  className="h-11 w-full rounded-full border border-[#DDE2E8] bg-white pr-5 pl-11 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none sm:pl-12"
                />
              </div>
            </div>

            <div className="relative w-full md:w-48">
              <Calendar
                className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#D60B15]"
                aria-hidden="true"
              />
              <input
                type="date"
                aria-label="Chọn ngày khởi hành"
                min={getTodayIso()}
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-11 w-full rounded-full border border-[#DDE2E8] bg-white pr-4 pl-10 text-sm font-medium text-[#111111] focus:border-[#F5232D] focus:outline-none"
              />
            </div>
          </div>
        </search>

        {/* Rounded Column Header Bar matching /lich-trinh screenshot (Desktop) */}
        <div className="mb-4 hidden grid-cols-12 items-center rounded-xl border border-[#E5E7EB] bg-white px-5 py-3.5 text-sm font-semibold text-[#111111] lg:grid">
          <div className="col-span-3">Tuyến xe</div>
          <div className="col-span-2">Điểm đón</div>
          <div className="col-span-2">Điểm trả</div>
          <div className="col-span-2">Loại xe</div>
          <div className="col-span-1">Cabin</div>
          <div className="col-span-1">Giá vé</div>
          <div className="col-span-1 text-right">Đặt vé</div>
        </div>

        {/* Grouped Route Cards */}
        {qbToDn.length === 0 && dnToQb.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#DDE2E8] bg-[#FFF7F5] p-10 text-center">
            <p className="text-base font-semibold text-[#111111]">
              Không tìm thấy chuyến xe phù hợp với điểm đi / điểm đến bạn nhập
            </p>
            <button
              type="button"
              onClick={() => {
                setOriginQuery('');
                setDestQuery('');
              }}
              className="mt-4 rounded-full bg-[#F5232D] px-6 py-2 text-sm font-medium text-white hover:bg-[#D60B15]"
            >
              Xem toàn bộ lịch trình
            </button>
          </div>
        ) : (
          <>
            {renderGroupCard('Tuyến Quảng Bình → Đà Nẵng', qbToDn)}
            {renderGroupCard('Tuyến Đà Nẵng → Quảng Bình', dnToQb)}
          </>
        )}
      </div>
    </div>
  );
}
