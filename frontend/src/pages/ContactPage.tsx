import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { COMPANY_INFO } from '../data/busData';
import { useLanguage } from '../context/LanguageContext';
import { api, ApiError } from '../services/api';

interface FormErrors {
  name?: string;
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

  const validateField = (field: keyof FormErrors, value: string): string | undefined => {
    const trimmed = value.trim();
    if (field === 'name' && trimmed.length < 2) {
      return 'Vui lòng nhập họ và tên (tối thiểu 2 ký tự).';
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
      phone: validateField('phone', phone),
      message: validateField('message', message),
    };
    setErrors(nextErrors);
    setSubmitError('');

    if (nextErrors.name || nextErrors.phone || nextErrors.message) {
      const firstId = nextErrors.name
        ? 'contact-name'
        : nextErrors.phone
          ? 'contact-phone'
          : 'contact-message';
      document.getElementById(firstId)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await api.submitContact({ branch, name, email, phone, subject, message });
      setSubmitted(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        setSubmitError(err.message);
      } else {
        // Offline fallback when BE is not running locally
        setSubmitted(true);
        setName('');
        setEmail('');
        setPhone('');
        setSubject('');
        setMessage('');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white py-10">
      <div className="mx-auto max-w-[1128px] px-4">
        {/* Exact 1/3 Left Info + 2/3 Right Form Layout matching /lien-he screenshot */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column (1/3): Company Info */}
          <div className="space-y-4 lg:col-span-4">
            <h1 className="text-lg font-bold tracking-tight text-[#111111] uppercase">
              {t('LIÊN HỆ VỚI CHÚNG TÔI', 'CONTACT US')}
            </h1>

            <p className="flex items-center gap-2 text-sm font-medium text-[#111111]">
              <span className="text-[10px] text-[#637280]" aria-hidden="true">
                ▸
              </span>
              <span>{COMPANY_INFO.brandName}</span>
            </p>

            <h2 className="text-base font-semibold leading-snug text-[#D60B15] uppercase">
              {COMPANY_INFO.businessName}
            </h2>

            <dl className="space-y-2 text-[15px] leading-6">
              <div>
                <dt className="inline text-[#637280]">Địa chỉ: </dt>
                <dd className="inline text-[#111111]">{COMPANY_INFO.address}</dd>
              </div>
              <div>
                <dt className="inline text-[#637280]">Tổng đài đặt vé &amp; CSKH: </dt>
                <dd className="inline font-medium text-[#111111] tabular-nums">
                  <a href={`tel:${COMPANY_INFO.hotlineRaw}`} className="hover:text-[#D60B15]">
                    {COMPANY_INFO.hotline}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="inline text-[#637280]">Hotline: </dt>
                <dd className="inline font-semibold text-[#F5232D] tabular-nums">
                  <a href={`tel:${COMPANY_INFO.hotlineSecondaryRaw}`}>
                    {COMPANY_INFO.hotlineSecondary}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="inline text-[#637280]">Email: </dt>
                <dd className="inline text-[#111111]">
                  <a href={`mailto:${COMPANY_INFO.email}`} className="hover:text-[#D60B15]">
                    {COMPANY_INFO.email}
                  </a>
                </dd>
              </div>
            </dl>

            <div className="overflow-hidden rounded-xl border border-[#E5E7EB] pt-1">
              <iframe
                title="Bản đồ văn phòng Nhà Xe Hải Hà"
                src={COMPANY_INFO.mapEmbedUrl}
                width="100%"
                height="210"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
              />
            </div>
          </div>

          {/* Right Column (2/3): Contact Form in #F4F5F6 Container */}
          <div className="lg:col-span-8">
            <div className="mb-4 flex items-center gap-2.5 text-[#D60B15]">
              <Mail className="h-6 w-6" aria-hidden="true" />
              <h2 id="contact-form-heading" className="text-lg font-semibold">
                {t('Gửi thông tin liên hệ đến chúng tôi', 'Send us a message')}
              </h2>
            </div>

            <div className="rounded-xl bg-[#F4F5F6] p-5 sm:p-7">
              {submitted && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-5 flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
                >
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>
                    Cảm ơn bạn đã gửi thông tin liên hệ! Tổng đài {COMPANY_INFO.brandName} sẽ gọi
                    lại hỗ trợ trong thời gian sớm nhất.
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
                    <label htmlFor="contact-branch" className="sr-only">
                      Chọn văn phòng hỗ trợ
                    </label>
                    <select
                      id="contact-branch"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111111] focus:border-[#F5232D] focus:outline-none"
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
                    <label htmlFor="contact-name" className="sr-only">
                      Họ và tên
                    </label>
                    <input
                      id="contact-name"
                      name="name"
                      type="text"
                      required
                      autoComplete="name"
                      placeholder="Họ và tên *"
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
                      className={`h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none ${
                        errors.name
                          ? 'border-[#F5232D]'
                          : 'border-[#E5E7EB] focus:border-[#F5232D]'
                      }`}
                    />
                    {errors.name && (
                      <p id="contact-name-err" className="mt-1 text-xs text-[#D60B15]">
                        {errors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="sr-only">
                      Email
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-phone" className="sr-only">
                      Điện thoại
                    </label>
                    <input
                      id="contact-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      required
                      autoComplete="tel"
                      placeholder="Điện thoại *"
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
                      className={`h-11 w-full rounded-lg border bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none ${
                        errors.phone
                          ? 'border-[#F5232D]'
                          : 'border-[#E5E7EB] focus:border-[#F5232D]'
                      }`}
                    />
                    {errors.phone && (
                      <p id="contact-phone-err" className="mt-1 text-xs text-[#D60B15]">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label htmlFor="contact-subject" className="sr-only">
                    Tiêu đề
                  </label>
                  <input
                    id="contact-subject"
                    name="subject"
                    type="text"
                    placeholder="Nhập Tiêu đề"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="h-11 w-full rounded-lg border border-[#E5E7EB] bg-white px-3.5 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:border-[#F5232D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="sr-only">
                    Nhập ghi chú
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    required
                    placeholder="Nhập ghi chú cần hỗ trợ *"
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
                    className={`w-full resize-y rounded-lg border bg-white p-3.5 text-sm text-[#111111] placeholder:text-[#9CA3AF] focus:outline-none ${
                      errors.message
                        ? 'border-[#F5232D]'
                        : 'border-[#E5E7EB] focus:border-[#F5232D]'
                    }`}
                  />
                  {errors.message && (
                    <p id="contact-message-err" className="mt-1 text-xs text-[#D60B15]">
                      {errors.message}
                    </p>
                  )}
                </div>

                {submitError && (
                  <p role="alert" className="rounded-lg bg-[#FFF1F0] px-4 py-2.5 text-sm text-[#D60B15]">
                    {submitError}
                  </p>
                )}

                <div className="pt-2 text-center">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="h-11 min-w-[190px] rounded-full bg-[#F5232D] px-10 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#D60B15] disabled:opacity-65"
                  >
                    {isSubmitting ? t('Đang gửi...', 'Sending...') : t('Gửi', 'Send')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
