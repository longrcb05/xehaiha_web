import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MapPin, PhoneCall, Send } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { api, ApiError } from '../services/api';

interface FormErrors {
  name?: string;
  email?: string;
  phone?: string;
  message?: string;
}

export function ContactPage() {
  const { t } = useLanguage();
  const [branch, setBranch] = useState('Văn phòng 79 Đội Cung, P. Đồng Thuận – Quảng Trị');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submittedId, setSubmittedId] = useState('');

  const validateField = (field: keyof FormErrors, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === 'name' && trimmed.length < 2) {
      return 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).';
    }
    if (field === 'email' && trimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return 'Địa chỉ email không đúng định dạng (VD: ten@gmail.com).';
    }
    if (field === 'phone') {
      const digits = trimmed.replace(/[\s.-]/g, '');
      if (!/^0\d{9,10}$/.test(digits)) {
        return 'Số điện thoại không hợp lệ (VD: 0905.619.619).';
      }
    }
    if (field === 'message' && trimmed.length < 8) {
      return 'Vui lòng nhập nội dung ghi chú (tối thiểu 8 ký tự).';
    }
    return undefined;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: FormErrors = {
      name: validateField('name', name),
      email: validateField('email', email),
      phone: validateField('phone', phone),
      message: validateField('message', message),
    };
    setErrors(nextErrors);
    setSubmitError('');

    if (nextErrors.name || nextErrors.email || nextErrors.phone || nextErrors.message) {
      const firstId = nextErrors.name
        ? 'contact-name'
        : nextErrors.email
          ? 'contact-email'
          : nextErrors.phone
            ? 'contact-phone'
            : 'contact-message';
      document.getElementById(firstId)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await api.submitContact({
        branch,
        name: name.trim(),
        email: email.trim() || undefined,
        phone: phone.trim(),
        subject: subject.trim() || undefined,
        message: message.trim(),
      });
      setSubmitted(true);
      setSubmittedId(created?.id || '');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setSubmitted(false);
      setSubmittedId('');
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError(
          'Không thể kết nối máy chủ để gửi yêu cầu hỗ trợ. Vui lòng thử lại sau hoặc gọi trực tiếp 0905.619.619.',
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#fafaf9] py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-red-50 px-4 py-1.5 text-xs font-extrabold tracking-wider text-[#991b1b] uppercase">
            {t('LIÊN HỆ & HỖ TRỢ 24/7', '24/7 CONTACT & SUPPORT')}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#1c1917] sm:text-4xl">
            {t('Liên Hệ Với Hải Hà Limousine', 'Contact Hai Ha Limousine')}
          </h1>
          <p className="mt-2.5 text-sm text-gray-500 sm:text-base">
            {t(
              'Mọi thắc mắc về đặt vé, điểm đón trung chuyển hoặc chính sách đổi trả, vui lòng liên hệ trực tiếp tổng đài hoặc gửi tin nhắn bên dưới.',
              'Reach out anytime for booking assistance, shuttle pickup details, or ticket changes.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column (5 cols): Company Info + Map Card */}
          <div className="space-y-5 rounded-3xl border border-gray-100 bg-white p-6 shadow-md sm:p-7 lg:col-span-5">
            <div>
              <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-extrabold text-[#991b1b] uppercase">
                {COMPANY_INFO.brandName}
              </span>
              <h2 className="mt-2 text-lg font-extrabold text-[#1c1917] uppercase">
                {COMPANY_INFO.businessName}
              </h2>
            </div>

            <ul className="space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-[#991b1b]">
                  <MapPin className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-xs font-semibold text-gray-500">
                    {t('Địa chỉ văn phòng', 'Office address')}
                  </span>
                  <span className="font-semibold text-[#1c1917]">{COMPANY_INFO.address}</span>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#d97706]">
                  <PhoneCall className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-xs font-semibold text-gray-500">
                    {t('Tổng đài đặt vé (24/7)', 'Booking Hotline (24/7)')}
                  </span>
                  <a
                    href={`tel:${COMPANY_INFO.hotlineRaw}`}
                    className="text-lg font-black text-[#d97706] tabular-nums hover:underline"
                  >
                    {COMPANY_INFO.hotline}
                  </a>
                  <p className="mt-0.5 text-xs text-gray-600">
                    {t('Hotline CSKH:', 'Customer Care:')}{' '}
                    <a
                      href={`tel:${COMPANY_INFO.hotlineSecondaryRaw}`}
                      className="font-bold text-[#1c1917] tabular-nums hover:text-[#b91c1c]"
                    >
                      {COMPANY_INFO.hotlineSecondary}
                    </a>
                  </p>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {t(
                      'Đặt vé qua điện thoại vui lòng gọi 0905.619.619. Kênh Zalo chỉ tiếp nhận phản ánh & CSKH.',
                      'For phone bookings please call 0905.619.619. Zalo is for feedback & customer care only.',
                    )}
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Mail className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <span className="block text-xs font-semibold text-gray-500">Email</span>
                  <a
                    href={`mailto:${COMPANY_INFO.email}`}
                    className="font-semibold text-[#b91c1c] hover:underline"
                  >
                    {COMPANY_INFO.email}
                  </a>
                </div>
              </li>
            </ul>

            <div className="overflow-hidden rounded-2xl border border-gray-100">
              <iframe
                title="Bản đồ văn phòng Nhà Xe Hải Hà"
                src={COMPANY_INFO.mapEmbedUrl}
                width="100%"
                height="230"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>

          {/* Right Column (7 cols): Contact Form */}
          <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-md sm:p-8 lg:col-span-7">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-50 text-[#991b1b]">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="contact-form-heading" className="text-xl font-extrabold text-[#1c1917]">
                  {t('Gửi Thông Tin Liên Hệ', 'Send Us A Message')}
                </h2>
                <p className="text-xs text-gray-500">
                  {t(
                    'Nhân viên tổng đài sẽ phản hồi trong thời gian sớm nhất',
                    'Our support team will get back to you promptly',
                  )}
                </p>
              </div>
            </div>

            {submitted && (
              <div
                role="status"
                aria-live="polite"
                className="mb-5 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
              >
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                <span>
                  Cảm ơn bạn đã gửi thông tin liên hệ
                  {submittedId ? ` (Mã tiếp nhận: ${submittedId})` : ''}! Yêu cầu đã được chuyển
                  về bộ phận CSKH {COMPANY_INFO.brandName} để xử lý trong thời gian sớm nhất.
                </span>
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              aria-labelledby="contact-form-heading"
              noValidate
              className="space-y-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-branch" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                    {t('Văn phòng hỗ trợ', 'Support branch')}
                  </label>
                  <select
                    id="contact-branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="h-12 w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 text-sm font-medium text-[#1c1917] focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                  >
                    <option value="Văn phòng 79 Đội Cung, P. Đồng Thuận – Quảng Trị">
                      Văn phòng 79 Đội Cung, P. Đồng Thuận – Quảng Trị
                    </option>
                    <option value="Điểm đón Nhân Trạch – Quang Phú">
                      Điểm đón Nhân Trạch – Quang Phú
                    </option>
                    <option value="Bến xe Trung tâm Đà Nẵng">Bến xe Trung tâm Đà Nẵng</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-name" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                    {t('Họ và tên', 'Full name')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Nguyễn Văn An"
                    value={name}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? 'contact-name-err' : undefined}
                    onBlur={() =>
                      setErrors((prev) => ({ ...prev, name: validateField('name', name) }))
                    }
                    onChange={(e) => {
                      setName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                      if (submitted) setSubmitted(false);
                    }}
                    className={`h-12 w-full rounded-xl border bg-gray-50/70 px-3.5 text-sm text-[#1c1917] placeholder:text-gray-400 focus:bg-white focus:ring-2 focus:outline-none ${
                      errors.name
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                    }`}
                  />
                  {errors.name && (
                    <p id="contact-name-err" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-email" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                    Email
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="email@example.com"
                    value={email}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? 'contact-email-err' : undefined}
                    onBlur={() =>
                      setErrors((prev) => ({ ...prev, email: validateField('email', email) }))
                    }
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                      if (submitted) setSubmitted(false);
                    }}
                    className={`h-12 w-full rounded-xl border bg-gray-50/70 px-3.5 text-sm text-[#1c1917] placeholder:text-gray-400 focus:bg-white focus:ring-2 focus:outline-none ${
                      errors.email
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                    }`}
                  />
                  {errors.email && (
                    <p id="contact-email-err" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.email}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="contact-phone" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                    {t('Số điện thoại', 'Phone number')} <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="contact-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    placeholder="0905.619.619"
                    value={phone}
                    aria-invalid={Boolean(errors.phone)}
                    aria-describedby={errors.phone ? 'contact-phone-err' : undefined}
                    onBlur={() =>
                      setErrors((prev) => ({ ...prev, phone: validateField('phone', phone) }))
                    }
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                      if (submitted) setSubmitted(false);
                    }}
                    className={`h-12 w-full rounded-xl border bg-gray-50/70 px-3.5 text-sm text-[#1c1917] placeholder:text-gray-400 focus:bg-white focus:ring-2 focus:outline-none ${
                      errors.phone
                        ? 'border-rose-400 focus:ring-rose-200'
                        : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                    }`}
                  />
                  {errors.phone && (
                    <p id="contact-phone-err" className="mt-1 text-xs font-medium text-rose-600">
                      {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="contact-subject" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                  {t('Tiêu đề', 'Subject')}
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  placeholder={t('Nhập tiêu đề cần hỗ trợ', 'Enter subject')}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="h-12 w-full rounded-xl border border-gray-200 bg-gray-50/70 px-3.5 text-sm text-[#1c1917] placeholder:text-gray-400 focus:border-[#b91c1c] focus:bg-white focus:ring-2 focus:ring-[#b91c1c]/20 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="contact-message" className="mb-1.5 block text-xs font-bold text-gray-600 uppercase">
                  {t('Nội dung ghi chú', 'Message')} <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={4}
                  required
                  placeholder={t('Nhập nội dung cần nhà xe hỗ trợ...', 'How can we help you?')}
                  value={message}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? 'contact-message-err' : undefined}
                  onBlur={() =>
                    setErrors((prev) => ({
                      ...prev,
                      message: validateField('message', message),
                    }))
                  }
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errors.message) setErrors((prev) => ({ ...prev, message: undefined }));
                    if (submitted) setSubmitted(false);
                  }}
                  className={`w-full resize-y rounded-xl border bg-gray-50/70 p-3.5 text-sm text-[#1c1917] placeholder:text-gray-400 focus:bg-white focus:ring-2 focus:outline-none ${
                    errors.message
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-gray-200 focus:border-[#b91c1c] focus:ring-[#b91c1c]/20'
                  }`}
                />
                {errors.message && (
                  <p id="contact-message-err" className="mt-1 text-xs font-medium text-rose-600">
                    {errors.message}
                  </p>
                )}
              </div>

              {submitError && (
                <p role="alert" className="rounded-xl bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                  {submitError}
                </p>
              )}

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="tl-btn-sky inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl px-8 text-sm font-extrabold text-white disabled:opacity-65 sm:w-auto"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>{isSubmitting ? t('Đang gửi...', 'Sending...') : t('Gửi yêu cầu hỗ trợ', 'Send Message')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
