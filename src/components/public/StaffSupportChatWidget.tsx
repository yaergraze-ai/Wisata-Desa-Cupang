"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { AppLocale } from "@/i18n/routing";
import { cn } from "@/lib/cn";
import { formatRupiah } from "@/lib/currency";
import type {
  PublicStaffCardDto,
  PublicStaffStatusResponse,
} from "@/server/staff/staff-availability";

export interface StaffSupportChatWidgetProps {
  locale: AppLocale;
  products: Array<{
    code: string;
    name: string;
    totalPrice: number;
    basePrice: number;
    parkingFee: number;
  }>;
  destinations: Array<{
    slug: string;
    name: string;
    openTime: string;
    closeTime: string;
    remainingToday: number;
    capacityToday: number;
    elevationM: number;
  }>;
  initialStaffStatus: PublicStaffStatusResponse;
  managerWhatsappDigits: string;
}

interface ChatEntry {
  id: string;
  sender: "assistant" | "visitor";
  text: string;
  bullets?: string[];
  note?: string;
  staffCards?: PublicStaffCardDto[];
  includeManagerWa?: boolean;
}

export function StaffSupportChatWidget({
  locale,
  products,
  destinations,
  initialStaffStatus,
  managerWhatsappDigits,
}: StaffSupportChatWidgetProps) {
  const t = useTranslations("SupportChat");

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"chat" | "agent">("chat");
  const [staffStatus, setStaffStatus] =
    useState<PublicStaffStatusResponse>(initialStaffStatus);
  const [isRefreshingStaff, setIsRefreshingStaff] = useState(false);

  const [messages, setMessages] = useState<ChatEntry[]>(() => [
    {
      id: "welcome",
      sender: "assistant",
      text: t("welcomeMessage"),
    },
  ]);

  // Agent direct contact form state (real POST /api/public/contact)
  const [topicKey, setTopicKey] = useState<
    "general" | "ticket" | "trail" | "urgent"
  >("general");
  const [name, setName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [agentMessage, setAgentMessage] = useState("");
  const [websiteHoneypot, setWebsiteHoneypot] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const onDutyCount = useMemo(
    () => staffStatus.staffCards.filter((s) => s.onDuty).length,
    [staffStatus.staffCards]
  );

  useEffect(() => {
    if (!isOpen || activeTab !== "chat") return;
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isOpen, activeTab]);

  const refreshStaffStatus = useCallback(async () => {
    setIsRefreshingStaff(true);
    try {
      const res = await fetch(`/api/public/staff-status?locale=${locale}`, {
        method: "GET",
        cache: "no-store",
      });
      if (res.ok) {
        const next = (await res.json()) as PublicStaffStatusResponse;
        setStaffStatus(next);
        return next;
      }
    } catch {
      // Pertahankan data petugas terakhir bila jaringan terputus sementara
    } finally {
      setIsRefreshingStaff(false);
    }
    return staffStatus;
  }, [locale, staffStatus]);

  const appendEntries = useCallback((entries: ChatEntry[]) => {
    setMessages((prev) => [...prev, ...entries]);
  }, []);

  const handleQuickTopic = async (
    topic: "tickets" | "quota" | "staff" | "agent"
  ) => {
    if (topic === "agent") {
      setActiveTab("agent");
      return;
    }

    const ts = String(Date.now());

    if (topic === "tickets") {
      appendEntries([
        {
          id: `v-${ts}`,
          sender: "visitor",
          text: t("topicTickets"),
        },
        {
          id: `a-${ts}`,
          sender: "assistant",
          text: t("replyTicketsIntro"),
          bullets: products.map(
            (p) => `${p.name}: ${formatRupiah(p.totalPrice, locale)}`
          ),
          note: t("replyTicketsNote"),
        },
      ]);
      return;
    }

    if (topic === "quota") {
      appendEntries([
        {
          id: `v-${ts}`,
          sender: "visitor",
          text: t("topicHoursQuota"),
        },
        {
          id: `a-${ts}`,
          sender: "assistant",
          text: t("replyQuotaIntro"),
          bullets: destinations.map((d) =>
            t("replyQuotaLine", {
              name: d.name,
              open: d.openTime,
              close: d.closeTime,
              remaining: d.remainingToday,
              capacity: d.capacityToday,
            })
          ),
        },
      ]);
      return;
    }

    const latest = await refreshStaffStatus();
    const cards = latest.staffCards;

    appendEntries([
      {
        id: `v-${ts}`,
        sender: "visitor",
        text: t("topicStaff"),
      },
      {
        id: `a-${ts}`,
        sender: "assistant",
        text:
          cards.length > 0 ? t("replyStaffFoundIntro") : t("replyStaffEmpty"),
        staffCards: cards,
        includeManagerWa: cards.length === 0,
      },
    ]);
  };

  const getTopicLabel = (key: typeof topicKey) => {
    switch (key) {
      case "ticket":
        return t("topicTicketPay");
      case "trail":
        return t("topicTrail");
      case "urgent":
        return t("topicUrgentStaff");
      default:
        return t("topicGeneral");
    }
  };

  const handleAgentSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (
      name.trim().length < 2 ||
      whatsapp.trim().length < 9 ||
      agentMessage.trim().length < 10
    ) {
      setFormError(t("errValidation"));
      return;
    }

    const fullMessage = `[${getTopicLabel(topicKey)}] ${agentMessage.trim()}`;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          whatsapp: whatsapp.trim(),
          message: fullMessage,
          website: websiteHoneypot,
        }),
      });

      if (res.status === 429) {
        const msg = t("errRateLimit");
        setFormError(msg);
        toast.error(msg);
        return;
      }

      const payload = (await res.json().catch(() => null)) as {
        ok?: boolean;
        id?: string;
        error?: string;
      } | null;

      if (!res.ok || !payload?.ok) {
        const msg =
          payload?.error === "INVALID_WHATSAPP" ||
          payload?.error === "VALIDATION_ERROR"
            ? t("errValidation")
            : t("errGeneric");
        setFormError(msg);
        toast.error(msg);
        return;
      }

      const ticketRef = payload.id ? payload.id.slice(0, 8).toUpperCase() : "OK";
      const senderName = name.trim();
      const ts = String(Date.now());

      appendEntries([
        {
          id: `v-${ts}`,
          sender: "visitor",
          text: fullMessage,
        },
        {
          id: `a-${ts}`,
          sender: "assistant",
          text: t("agentSentConfirm", {
            id: ticketRef,
            name: senderName,
          }),
          includeManagerWa: true,
        },
      ]);

      toast.success(t("agentSentConfirm", { id: ticketRef, name: senderName }));
      setName("");
      setWhatsapp("");
      setAgentMessage("");
      setWebsiteHoneypot("");
      setActiveTab("chat");
    } catch {
      const msg = t("errGeneric");
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const managerWaHref = `https://wa.me/${managerWhatsappDigits}?text=${encodeURIComponent(
    t("waPrefill")
  )}`;

  return (
    <div className="fixed bottom-24 right-4 lg:bottom-6 lg:right-6 z-[85] flex flex-col items-end">
      {isOpen ? (
        <section
          aria-label={t("headerTitle")}
          className="w-[calc(100vw-2rem)] sm:w-[390px] max-h-[min(calc(100dvh-7.5rem),540px)] flex flex-col overflow-hidden rounded-2xl border border-kabut-300 bg-white shadow-2xl"
        >
          {/* Header Solid Hijau Telaga */}
          <div className="flex items-center justify-between gap-2 bg-telaga px-4 py-3 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/25 text-white"
                style={{ backgroundColor: "rgba(255, 255, 255, 0.18)" }}
              >
                <i className="bi bi-chat-quote-fill text-lg" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-heading text-sm font-bold text-white truncate">
                  {t("headerTitle")}
                </h2>
                <p className="text-[11px] text-white/90 flex items-center gap-1.5 truncate">
                  <span
                    className={cn(
                      "inline-block h-2 w-2 rounded-full shrink-0",
                      onDutyCount > 0 ? "bg-emerald-300" : "bg-amber-300"
                    )}
                  />
                  <span>
                    {onDutyCount > 0
                      ? t("headerSubtitleOnline", { count: onDutyCount })
                      : t("headerSubtitleOffline")}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => void refreshStaffStatus()}
                disabled={isRefreshingStaff}
                aria-label={t("refreshAria")}
                style={{ backgroundColor: "rgba(255, 255, 255, 0.18)" }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:opacity-90 transition cursor-pointer"
              >
                <i
                  className={cn(
                    "bi bi-arrow-clockwise text-sm",
                    isRefreshingStaff ? "animate-spin" : ""
                  )}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={t("closeAria")}
                style={{ backgroundColor: "rgba(255, 255, 255, 0.18)" }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-white hover:opacity-90 transition cursor-pointer"
              >
                <i className="bi bi-x-lg text-sm" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Pengalih Tab: Asisten & Petugas vs Kirim Pesan ke Agen */}
          <div className="grid grid-cols-2 gap-1 bg-kabut-100 p-1.5 border-b border-kabut-200 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={cn(
                "rounded-lg py-2 px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer",
                activeTab === "chat"
                  ? "bg-white text-telaga-700 shadow-xs border border-kabut-200"
                  : "text-batu-600 hover:text-obsidian"
              )}
            >
              <i className="bi bi-chat-text" aria-hidden="true" />
              <span>{t("tabAssistant")}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("agent")}
              className={cn(
                "rounded-lg py-2 px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer",
                activeTab === "agent"
                  ? "bg-white text-fajar shadow-xs border border-kabut-200"
                  : "text-batu-600 hover:text-obsidian"
              )}
            >
              <i className="bi bi-person-workspace" aria-hidden="true" />
              <span>{t("tabAgentForm")}</span>
            </button>
          </div>

          {activeTab === "chat" ? (
            <>
              <div
                ref={scrollContainerRef}
                data-scrollable="true"
                className="flex-1 overflow-y-auto bg-kabut-100/70 p-3.5 space-y-3"
              >
                {messages.map((entry) => (
                  <div
                    key={entry.id}
                    className={cn(
                      "flex flex-col gap-2",
                      entry.sender === "visitor" ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs",
                        entry.sender === "visitor"
                          ? "rounded-tr-xs bg-telaga text-white"
                          : "rounded-tl-xs border border-kabut-200 bg-white text-obsidian"
                      )}
                    >
                      <p>{entry.text}</p>

                      {entry.bullets && entry.bullets.length > 0 ? (
                        <ul className="mt-2 space-y-1 border-t border-kabut-200 pt-2 text-[11.5px] font-medium text-batu-700">
                          {entry.bullets.map((line, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <i
                                className="bi bi-check2-circle text-telaga shrink-0 mt-0.5"
                                aria-hidden="true"
                              />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {entry.note ? (
                        <p className="mt-2 text-[11px] text-batu-600 border-t border-kabut-200 pt-1.5">
                          {entry.note}
                        </p>
                      ) : null}

                      {entry.staffCards && entry.staffCards.length > 0 ? (
                        <div className="mt-2.5 space-y-2 border-t border-kabut-200 pt-2.5">
                          {entry.staffCards.map((staff) => (
                            <div
                              key={staff.id}
                              className="rounded-xl border border-kabut-200 bg-kabut-100/70 p-2.5 space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-obsidian truncate">
                                    {staff.displayName}
                                  </p>
                                  <p className="text-[11px] text-batu-600 truncate">
                                    {staff.destinationName}
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold",
                                    staff.onDuty
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-kabut-300 bg-white text-batu-600"
                                  )}
                                >
                                  {staff.onDuty
                                    ? t("badgeOnDuty")
                                    : t("badgeOffShift")}
                                </span>
                              </div>

                              {staff.isMinorProtected ? (
                                <p className="text-[10.5px] text-batu-600">
                                  {t("minorNotice")}
                                </p>
                              ) : null}

                              <a
                                href={`https://wa.me/${staff.contactWhatsappDigits}?text=${encodeURIComponent(
                                  t("waPrefill")
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-telaga px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-telaga-700 transition"
                              >
                                <i
                                  className="bi bi-whatsapp"
                                  aria-hidden="true"
                                />
                                <span>
                                  {staff.contactAction === "DIRECT_STAFF"
                                    ? t("chatWaStaffBtn")
                                    : t("chatWaManagerBtn")}
                                </span>
                              </a>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {entry.includeManagerWa ? (
                        <div className="mt-2.5 pt-2 border-t border-kabut-200">
                          <a
                            href={managerWaHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-telaga px-3 py-2 text-[11.5px] font-bold text-white hover:bg-telaga-700 transition"
                          >
                            <i className="bi bi-whatsapp" aria-hidden="true" />
                            <span>{t("chatWaManagerBtn")}</span>
                          </a>
                        </div>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              {/* Aksi Cepat + Pintasan Chat Langsung */}
              <div className="border-t border-kabut-200 bg-white p-3 space-y-2.5 shrink-0">
                <p className="text-[11px] font-bold text-batu-600 uppercase tracking-wider">
                  {t("quickTopicsTitle")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleQuickTopic("tickets")}
                    className="rounded-lg border border-kabut-300 bg-kabut-100 px-2.5 py-1.5 text-[11.5px] font-semibold text-obsidian hover:border-telaga hover:bg-telaga-50 hover:text-telaga-700 transition cursor-pointer"
                  >
                    {t("topicTickets")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickTopic("quota")}
                    className="rounded-lg border border-kabut-300 bg-kabut-100 px-2.5 py-1.5 text-[11.5px] font-semibold text-obsidian hover:border-telaga hover:bg-telaga-50 hover:text-telaga-700 transition cursor-pointer"
                  >
                    {t("topicHoursQuota")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickTopic("staff")}
                    className="rounded-lg border border-kabut-300 bg-kabut-100 px-2.5 py-1.5 text-[11.5px] font-semibold text-obsidian hover:border-telaga hover:bg-telaga-50 hover:text-telaga-700 transition cursor-pointer"
                  >
                    {t("topicStaff")}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleQuickTopic("agent")}
                    className="rounded-lg border border-fajar-200 bg-fajar-50 px-2.5 py-1.5 text-[11.5px] font-bold text-fajar hover:bg-fajar hover:text-white transition cursor-pointer"
                  >
                    {t("topicContactAgent")}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <form
              onSubmit={(e) => void handleAgentSubmit(e)}
              noValidate
              data-scrollable="true"
              className="flex-1 overflow-y-auto bg-white p-4 space-y-3"
            >
              <p className="text-xs text-batu-600 leading-relaxed rounded-xl border border-telaga-200 bg-telaga-50 px-3 py-2">
                {t("agentFormDesc")}
              </p>

              {/* Honeypot Anti-Spam */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="support-chat-website-hp">{t("nameLabel")}</label>
                <input
                  id="support-chat-website-hp"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="support-topic"
                  className="block text-xs font-semibold text-obsidian mb-1"
                >
                  {t("topicFieldLabel")}
                </label>
                <select
                  id="support-topic"
                  value={topicKey}
                  onChange={(e) =>
                    setTopicKey(
                      e.target.value as "general" | "ticket" | "trail" | "urgent"
                    )
                  }
                  className="w-full min-h-[40px] rounded-xl border border-kabut-300 bg-white px-3 py-2 text-xs text-obsidian focus:border-telaga focus:outline-none"
                >
                  <option value="general">{t("topicGeneral")}</option>
                  <option value="ticket">{t("topicTicketPay")}</option>
                  <option value="trail">{t("topicTrail")}</option>
                  <option value="urgent">{t("topicUrgentStaff")}</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="support-name"
                    className="block text-xs font-semibold text-obsidian mb-1"
                  >
                    {t("nameLabel")}
                  </label>
                  <input
                    id="support-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t("nameHint")}
                    className="w-full min-h-[40px] rounded-xl border border-kabut-300 bg-white px-3 py-2 text-xs text-obsidian focus:border-telaga focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="support-wa"
                    className="block text-xs font-semibold text-obsidian mb-1"
                  >
                    {t("waLabel")}
                  </label>
                  <input
                    id="support-wa"
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder={t("waHint")}
                    className="w-full min-h-[40px] rounded-xl border border-kabut-300 bg-white px-3 py-2 text-xs text-obsidian focus:border-telaga focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="support-message"
                  className="block text-xs font-semibold text-obsidian mb-1"
                >
                  {t("messageLabel")}
                </label>
                <textarea
                  id="support-message"
                  rows={3}
                  required
                  minLength={10}
                  maxLength={1500}
                  value={agentMessage}
                  onChange={(e) => setAgentMessage(e.target.value)}
                  placeholder={t("messageHint")}
                  className="w-full rounded-xl border border-kabut-300 bg-white px-3 py-2 text-xs text-obsidian focus:border-telaga focus:outline-none"
                />
              </div>

              {formError ? (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
                >
                  {formError}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-ui btn-fajar w-full py-2.5 text-xs cursor-pointer disabled:opacity-50"
              >
                <i className="bi bi-send-fill" aria-hidden="true" />
                <span>
                  {isSubmitting ? t("sendingAgentBtn") : t("submitAgentBtn")}
                </span>
              </button>
            </form>
          )}
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={t("launcherAria")}
          className="inline-flex items-center gap-2.5 rounded-full border border-telaga-700 bg-telaga px-4 py-3 text-sm font-bold text-white shadow-lg hover:bg-telaga-700 transition cursor-pointer"
        >
          <span
            className="relative flex h-6 w-6 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.18)" }}
          >
            <i className="bi bi-chat-quote-fill text-sm" aria-hidden="true" />
            {onDutyCount > 0 ? (
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-300 ring-2 ring-telaga" />
            ) : null}
          </span>
          <span>{t("launcherLabel")}</span>
        </button>
      )}
    </div>
  );
}
