import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Armchair,
  ArrowUpRight,
  BarChart3,
  Bus,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Newspaper,
  PhoneCall,
  Plus,
  Power,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Ticket,
  Trash2,
  Unlock,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  COMPANY_INFO,
  formatDateVi,
  formatVnd,
  getTodayIso,
  LOWER_DECK_CABINS,
  NEWS_ARTICLES,
  POPULAR_ROUTE_GROUPS,
  UPPER_DECK_CABINS,
} from '../data/busData';
import { DEFAULT_CLIENT_SETTINGS, useBooking } from '../context/BookingContext';
import { api, ApiError } from '../services/api';
import { DatePickerField } from '../components/DatePickerField';
import { buildVietQrQuickLink, VIETQR_BANKS } from '../utils/vietqr';
import {
  printManifestSheet,
  printTicketReceipt,
  resolvePlateNumber,
} from '../utils/printTemplates';
import {
  generateStrongSecurityCode,
  getActiveChannelId,
  resetAdminCryptoChannel,
} from '../utils/adminCrypto';
import type {
  AdminOverviewData,
  AdminSecurityPolicy,
  AdminTripStatus,
  BookingTicket,
  ContactMessage,
  NewsArticle,
  ScheduleTrip,
  SystemSettings,
} from '../types';

const NEWS_IMAGE_OPTIONS = [
  { src: '/images/news-limousine-vip.jpg', label: 'Ảnh Limousine VIP ven biển' },
  { src: '/images/news-zalo-booking.jpg', label: 'Ảnh Zalo CSKH & Phản ánh' },
  { src: '/images/news-shuttle-donghoi.jpg', label: 'Ảnh Xe trung chuyển Đồng Hới' },
  { src: '/images/avata6.jpg', label: 'Ngoại thất xe Hải Hà (góc trái)' },
  { src: '/images/avata7.jpg', label: 'Ngoại thất xe Hải Hà (góc phải)' },
  { src: '/images/avata8.jpg', label: 'Toàn thân xe Hải Hà Mobihome' },
  { src: '/images/hero-banner.jpg', label: 'Banner 2 xe Hải Hà (Đồng Hới – Đà Nẵng)' },
];

const ADMIN_TOKEN_KEY = 'haiha_admin_token_v1';
const ADMIN_USER_KEY = 'haiha_admin_user_v1';

type AdminTab = 'overview' | 'seats' | 'bookings' | 'trips' | 'contacts' | 'news' | 'security';

function shiftIsoDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function maskPhoneText(phone: string, enabled: boolean): string {
  if (!enabled) return phone;
  const clean = phone.trim();
  if (clean.length < 6) return '***';
  return `${clean.slice(0, 4)}***${clean.slice(-3)}`;
}

function maskMoneyText(amount: number, enabled: boolean): string {
  if (!enabled) return formatVnd(amount);
  return '•••.•••đ';
}

