"use client";

import { useState, useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";

export type OtpChannel = "whatsapp" | "email";

interface ChatOtpCardProps {
  onSuccess: (redirectTarget?: { homePath?: string }) => void | Promise<void>;
  onError: (msg: string | null) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  initialPhone?: string;
  initialEmail?: string;
  lockChannel?: OtpChannel;
}

export function ChatOtpCard({
  onSuccess,
  onError,
  isLoading,
  setIsLoading,
  initialPhone = "",
  initialEmail = "",
  lockChannel,
}: ChatOtpCardProps) {
  const t = useTranslations("Auth.otpCard");
  const locale = useLocale();
  const activeLocale = locale === "en" ? "en" : "id";

  const [channel, setChannel] = useState<OtpChannel>(lockChannel ?? "whatsapp");
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);

  const [otpSent, setOtpSent] = useState(false);
  const [sentTarget, setSentTarget] = useState<string>("");
  const [otpCode, setOtpCode] = useState(["", "", "", "", "", ""]);
  const [countdown, setCountdown] = useState(0);

  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const formatPhone = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (digits.startsWith("0")) return "62" + digits.slice(1);
    if (digits.startsWith("8")) return "62" + digits;
    return digits;
  };

  const resetOtpFlow = (nextChannel: OtpChannel) => {
    setChannel(nextChannel);
    setOtpSent(false);
    setSentTarget("");
    setOtpCode(["", "", "", "", "", ""]);
    setCountdown(0);
    onError(null);
  };

  const handleSendOtp = async () => {
    onError(null);

    if (channel === "whatsapp") {
      const formatted = formatPhone(phoneNumber);
      if (formatted.length < 10) {
        onError(t("errInvalidPhone"));
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch("/api/auth/whatsapp-otp/request", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            whatsapp: formatted,
            locale: activeLocale,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          delivered?: boolean;
          error?: string;
        };

        if (!res.ok || !data.ok || !data.delivered) {
          throw new Error(data.error || t("errWaSendFailed"));
        }

        setSentTarget(formatted);
        setOtpSent(true);
        setCountdown(60);
        setOtpCode(["", "", "", "", "", ""]);
      } catch (err: unknown) {
        onError(err instanceof Error ? err.message : t("errGenericSend"));
      } finally {
        setIsLoading(false);
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      onError(t("errInvalidEmail"));
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/user/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          email: cleanEmail,
          locale: activeLocale,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        delivered?: boolean;
        error?: string;
      };

      if (!res.ok || !data.ok || !data.delivered) {
        throw new Error(data.error || t("errEmailSendFailed"));
      }

      setSentTarget(cleanEmail);
      setOtpSent(true);
      setCountdown(60);
      setOtpCode(["", "", "", "", "", ""]);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : t("errGenericSend"));
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const fullCode = otpCode.join("");
    if (fullCode.length !== 6) {
      onError(t("errIncompleteCode"));
      return;
    }

    onError(null);
    setIsLoading(true);

    try {
      if (channel === "whatsapp") {
        const formatted = formatPhone(phoneNumber);
        const res = await fetch("/api/auth/whatsapp-otp/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            whatsapp: formatted,
            code: fullCode,
          }),
        });

        const data = (await res.json()) as {
          ok?: boolean;
          homePath?: string;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          throw new Error(data.error || t("errWaVerifyFailed"));
        }

        await onSuccess({ homePath: data.homePath });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const res = await fetch("/api/user/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          email: cleanEmail,
          code: fullCode,
          locale: activeLocale,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        homePath?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        throw new Error(data.error || t("errEmailVerifyFailed"));
      }

      await onSuccess({ homePath: data.homePath });
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : t("errGenericVerify"));
      setIsLoading(false);
    }
  };

  const handleOtpDigitChange = (index: number, value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length > 1) {
      const next = [...otpCode];
      for (let i = 0; i < 6; i++) {
        next[i] = digits[i] ?? "";
      }
      setOtpCode(next);
      const focusIdx = Math.min(digits.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const digit = digits.slice(-1);
    const nextOtp = [...otpCode];
    nextOtp[index] = digit;
    setOtpCode(nextOtp);

    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = Array.from({ length: 6 }, (_, i) => pasted[i] ?? "");
    setOtpCode(next);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>
  ) => {
    if (e.key === "Backspace" && !otpCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const isEmailChannel = channel === "email";

  return (
    <div className="space-y-4">
      {!lockChannel ? (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-kabut-300 bg-kabut-100 p-1">
          <button
            type="button"
            onClick={() => resetOtpFlow("whatsapp")}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              channel === "whatsapp"
                ? "bg-telaga text-white shadow-xs"
                : "text-batu-700 hover:bg-white/75 hover:text-obsidian"
            }`}
          >
            <i className="bi bi-whatsapp text-sm" aria-hidden="true" />
            <span>{t("channelWaTab")}</span>
          </button>
          <button
            type="button"
            onClick={() => resetOtpFlow("email")}
            className={`py-2.5 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              channel === "email"
                ? "bg-fajar text-white shadow-xs"
                : "text-batu-700 hover:bg-white/75 hover:text-obsidian"
            }`}
          >
            <i className="bi bi-envelope-check-fill text-sm" aria-hidden="true" />
            <span>{t("channelEmailTab")}</span>
          </button>
        </div>
      ) : null}

      <div className="rounded-2xl border border-kabut-300 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-kabut-200 pb-3.5">
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-xs ${
                isEmailChannel ? "bg-fajar" : "bg-telaga"
              }`}
            >
              <i
                className={`bi ${
                  isEmailChannel ? "bi-envelope-check-fill" : "bi-whatsapp"
                } text-lg`}
                aria-hidden="true"
              />
            </span>
            <div>
              <h3 className="text-sm font-bold text-obsidian">
                {isEmailChannel ? t("emailHeaderTitle") : t("waHeaderTitle")}
              </h3>
              <p className="mt-0.5 text-xs text-batu-600 leading-relaxed">
                {t("securityNotice")}
              </p>
            </div>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
              isEmailChannel
                ? "border-fajar-200 bg-fajar-50 text-fajar"
                : "border-telaga-200 bg-telaga-50 text-telaga-700"
            }`}
          >
            {t("secureBadge")}
          </span>
        </div>

        {channel === "whatsapp" ? (
          <div>
            <label
              htmlFor="otp-wa-input"
              className="block text-xs font-semibold text-obsidian mb-1.5"
            >
              {t("waInputLabel")}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-batu-600 text-xs font-mono font-semibold">
                  +62
                </span>
                <input
                  id="otp-wa-input"
                  type="tel"
                  inputMode="numeric"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  disabled={isLoading}
                  placeholder={t("waInputHint")}
                  className="w-full min-h-[44px] rounded-xl border border-kabut-300 bg-white pl-11 pr-3.5 py-2.5 text-sm text-obsidian placeholder:text-batu-400 focus:border-telaga focus:outline-none transition"
                />
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={isLoading || countdown > 0 || !phoneNumber.trim()}
                className="btn-ui btn-telaga shrink-0 cursor-pointer disabled:opacity-50"
              >
                <i className="bi bi-send-fill" aria-hidden="true" />
                <span>
                  {countdown > 0
                    ? t("resendCountdown", { seconds: countdown })
                    : otpSent
                    ? t("resendOtpBtn")
                    : t("sendOtpBtn")}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div>
            <label
              htmlFor="otp-email-input"
              className="block text-xs font-semibold text-obsidian mb-1.5"
            >
              {t("emailInputLabel")}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-fajar text-xs">
                  <i className="bi bi-envelope-fill" aria-hidden="true" />
                </span>
                <input
                  id="otp-email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading || Boolean(lockChannel && initialEmail)}
                  placeholder={t("emailInputHint")}
                  className="w-full min-h-[44px] rounded-xl border border-kabut-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-obsidian placeholder:text-batu-400 focus:border-fajar focus:outline-none transition disabled:opacity-75"
                />
              </div>
              <button
                type="button"
                onClick={handleSendOtp}
                disabled={isLoading || countdown > 0 || !email.trim()}
                className="btn-ui btn-fajar shrink-0 cursor-pointer disabled:opacity-50"
              >
                <i className="bi bi-send-fill" aria-hidden="true" />
                <span>
                  {countdown > 0
                    ? t("resendCountdown", { seconds: countdown })
                    : otpSent
                    ? t("resendOtpBtn")
                    : t("sendOtpBtn")}
                </span>
              </button>
            </div>
          </div>
        )}

        {otpSent ? (
          <div className="space-y-4 pt-3 border-t border-kabut-200 animate-fade-in">
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed flex items-start gap-2.5 ${
                isEmailChannel
                  ? "border-fajar-200 bg-fajar-50 text-fajar-900"
                  : "border-telaga-200 bg-telaga-50 text-telaga-900"
              }`}
            >
              <i
                className={`bi ${
                  isEmailChannel ? "bi-envelope-check-fill" : "bi-check-circle-fill"
                } text-base shrink-0 mt-0.5 ${
                  isEmailChannel ? "text-fajar" : "text-telaga"
                }`}
                aria-hidden="true"
              />
              <span>
                {isEmailChannel
                  ? t("sentEmailBanner", { target: sentTarget })
                  : t("sentWaBanner", { target: sentTarget })}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-obsidian">
                {t("enterCodeLabel")}
              </label>
              <span
                className={`text-[11px] font-mono font-semibold ${
                  isEmailChannel ? "text-fajar" : "text-telaga"
                }`}
              >
                {t("digitProgress", { count: otpCode.filter(Boolean).length })}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {otpCode.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => {
                    inputRefs.current[idx] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  aria-label={t("digitAria", { number: idx + 1 })}
                  value={digit}
                  onChange={(e) => handleOtpDigitChange(idx, e.target.value)}
                  onPaste={handleOtpPaste}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="w-full h-12 text-center font-mono text-lg font-extrabold rounded-xl border border-kabut-300 bg-white text-obsidian focus:border-telaga focus:ring-2 focus:ring-telaga/20 focus:outline-none transition"
                />
              ))}
            </div>

            <button
              type="button"
              onClick={handleVerifyOtp}
              disabled={isLoading || otpCode.join("").length !== 6}
              className="btn-ui btn-fajar w-full py-3 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{t("verifyingBtn")}</span>
                </>
              ) : (
                <>
                  <i className="bi bi-shield-check text-base" aria-hidden="true" />
                  <span>
                    {lockChannel ? t("verifyProfileBtn") : t("verifyLoginBtn")}
                  </span>
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
