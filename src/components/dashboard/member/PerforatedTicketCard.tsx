"use client";

import { GateType, TicketStatus } from "@prisma/client";
import { useTranslations } from "next-intl";
import type { AppLocale } from "@/i18n/routing";
import { formatRupiah } from "@/lib/currency";
import {
  formatTimestampWib,
  formatVisitDateDisplay,
} from "@/lib/datetime-wib";
import { cn } from "@/lib/cn";
import type { SerializedWalletTicket } from "@/server/orders/order-service";

export interface PerforatedTicketCardProps {
  ticket: SerializedWalletTicket;
  locale: AppLocale;
  isOffline?: boolean;
  onWriteReview?: (ticket: SerializedWalletTicket) => void;
}

export function PerforatedTicketCard({
  ticket,
  locale,
  isOffline = false,
  onWriteReview,
}: PerforatedTicketCardProps) {
  const t = useTranslations("MemberDashboard");
  const isWhite = ticket.productCode === "TIKET_PUTIH";
  const isUsed = Boolean(ticket.displayUsed || ticket.acceptedScans.length > 0);

  const statusLabel =
    ticket.status === TicketStatus.CANCELLED
      ? t("ticketStatusCancelled")
      : ticket.status === TicketStatus.REFUNDED
        ? t("ticketStatusRefunded")
        : ticket.status === TicketStatus.EXPIRED
          ? t("ticketStatusExpired")
          : isUsed
            ? (t("ticketStatusUsed") || "Telah Digunakan & Diarsipkan")
            : t("ticketStatusActive");

  const statusBadgeClass =
    ticket.status !== TicketStatus.ACTIVE
      ? "bg-red-50 text-red-700 border-red-200"
      : isUsed
        ? "bg-stone-200 text-stone-700 border-stone-300 font-extrabold"
        : isWhite
          ? "bg-white/15 text-white border-white/30"
          : "bg-amber-400/20 text-amber-200 border-amber-300/40";

  const visitDateFormatted = formatVisitDateDisplay(
    ticket.visitDateYmd,
    locale
  );

  const shareText = t("shareWaTemplate", {
    product: ticket.productName,
    code: ticket.publicCode,
    date: visitDateFormatted,
    count: ticket.admitCount,
  });
  const waShareHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  function handleDownloadPngOfflineFallback(
    e: React.MouseEvent<HTMLAnchorElement>
  ) {
    if (!isOffline) return;
    e.preventDefault();
    const link = document.createElement("a");
    link.href = ticket.qrDataUrl;
    link.download = `qr-${ticket.publicCode}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  return (
    <article
      data-testid={`wallet-ticket-${ticket.publicCode}`}
      className={cn(
        "relative overflow-hidden rounded-3xl border-2 shadow-sm transition-all",
        isUsed
          ? "border-stone-300 bg-[#f4f5f4] text-stone-700"
          : isWhite
            ? "border-[#0f766e] bg-[#ffffff] text-obsidian"
            : "border-[#b45309] bg-[#fffdf9] text-obsidian"
      )}
    >
      {/* Pita Tajuk Atas */}
      <div
        data-keep-dark={!isUsed ? "true" : undefined}
        className={cn(
          "flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 sm:px-6",
          isUsed
            ? "bg-stone-200 text-stone-700 border-b border-stone-300"
            : isWhite
              ? "bg-[#0f766e] text-white"
              : "bg-[#14332a] text-white"
        )}
      >
        <div className="flex items-center gap-2">
          <i
            className={cn(
              "bi text-base",
              isUsed
                ? "bi-archive-fill text-stone-600"
                : isWhite
                  ? "bi-ticket-perforated-fill text-amber-300"
                  : "bi-ticket-detailed text-amber-300"
            )}
            aria-hidden="true"
          />
          <span className="font-heading text-xs font-extrabold tracking-wider uppercase">
            {isUsed
              ? `ARSIP: ${ticket.productName}`
              : isWhite
                ? t("cardWhiteType")
                : t("cardRegularType")}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold",
              isUsed
                ? "bg-white text-stone-700 border border-stone-300"
                : isWhite
                  ? "bg-white/15 text-white border border-white/25"
                  : "bg-white/10 text-amber-300 border border-amber-300/35"
            )}
          >
            <i className="bi bi-people-fill" aria-hidden="true" />
            <span>{t("admitCountBadge", { count: ticket.admitCount })}</span>
          </span>
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-wide uppercase",
              statusBadgeClass
            )}
          >
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Bagian Atas: Informasi Pemegang & Kunjungan */}
      <div className="grid gap-4 px-5 pt-5 pb-4 sm:grid-cols-2 sm:px-6">
        <div>
          <p
            className={cn(
              "text-[11px] font-bold tracking-wider uppercase",
              isUsed ? "text-stone-600" : isWhite ? "text-[#0f766e]" : "text-[#b45309]"
            )}
          >
            {t("fieldTicketCode")}
          </p>
          <p className="mt-0.5 font-mono text-lg font-extrabold tracking-tight text-obsidian">
            {ticket.publicCode}
          </p>
        </div>

        <div>
          <p
            className={cn(
              "text-[11px] font-bold tracking-wider uppercase",
              isUsed ? "text-stone-600" : isWhite ? "text-[#0f766e]" : "text-[#b45309]"
            )}
          >
            {t("fieldVisitDate")}
          </p>
          <p
            className={cn(
              "mt-0.5 font-heading text-base font-bold",
              isUsed ? "text-stone-800" : isWhite ? "text-obsidian" : "text-[#b45309]"
            )}
          >
            {visitDateFormatted}
          </p>
        </div>

        <div>
          <p
            className={cn(
              "text-[11px] font-bold tracking-wider uppercase",
              isUsed ? "text-stone-600" : isWhite ? "text-[#0f766e]" : "text-[#b45309]"
            )}
          >
            {t("fieldHolder")}
          </p>
          <p className="mt-0.5 text-sm font-semibold text-obsidian">{ticket.visitorName}</p>
          <p
            className={cn(
              "text-xs",
              isUsed ? "text-stone-600" : "text-kabut/75"
            )}
          >
            {ticket.visitorWhatsapp}
          </p>
        </div>

        <div>
          <p
            className={cn(
              "text-[11px] font-bold tracking-wider uppercase",
              isUsed ? "text-stone-600" : isWhite ? "text-[#0f766e]" : "text-[#b45309]"
            )}
          >
            {t("fieldOrderNo")} / {t("fieldTariff")}
          </p>
          <p className="mt-0.5 font-mono text-xs font-bold text-obsidian">
            {ticket.orderNumber}
          </p>
          <p
            className={cn(
              "mt-0.5 text-xs font-semibold",
              isUsed ? "text-stone-600" : "text-[#0f766e]"
            )}
          >
            {formatRupiah(ticket.subtotal, locale)} ({ticket.admitCount}×{" "}
            {formatRupiah(ticket.unitTotal, locale)})
          </p>
        </div>
      </div>

      {/* Garis Perforasi dengan Takik Lingkaran Kiri & Kanan */}
      <div className="relative flex items-center py-2" aria-hidden="true">
        <span className="-ml-3.5 h-7 w-7 shrink-0 rounded-full border-r-2 border-inherit bg-obsidian" />
        <div
          className={cn(
            "mx-2 w-full border-t-2 border-dashed",
            isUsed
              ? "border-stone-300"
              : isWhite
                ? "border-[#0f766e]/40"
                : "border-[#b45309]/40"
          )}
        />
        <span className="-mr-3.5 h-7 w-7 shrink-0 rounded-full border-l-2 border-inherit bg-obsidian" />
      </div>

      {/* Bagian Bawah: QR Besar & Checklist Gerbang */}
      <div className="flex flex-col gap-5 px-5 pt-3 pb-6 sm:flex-row sm:items-center sm:px-6">
        <div className="relative mx-auto shrink-0 rounded-2xl border-2 border-kabut-300 bg-white p-3 shadow-xs sm:mx-0 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ticket.qrDataUrl}
            alt={`QR ${ticket.publicCode}`}
            width={168}
            height={168}
            className={cn(
              "h-40 w-40 sm:h-44 sm:w-44 transition-all",
              isUsed && "opacity-25 grayscale blur-[0.6px]"
            )}
          />

          {isUsed ? (
            <div
              data-keep-dark="true"
              className="absolute inset-0 flex items-center justify-center p-2 bg-slate-900/45 backdrop-blur-[1px]"
            >
              <div className="rounded-xl border-2 border-stone-400 bg-slate-900/90 px-3 py-1.5 text-center shadow-lg -rotate-12">
                <span className="block text-[9px] font-black tracking-widest text-stone-300 uppercase">
                  ARSIP RESMI
                </span>
                <span className="block text-xs font-black tracking-wider text-white uppercase">
                  TELAH TERPAKAI
                </span>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex-1 space-y-3.5">
          <div>
            <p
              className={cn(
                "text-xs font-bold tracking-wider uppercase",
                isUsed ? "text-stone-600" : isWhite ? "text-[#0f766e]" : "text-[#b45309]"
              )}
            >
              {t("gatesChecklistLabel")}
            </p>
            <ul className="mt-2 space-y-2">
              {ticket.allowedGates.map((gate) => {
                const scan = ticket.acceptedScans.find((s) => s.gate === gate);
                const gateTitle =
                  gate === GateType.GERBANG_BATU_LAWANG
                    ? t("gateBatuLawang")
                    : t("gateGunungBendera");

                return (
                  <li
                    key={gate}
                    className={cn(
                      "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs",
                      scan
                        ? isUsed
                          ? "border-stone-300 bg-white text-stone-700"
                          : isWhite
                            ? "border-[#0f766e] bg-[#f0fdfa] text-obsidian"
                            : "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-kabut-300 bg-white text-obsidian"
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <i
                        className={cn(
                          "bi",
                          scan
                            ? isUsed
                              ? "bi-check-circle-fill text-stone-600"
                              : "bi-check-circle-fill text-emerald-700"
                            : "bi-qr-code-scan text-telaga"
                        )}
                        aria-hidden="true"
                      />
                      <span>{gateTitle}</span>
                    </span>
                    <span className={cn("font-semibold", isUsed ? "text-stone-600" : "text-kabut/75")}>
                      {scan
                        ? t("gateScanned", {
                            time: formatTimestampWib(
                              new Date(scan.scannedAtIso),
                              locale
                            ),
                          })
                        : t("gateReady")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Pemberitahuan Retensi Otomatis 30 Hari */}
          {isUsed ? (
            <div className="rounded-xl border border-stone-300 bg-white p-3 text-xs space-y-1">
              <div className="flex items-center gap-1.5 text-stone-800 font-bold">
                <i className="bi bi-clock-history text-stone-600" aria-hidden="true" />
                <span>Arsip Tiket Terpakai</span>
              </div>
              <p className="text-[11px] text-stone-600 leading-relaxed">
                Tiket ini telah dipindai di gerbang masuk. Sesuai kebijakan retensi otomatis, arsip tiket terpakai akan dibersihkan dari basis data setelah 30 hari.
              </p>
            </div>
          ) : null}

          {/* Tombol Unduh PDF, Unduh PNG, Bagikan WhatsApp, Tulis Ulasan */}
          <div className="flex flex-wrap gap-2 pt-1 items-center">
            {ticket.acceptedScans.length > 0 && ticket.status === TicketStatus.ACTIVE ? (
              ticket.hasReview ? (
                <span
                  data-testid="review-submitted-badge"
                  className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border bg-telaga-50 text-telaga-800 border-telaga-200"
                >
                  <i className="bi bi-patch-check-fill" aria-hidden="true" />
                  <span>{t("reviewSubmittedBadge")}</span>
                </span>
              ) : onWriteReview ? (
                <button
                  type="button"
                  data-testid="write-review-btn"
                  onClick={() => onWriteReview(ticket)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors shadow-xs bg-[#b45309] text-white hover:bg-[#92400e]"
                >
                  <i className="bi bi-star-fill text-amber-200" aria-hidden="true" />
                  <span>{t("writeReviewBtn")}</span>
                </button>
              ) : null
            ) : null}

            {!isOffline ? (
              <a
                href={`/api/tickets/${encodeURIComponent(ticket.id)}/pdf?locale=${locale}`}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors",
                  isUsed
                    ? "bg-stone-700 text-white hover:bg-stone-800"
                    : isWhite
                      ? "bg-[#0f766e] text-white hover:bg-[#115e59]"
                      : "bg-[#b45309] text-white hover:bg-[#92400e]"
                )}
              >
                <i className="bi bi-file-earmark-pdf-fill" aria-hidden="true" />
                <span>{t("downloadPdfBtn")}</span>
              </a>
            ) : null}

            <a
              href={
                isOffline
                  ? ticket.qrDataUrl
                  : `/api/tickets/${encodeURIComponent(ticket.id)}/qr?download=1`
              }
              download={`qr-${ticket.publicCode}.png`}
              onClick={handleDownloadPngOfflineFallback}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors",
                isUsed
                  ? "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                  : isWhite
                    ? "border-[#0f766e] bg-white text-[#0f766e] hover:bg-telaga-50"
                    : "border-[#b45309] bg-white text-[#b45309] hover:bg-fajar-50"
              )}
            >
              <i className="bi bi-download" aria-hidden="true" />
              <span>{t("downloadPngBtn")}</span>
            </a>

            <a
              href={waShareHref}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors",
                isUsed
                  ? "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                  : "border-kabut-300 bg-white text-obsidian hover:border-[#0f766e] hover:text-[#0f766e]"
              )}
            >
              <i className="bi bi-whatsapp" aria-hidden="true" />
              <span>{t("shareWaBtn")}</span>
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