function formatDateTimeVi(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

function buildOfflineOverview(
  trips: ScheduleTrip[],
  tickets: BookingTicket[],
  selectedDate: string,
  localLocks: Record<string, string[]>,
  localContacts: ContactMessage[],
  localNews: NewsArticle[],
  currentSettings: SystemSettings,
): AdminOverviewData {
  const confirmed = tickets.filter((b) => b.status === 'confirmed');
  const cancelled = tickets.filter((b) => b.status === 'cancelled');

  const tripsStatus: AdminTripStatus[] = trips.map((trip) => {
    const key = `${trip.id}::${selectedDate}`;
    const adminLockedCabins = localLocks[key] ?? [];
    const tripDateBookings = confirmed.filter(
      (b) => b.tripId === trip.id && b.travelDate === selectedDate,
    );
    const onlineBookedCabins = tripDateBookings.flatMap((b) => b.cabins);
    const occupiedSet = new Set<string>([
      ...trip.defaultBookedCabins,
      ...adminLockedCabins,
      ...onlineBookedCabins,
    ]);
    const occupiedCabins = Array.from(occupiedSet).sort();
    return {
      ...trip,
      occupiedCabins,
      adminLockedCabins,
      onlineBookedCabins,
      availableCount: Math.max(0, trip.totalCabins - occupiedCabins.length),
      occupancyRate: Math.round((occupiedCabins.length / trip.totalCabins) * 100),
      dateBookingsCount: tripDateBookings.length,
      dateRevenue: tripDateBookings.reduce((s, b) => s + b.totalPrice, 0),
    };
  });

  const totalCap = tripsStatus.reduce((s, t) => s + t.totalCabins, 0);
  const totalOcc = tripsStatus.reduce((s, t) => s + t.occupiedCabins.length, 0);

  const qbDn = confirmed.filter((b) => b.direction === 'qb-dn');
  const dnQb = confirmed.filter((b) => b.direction === 'dn-qb');

  const dateMap = new Map<string, { date: string; revenue: number; tickets: number; seats: number }>();
  for (const b of confirmed) {
    const cur = dateMap.get(b.travelDate) ?? { date: b.travelDate, revenue: 0, tickets: 0, seats: 0 };
    cur.revenue += b.totalPrice;
    cur.tickets += 1;
    cur.seats += b.cabins.length;
    dateMap.set(b.travelDate, cur);
  }

  return {
    selectedDate,
    health: {
      status: 'offline-local',
      service: 'local-browser-fallback',
      runtime: 'client-local',
      uptimeSeconds: 0,
      timestamp: new Date().toISOString(),
      totalTrips: trips.length,
      totalNews: localNews.length,
    },
    kpis: {
      totalRevenue: confirmed.reduce((s, b) => s + b.totalPrice, 0),
      dateRevenue: confirmed
        .filter((b) => b.travelDate === selectedDate)
        .reduce((s, b) => s + b.totalPrice, 0),
      totalBookings: tickets.length,
      confirmedBookings: confirmed.length,
      cancelledBookings: cancelled.length,
      totalBookedSeats: confirmed.reduce((s, b) => s + b.cabins.length, 0),
      occupancyRateForDate: totalCap > 0 ? Math.round((totalOcc / totalCap) * 100) : 0,
      totalContacts: localContacts.length,
      unreadContacts: localContacts.filter((c) => c.status === 'new').length,
    },
    revenueByDirection: {
      qbDn: {
        label: 'Quảng Bình → Đà Nẵng',
        revenue: qbDn.reduce((s, b) => s + b.totalPrice, 0),
        tickets: qbDn.length,
        seats: qbDn.reduce((s, b) => s + b.cabins.length, 0),
      },
      dnQb: {
        label: 'Đà Nẵng → Quảng Bình',
        revenue: dnQb.reduce((s, b) => s + b.totalPrice, 0),
        tickets: dnQb.length,
        seats: dnQb.reduce((s, b) => s + b.cabins.length, 0),
      },
    },
    revenueByDate: Array.from(dateMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7),
    tripsStatus,
    bookings: tickets,
    contacts: localContacts,
    news: localNews,
    lockedCabins: localLocks,
    settings: currentSettings,
  };
}

export function AdminPage() {
  const {
    trips: contextTrips,
    tickets: contextTickets,
    settings: contextSettings,
    refreshBookings,
    applySettingsLocally,
  } = useBooking();

  const [token, setToken] = useState<string>(() => {
    try {
      // Purge any legacy persistent localStorage admin tokens for tighter security
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
      window.localStorage.removeItem(ADMIN_USER_KEY);
      return window.sessionStorage.getItem(ADMIN_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [adminName, setAdminName] = useState<string>(() => {
    try {
      return window.sessionStorage.getItem(ADMIN_USER_KEY) || 'Nguyễn Nhật Hải';
    } catch {
      return 'Nguyễn Nhật Hải';
    }
  });

  // Layer 1 Security Code Gate State (in-memory only, never persisted)
  const [gateToken, setGateToken] = useState<string>('');
  const [securityCode, setSecurityCode] = useState<string>('');
  const [showSecurityCode, setShowSecurityCode] = useState<boolean>(false);
  const [gateError, setGateError] = useState<string>('');
  const [isVerifyingGate, setIsVerifyingGate] = useState<boolean>(false);

  // Layer 2 Admin Credentials Form State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Dashboard State (Default to Seat Map & Counter Sales for daily bus office efficiency)
  const [activeTab, setActiveTab] = useState<AdminTab>('seats');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso());
  const [selectedTripId, setSelectedTripId] = useState<string>('qb-dn-1100');
  const [selectedSeatDetail, setSelectedSeatDetail] = useState<{
    cabin: string;
    booking?: BookingTicket;
    state: 'online' | 'pending-hold' | 'admin-locked' | 'default-locked' | 'free';
  } | null>(null);
  const [selectedFreeCabins, setSelectedFreeCabins] = useState<string[]>([]);
  const [quickBookName, setQuickBookName] = useState('');
  const [quickBookPhone, setQuickBookPhone] = useState('');
  const [quickBookNote, setQuickBookNote] = useState('');
  const [isQuickBooking, setIsQuickBooking] = useState(false);
  const [showOverviewConfig, setShowOverviewConfig] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Offline local fallbacks
  const [localLocks, setLocalLocks] = useState<Record<string, string[]>>({});
  const [localContacts, setLocalContacts] = useState<ContactMessage[]>([]);
  const [localNews, setLocalNews] = useState<NewsArticle[]>(NEWS_ARTICLES);

  // Bookings Filters
  const [bookingSearch, setBookingSearch] = useState('');
  const [bookingStatusFilter, setBookingStatusFilter] = useState<
    'all' | 'confirmed' | 'pending_payment' | 'cancelled' | 'expired'
  >('all');
  const [bookingDirFilter, setBookingDirFilter] = useState<'all' | 'qb-dn' | 'dn-qb'>('all');

  // Trip Inline Editor State
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [tripDraft, setTripDraft] = useState<{
    price: string;
    departureTime: string;
    arrivalEstimate: string;
    pickupPoint: string;
    dropoffPoint: string;
    vehicle: string;
  }>({
    price: '',
    departureTime: '',
    arrivalEstimate: '',
    pickupPoint: '',
    dropoffPoint: '',
    vehicle: '',
  });

  // Settings & Manifest Crew State
  const [manifestDriver, setManifestDriver] = useState<string>('Tổng đài');
  const [manifestAssistant, setManifestAssistant] = useState<string>('');
  const [noticeDraft, setNoticeDraft] = useState<string>(contextSettings.onlineBookingNotice);
  const [qrBankId, setQrBankId] = useState<string>(contextSettings.vietQrBankId || 'MB');
  const [qrAccountNo, setQrAccountNo] = useState<string>(
    contextSettings.vietQrAccountNo || '0777887777',
  );
  const [qrAccountName, setQrAccountName] = useState<string>(
    contextSettings.vietQrAccountName || 'NGUYEN NHAT HAI',
  );
  const [qrTemplate, setQrTemplate] = useState<'compact2' | 'compact' | 'qr_only' | 'print'>(
    contextSettings.vietQrTemplate || 'compact2',
  );
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // Admin Manual Counter Booking Form State
  const [showManualBooking, setShowManualBooking] = useState<boolean>(false);
  const [manualTripId, setManualTripId] = useState<string>('qb-dn-1100');
  const [manualCabinsText, setManualCabinsText] = useState<string>('A8');
  const [manualName, setManualName] = useState<string>('');
  const [manualPhone, setManualPhone] = useState<string>('');
  const [manualNote, setManualNote] = useState<string>('');
  const [isCreatingManual, setIsCreatingManual] = useState<boolean>(false);

  // Create News Form State
  const [newsTitle, setNewsTitle] = useState('');
  const [newsCategory, setNewsCategory] = useState('Thông báo');
  const [newsImage, setNewsImage] = useState('/images/news-limousine-vip.jpg');
  const [newsExcerpt, setNewsExcerpt] = useState('');
  const [newsContent, setNewsContent] = useState('');
  const [isCreatingNews, setIsCreatingNews] = useState(false);

  // Security Center State
  const [secCurrentSecret, setSecCurrentSecret] = useState('');
  const [secNewCode, setSecNewCode] = useState('');
  const [secConfirmCode, setSecConfirmCode] = useState('');
  const [showSecNewCode, setShowSecNewCode] = useState(false);
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [policyMaxAttempts, setPolicyMaxAttempts] = useState<number>(5);
  const [policyLockoutMin, setPolicyLockoutMin] = useState<number>(15);
  const [policyIdleMin, setPolicyIdleMin] = useState<number>(15);
  const [maskSensitiveUi, setMaskSensitiveUi] = useState<boolean>(false);
  const [isSavingSecurity, setIsSavingSecurity] = useState<boolean>(false);
  const [activeCryptoChannel, setActiveCryptoChannel] = useState<string>('');

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const handleLogout = useCallback(() => {
    setToken('');
    setGateToken('');
    setSecurityCode('');
    setPassword('');
    setOverview(null);
    resetAdminCryptoChannel();
    setActiveCryptoChannel('');
    try {
      window.sessionStorage.removeItem(ADMIN_TOKEN_KEY);
      window.sessionStorage.removeItem(ADMIN_USER_KEY);
      window.localStorage.removeItem(ADMIN_TOKEN_KEY);
      window.localStorage.removeItem(ADMIN_USER_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Refs to prevent infinite polling loops, overlapping fetches, and form-draft clobbering
  const fallbackRef = useRef({
    contextTrips,
    contextTickets,
    localLocks,
    localContacts,
    localNews,
    contextSettings,
  });
  fallbackRef.current = {
    contextTrips,
    contextTickets,
    localLocks,
    localContacts,
    localNews,
    contextSettings,
  };
  const isOverviewFetchingRef = useRef(false);
  const consecutiveFailuresRef = useRef(0);
  const lastSettingsSigRef = useRef('');
  const lastSecuritySigRef = useRef('');
  const hasMountedTabRef = useRef(false);

  const loadOverview = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (isOverviewFetchingRef.current && silent) return;
      isOverviewFetchingRef.current = true;
      if (!silent) setIsLoading(true);
      try {
        const data = await api.adminGetOverview(token, selectedDate);
        consecutiveFailuresRef.current = 0;
        setOverview(data);
        if (data.settings) {
          applySettingsLocally(data.settings);
          const settingsSig = JSON.stringify(data.settings);
          if (settingsSig !== lastSettingsSigRef.current) {
            lastSettingsSigRef.current = settingsSig;
            setNoticeDraft(data.settings.onlineBookingNotice);
            setQrBankId(data.settings.vietQrBankId || 'MB');
            setQrAccountNo(data.settings.vietQrAccountNo || '0777887777');
            setQrAccountName(data.settings.vietQrAccountName || 'NGUYEN NHAT HAI');
            setQrTemplate(data.settings.vietQrTemplate || 'compact2');
          }
        }
        if (data.security) {
          const secSig = `${data.security.maxFailedAttempts}:${data.security.lockoutMinutes}:${data.security.idleTimeoutMinutes}:${data.security.maskSensitiveUi}`;
          if (secSig !== lastSecuritySigRef.current) {
            lastSecuritySigRef.current = secSig;
            setPolicyMaxAttempts(data.security.maxFailedAttempts);
            setPolicyLockoutMin(data.security.lockoutMinutes);
            setPolicyIdleMin(data.security.idleTimeoutMinutes);
            setMaskSensitiveUi(data.security.maskSensitiveUi);
          }
        }
        setActiveCryptoChannel(getActiveChannelId() || '');
        setIsBackendConnected(true);
        setLastSyncedAt(
          new Date().toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          }),
        );
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          handleLogout();
          setGateError('Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng xác thực lại.');
          return;
        }
        consecutiveFailuresRef.current += 1;
        // Only show disconnected banner after 2 consecutive failures or an explicit manual refresh
        if (!silent || consecutiveFailuresRef.current >= 2) {
          setIsBackendConnected(false);
        }
        if (!silent) {
          showToast(
            'error',
            'Mất kết nối máy chủ — giữ nguyên dữ liệu gần nhất, hệ thống sẽ tự kết nối lại.',
          );
        }
        const fb = fallbackRef.current;
        setOverview((prev) =>
          prev ??
          buildOfflineOverview(
            fb.contextTrips,
            fb.contextTickets,
            selectedDate,
            fb.localLocks,
            fb.localContacts,
            fb.localNews,
            fb.contextSettings,
          ),
        );
      } finally {
        isOverviewFetchingRef.current = false;
        if (!silent) setIsLoading(false);
      }
    },
    [token, selectedDate, handleLogout, applySettingsLocally],
  );

  useEffect(() => {
    if (!token) return;
    void loadOverview(false);
  }, [token, selectedDate, loadOverview]);

  // Refresh quietly when switching Admin tabs (skip initial mount to avoid double-fetch)
  useEffect(() => {
    if (!token) return;
    if (!hasMountedTabRef.current) {
      hasMountedTabRef.current = true;
      return;
    }
    void loadOverview(true);
  }, [activeTab, token, loadOverview]);

  // Auto-refresh quietly every 30s in background (pause when browser tab is hidden)
  useEffect(() => {
    if (!token) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOverview(true);
      }
    }, 30000);
    return () => window.clearInterval(id);
  }, [token, loadOverview]);

  // Idle auto-logout timer (protects unattended admin screen)
  useEffect(() => {
    if (!token) return;
    const timeoutMs = Math.max(5, policyIdleMin) * 60 * 1000;
    let timerId = window.setTimeout(() => {
      handleLogout();
      setGateError(`Phiên quản trị tự động khóa sau ${policyIdleMin} phút không thao tác.`);
    }, timeoutMs);

    const resetIdle = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => {
        handleLogout();
        setGateError(`Phiên quản trị tự động khóa sau ${policyIdleMin} phút không thao tác.`);
      }, timeoutMs);
    };

    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));
    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [token, policyIdleMin, handleLogout]);

  const handleVerifyGateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setGateError('');
    if (!securityCode.trim()) {
      setGateError('Vui lòng nhập mã bảo mật hệ thống.');
      return;
    }
    setIsVerifyingGate(true);
    try {
      const res = await api.adminVerifyGate(securityCode.trim());
      setGateToken(res.gateToken);
      setSecurityCode('');
      setShowSecurityCode(false);
      setLoginError('');
    } catch (err) {
      if (err instanceof ApiError) {
        setGateError(err.message);
      } else {
        setGateError('Không thể kết nối máy chủ bảo mật. Vui lòng thử lại sau.');
      }
    } finally {
      setIsVerifyingGate(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError('');
    if (!gateToken) {
      setLoginError('Vui lòng xác thực mã bảo mật hệ thống trước.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const res = await api.adminLogin(username, password, gateToken);
      setToken(res.token);
      setAdminName(res.admin.displayName);
      setGateToken('');
      setPassword('');
      setShowPassword(false);
      setIsBackendConnected(true);
      try {
        window.sessionStorage.setItem(ADMIN_TOKEN_KEY, res.token);
        window.sessionStorage.setItem(ADMIN_USER_KEY, res.admin.displayName);
      } catch {
        // ignore
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        // Gate expired or invalid -> force re-entering Layer 1 security code
        setGateToken('');
        setGateError(err.message);
      } else if (err instanceof ApiError) {
        setLoginError(err.message);
      } else {
        setLoginError('Không thể kết nối máy chủ xác thực quản trị. Vui lòng kiểm tra kết nối.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Filtered Bookings
  const filteredBookings = useMemo(() => {
    const list = overview?.bookings ?? [];
    const q = bookingSearch.trim().toLowerCase();
    return list.filter((b) => {
      if (bookingStatusFilter !== 'all' && b.status !== bookingStatusFilter) return false;
      if (bookingDirFilter !== 'all' && b.direction !== bookingDirFilter) return false;
      if (!q) return true;
      return (
        b.ticketCode.toLowerCase().includes(q) ||
        b.passengerName.toLowerCase().includes(q) ||
        b.passengerPhone.includes(q) ||
        b.cabins.join(',').toLowerCase().includes(q)
      );
    });
  }, [overview, bookingSearch, bookingStatusFilter, bookingDirFilter]);

  const activeTrip = useMemo(() => {
    const list = overview?.tripsStatus ?? [];
    return list.find((t) => t.id === selectedTripId) ?? list[0] ?? null;
  }, [overview, selectedTripId]);

  const activeTripBookings = useMemo(() => {
    if (!activeTrip || !overview) return [];
    return overview.bookings.filter(
      (b) =>
        b.status === 'confirmed' &&
        b.paymentStatus !== 'unpaid' &&
        b.tripId === activeTrip.id &&
        b.travelDate === selectedDate,
    );
  }, [activeTrip, overview, selectedDate]);

  const activeTripPendingHolds = useMemo(() => {
    if (!activeTrip || !overview) return [];
    return overview.bookings.filter(
      (b) =>
        b.status === 'pending_payment' &&
        b.tripId === activeTrip.id &&
        b.travelDate === selectedDate,
    );
  }, [activeTrip, overview, selectedDate]);

  // Actions
  const handleToggleBookingStatus = async (booking: BookingTicket) => {
    const nextStatus = booking.status === 'confirmed' ? 'cancelled' : 'confirmed';
    try {
      await api.adminUpdateBookingStatus(token, booking.ticketCode, nextStatus);
      showToast(
        'success',
        nextStatus === 'cancelled'
          ? `Đã hủy mã vé ${booking.ticketCode}.`
          : `Đã khôi phục mã vé ${booking.ticketCode}.`,
      );
      await Promise.all([loadOverview(true), refreshBookings()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể cập nhật trạng thái vé.');
    }
  };

  const handleDeleteBooking = async (ticketCode: string) => {
    if (!window.confirm(`Xóa vĩnh viễn mã vé ${ticketCode} khỏi hệ thống?`)) return;
    try {
      await api.adminDeleteBooking(token, ticketCode);
      showToast('success', `Đã xóa vé ${ticketCode}.`);
      await Promise.all([loadOverview(true), refreshBookings()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể xóa vé.');
    }
  };

  const handleToggleLockCabin = async (cabin: string) => {
    if (!activeTrip) return;
    if (!isBackendConnected) {
      const key = `${activeTrip.id}::${selectedDate}`;
      setLocalLocks((prev) => {
        const cur = new Set(prev[key] ?? []);
        if (cur.has(cabin)) cur.delete(cabin);
        else cur.add(cabin);
        return { ...prev, [key]: Array.from(cur).sort() };
      });
      showToast('success', `Đã cập nhật trạng thái khóa ghế ${cabin}.`);
      return;
    }

    try {
      const res = await api.adminToggleSeat(token, activeTrip.id, selectedDate, cabin);
      setSelectedFreeCabins((prev) => prev.filter((c) => c !== cabin));
      setSelectedSeatDetail({
        cabin,
        state: res.action === 'locked' ? 'admin-locked' : 'free',
      });
      showToast(
        'success',
        res.action === 'locked'
          ? `Đã khóa ghế ${cabin} (không mở bán online).`
          : `Đã mở khóa ghế ${cabin} — sẵn sàng bán vé.`,
      );
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể thay đổi trạng thái ghế.');
    }
  };

  const handleSeatClick = (cabin: string) => {
    if (!activeTrip) return;
    const customerBooking = activeTripBookings.find((b) => b.cabins.includes(cabin));
    if (customerBooking) {
      setSelectedFreeCabins([]);
      setSelectedSeatDetail({ cabin, booking: customerBooking, state: 'online' });
      return;
    }
    const pendingHold = activeTripPendingHolds.find((b) => b.cabins.includes(cabin));
    if (pendingHold) {
      setSelectedFreeCabins([]);
      setSelectedSeatDetail({ cabin, booking: pendingHold, state: 'pending-hold' });
      return;
    }
    const isAdminLocked = activeTrip.adminLockedCabins.includes(cabin);
    if (isAdminLocked) {
      setSelectedFreeCabins([]);
      setSelectedSeatDetail({ cabin, state: 'admin-locked' });
      return;
    }
    const isDefaultLocked = activeTrip.defaultBookedCabins.includes(cabin);
    if (isDefaultLocked) {
      setSelectedFreeCabins([]);
      setSelectedSeatDetail({ cabin, state: 'default-locked' });
      return;
    }

    // Empty cabin: toggle into multi-seat quick booking selection (no accidental locking!)
    setSelectedSeatDetail({ cabin, state: 'free' });
    setSelectedFreeCabins((prev) =>
      prev.includes(cabin) ? prev.filter((c) => c !== cabin) : [...prev, cabin].sort(),
    );
  };

  const handleQuickSeatBooking = async (e: FormEvent, shouldPrint = false) => {
    e.preventDefault();
    if (!activeTrip || isQuickBooking || selectedFreeCabins.length === 0) return;
    setIsQuickBooking(true);
    try {
      const created = await api.adminCreateBooking(token, {
        tripId: activeTrip.id,
        travelDate: selectedDate,
        cabins: selectedFreeCabins,
        passengerName: quickBookName.trim(),
        passengerPhone: quickBookPhone.trim(),
        passengerNote: quickBookNote.trim() || undefined,
      });
      setQuickBookName('');
      setQuickBookPhone('');
      setQuickBookNote('');
      setSelectedFreeCabins([]);
      setSelectedSeatDetail({
        cabin: created.cabins[0],
        booking: created,
        state: 'online',
      });
      showToast(
        'success',
        `Đã xuất vé ${created.ticketCode} (${created.cabins.join(', ')}) cho ${created.passengerName}!`,
      );
      if (shouldPrint) {
        printTicketReceipt({
          ticket: created,
          plateNumber: activeTrip.plateNumber,
          issuerName: adminName,
        });
      }
      await Promise.all([loadOverview(true), refreshBookings()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể xuất vé nhanh.');
    } finally {
      setIsQuickBooking(false);
    }
  };

  const startEditTrip = (trip: ScheduleTrip) => {
    setEditingTripId(trip.id);
    setTripDraft({
      price: String(trip.price),
      departureTime: trip.departureTime,
      arrivalEstimate: trip.arrivalEstimate,
      pickupPoint: trip.pickupPoint,
      dropoffPoint: trip.dropoffPoint,
      vehicle: trip.vehicle,
    });
  };

  const handleSaveTrip = async (tripId: string) => {
    const parsedPrice = Number(tripDraft.price.replace(/[^\d]/g, ''));
    if (Number.isNaN(parsedPrice) || parsedPrice < 50000) {
      showToast('error', 'Giá vé không hợp lệ (tối thiểu 50.000đ).');
      return;
    }
    try {
      await api.adminUpdateTrip(token, tripId, {
        price: parsedPrice,
        departureTime: tripDraft.departureTime,
        arrivalEstimate: tripDraft.arrivalEstimate,
        pickupPoint: tripDraft.pickupPoint,
        dropoffPoint: tripDraft.dropoffPoint,
        vehicle: tripDraft.vehicle,
      });
      setEditingTripId(null);
      showToast('success', 'Đã cập nhật thông tin chuyến xe & giá vé thành công.');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể cập nhật chuyến xe.');
    }
  };

  const handleToggleContactStatus = async (contact: ContactMessage) => {
    const nextStatus = contact.status === 'new' ? 'resolved' : 'new';
    if (!isBackendConnected) {
      setLocalContacts((prev) =>
        prev.map((c) => (c.id === contact.id ? { ...c, status: nextStatus } : c)),
      );
      return;
    }
    try {
      await api.adminUpdateContactStatus(token, contact.id, nextStatus);
      showToast(
        'success',
        nextStatus === 'resolved' ? 'Đã đánh dấu liên hệ là Đã xử lý.' : 'Đã chuyển lại Chờ xử lý.',
      );
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể cập nhật liên hệ.');
    }
  };

  const handleDeleteContact = async (id: string) => {
    if (!window.confirm('Xóa yêu cầu liên hệ này?')) return;
    try {
      await api.adminDeleteContact(token, id);
      showToast('success', 'Đã xóa yêu cầu liên hệ.');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể xóa liên hệ.');
    }
  };

  const handleCreateNews = async (e: FormEvent) => {
    e.preventDefault();
    if (isCreatingNews) return;
    setIsCreatingNews(true);
    try {
      if (!isBackendConnected) {
        const now = new Date();
        const item: NewsArticle = {
          id: `tin-${Date.now()}`,
          title: newsTitle.trim(),
          category: newsCategory,
          image: newsImage,
          date: `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`,
          excerpt: newsExcerpt.trim(),
          paragraphs: [newsContent.trim() || newsExcerpt.trim()],
        };
        setLocalNews((prev) => [item, ...prev]);
      } else {
        await api.adminCreateNews(token, {
          title: newsTitle,
          category: newsCategory,
          image: newsImage,
          excerpt: newsExcerpt,
          content: newsContent,
        });
      }
      setNewsTitle('');
      setNewsExcerpt('');
      setNewsContent('');
      showToast('success', 'Đã đăng bài viết mới lên website!');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể đăng bài viết.');
    } finally {
      setIsCreatingNews(false);
    }
  };

  const handleDeleteNews = async (id: string) => {
    if (!window.confirm('Xóa bài viết này khỏi website?')) return;
    try {
      await api.adminDeleteNews(token, id);
      showToast('success', 'Đã xóa bài viết.');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể xóa bài viết.');
    }
  };

  const currentSettings = overview?.settings ?? contextSettings ?? DEFAULT_CLIENT_SETTINGS;

  const handleToggleOnlineBooking = async () => {
    const nextEnabled = !currentSettings.onlineBookingEnabled;
    setIsSavingSettings(true);
    try {
      if (!isBackendConnected) {
        const updated: SystemSettings = {
          ...currentSettings,
          onlineBookingEnabled: nextEnabled,
          updatedAt: new Date().toISOString(),
        };
        applySettingsLocally(updated);
        setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
        showToast(
          'success',
          nextEnabled
            ? 'Đã BẬT chế độ bán vé online trên website (Local).'
            : 'Đã TẮT chế độ bán vé online trên website (Local).',
        );
        return;
      }
      const updated = await api.adminUpdateSettings(token, {
        onlineBookingEnabled: nextEnabled,
      });
      applySettingsLocally(updated);
      setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
      showToast(
        'success',
        nextEnabled
          ? 'Đã BẬT chế độ bán vé online trên website!'
          : 'Đã TẮT chế độ bán vé online — Khách hàng sẽ được hướng dẫn gọi 0905.619.619.',
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể đổi chế độ bán vé.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveBookingNotice = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = noticeDraft.trim();
    if (trimmed.length < 5) {
      showToast('error', 'Nội dung thông báo cần ít nhất 5 ký tự.');
      return;
    }
    setIsSavingSettings(true);
    try {
      if (!isBackendConnected) {
        const updated: SystemSettings = {
          ...currentSettings,
          onlineBookingNotice: trimmed,
          updatedAt: new Date().toISOString(),
        };
        applySettingsLocally(updated);
        setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
        showToast('success', 'Đã lưu thông báo tạm ngưng đặt vé (Local).');
        return;
      }
      const updated = await api.adminUpdateSettings(token, {
        onlineBookingNotice: trimmed,
      });
      applySettingsLocally(updated);
      setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
      showToast('success', 'Đã cập nhật thông báo tạm ngưng đặt vé online.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể lưu thông báo.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSaveVietQr = async (e: FormEvent) => {
    e.preventDefault();
    const cleanAcc = qrAccountNo.trim();
    const cleanName = qrAccountName.trim().toUpperCase();
    if (cleanAcc.length < 4) {
      showToast('error', 'Số tài khoản ngân hàng không hợp lệ.');
      return;
    }
    if (cleanName.length < 2) {
      showToast('error', 'Vui lòng nhập tên chủ tài khoản.');
      return;
    }
    setIsSavingSettings(true);
    try {
      if (!isBackendConnected) {
        const updated: SystemSettings = {
          ...currentSettings,
          vietQrBankId: qrBankId,
          vietQrAccountNo: cleanAcc,
          vietQrAccountName: cleanName,
          vietQrTemplate: qrTemplate,
          updatedAt: new Date().toISOString(),
        };
        applySettingsLocally(updated);
        setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
        showToast('success', 'Đã lưu cấu hình tài khoản VietQR (Local).');
        return;
      }
      const updated = await api.adminUpdateSettings(token, {
        vietQrBankId: qrBankId,
        vietQrAccountNo: cleanAcc,
        vietQrAccountName: cleanName,
        vietQrTemplate: qrTemplate,
      });
      applySettingsLocally(updated);
      setOverview((prev) => (prev ? { ...prev, settings: updated } : prev));
      showToast('success', `Đã cập nhật tài khoản VietQR (${updated.vietQrBankId} - ${updated.vietQrAccountNo})!`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể lưu cấu hình VietQR.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleTogglePaymentStatus = async (booking: BookingTicket) => {
    const nextPayment = booking.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    if (
      nextPayment === 'paid' &&
      !window.confirm(
        `Xác nhận bạn đã kiểm tra App MB Bank và nhận đủ ${formatVnd(booking.totalPrice)} cho mã ${booking.ticketCode} (${booking.passengerName})?`,
      )
    ) {
      return;
    }
    try {
      await api.adminUpdateBookingPayment(token, booking.ticketCode, nextPayment);
      showToast(
        'success',
        nextPayment === 'paid'
          ? `Đã duyệt thu tiền & xuất vé chính thức cho mã ${booking.ticketCode}!`
          : `Đã chuyển mã vé ${booking.ticketCode} về Chưa thanh toán.`,
      );
      await Promise.all([loadOverview(true), refreshBookings()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể cập nhật trạng thái thanh toán.');
    }
  };

  const handleManualCreateBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (isCreatingManual) return;
    const cabins = manualCabinsText
      .toUpperCase()
      .split(/[\s,;]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    if (cabins.length === 0) {
      showToast('error', 'Vui lòng nhập ít nhất 1 mã cabin (VD: A8 hoặc A8, B2).');
      return;
    }
    setIsCreatingManual(true);
    try {
      const created = await api.adminCreateBooking(token, {
        tripId: manualTripId,
        travelDate: selectedDate,
        cabins,
        passengerName: manualName,
        passengerPhone: manualPhone,
        passengerNote: manualNote,
      });
      setManualName('');
      setManualPhone('');
      setManualNote('');
      setShowManualBooking(false);
      showToast('success', `Đã tạo vé tại quầy ${created.ticketCode} (${created.cabins.join(', ')})!`);
      await Promise.all([loadOverview(true), refreshBookings()]);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể tạo vé mới.');
    } finally {
      setIsCreatingManual(false);
    }
  };

  const handleUpdateSecurityCode = async (e: FormEvent) => {
    e.preventDefault();
    if (secNewCode.trim().length < 8) {
      showToast('error', 'Mã bảo mật Bước 1 mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (secNewCode.trim() !== secConfirmCode.trim()) {
      showToast('error', 'Xác nhận mã bảo mật mới không khớp.');
      return;
    }
    setIsSavingSecurity(true);
    try {
      const updated: AdminSecurityPolicy = await api.adminUpdateSecurityCode(
        token,
        secCurrentSecret.trim(),
        secNewCode.trim(),
      );
      setOverview((prev) => (prev ? { ...prev, security: updated } : prev));
      setSecCurrentSecret('');
      setSecNewCode('');
      setSecConfirmCode('');
      setShowSecNewCode(false);
      showToast('success', 'Đã cập nhật Mã bảo mật Bước 1 (được mã hóa băm scrypt an toàn)!');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể đổi mã bảo mật.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleUpdateAdminPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdNew.trim().length < 8) {
      showToast('error', 'Mật khẩu quản trị mới phải có ít nhất 8 ký tự.');
      return;
    }
    if (pwdNew.trim() !== pwdConfirm.trim()) {
      showToast('error', 'Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setIsSavingSecurity(true);
    try {
      const updated = await api.adminUpdatePassword(token, pwdCurrent.trim(), pwdNew.trim());
      setOverview((prev) => (prev ? { ...prev, security: updated } : prev));
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      showToast('success', 'Đã đổi mật khẩu quản trị Bước 2 thành công!');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể đổi mật khẩu quản trị.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleSaveSecurityPolicy = async (e: FormEvent) => {
    e.preventDefault();
    setIsSavingSecurity(true);
    try {
      const updated = await api.adminUpdateSecurityPolicy(token, {
        maxFailedAttempts: policyMaxAttempts,
        lockoutMinutes: policyLockoutMin,
        idleTimeoutMinutes: policyIdleMin,
        maskSensitiveUi,
      });
      setOverview((prev) => (prev ? { ...prev, security: updated } : prev));
      showToast('success', 'Đã lưu chính sách bảo mật hệ thống!');
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể lưu chính sách bảo mật.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (
      !window.confirm(
        'Thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị? Bạn sẽ cần xác thực lại Mã bảo mật Bước 1 để đăng nhập lại.',
      )
    ) {
      return;
    }
    setIsSavingSecurity(true);
    try {
      await api.adminRevokeSessions(token);
      handleLogout();
      setGateError('Đã thu hồi toàn bộ phiên đăng nhập trên mọi thiết bị. Vui lòng xác thực lại.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể thu hồi phiên.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleClearLockouts = async () => {
    setIsSavingSecurity(true);
    try {
      const res = await api.adminClearLockouts(token);
      setOverview((prev) => (prev ? { ...prev, security: res.security } : prev));
      showToast('success', `Đã gỡ khóa tạm thời (${res.cleared} IP).`);
      await loadOverview(true);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Không thể xóa danh sách khóa IP.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleRotateCryptoKey = async () => {
    setIsSavingSecurity(true);
    try {
      const ch = await api.adminRotateCryptoChannel();
      setActiveCryptoChannel(ch?.channelId || '');
      showToast('success', 'Đã xoay vòng khóa mã hóa phiên ECDH P-256 / AES-256-GCM mới!');
    } catch {
      showToast('error', 'Không thể làm mới khóa mã hóa.');
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleExportCsv = () => {
    const rows = overview?.bookings ?? [];
    const header = [
      'MaVe',
      'Tuyen',
      'NgayDi',
      'GioChay',
      'Ghe',
      'TongTien',
      'HanhKhach',
      'SDT',
      'TrangThai',
      'ThanhToan',
      'GhiChu',
      'ThoiGianDat',
    ];
    const statusCsv = (s: BookingTicket['status']) =>
      s === 'confirmed'
        ? 'DaXacNhan'
        : s === 'pending_payment'
          ? 'GiuChoChoCK'
          : s === 'expired'
            ? 'HetHan'
            : 'DaHuy';
    const csvLines = [
      header.join(','),
      ...rows.map((b) =>
        [
          b.ticketCode,
          `"${b.routeLabel}"`,
          b.travelDate,
          b.departureTime,
          `"${b.cabins.join(' ')}"`,
          b.totalPrice,
          `"${b.passengerName.replace(/"/g, '""')}"`,
          `"${b.passengerPhone}"`,
          statusCsv(b.status),
          b.paymentStatus === 'paid' ? 'DaThuTien' : 'ChuaThuTien',
          `"${(b.passengerNote || '').replace(/"/g, '""')}"`,
          b.createdAt,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `haiha-bookings-${selectedDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Đã xuất file CSV báo cáo vé đặt!');
  };

  // ==================== 2-LAYER SECURITY GATE & LOGIN SCREEN ====================
  if (!token) {
    return (
      <div className="tl-navy-gradient flex min-h-dvh items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-stone-200/20 bg-white p-7 shadow-2xl sm:p-9">
          <div className="text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-stone-200 bg-white p-1.5 shadow-md">
              <img
                src={COMPANY_INFO.logoUrl}
                alt="Logo Hải Hà Limousine"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#991b1b] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {gateToken ? 'BƯỚC 2/2 · ĐĂNG NHẬP QUẢN TRỊ' : 'BƯỚC 1/2 · CỔNG BẢO MẬT NỘI BỘ'}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold text-[#1c1917]">
              Quản Trị Hệ Thống
            </h1>
            <p className="mt-1 text-sm text-gray-500">
              {gateToken
                ? 'Nhập tài khoản và mật khẩu quản trị viên để vào bảng điều khiển'
                : 'Khu vực hạn chế — vui lòng nhập mã bảo mật do quản trị viên hệ thống cấp'}
            </p>
          </div>

          {!gateToken ? (
            /* LAYER 1: SECRET SYSTEM ACCESS CODE */
            <form onSubmit={handleVerifyGateSubmit} autoComplete="off" className="mt-7 space-y-4">
              <div>
                <label
                  htmlFor="admin-security-code"
                  className="mb-1.5 block text-xs font-bold text-gray-600 uppercase"
                >
                  Mã bảo mật hệ thống
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#b91c1c]"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-security-code"
                    name="securityCode"
                    type={showSecurityCode ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="Nhập mã bảo mật nội bộ..."
                    value={securityCode}
                    onChange={(e) => setSecurityCode(e.target.value)}
                    className="h-12 w-full rounded-xl border border-stone-200 bg-stone-50 pr-11 pl-10 font-mono text-sm font-bold tracking-wider text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecurityCode((v) => !v)}
                    aria-label={showSecurityCode ? 'Ẩn mã bảo mật' : 'Hiện mã bảo mật'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:text-[#1c1917]"
                  >
                    {showSecurityCode ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {gateError && (
                <p
                  role="alert"
                  className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {gateError}
                </p>
              )}

              <button
                type="submit"
                disabled={isVerifyingGate}
                className="tl-btn-sky flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white disabled:opacity-65"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{isVerifyingGate ? 'Đang kiểm tra mã...' : 'Xác thực mã bảo mật'}</span>
              </button>

              <div className="rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-center text-[11px] leading-relaxed text-gray-500">
                <p>
                  Hệ thống áp dụng xác thực 2 lớp, mã hóa phiên HMAC-SHA256 và tự động khóa tạm
                  15 phút nếu nhập sai quá 5 lần.
                </p>
              </div>
            </form>
          ) : (
            /* LAYER 2: ADMIN CREDENTIALS LOGIN */
            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Đã mở khóa cổng bảo mật (5 phút)</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGateToken('');
                    setLoginError('');
                    setPassword('');
                  }}
                  className="font-bold text-stone-500 underline hover:text-[#b91c1c]"
                >
                  Khóa lại
                </button>
              </div>

              <div>
                <label
                  htmlFor="admin-username"
                  className="mb-1.5 block text-xs font-bold text-gray-600 uppercase"
                >
                  Tài khoản quản trị
                </label>
                <input
                  id="admin-username"
                  type="text"
                  required
                  autoFocus
                  autoComplete="username"
                  placeholder="Nhập tài khoản quản trị..."
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-12 w-full rounded-xl border border-stone-200 bg-stone-50 px-4 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="mb-1.5 block text-xs font-bold text-gray-600 uppercase"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Nhập mật khẩu quản trị..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 w-full rounded-xl border border-stone-200 bg-stone-50 pr-11 pl-4 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-gray-400 hover:text-[#1c1917]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {loginError && (
                <p
                  role="alert"
                  className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {loginError}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="tl-btn-sky flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white disabled:opacity-65"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                <span>{isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập Quản trị hệ thống'}</span>
              </button>
            </form>
          )}

          <div className="mt-6 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-[#b91c1c]"
            >
              ← Quay về trang chủ khách hàng
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ==================== AUTHENTICATED ADMIN CONSOLE ====================
  const navItems: {
    id: AdminTab;
    label: string;
    group: 'ops' | 'config';
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'seats', label: 'Bán vé & Sơ đồ ghế', group: 'ops', icon: Armchair },
    { id: 'overview', label: 'Tổng quan doanh thu', group: 'ops', icon: LayoutDashboard },
    {
      id: 'bookings',
      label: 'Danh sách vé đặt',
      group: 'ops',
      icon: Ticket,
      badge: overview?.kpis.confirmedBookings,
    },
    {
      id: 'contacts',
      label: 'Yêu cầu khách hàng',
      group: 'ops',
      icon: MessageSquare,
      badge: overview?.kpis.unreadContacts || undefined,
    },
    { id: 'trips', label: 'Lịch chạy & Giá vé', group: 'config', icon: Bus },
    { id: 'news', label: 'Tin tức website', group: 'config', icon: Newspaper },
    { id: 'security', label: 'Cài đặt & Bảo mật', group: 'config', icon: ShieldCheck },
  ];

  const maxChartRevenue = Math.max(
    ...(overview?.revenueByDate.map((d) => d.revenue) ?? [350000]),
    350000,
  );

  const renderDeckGrid = (title: string, cabins: string[]) => {
    if (!activeTrip) return null;
    return (
      <div className="rounded-2xl border border-stone-200/80 bg-stone-50/70 p-4">
        <h3 className="mb-3 text-center text-sm font-extrabold text-[#1c1917] uppercase">
          {title}
        </h3>
        <div className="grid grid-cols-2 gap-2.5">
          {cabins.map((cabin) => {
            const customerBooking = activeTripBookings.find((b) => b.cabins.includes(cabin));
            const pendingHold = activeTripPendingHolds.find((b) => b.cabins.includes(cabin));
            const isAdminLocked = activeTrip.adminLockedCabins.includes(cabin);
            const isDefaultLocked = activeTrip.defaultBookedCabins.includes(cabin);
            const isPickedForQuickBook = selectedFreeCabins.includes(cabin);
            const isSelected = selectedSeatDetail?.cabin === cabin || isPickedForQuickBook;

            let cardStyle =
              'border-stone-200 bg-white text-[#1c1917] hover:border-[#b91c1c] hover:bg-red-50/60';
            let statusLabel = 'Còn trống';

            if (customerBooking) {
              cardStyle = 'border-[#b91c1c] bg-[#b91c1c] text-white shadow-sm hover:bg-[#991b1b]';
              statusLabel = customerBooking.passengerName;
            } else if (pendingHold) {
              cardStyle =
                'border-dashed border-violet-400 bg-violet-50 text-violet-900 hover:bg-violet-100';
              statusLabel = `Chờ CK · ${pendingHold.passengerName}`;
            } else if (isAdminLocked || isDefaultLocked) {
              cardStyle =
                'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100';
              statusLabel = 'Đã khóa';
            } else if (isPickedForQuickBook) {
              cardStyle =
                'border-emerald-600 bg-emerald-50 text-emerald-950 shadow-xs';
              statusLabel = 'Đang chọn bán';
            }

            return (
              <button
                key={cabin}
                type="button"
                onClick={() => handleSeatClick(cabin)}
                className={`flex flex-col items-start rounded-xl border-2 p-2.5 text-left transition-all ${cardStyle} ${
                  isSelected ? 'ring-2 ring-[#1c1917] ring-offset-1' : ''
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span className="text-sm font-black tabular-nums">{cabin}</span>
                  {customerBooking ? (
                    <Users className="h-3.5 w-3.5 opacity-90" aria-hidden="true" />
                  ) : pendingHold ? (
                    <Clock className="h-3.5 w-3.5 text-violet-600" aria-hidden="true" />
                  ) : isAdminLocked || isDefaultLocked ? (
                    <Lock className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
                  ) : isPickedForQuickBook ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                  )}
                </div>
                <span className="mt-1 line-clamp-1 w-full text-[11px] font-semibold opacity-90">
                  {statusLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-dvh bg-[#f6f5f4] text-gray-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col bg-[#1c191b] text-stone-300 lg:flex">
        <div className="flex h-[73px] items-center gap-3 border-b border-[#2e2628] px-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1 shadow-xs">
            <img
              src={COMPANY_INFO.logoUrl}
              alt="Logo Hải Hà"
              className="h-full w-full object-contain"
            />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold text-white uppercase">Hải Hà</span>
            <span className="block text-[10px] font-bold tracking-wider text-red-300 uppercase">
              Quản lý nhà xe
            </span>
          </div>
        </div>

        <nav aria-label="Menu quản trị" className="flex-1 space-y-5 overflow-y-auto p-3.5">
          {(
            [
              { group: 'ops', title: 'Vận hành hằng ngày' },
              { group: 'config', title: 'Cấu hình nhà xe' },
            ] as const
          ).map((section) => (
            <div key={section.group}>
              <p className="mb-1.5 px-3 text-[10px] font-extrabold tracking-wider text-stone-500 uppercase">
                {section.title}
              </p>
              <div className="space-y-1">
                {navItems
                  .filter((i) => i.group === section.group)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                          active
                            ? 'bg-[#b91c1c] text-white shadow-md'
                            : 'text-stone-300 hover:bg-[#2c2426] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                              active ? 'bg-white/20 text-white' : 'bg-[#fbbf24] text-[#1c1917]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        <div className="space-y-2 border-t border-[#2e2628] p-4">
          <div className="rounded-xl bg-[#2a2224]/70 p-3 text-xs">
            <p className="truncate font-bold text-white">{adminName}</p>
            <p className="mt-0.5 text-stone-400">Tổng đài đặt vé: {COMPANY_INFO.hotline}</p>
          </div>
          <Link
            to="/"
            className="flex items-center justify-center gap-2 rounded-xl border border-stone-700 px-3 py-2 text-xs font-bold text-stone-300 transition-colors hover:bg-[#2c2426] hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Xem trang khách hàng</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-600 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean, Decluttered Top Bar */}
        <header className="sticky top-0 z-30 flex h-[73px] items-center justify-between gap-3 border-b border-stone-200 bg-white/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Mở menu quản trị"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-gray-200 text-gray-700 lg:hidden"
            >
              {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div>
              <h1 className="text-base font-extrabold text-[#1c1917] sm:text-lg">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <div className="flex items-center gap-2 text-[11px] font-semibold">
                <span
                  className={`inline-flex items-center gap-1.5 ${
                    isBackendConnected ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isBackendConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                  {isBackendConnected ? 'Hệ thống đang hoạt động' : 'Đang mất kết nối máy chủ'}
                </span>
                {lastSyncedAt && (
                  <span className="hidden text-gray-400 sm:inline">
                    · Cập nhật {lastSyncedAt}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Master Online Booking Toggle Switch */}
            <button
              type="button"
              role="switch"
              aria-checked={currentSettings.onlineBookingEnabled}
              disabled={isSavingSettings}
              onClick={() => void handleToggleOnlineBooking()}
              title={
                currentSettings.onlineBookingEnabled
                  ? 'Nhấn để TẮT bán vé online trên website'
                  : 'Nhấn để BẬT lại bán vé online trên website'
              }
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-xs font-extrabold transition-all disabled:opacity-60 ${
                currentSettings.onlineBookingEnabled
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Power className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {currentSettings.onlineBookingEnabled
                  ? 'Bán vé Online: BẬT'
                  : 'Bán vé Online: TẮT'}
              </span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                  currentSettings.onlineBookingEnabled ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                    currentSettings.onlineBookingEnabled ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMaskSensitiveUi((v) => !v)}
              title={
                maskSensitiveUi
                  ? 'Đang ẩn SĐT khách & doanh thu — bấm để hiện lại'
                  : 'Ẩn SĐT khách & doanh thu trên màn hình'
              }
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                maskSensitiveUi
                  ? 'border-[#b91c1c] bg-red-50 text-[#991b1b]'
                  : 'border-stone-200 bg-white text-gray-700 hover:border-stone-300'
              }`}
            >
              {maskSensitiveUi ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden md:inline">{maskSensitiveUi ? 'Đang ẩn SĐT' : 'Ẩn SĐT'}</span>
            </button>

            <button
              type="button"
              onClick={() => void loadOverview(false)}
              disabled={isLoading}
              title="Tải lại dữ liệu mới nhất"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-white text-gray-700 transition-colors hover:border-[#b91c1c] hover:text-[#b91c1c]"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('seats');
                showToast('success', 'Chọn ghế trống trên sơ đồ bên dưới để xuất vé tại quầy!');
              }}
              className="tl-btn-sky inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Bán vé quầy</span>
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="border-b border-gray-200 bg-[#1c191b] p-4 text-white lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold ${
                      activeTab === item.id ? 'bg-[#b91c1c] text-white' : 'bg-[#2a2325] text-stone-300'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <Link
                to="/"
                className="flex-1 rounded-xl border border-stone-700 py-2 text-center text-xs font-bold text-stone-200"
              >
                Trang khách
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex-1 rounded-xl bg-rose-600 py-2 text-center text-xs font-bold text-white"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toast && (
          <div className="fixed right-5 bottom-5 z-50">
            <div
              role="status"
              className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-bold text-white shadow-xl ${
                toast.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Main Workspace Body */}
        <main className="flex-1 p-4 sm:p-6">
          {/* ==================== TAB 1: OVERVIEW ==================== */}
          {activeTab === 'overview' && overview && (
            <div className="space-y-6">
              {/* Top KPI Cards — Executive Summary First */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase">Tổng doanh thu</span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#d97706]">
                      <Wallet className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#1c1917] tabular-nums">
                    {maskMoneyText(overview.kpis.totalRevenue, maskSensitiveUi)}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-600">
                    Ngày {formatDateVi(selectedDate)}:{' '}
                    {maskMoneyText(overview.kpis.dateRevenue, maskSensitiveUi)}
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      Vé đã bán thành công
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-[#991b1b]">
                      <Ticket className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#1c1917] tabular-nums">
                    {overview.kpis.confirmedBookings}{' '}
                    <span className="text-sm font-bold text-gray-400">
                      / {overview.kpis.totalBookings} đơn
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-semibold text-gray-500">
                    {overview.kpis.totalBookedSeats} ghế đã bán
                    {(overview.kpis.pendingPaymentBookings ?? 0) > 0
                      ? ` · ${overview.kpis.pendingPaymentBookings} chờ CK`
                      : ''}
                    {' · '}
                    {overview.kpis.cancelledBookings} hủy/hết hạn
                  </p>
                </div>

                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      Tỷ lệ lấp đầy ({formatDateVi(selectedDate)})
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                      <Activity className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#1c1917] tabular-nums">
                    {overview.kpis.occupancyRateForDate}%
                  </p>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="tl-sky-gradient h-full rounded-full transition-all"
                      style={{ width: `${overview.kpis.occupancyRateForDate}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('contacts')}
                  className="rounded-2xl border border-gray-100 bg-white p-5 text-left shadow-xs transition-colors hover:border-rose-200 hover:bg-rose-50/30"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-500 uppercase">
                      Tin nhắn khách cần xử lý
                    </span>
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                      <MessageSquare className="h-5 w-5" />
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black text-[#1c1917] tabular-nums">
                    {overview.kpis.unreadContacts}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-gray-500">
                    Tổng cộng {overview.kpis.totalContacts} liên hệ · Bấm để xem →
                  </p>
                </button>
              </div>

              {/* Charts + Direction Split Row */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Revenue Bar Chart */}
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs lg:col-span-7">
                  <div className="mb-5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-[#b91c1c]" />
                      <h2 className="text-base font-extrabold text-[#1c1917]">
                        Doanh thu theo ngày khởi hành
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-gray-400">Đơn vị: VNĐ</span>
                  </div>

                  {overview.revenueByDate.length === 0 ? (
                    <p className="py-12 text-center text-sm text-gray-400">
                      Chưa có dữ liệu doanh thu.
                    </p>
                  ) : (
                    <div className="flex h-52 items-end gap-3 pt-6">
                      {overview.revenueByDate.map((item) => {
                        const pct = Math.max(12, Math.round((item.revenue / maxChartRevenue) * 100));
                        return (
                          <div key={item.date} className="flex flex-1 flex-col items-center gap-2">
                            <span className="text-[11px] font-extrabold text-[#d97706] tabular-nums">
                              {Math.round(item.revenue / 1000)}k
                            </span>
                            <div className="flex h-36 w-full items-end justify-center">
                              <div
                                title={`${formatDateVi(item.date)}: ${formatVnd(item.revenue)} (${item.seats} ghế)`}
                                className="tl-sky-gradient w-full max-w-[44px] rounded-t-xl transition-all hover:brightness-110"
                                style={{ height: `${pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-bold text-gray-500 tabular-nums">
                              {formatDateVi(item.date).slice(0, 5)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Direction Split + Simple System Status */}
                <div className="space-y-5 lg:col-span-5">
                  <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                    <h2 className="mb-4 text-base font-extrabold text-[#1c1917]">
                      Tỷ trọng theo chiều chạy
                    </h2>
                    <div className="space-y-4">
                      {[overview.revenueByDirection.qbDn, overview.revenueByDirection.dnQb].map(
                        (dir, idx) => {
                          const total = Math.max(overview.kpis.totalRevenue, 1);
                          const pct = Math.round((dir.revenue / total) * 100);
                          return (
                            <div key={dir.label}>
                              <div className="mb-1 flex items-center justify-between text-xs font-bold">
                                <span className="text-[#1c1917]">{dir.label}</span>
                                <span className="text-[#d97706] tabular-nums">
                                  {formatVnd(dir.revenue)} ({dir.seats} ghế)
                                </span>
                              </div>
                              <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                                <div
                                  className={`h-full rounded-full ${
                                    idx === 0 ? 'bg-[#b91c1c]' : 'bg-[#fbbf24]'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  </div>

                  {/* Friendly System Summary */}
                  <div className="rounded-2xl border border-stone-800 bg-[#1c191b] p-5 text-white shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-sm font-extrabold">
                        <Server className="h-4 w-4 text-[#f3b8b8]" />
                        Tình trạng hệ thống
                      </span>
                      <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        Đang hoạt động
                      </span>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <div className="rounded-xl bg-white/10 p-2.5">
                        <dt className="text-stone-400">Lưu trữ dữ liệu</dt>
                        <dd className="mt-0.5 truncate font-bold">
                          {overview.health.storageMode === 'upstash-redis-cloud'
                            ? 'Cloud Redis (Bền vững)'
                            : overview.health.storageMode === 'vercel-tmp-json'
                              ? 'Tạm (/tmp) — Cần gắn DB'
                              : 'Máy chủ Local'}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/10 p-2.5">
                        <dt className="text-stone-400">Số chuyến / ngày</dt>
                        <dd className="mt-0.5 font-bold">{overview.health.totalTrips} chuyến</dd>
                      </div>
                      <div className="rounded-xl bg-white/10 p-2.5">
                        <dt className="text-stone-400">Tài khoản VietQR</dt>
                        <dd className="mt-0.5 truncate font-bold tabular-nums">
                          {qrBankId} · {qrAccountNo}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-white/10 p-2.5">
                        <dt className="text-stone-400">Bài viết Tin tức</dt>
                        <dd className="mt-0.5 font-bold">{overview.health.totalNews} bài</dd>
                      </div>
                    </dl>
                  </div>
                </div>
              </div>

              {/* Collapsible Online Booking & VietQR Settings Card (Clean by default) */}
              <div className="rounded-2xl border border-stone-200 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        currentSettings.onlineBookingEnabled
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm font-extrabold text-[#1c1917] sm:text-base">
                          Cài đặt bán vé Online & Tài khoản nhận tiền VietQR
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                            currentSettings.onlineBookingEnabled
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {currentSettings.onlineBookingEnabled
                            ? 'Đang mở bán online'
                            : 'Đang tạm tắt online'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-500">
                        VietQR hiện tại: <strong>{qrBankId}</strong> · STK{' '}
                        <strong className="tabular-nums">{qrAccountNo}</strong> ({qrAccountName})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowOverviewConfig((v) => !v)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-xs font-bold text-[#1c1917] hover:bg-stone-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showOverviewConfig ? 'Thu gọn cài đặt' : 'Chỉnh sửa cài đặt'}</span>
                  </button>
                </div>

                {showOverviewConfig && (
                  <div className="space-y-5 border-t border-stone-100 p-4 sm:p-5">
                    {/* Online Booking Toggle + Custom Notice */}
                    <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-extrabold text-[#1c1917]">
                            Trạng thái bán vé tự động trên Website
                          </p>
                          <p className="mt-0.5 text-xs text-gray-600">
                            Khi tắt, nút Đặt vé trên web sẽ hướng dẫn khách gọi Tổng đài{' '}
                            <strong>{COMPANY_INFO.hotline}</strong>. Nhân viên vẫn bán vé tại quầy
                            bình thường.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={currentSettings.onlineBookingEnabled}
                          disabled={isSavingSettings}
                          onClick={() => void handleToggleOnlineBooking()}
                          className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-xs font-extrabold text-white shadow-sm transition-all disabled:opacity-60 ${
                            currentSettings.onlineBookingEnabled
                              ? 'bg-rose-600 hover:bg-rose-700'
                              : 'bg-emerald-600 hover:bg-emerald-700'
                          }`}
                        >
                          <Power className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {currentSettings.onlineBookingEnabled
                              ? 'Tắt bán vé online'
                              : 'Bật lại bán vé online'}
                          </span>
                        </button>
                      </div>

                      <form
                        onSubmit={handleSaveBookingNotice}
                        className="mt-3 flex flex-col gap-2 border-t border-stone-200 pt-3 sm:flex-row sm:items-center"
                      >
                        <label htmlFor="admin-booking-notice" className="sr-only">
                          Thông báo hiển thị khi tạm ngưng bán vé online
                        </label>
                        <input
                          id="admin-booking-notice"
                          type="text"
                          value={noticeDraft}
                          onChange={(e) => setNoticeDraft(e.target.value)}
                          placeholder="Nội dung thông báo hiển thị cho khách khi tạm tắt bán vé online..."
                          className="h-10 flex-1 rounded-xl border border-gray-200 bg-white px-3.5 text-xs font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isSavingSettings}
                          className="tl-btn-sky inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold text-white disabled:opacity-60"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lưu thông báo</span>
                        </button>
                      </form>
                    </div>

                    {/* VietQR Account Settings + Live Preview */}
                    <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                      <form onSubmit={handleSaveVietQr} className="space-y-4 lg:col-span-8">
                        <div className="flex items-center gap-2">
                          <QrCode className="h-4 w-4 text-[#991b1b]" aria-hidden="true" />
                          <h3 className="text-sm font-extrabold text-[#1c1917]">
                            Tài khoản ngân hàng nhận chuyển khoản VietQR
                          </h3>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500 uppercase">
                              Ngân hàng nhận tiền
                            </label>
                            <select
                              value={qrBankId}
                              onChange={(e) => setQrBankId(e.target.value)}
                              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                            >
                              {VIETQR_BANKS.map((bank) => (
                                <option key={bank.id} value={bank.id}>
                                  {bank.name} ({bank.id})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500 uppercase">
                              Số tài khoản
                            </label>
                            <input
                              type="text"
                              required
                              value={qrAccountNo}
                              onChange={(e) => setQrAccountNo(e.target.value)}
                              placeholder="Nhập số tài khoản ngân hàng..."
                              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-[#1c1917] tabular-nums focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500 uppercase">
                              Tên chủ tài khoản (Không dấu)
                            </label>
                            <input
                              type="text"
                              required
                              value={qrAccountName}
                              onChange={(e) => setQrAccountName(e.target.value.toUpperCase())}
                              placeholder="NGUYEN NHAT HAI"
                              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-[#1c1917] uppercase focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500 uppercase">
                              Mẫu hiển thị QR
                            </label>
                            <select
                              value={qrTemplate}
                              onChange={(e) =>
                                setQrTemplate(
                                  e.target.value as 'compact2' | 'compact' | 'qr_only' | 'print',
                                )
                              }
                              className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-xs font-bold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                            >
                              <option value="compact2">Compact 2 (Đầy đủ thông tin & logo)</option>
                              <option value="compact">Compact (Gọn nhẹ)</option>
                              <option value="qr_only">QR Only (Chỉ mã QR)</option>
                              <option value="print">Print (Bản in quầy)</option>
                            </select>
                          </div>
                        </div>

                        <button
                          type="submit"
                          disabled={isSavingSettings}
                          className="tl-btn-sky inline-flex h-10 items-center gap-1.5 rounded-xl px-5 text-xs font-extrabold text-white disabled:opacity-60"
                        >
                          <Save className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Lưu cấu hình VietQR</span>
                        </button>

                        <details className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-gray-600">
                          <summary className="cursor-pointer font-bold text-[#1c1917]">
                            Thông tin kết nối Webhook tự động đối soát (dành cho kỹ thuật)
                          </summary>
                          <p className="mt-2">
                            Endpoint:{' '}
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#b91c1c]">
                              {typeof window !== 'undefined' ? window.location.origin : ''}/api/payments/webhook
                            </code>
                          </p>
                          <p className="mt-1">
                            Header xác thực:{' '}
                            <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] text-gray-800">
                              Authorization: Apikey haiha-vietqr-webhook-2026
                            </code>
                          </p>
                        </details>
                      </form>

                      <div className="flex flex-col items-center rounded-2xl border border-stone-200 bg-stone-50 p-4 text-center lg:col-span-4">
                        <span className="mb-2 text-[11px] font-extrabold text-[#b91c1c] uppercase">
                          Xem trước VietQR (350.000đ)
                        </span>
                        <div className="w-40 overflow-hidden rounded-xl border border-stone-200 bg-white p-1.5 shadow-xs">
                          <img
                            src={buildVietQrQuickLink({
                              bankId: qrBankId,
                              accountNo: qrAccountNo || '0777887777',
                              accountName: qrAccountName || 'NGUYEN NHAT HAI',
                              amount: 350000,
                              addInfo: 'HAIHA HH260315 0905619619',
                              template: qrTemplate,
                            })}
                            alt="Xem trước mã VietQR QuickLink"
                            className="h-auto w-full rounded-lg object-contain"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Recent Bookings Quick Table */}
              <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-[#1c1917]">
                    Đơn đặt vé mới nhất
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#b91c1c] hover:underline"
                  >
                    <span>Xem tất cả</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-100 text-xs font-bold text-gray-400 uppercase">
                        <th className="py-2.5 pr-4">Mã vé</th>
                        <th className="py-2.5 pr-4">Hành khách</th>
                        <th className="py-2.5 pr-4">Tuyến & Ngày chạy</th>
                        <th className="py-2.5 pr-4">Cabin</th>
                        <th className="py-2.5 pr-4">Tổng tiền</th>
                        <th className="py-2.5">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {overview.bookings.slice(0, 5).map((b) => (
                        <tr key={b.ticketCode} className="hover:bg-stone-50">
                          <td className="py-3 pr-4 font-extrabold text-[#1c1917] tabular-nums">
                            {b.ticketCode}
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-gray-900">{b.passengerName}</p>
                            <p className="text-xs text-gray-500 tabular-nums">
                              {maskPhoneText(b.passengerPhone, maskSensitiveUi)}
                            </p>
                          </td>
                          <td className="py-3 pr-4">
                            <p className="font-semibold text-gray-800">{b.routeLabel}</p>
                            <p className="text-xs text-gray-500 tabular-nums">
                              {formatDateVi(b.travelDate)} · {b.departureTime}
                            </p>
                          </td>
                          <td className="py-3 pr-4 font-bold text-[#b91c1c]">
                            {b.cabins.join(', ')}
                          </td>
                          <td className="py-3 pr-4 font-black text-[#d97706] tabular-nums">
                            {formatVnd(b.totalPrice)}
                          </td>
                          <td className="py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                b.status === 'confirmed'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : b.status === 'pending_payment'
                                    ? 'bg-violet-50 text-violet-800'
                                    : b.status === 'expired'
                                      ? 'bg-gray-100 text-gray-500'
                                      : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {b.status === 'confirmed'
                                ? 'Đã xác nhận'
                                : b.status === 'pending_payment'
                                  ? 'Chờ CK (10p)'
                                  : b.status === 'expired'
                                    ? 'Hết hạn'
                                    : 'Đã hủy'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Activity Audit Log */}
              {overview.activityLogs && overview.activityLogs.length > 0 && (
                <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                  <h2 className="mb-3 text-base font-extrabold text-[#1c1917]">
                    Nhật ký thao tác gần đây
                  </h2>
                  <ul className="divide-y divide-gray-100 text-xs">
                    {overview.activityLogs.slice(0, 6).map((log) => (
                      <li
                        key={log.id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-red-50 px-2 py-0.5 font-bold text-[#991b1b]">
                            {log.actor}
                          </span>
                          <span className="font-semibold text-gray-700">{log.detail}</span>
                        </div>
                        <span className="text-gray-400 tabular-nums">
                          {formatDateTimeVi(log.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: SEAT MAP & COUNTER BOOKING ==================== */}
          {activeTab === 'seats' && overview && (
            <div className="space-y-5">
              {/* Date + 4-Bus Selector Strip */}
              <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-xs sm:p-5">
                <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="w-48 sm:w-56">
                      <DatePickerField
                        id="admin-bms-date"
                        label="Ngày khởi hành"
                        compact
                        value={selectedDate}
                        onChange={(next) => {
                          setSelectedDate(next);
                          setSelectedFreeCabins([]);
                          setSelectedSeatDetail(null);
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pb-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(shiftIsoDate(selectedDate, -1));
                          setSelectedFreeCabins([]);
                          setSelectedSeatDetail(null);
                        }}
                        className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700 hover:bg-stone-100"
                      >
                        ← Hôm trước
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(getTodayIso());
                          setSelectedFreeCabins([]);
                          setSelectedSeatDetail(null);
                        }}
                        className={`h-10 rounded-xl border px-3 text-xs font-bold transition-colors ${
                          selectedDate === getTodayIso()
                            ? 'border-[#b91c1c] bg-red-50 text-[#991b1b]'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        Hôm nay
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(shiftIsoDate(selectedDate, 1));
                          setSelectedFreeCabins([]);
                          setSelectedSeatDetail(null);
                        }}
                        className="h-10 rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700 hover:bg-stone-100"
                      >
                        Ngày sau →
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (!activeTrip) return;
                      printManifestSheet({
                        trip: activeTrip,
                        travelDate: selectedDate,
                        bookings: activeTripBookings,
                        adminLockedCabins: activeTrip.adminLockedCabins,
                        driverName: manifestDriver,
                        assistantName: manifestAssistant,
                      });
                    }}
                    className="tl-btn-sky inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white"
                  >
                    <Printer className="h-4 w-4" />
                    <span>In phơi xe</span>
                  </button>
                </div>

                {/* Crew Info Row for Manifest Printout */}
                <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs">
                  <span className="font-extrabold text-[#1c1917]">Thông tin in phơi:</span>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-gray-600">
                    <span>Tài xế:</span>
                    <input
                      type="text"
                      value={manifestDriver}
                      onChange={(e) => setManifestDriver(e.target.value)}
                      placeholder="Tổng đài"
                      className="h-8 w-36 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-bold text-[#1c1917] focus:border-[#b91c1c] focus:outline-none"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-gray-600">
                    <span>Phụ xe:</span>
                    <input
                      type="text"
                      value={manifestAssistant}
                      onChange={(e) => setManifestAssistant(e.target.value)}
                      placeholder="(Tùy chọn)"
                      className="h-8 w-36 rounded-lg border border-gray-200 bg-white px-2.5 text-xs font-bold text-[#1c1917] focus:border-[#b91c1c] focus:outline-none"
                    />
                  </label>
                  {activeTrip?.plateNumber && (
                    <span className="ml-auto rounded-lg bg-white px-2.5 py-1 font-bold text-[#b91c1c] ring-1 ring-stone-200">
                      Số xe: {activeTrip.plateNumber}
                    </span>
                  )}
                </div>

                {/* Clean 4-Bus Selector Grid (All 4 buses visible side-by-side) */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {overview.tripsStatus.map((trip) => {
                    const active = activeTrip?.id === trip.id;
                    return (
                      <button
                        key={trip.id}
                        type="button"
                        onClick={() => {
                          setSelectedTripId(trip.id);
                          setSelectedFreeCabins([]);
                          setSelectedSeatDetail(null);
                        }}
                        className={`rounded-2xl border-2 p-3.5 text-left transition-all ${
                          active
                            ? 'border-[#b91c1c] bg-red-50/70 shadow-sm'
                            : 'border-stone-200 bg-stone-50/70 hover:border-stone-300 hover:bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-lg font-black text-[#1c1917] tabular-nums">
                            {trip.departureTime}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                              trip.occupancyRate >= 70
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-50 text-[#991b1b]'
                            }`}
                          >
                            {trip.occupiedCabins.length}/{trip.totalCabins} ghế
                          </span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#b91c1c]">
                            {trip.direction === 'qb-dn'
                              ? 'Quảng Bình → Đà Nẵng'
                              : 'Đà Nẵng → Quảng Bình'}
                          </span>
                          {trip.plateNumber && (
                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-gray-500 ring-1 ring-gray-200">
                              {trip.plateNumber}
                            </span>
                          )}
                        </div>
                        {trip.pickupStops && trip.pickupStops.length > 1 ? (
                          <p className="mt-1.5 line-clamp-2 text-[11px] leading-snug text-gray-500">
                            {trip.pickupStops.map((s) => `${s.location} ${s.time}`).join(' · ')}
                          </p>
                        ) : (
                          <p className="mt-1.5 truncate text-[11px] text-gray-500">
                            Đón: {trip.pickupPoint}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Trip Seat Map + Quick Action Panel & Manifest */}
              {activeTrip && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  {/* Interactive 2-Deck Cabin Map */}
                  <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs xl:col-span-7">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                      <div>
                        <h2 className="text-lg font-extrabold text-[#1c1917]">
                          Chuyến {activeTrip.departureTime} ·{' '}
                          {activeTrip.direction === 'qb-dn'
                            ? 'Quảng Bình → Đà Nẵng'
                            : 'Đà Nẵng → Quảng Bình'}
                        </h2>
                        <p className="text-xs text-gray-500">
                          {activeTrip.pickupPoint} → {activeTrip.dropoffPoint} · Giá{' '}
                          <strong className="text-[#d97706]">{formatVnd(activeTrip.price)}</strong>
                        </p>
                      </div>
                      <span className="rounded-xl bg-red-50 px-3 py-1.5 text-xs font-extrabold text-[#991b1b] tabular-nums">
                        Còn trống {activeTrip.availableCount} / {activeTrip.totalCabins} cabin
                      </span>
                    </div>

                    {/* Clean 4-Item Legend */}
                    <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-semibold text-stone-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 rounded bg-[#b91c1c]" /> Đã bán
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 rounded border-2 border-dashed border-violet-400 bg-violet-50" />{' '}
                        Chờ chuyển khoản
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 rounded border border-amber-400 bg-amber-100" />{' '}
                        Đã khóa
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-3.5 w-3.5 rounded border-2 border-stone-300 bg-white" />{' '}
                        Còn trống (bấm để chọn bán)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {renderDeckGrid('Tầng dưới (A1 – A12)', LOWER_DECK_CABINS)}
                      {renderDeckGrid('Tầng trên (B1 – B12)', UPPER_DECK_CABINS)}
                    </div>
                  </div>

                  {/* Right: Quick Action Panel + Trip Passenger Manifest */}
                  <div className="space-y-5 xl:col-span-5">
                    {/* Case 1: Empty seat(s) selected → 1-Click Quick Counter Booking or Lock */}
                    {selectedFreeCabins.length > 0 ? (
                      <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/40 p-5 shadow-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-extrabold text-emerald-950">
                              Bán vé nhanh tại quầy
                            </h3>
                            <p className="mt-0.5 text-xs text-emerald-800">
                              Đang chọn ghế:{' '}
                              <strong className="font-black">
                                {selectedFreeCabins.join(', ')}
                              </strong>{' '}
                              · Tổng{' '}
                              <strong className="font-black text-[#d97706] tabular-nums">
                                {formatVnd(selectedFreeCabins.length * activeTrip.price)}
                              </strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedFreeCabins([]);
                              setSelectedSeatDetail(null);
                            }}
                            className="rounded-lg px-2 py-1 text-xs font-bold text-stone-500 hover:bg-white hover:text-stone-800"
                          >
                            Bỏ chọn
                          </button>
                        </div>

                        <form
                          onSubmit={(e) => void handleQuickSeatBooking(e, false)}
                          className="mt-3.5 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <input
                              type="text"
                              required
                              value={quickBookName}
                              onChange={(e) => setQuickBookName(e.target.value)}
                              placeholder="Họ tên hành khách *"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-[#1c1917] focus:border-emerald-600 focus:outline-none"
                            />
                            <input
                              type="tel"
                              required
                              value={quickBookPhone}
                              onChange={(e) => setQuickBookPhone(e.target.value)}
                              placeholder="Số điện thoại *"
                              className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-[#1c1917] tabular-nums focus:border-emerald-600 focus:outline-none"
                            />
                          </div>
                          <input
                            type="text"
                            value={quickBookNote}
                            onChange={(e) => setQuickBookNote(e.target.value)}
                            placeholder="Điểm đón / Ghi chú trung chuyển (không bắt buộc)"
                            className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-xs font-semibold text-[#1c1917] focus:border-emerald-600 focus:outline-none"
                          />

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="submit"
                              disabled={isQuickBooking}
                              className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                              <span>{isQuickBooking ? 'Đang xuất...' : 'Xuất vé'}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isQuickBooking || !quickBookName.trim() || !quickBookPhone.trim()}
                              onClick={(e) => void handleQuickSeatBooking(e as unknown as FormEvent, true)}
                              className="tl-btn-sky inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold text-white disabled:opacity-50"
                            >
                              <Printer className="h-4 w-4" aria-hidden="true" />
                              <span>Xuất & In vé</span>
                            </button>
                          </div>
                        </form>

                        <div className="mt-3 flex items-center justify-between border-t border-emerald-200/70 pt-3 text-xs">
                          <span className="text-stone-600">Không muốn bán online ghế này?</span>
                          <button
                            type="button"
                            onClick={async () => {
                              for (const c of [...selectedFreeCabins]) {
                                await handleToggleLockCabin(c);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                          >
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              Khóa {selectedFreeCabins.length > 1 ? `${selectedFreeCabins.length} ghế` : `ghế ${selectedFreeCabins[0]}`}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : selectedSeatDetail ? (
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-extrabold text-[#1c1917] uppercase">
                            Chi tiết ghế {selectedSeatDetail.cabin}
                          </h3>
                          <button
                            type="button"
                            onClick={() => setSelectedSeatDetail(null)}
                            className="rounded-lg p-1 text-stone-400 hover:bg-white hover:text-stone-700"
                            aria-label="Đóng chi tiết ghế"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>

                        {selectedSeatDetail.booking ? (
                          <div className="mt-3 space-y-2 text-sm">
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-500">Mã vé</span>
                              <strong className="font-extrabold text-[#b91c1c] tabular-nums">
                                {selectedSeatDetail.booking.ticketCode}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-500">Hành khách</span>
                              <strong className="text-[#1c1917]">
                                {selectedSeatDetail.booking.passengerName}
                              </strong>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-500">Số điện thoại</span>
                              <a
                                href={`tel:${selectedSeatDetail.booking.passengerPhone}`}
                                className="font-bold text-[#b91c1c] tabular-nums underline"
                              >
                                {maskPhoneText(selectedSeatDetail.booking.passengerPhone, maskSensitiveUi)}
                              </a>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-stone-500">Ghế / Tổng tiền</span>
                              <strong className="text-[#d97706] tabular-nums">
                                {selectedSeatDetail.booking.cabins.join(', ')} ·{' '}
                                {formatVnd(selectedSeatDetail.booking.totalPrice)}
                              </strong>
                            </div>
                            {selectedSeatDetail.booking.passengerNote && (
                              <p className="rounded-lg bg-white px-2.5 py-1.5 text-xs text-gray-600 ring-1 ring-stone-200">
                                Ghi chú: {selectedSeatDetail.booking.passengerNote}
                              </p>
                            )}

                            {selectedSeatDetail.state === 'pending-hold' ? (
                              <div className="space-y-2 pt-2">
                                <p className="rounded-lg bg-violet-100 px-2.5 py-1.5 text-xs font-bold text-violet-900">
                                  Đang giữ chỗ chờ chuyển khoản (CHƯA NHẬN TIỀN — tự hủy sau 10 phút)
                                </p>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleTogglePaymentStatus(selectedSeatDetail.booking!)
                                    }
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Duyệt thu tiền</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeleteBooking(
                                        selectedSeatDetail.booking!.ticketCode,
                                      )
                                    }
                                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                  >
                                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Hủy giữ chỗ</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap gap-2 pt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    printTicketReceipt({
                                      ticket: selectedSeatDetail.booking!,
                                      plateNumber: activeTrip.plateNumber,
                                      issuerName: adminName,
                                    })
                                  }
                                  className="tl-btn-sky inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white"
                                >
                                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>In phiếu đặt chỗ</span>
                                </button>
                                <a
                                  href={`tel:${selectedSeatDetail.booking.passengerPhone}`}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-[#1c1917] hover:bg-stone-100"
                                >
                                  <PhoneCall className="h-3.5 w-3.5 text-[#b91c1c]" aria-hidden="true" />
                                  <span>Gọi khách</span>
                                </a>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const target = selectedSeatDetail.booking!;
                                    if (
                                      window.confirm(
                                        `Hủy mã vé ${target.ticketCode} (${target.passengerName} - ghế ${target.cabins.join(', ')})?`,
                                      )
                                    ) {
                                      void handleToggleBookingStatus(target);
                                      setSelectedSeatDetail(null);
                                    }
                                  }}
                                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                >
                                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Hủy vé</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ) : selectedSeatDetail.state === 'admin-locked' ? (
                          <div className="mt-3 space-y-3">
                            <p className="text-xs text-stone-600">
                              Ghế <strong>{selectedSeatDetail.cabin}</strong> hiện đang bị khóa (khách
                              không đặt được trên web).
                            </p>
                            <button
                              type="button"
                              onClick={() => void handleToggleLockCabin(selectedSeatDetail.cabin)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-extrabold text-white hover:bg-emerald-700"
                            >
                              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Mở khóa ghế {selectedSeatDetail.cabin}</span>
                            </button>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs text-stone-600">
                            Ghế <strong>{selectedSeatDetail.cabin}</strong> đang khóa mặc định cho
                            chuyến này.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-stone-300 bg-stone-50/60 p-4 text-xs leading-relaxed text-stone-600">
                        <p className="font-extrabold text-[#1c1917]">Hướng dẫn thao tác nhanh:</p>
                        <p className="mt-1">
                          • Bấm vào <strong>ghế trống</strong> để chọn và <strong>bán vé nhanh tại quầy</strong> hoặc <strong>khóa ghế</strong>.
                          <br />• Bấm vào <strong>ghế màu đỏ</strong> để xem thông tin khách, gọi điện hoặc in phiếu đặt chỗ.
                          <br />• Bấm vào <strong>ghế màu vàng</strong> để mở khóa lại ghế.
                        </p>
                      </div>
                    )}

                    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs">
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-base font-extrabold text-[#1c1917]">
                          Danh sách khách trên chuyến ({activeTripBookings.length} đơn)
                        </h3>
                        <span className="text-sm font-black text-[#d97706] tabular-nums">
                          {maskMoneyText(activeTrip.dateRevenue, maskSensitiveUi)}
                        </span>
                      </div>

                      {activeTripBookings.length === 0 ? (
                        <p className="rounded-xl bg-gray-50 py-8 text-center text-xs text-gray-400">
                          Chưa có vé nào cho chuyến {activeTrip.departureTime} ngày{' '}
                          {formatDateVi(selectedDate)}.
                        </p>
                      ) : (
                        <ul className="space-y-3">
                          {activeTripBookings.map((b) => (
                            <li
                              key={b.ticketCode}
                              className="rounded-xl border border-gray-100 bg-gray-50/70 p-3.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-extrabold text-[#1c1917]">
                                  {b.passengerName} ({b.ticketCode})
                                </span>
                                <span className="rounded-md bg-red-50 px-2 py-0.5 font-extrabold text-[#991b1b]">
                                  {b.cabins.join(', ')}
                                </span>
                              </div>
                              <div className="mt-1 flex items-center justify-between text-gray-500">
                                <a
                                  href={`tel:${b.passengerPhone}`}
                                  className="font-bold text-[#b91c1c] tabular-nums hover:underline"
                                >
                                  {maskPhoneText(b.passengerPhone, maskSensitiveUi)}
                                </a>
                                <div className="flex items-center gap-2">
                                  <span className="font-extrabold text-[#d97706] tabular-nums">
                                    {formatVnd(b.totalPrice)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      printTicketReceipt({
                                        ticket: b,
                                        plateNumber: activeTrip.plateNumber,
                                        issuerName: adminName,
                                      })
                                    }
                                    title={`In phiếu đặt chỗ ${b.ticketCode}`}
                                    className="inline-flex h-6 items-center gap-1 rounded-md border border-stone-200 bg-white px-2 text-[11px] font-bold text-[#991b1b] hover:bg-red-50"
                                  >
                                    <Printer className="h-3 w-3" aria-hidden="true" />
                                    <span>In vé</span>
                                  </button>
                                </div>
                              </div>
                              {b.passengerNote && (
                                <p className="mt-1.5 text-[11px] text-gray-500">
                                  {b.passengerNote}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 3: BOOKINGS MANAGER ==================== */}
          {activeTab === 'bookings' && overview && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-gray-400" />
                  <input
                    type="search"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Tìm theo mã vé, tên hành khách, SĐT hoặc mã ghế..."
                    className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pr-4 pl-10 text-sm focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={bookingStatusFilter}
                    onChange={(e) =>
                      setBookingStatusFilter(
                        e.target.value as
                          | 'all'
                          | 'confirmed'
                          | 'pending_payment'
                          | 'cancelled'
                          | 'expired',
                      )
                    }
                    className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 focus:border-[#b91c1c] focus:outline-none"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="confirmed">Đã xác nhận (Đã TT)</option>
                    <option value="pending_payment">Đang giữ chỗ chờ CK</option>
                    <option value="expired">Hết hạn (Tự hủy)</option>
                    <option value="cancelled">Đã hủy</option>
                  </select>

                  <select
                    value={bookingDirFilter}
                    onChange={(e) =>
                      setBookingDirFilter(e.target.value as 'all' | 'qb-dn' | 'dn-qb')
                    }
                    className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-gray-700 focus:border-[#b91c1c] focus:outline-none"
                  >
                    <option value="all">Tất cả chiều xe</option>
                    <option value="qb-dn">Quảng Bình → Đà Nẵng</option>
                    <option value="dn-qb">Đà Nẵng → Quảng Bình</option>
                  </select>

                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Xuất Excel / CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowManualBooking((p) => !p)}
                    className="tl-btn-sky inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{showManualBooking ? 'Đóng form tạo vé' : 'Tạo vé tại quầy'}</span>
                  </button>
                </div>
              </div>

              {/* Admin Counter / Hotline Booking Form */}
              {showManualBooking && (
                <form
                  onSubmit={handleManualCreateBooking}
                  className="rounded-2xl border border-stone-300 bg-stone-50 p-5 shadow-xs"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-[#1c1917] uppercase">
                      Tạo vé mới tại quầy / qua tổng đài (Ngày {formatDateVi(selectedDate)})
                    </h2>
                    <span className="text-xs font-semibold text-[#b91c1c]">
                      Hoạt động kể cả khi tạm tắt bán vé online
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <select
                      value={manualTripId}
                      onChange={(e) => setManualTripId(e.target.value)}
                      className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold text-[#1c1917]"
                    >
                      {overview.tripsStatus.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.departureTime} · {t.pickupPoint} ({Math.round(t.price / 1000)}k)
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={manualCabinsText}
                      onChange={(e) => setManualCabinsText(e.target.value)}
                      placeholder="Mã cabin (VD: A8, B2)"
                      className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-bold"
                    />
                    <input
                      type="text"
                      required
                      value={manualName}
                      onChange={(e) => setManualName(e.target.value)}
                      placeholder="Họ tên hành khách *"
                      className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold"
                    />
                    <input
                      type="tel"
                      required
                      value={manualPhone}
                      onChange={(e) => setManualPhone(e.target.value)}
                      placeholder="SĐT (VD: 0905619619) *"
                      className="h-10 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={isCreatingManual}
                      className="tl-btn-sky h-10 rounded-xl px-4 text-xs font-extrabold text-white disabled:opacity-60"
                    >
                      {isCreatingManual ? 'Đang tạo...' : 'Xác nhận xuất vé'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={manualNote}
                    onChange={(e) => setManualNote(e.target.value)}
                    placeholder="Ghi chú điểm đón trung chuyển TP. Đồng Hới hoặc ghi chú thêm..."
                    className="mt-2.5 h-9 w-full rounded-xl border border-gray-200 bg-white px-3 text-xs"
                  />
                </form>
              )}

              {/* Bookings Table */}
              <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead className="bg-gray-50/80 text-xs font-bold text-gray-500 uppercase">
                      <tr>
                        <th className="px-4 py-3">Mã vé & Thời gian</th>
                        <th className="px-4 py-3">Hành khách</th>
                        <th className="px-4 py-3">Hành trình</th>
                        <th className="px-4 py-3">Cabin & Tiền</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredBookings.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-sm text-gray-400">
                            Không có đơn đặt vé nào khớp với bộ lọc.
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((b) => (
                          <tr key={b.ticketCode} className="hover:bg-stone-50">
                            <td className="px-4 py-3.5 align-top">
                              <span className="font-extrabold text-[#1c1917] tabular-nums">
                                {b.ticketCode}
                              </span>
                              <p className="mt-0.5 text-[11px] text-gray-400">
                                {formatDateTimeVi(b.createdAt)}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <p className="font-bold text-gray-900">{b.passengerName}</p>
                              <div className="mt-1 flex items-center gap-2 text-xs">
                                <a
                                  href={`tel:${b.passengerPhone}`}
                                  className="inline-flex items-center gap-1 font-bold text-[#b91c1c] hover:underline tabular-nums"
                                >
                                  <PhoneCall className="h-3 w-3" />
                                  {maskPhoneText(b.passengerPhone, maskSensitiveUi)}
                                </a>
                                <a
                                  href={`https://zalo.me/${b.passengerPhone.replace(/[^\d]/g, '')}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="rounded bg-[#0068FF] px-1.5 py-0.5 text-[10px] font-bold text-white"
                                >
                                  Zalo
                                </a>
                              </div>
                            </td>
                            <td className="max-w-xs px-4 py-3.5 align-top">
                              <p className="font-bold text-[#1c1917]">
                                {b.routeLabel} · {b.departureTime}
                              </p>
                              <p className="text-xs font-semibold text-gray-500">
                                Ngày đi: {formatDateVi(b.travelDate)}
                              </p>
                              {b.passengerNote && (
                                <p className="mt-1 line-clamp-2 text-[11px] text-gray-500">
                                  {b.passengerNote}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <span className="inline-block rounded-md bg-red-50 px-2 py-0.5 text-xs font-extrabold text-[#991b1b]">
                                {b.cabins.join(', ')}
                              </span>
                              <p className="mt-1 font-black text-[#d97706] tabular-nums">
                                {formatVnd(b.totalPrice)}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <div className="flex flex-col items-start gap-1.5">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    b.status === 'confirmed'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : b.status === 'pending_payment'
                                        ? 'bg-violet-50 text-violet-800'
                                        : b.status === 'expired'
                                          ? 'bg-gray-100 text-gray-500'
                                          : 'bg-rose-50 text-rose-700'
                                  }`}
                                >
                                  {b.status === 'confirmed'
                                    ? 'Đã xác nhận'
                                    : b.status === 'pending_payment'
                                      ? 'Giữ chỗ chờ CK (10p)'
                                      : b.status === 'expired'
                                        ? 'Hết hạn (Tự hủy)'
                                        : 'Đã hủy'}
                                </span>
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                    b.paymentStatus === 'paid'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-gray-100 text-gray-500'
                                  }`}
                                >
                                  {b.paymentStatus === 'paid' ? 'Đã thu tiền' : 'Chưa nhận tiền'}
                                </span>
                                {b.supportRequestedAt && b.paymentStatus !== 'paid' && (
                                  <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                                    Khách yêu cầu kiểm tra CK
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right align-top">
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                {b.status === 'confirmed' && b.paymentStatus !== 'unpaid' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      printTicketReceipt({
                                        ticket: b,
                                        plateNumber: resolvePlateNumber(
                                          b.tripId,
                                          overview.tripsStatus,
                                        ),
                                        issuerName: adminName,
                                      })
                                    }
                                    title={`In phiếu đặt chỗ ${b.ticketCode}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-xs font-bold text-[#991b1b] hover:bg-red-50"
                                  >
                                    <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>In vé</span>
                                  </button>
                                )}
                                {(b.status === 'confirmed' || b.status === 'pending_payment') && (
                                  <button
                                    type="button"
                                    onClick={() => void handleTogglePaymentStatus(b)}
                                    title={
                                      b.paymentStatus === 'paid'
                                        ? 'Đánh dấu chưa thanh toán'
                                        : 'Xác nhận đã nhận tiền trên App MB Bank & xuất vé'
                                    }
                                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                                      b.paymentStatus === 'paid'
                                        ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                    }`}
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>
                                      {b.paymentStatus === 'paid' ? 'Bỏ duyệt' : 'Duyệt thu tiền'}
                                    </span>
                                  </button>
                                )}
                                {(b.status === 'confirmed' ||
                                  (b.status === 'cancelled' && b.paymentStatus === 'paid')) && (
                                  <button
                                    type="button"
                                    onClick={() => void handleToggleBookingStatus(b)}
                                    title={b.status === 'confirmed' ? 'Hủy vé' : 'Khôi phục vé'}
                                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold ${
                                      b.status === 'confirmed'
                                        ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                        : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                  >
                                    {b.status === 'confirmed' ? (
                                      <>
                                        <XCircle className="h-3.5 w-3.5" /> Hủy
                                      </>
                                    ) : (
                                      <>
                                        <RotateCcw className="h-3.5 w-3.5" /> Khôi phục
                                      </>
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteBooking(b.ticketCode)}
                                  aria-label={`Xóa vé ${b.ticketCode}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 4: TRIPS & PRICING ==================== */}
          {activeTab === 'trips' && overview && (
            <div className="space-y-5">
              {/* Listed Segment Pricing Reference */}
              <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
                <div className="mb-3 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-[#d97706]" aria-hidden="true" />
                  <h2 className="text-sm font-extrabold text-[#1c1917] uppercase">
                    Bảng giá niêm yết theo chặng đang áp dụng
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_ROUTE_GROUPS.flatMap((g) =>
                    g.items.map((item) => (
                      <span
                        key={`${g.id}-${item.destination}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-bold text-[#1c1917]"
                      >
                        <span>
                          {g.origin} → {item.destination}
                        </span>
                        <strong className="text-[#d97706] tabular-nums">
                          {formatVnd(item.price)}
                        </strong>
                      </span>
                    )),
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {overview.tripsStatus.map((trip) => {
                const isEditing = editingTripId === trip.id;
                return (
                  <div
                    key={trip.id}
                    className="rounded-2xl border border-gray-100 bg-white p-5 shadow-xs"
                  >
                    {!isEditing ? (
                      <>
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="inline-block rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-extrabold text-[#991b1b]">
                              {trip.direction === 'qb-dn'
                                ? 'Quảng Bình → Đà Nẵng'
                                : 'Đà Nẵng → Quảng Bình'}
                            </span>
                            <h3 className="mt-1.5 flex items-center gap-2 text-lg font-extrabold text-[#1c1917] tabular-nums">
                              <Clock className="h-4 w-4 text-[#b91c1c]" />
                              {trip.departureTime} → {trip.arrivalEstimate}
                            </h3>
                            <p className="mt-1 text-xs text-gray-500">
                              {trip.pickupPoint} → {trip.dropoffPoint}
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-gray-600">
                              {trip.vehicle}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-black text-[#d97706] tabular-nums">
                              {formatVnd(trip.price)}
                            </p>
                            <button
                              type="button"
                              onClick={() => startEditTrip(trip)}
                              className="mt-2 inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-bold text-[#991b1b] hover:border-[#b91c1c] hover:bg-[#b91c1c] hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Chỉnh sửa
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500">
                              Giờ đi
                            </label>
                            <input
                              type="text"
                              value={tripDraft.departureTime}
                              onChange={(e) =>
                                setTripDraft((p) => ({ ...p, departureTime: e.target.value }))
                              }
                              className="h-9 w-full rounded-lg border border-gray-200 px-2.5 text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500">
                              Giờ đến
                            </label>
                            <input
                              type="text"
                              value={tripDraft.arrivalEstimate}
                              onChange={(e) =>
                                setTripDraft((p) => ({ ...p, arrivalEstimate: e.target.value }))
                              }
                              className="h-9 w-full rounded-lg border border-gray-200 px-2.5 text-sm font-bold"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500">
                              Giá vé (VNĐ)
                            </label>
                            <input
                              type="number"
                              value={tripDraft.price}
                              onChange={(e) =>
                                setTripDraft((p) => ({ ...p, price: e.target.value }))
                              }
                              className="h-9 w-full rounded-lg border border-gray-200 px-2.5 text-sm font-bold text-[#d97706]"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500">
                              Điểm đón
                            </label>
                            <input
                              type="text"
                              value={tripDraft.pickupPoint}
                              onChange={(e) =>
                                setTripDraft((p) => ({ ...p, pickupPoint: e.target.value }))
                              }
                              className="h-9 w-full rounded-lg border border-gray-200 px-2.5 text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-gray-500">
                              Điểm trả
                            </label>
                            <input
                              type="text"
                              value={tripDraft.dropoffPoint}
                              onChange={(e) =>
                                setTripDraft((p) => ({ ...p, dropoffPoint: e.target.value }))
                              }
                              className="h-9 w-full rounded-lg border border-gray-200 px-2.5 text-xs font-semibold"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingTripId(null)}
                            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-bold text-gray-600"
                          >
                            Hủy
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleSaveTrip(trip.id)}
                            className="tl-btn-sky inline-flex items-center gap-1 rounded-lg px-4 py-1.5 text-xs font-bold text-white"
                          >
                            <Save className="h-3.5 w-3.5" /> Lưu thay đổi
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {/* ==================== TAB 5: CONTACTS & CSKH ==================== */}
          {activeTab === 'contacts' && overview && (
            <div className="space-y-4">
              {overview.health.storageMode === 'vercel-tmp-json' && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950">
                  <p className="font-extrabold">
                    Lưu ý môi trường Vercel Serverless (bộ nhớ tạm /tmp):
                  </p>
                  <p className="mt-1 leading-relaxed text-amber-900">
                    Trên Vercel hiện chưa gắn cơ sở dữ liệu dùng chung (Neon Postgres / Upstash
                    Redis), nên yêu cầu gửi từ trang <code>/lienhe</code> có thể rơi vào một
                    container serverless khác với trang quản trị này. Để đồng bộ vĩnh viễn 100% trên
                    web thật, hãy gắn thêm Database trên Vercel Marketplace.
                  </p>
                </div>
              )}

              {overview.contacts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-12 text-center">
                  <MessageSquare className="mx-auto h-10 w-10 text-stone-300" />
                  <p className="mt-3 text-base font-extrabold text-[#1c1917]">
                    Chưa có yêu cầu liên hệ nào từ khách hàng
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    Mọi tin nhắn khách gửi từ trang /lienhe sẽ xuất hiện ngay tại đây.
                  </p>
                </div>
              ) : (
                overview.contacts.map((c) => (
                  <article
                    key={c.id}
                    className={`rounded-2xl border bg-white p-5 shadow-xs ${
                      c.status === 'new' ? 'border-red-200' : 'border-gray-100 opacity-85'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1c1917]">{c.name}</h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              c.status === 'new'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {c.status === 'new' ? 'Chờ xử lý' : 'Đã xử lý'}
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-gray-400">
                            {c.id}
                          </span>
                          <span className="text-xs text-gray-400">
                            {formatDateTimeVi(c.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                          <span>
                            Chi nhánh: <strong>{c.branch}</strong>
                          </span>
                          <span>· SĐT:</span>
                          <a
                            href={`tel:${c.phone}`}
                            className="font-bold text-[#b91c1c] hover:underline tabular-nums"
                          >
                            {maskPhoneText(c.phone, maskSensitiveUi)}
                          </a>
                          <a
                            href={`https://zalo.me/${c.phone.replace(/[^\d]/g, '')}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded bg-[#0068FF] px-1.5 py-0.5 text-[10px] font-bold text-white"
                          >
                            Zalo
                          </a>
                          {c.email && <span>· {c.email}</span>}
                        </div>
                        {c.subject && (
                          <p className="mt-2 text-sm font-bold text-gray-800">
                            Chủ đề: {c.subject}
                          </p>
                        )}
                        <p className="mt-1.5 rounded-xl bg-gray-50 p-3 text-sm whitespace-pre-line text-gray-700">
                          {c.message}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleToggleContactStatus(c)}
                          className={`rounded-xl px-3 py-2 text-xs font-bold ${
                            c.status === 'new'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {c.status === 'new' ? 'Đánh dấu đã xử lý' : 'Chuyển chờ xử lý'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteContact(c.id)}
                          aria-label="Xóa yêu cầu liên hệ"
                          className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* ==================== TAB 6: NEWS CMS ==================== */}
          {activeTab === 'news' && overview && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Create News Form */}
              <form
                onSubmit={handleCreateNews}
                className="space-y-4 rounded-2xl border border-gray-100 bg-white p-5 shadow-xs lg:col-span-5"
              >
                <div className="flex items-center gap-2">
                  <Plus className="h-5 w-5 text-[#b91c1c]" />
                  <h2 className="text-base font-extrabold text-[#1c1917]">
                    Đăng bài viết / Thông báo mới
                  </h2>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-600 uppercase">
                    Tiêu đề bài viết *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={5}
                    value={newsTitle}
                    onChange={(e) => setNewsTitle(e.target.value)}
                    placeholder="VD: Lịch chạy xe tăng cường dịp Lễ 30/4..."
                    className="h-10 w-full rounded-xl border border-gray-200 px-3 text-sm focus:border-[#b91c1c] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-gray-600 uppercase">
                      Chuyên mục
                    </label>
                    <select
                      value={newsCategory}
                      onChange={(e) => setNewsCategory(e.target.value)}
                      className="h-10 w-full rounded-xl border border-gray-200 px-3 text-xs font-bold focus:border-[#b91c1c] focus:outline-none"
                    >
                      <option value="Thông báo">Thông báo</option>
                      <option value="Dịch vụ mới">Dịch vụ mới</option>
                      <option value="Hướng dẫn">Hướng dẫn</option>
                      <option value="Lịch chạy xe">Lịch chạy xe</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-gray-600 uppercase">
                      Ảnh minh họa
                    </label>
                    <select
                      value={newsImage}
                      onChange={(e) => setNewsImage(e.target.value)}
                      className="h-10 w-full rounded-xl border border-gray-200 px-3 text-xs font-bold focus:border-[#b91c1c] focus:outline-none"
                    >
                      {NEWS_IMAGE_OPTIONS.map((opt) => (
                        <option key={opt.src} value={opt.src}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-600 uppercase">
                    Mô tả ngắn *
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={10}
                    value={newsExcerpt}
                    onChange={(e) => setNewsExcerpt(e.target.value)}
                    placeholder="Tóm tắt ngắn gọn hiển thị ở trang chủ..."
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#b91c1c] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-gray-600 uppercase">
                    Nội dung chi tiết
                  </label>
                  <textarea
                    rows={4}
                    value={newsContent}
                    onChange={(e) => setNewsContent(e.target.value)}
                    placeholder="Nhập nội dung đầy đủ (xuống dòng để tách đoạn)..."
                    className="w-full rounded-xl border border-gray-200 p-3 text-sm focus:border-[#b91c1c] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingNews}
                  className="tl-btn-sky h-11 w-full rounded-xl text-sm font-extrabold text-white disabled:opacity-60"
                >
                  {isCreatingNews ? 'Đang đăng bài...' : 'Đăng bài lên Website'}
                </button>
              </form>

              {/* Published News List */}
              <div className="space-y-3 lg:col-span-7">
                {overview.news.map((article) => (
                  <article
                    key={article.id}
                    className="flex items-start gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-xs"
                  >
                    <img
                      src={article.image}
                      alt={article.title}
                      className="h-20 w-28 shrink-0 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[11px] font-bold">
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[#991b1b]">
                          {article.category}
                        </span>
                        <span className="text-gray-400">{article.date}</span>
                      </div>
                      <h3 className="mt-1 line-clamp-1 text-sm font-extrabold text-[#1c1917]">
                        {article.title}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-gray-500">{article.excerpt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteNews(article.id)}
                      aria-label={`Xóa bài ${article.title}`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB 7: SETTINGS & SECURITY (SIMPLIFIED) ==================== */}
          {activeTab === 'security' && overview && (
            <div className="space-y-5">
              {/* Simple Reassuring Status Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-emerald-950">
                      Bảo vệ 2 lớp & Mã hóa dữ liệu đang bật
                    </p>
                    <p className="text-xs text-emerald-800/90">
                      Mật khẩu, số điện thoại khách hàng và doanh thu được tự động mã hóa an toàn.
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                  An toàn
                </span>
              </div>

              {/* Row 1: Two Simple Cards — Change Security Code & Change Password */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Card 1: Layer 1 Security Code */}
                <form
                  onSubmit={handleUpdateSecurityCode}
                  autoComplete="off"
                  className="space-y-3.5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-[#991b1b]">
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold text-[#1c1917]">
                          Đổi mã bảo mật (Bước 1)
                        </h3>
                        <p className="text-xs text-gray-500">Mã yêu cầu khi vào trang quản trị</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const gen = generateStrongSecurityCode();
                        setSecNewCode(gen);
                        setSecConfirmCode(gen);
                        setShowSecNewCode(true);
                        showToast('success', 'Đã tạo mã ngẫu nhiên — nhớ ghi lại trước khi lưu!');
                      }}
                      className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-bold text-[#991b1b] hover:bg-red-50"
                    >
                      Tạo mã ngẫu nhiên
                    </button>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Mã bảo mật hiện tại *
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="off"
                      value={secCurrentSecret}
                      onChange={(e) => setSecCurrentSecret(e.target.value)}
                      placeholder="Nhập mã hiện tại..."
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Mã bảo mật mới (từ 8 ký tự) *
                    </label>
                    <div className="relative">
                      <input
                        type={showSecNewCode ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={secNewCode}
                        onChange={(e) => setSecNewCode(e.target.value)}
                        placeholder="Nhập mã mới..."
                        className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 pr-10 pl-3.5 font-mono text-sm font-bold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecNewCode((v) => !v)}
                        aria-label={showSecNewCode ? 'Ẩn mã' : 'Hiện mã'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1 text-gray-400 hover:text-[#1c1917]"
                      >
                        {showSecNewCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Nhập lại mã mới *
                    </label>
                    <input
                      type={showSecNewCode ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={secConfirmCode}
                      onChange={(e) => setSecConfirmCode(e.target.value)}
                      placeholder="Nhập lại mã mới..."
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 font-mono text-sm font-bold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingSecurity}
                    className="tl-btn-sky inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Lưu mã bảo mật mới</span>
                  </button>
                </form>

                {/* Card 2: Layer 2 Admin Password */}
                <form
                  onSubmit={handleUpdateAdminPassword}
                  autoComplete="off"
                  className="space-y-3.5 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#d97706]">
                      <Lock className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-[#1c1917]">
                        Đổi mật khẩu đăng nhập (Bước 2)
                      </h3>
                      <p className="text-xs text-gray-500">Mật khẩu tài khoản quản trị</p>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Mật khẩu hiện tại *
                    </label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={pwdCurrent}
                      onChange={(e) => setPwdCurrent(e.target.value)}
                      placeholder="Nhập mật khẩu hiện tại..."
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Mật khẩu mới (từ 8 ký tự) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={pwdNew}
                      onChange={(e) => setPwdNew(e.target.value)}
                      placeholder="Nhập mật khẩu mới..."
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Nhập lại mật khẩu mới *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={pwdConfirm}
                      onChange={(e) => setPwdConfirm(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới..."
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 text-sm font-semibold text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingSecurity}
                    className="tl-btn-sky inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    <span>Lưu mật khẩu mới</span>
                  </button>
                </form>
              </div>

              {/* Row 2: Compact Protection Preferences + Sign Out Other Devices */}
              <form
                onSubmit={handleSaveSecurityPolicy}
                className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#1c1917]">
                      Cài đặt bảo vệ tài khoản
                    </h3>
                    <p className="text-xs text-gray-500">
                      Tự động khóa khi nhập sai nhiều lần hoặc khi không sử dụng
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSavingSecurity}
                    onClick={() => void handleRevokeAllSessions()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đăng xuất tất cả thiết bị khác</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Nhập sai tối đa
                    </label>
                    <select
                      value={policyMaxAttempts}
                      onChange={(e) => setPolicyMaxAttempts(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-[#1c1917]"
                    >
                      <option value={3}>3 lần</option>
                      <option value={5}>5 lần (Khuyến nghị)</option>
                      <option value={8}>8 lần</option>
                      <option value={10}>10 lần</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Thời gian khóa tạm
                    </label>
                    <select
                      value={policyLockoutMin}
                      onChange={(e) => setPolicyLockoutMin(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-[#1c1917]"
                    >
                      <option value={5}>5 phút</option>
                      <option value={15}>15 phút (Khuyến nghị)</option>
                      <option value={30}>30 phút</option>
                      <option value={60}>60 phút</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-600">
                      Tự đăng xuất khi không dùng
                    </label>
                    <select
                      value={policyIdleMin}
                      onChange={(e) => setPolicyIdleMin(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-[#1c1917]"
                    >
                      <option value={5}>5 phút</option>
                      <option value={15}>15 phút (Khuyến nghị)</option>
                      <option value={30}>30 phút</option>
                      <option value={60}>60 phút</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-stone-700">
                    <input
                      type="checkbox"
                      checked={maskSensitiveUi}
                      onChange={(e) => setMaskSensitiveUi(e.target.checked)}
                      className="h-4 w-4 accent-[#b91c1c]"
                    />
                    <span>Mặc định ẩn số điện thoại khách & tổng doanh thu trên màn hình</span>
                  </label>

                  <button
                    type="submit"
                    disabled={isSavingSecurity}
                    className="tl-btn-sky inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lưu cài đặt</span>
                  </button>
                </div>
              </form>

              {/* Row 3: Collapsible Advanced Tools & Login History (Hidden by default) */}
              <details className="rounded-2xl border border-stone-200 bg-white shadow-xs">
                <summary className="cursor-pointer px-5 py-3.5 text-xs font-extrabold text-stone-600 select-none hover:text-[#1c1917]">
                  Tùy chọn nâng cao & Lịch sử đăng nhập
                </summary>
                <div className="space-y-4 border-t border-stone-100 p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-stone-50 p-3.5">
                    <div className="text-stone-600">
                      <p className="font-bold text-[#1c1917]">Trạng thái kỹ thuật</p>
                      <p className="mt-0.5 text-[11px]">
                        Kênh mã hóa: <code>{activeCryptoChannel ? `${activeCryptoChannel.slice(0, 10)}•••` : 'Đang bật'}</code> · Đang khóa tạm:{' '}
                        <strong>{overview.security?.lockedIpCount ?? 0}</strong> địa chỉ
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={isSavingSecurity}
                        onClick={() => void handleClearLockouts()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-bold text-[#1c1917] hover:bg-stone-100 disabled:opacity-60"
                      >
                        <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Gỡ khóa tạm</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSavingSecurity}
                        onClick={() => void handleRotateCryptoKey()}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-bold text-[#1c1917] hover:bg-stone-100 disabled:opacity-60"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Làm mới khóa mã hóa</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 font-extrabold text-[#1c1917]">Lịch sử đăng nhập & thay đổi gần đây</p>
                    {(() => {
                      const secLogs = (overview.activityLogs ?? []).filter(
                        (l) => l.actor === 'security' || l.action.startsWith('admin.'),
                      );
                      if (secLogs.length === 0) {
                        return (
                          <p className="py-4 text-center text-gray-400">Chưa có lịch sử nào.</p>
                        );
                      }
                      return (
                        <ul className="divide-y divide-gray-100">
                          {secLogs.slice(0, 10).map((log) => {
                            const isAlert =
                              log.action.includes('failed') || log.action.includes('denied');
                            return (
                              <li
                                key={log.id}
                                className="flex flex-wrap items-center justify-between gap-2 py-2"
                              >
                                <span
                                  className={`font-semibold ${
                                    isAlert ? 'text-rose-700' : 'text-gray-700'
                                  }`}
                                >
                                  {log.detail}
                                </span>
                                <span className="text-gray-400 tabular-nums">
                                  {formatDateTimeVi(log.timestamp)}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      );
                    })()}
                  </div>
                </div>
              </details>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
