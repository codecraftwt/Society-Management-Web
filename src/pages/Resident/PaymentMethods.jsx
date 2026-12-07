import { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../../services/api";
import { useLang } from "../../context/LanguageContext";
import { IoArrowBackOutline, IoShieldCheckmarkOutline } from "react-icons/io5";
import { MdReceiptLong, MdCheckCircle, MdSchedule, MdWarningAmber } from "react-icons/md";

export default function PaymentMethods() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLang();

  const { id, amount, title, status: incomingStatus } = location.state || {};
  const [confirming, setConfirming] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleConfirm = () => {
    if (confirming) return;
    setConfirmOpen(true);
  };

  const submitAcknowledgement = async () => {
    if (confirming) return;
    setConfirmOpen(false);
    setConfirming(true);
    try {
      const { data } = await API.post("/payments/acknowledge", { bill_id: id });
      if (data.success) {
        setSubmitted(true);
      } else {
        setError(data.message || t("payErrorConfirm", "Unable to submit acknowledgement."));
      }
    } catch (err) {
      setError(err.response?.data?.message || t("payErrorGeneric", "Something went wrong."));
    } finally {
      setConfirming(false);
    }
  };

  const displayAmount = amount;
  const status = submitted ? "PENDING_VERIFICATION" : String(incomingStatus || "PENDING").toUpperCase();
  const awaiting = status === "PENDING_VERIFICATION";
  const paid = status === "PAID";

  return (
    <div className="py-4 px-3 max-w-md mx-auto space-y-4 animate-fadeIn">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          className="flex items-center justify-center w-9 h-9 rounded-xl border transition-all cursor-pointer"
          style={{
            background: "var(--card-inner-bg)",
            borderColor: "var(--glass-border)",
            color: "var(--text-primary)",
          }}
          onClick={() => navigate(-1)}
          aria-label={t("back")}
        >
          <IoArrowBackOutline size={18} />
        </button>
        <div className="text-center flex-1 pr-9">
          <h2 className="text-base font-bold tracking-tight text-primary">{t("payTitle")}</h2>
        </div>
      </div>

      {error ? <p className="text-sm text-red-400 font-semibold">{error}</p> : (
        /* Unified compact payment card */
        <div
          className="rounded-2xl p-5 border space-y-4 shadow-xl"
          style={{
            background: "var(--card-bg)",
            borderColor: "var(--glass-border)",
          }}
        >
          {/* Bill Info & Amount Banner */}
          <div
            className="flex items-center justify-between p-3.5 rounded-xl border"
            style={{
              background: "var(--card-inner-bg)",
              borderColor: "var(--glass-border)",
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center text-accent shrink-0"
                style={{ background: "var(--accent-soft)" }}
              >
                <MdReceiptLong size={18} />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-primary truncate">
                  {title || t("payMaintenanceBill")}
                </p>
                <p className="text-[10px] text-secondary">{t("payTotalPayable")}</p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <p className="text-lg font-bold text-accent">
                ₹{Number(displayAmount || 0).toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="rounded-xl border p-4" style={{ borderColor: paid ? "rgba(16,185,129,.35)" : awaiting ? "rgba(59,130,246,.35)" : "var(--glass-border)", background: paid ? "rgba(16,185,129,.08)" : awaiting ? "rgba(59,130,246,.08)" : "var(--card-inner-bg)" }}>
            <div className="flex items-center gap-2 font-bold text-primary">{paid ? <MdCheckCircle className="text-emerald-500" /> : awaiting ? <MdSchedule className="text-blue-500" /> : null}{paid ? "Paid" : awaiting ? "Awaiting Admin Confirmation" : t("payAckQuestion", "Have you already paid this bill?")}</div>
            {!paid && !awaiting && <p className="text-sm text-secondary mt-2">{t("payAckHelp", "Pay the bill independently, then submit your acknowledgement here. The bill will be marked paid after Admin confirmation.")}</p>}
          </div>

          {/* Confirm Button */}
          {!paid && !awaiting && <button
            type="button"
            onClick={handleConfirm}
            disabled={confirming}
            className="btn-primary w-full justify-center h-10 text-xs font-bold rounded-xl shadow-md"
          >
            {confirming ? t("payAckSubmitting", "Submitting...") : t("payAckSubmit", "I Have Paid — Submit Acknowledgement")}
          </button>}

          {/* Trust badge */}
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-secondary pt-1">
            <IoShieldCheckmarkOutline size={14} className="text-green-400" />
            <span>{t("payAckSecure", "Your acknowledgement will be reviewed by society Admin")}</span>
          </div>
        </div>
      )}

      {confirmOpen && createPortal(
        <div
          className="fixed inset-0 z-[1400] flex items-center justify-center p-4"
          style={{ background: "rgba(15, 23, 42, .68)", backdropFilter: "blur(10px)" }}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfirmOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-confirm-title"
            className="w-full max-w-[440px] overflow-hidden rounded-[26px] border shadow-2xl"
            style={{ background: "var(--card-bg)", borderColor: "var(--glass-border)" }}
          >
            <div className="flex items-start gap-3.5 border-b px-5 py-5" style={{ borderColor: "var(--glass-border)" }}>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg" style={{ background: "linear-gradient(135deg, #6d5dfc, #9b5cff)" }}>
                <MdReceiptLong size={25} />
              </div>
              <div className="min-w-0 flex-1">
                <h3 id="payment-confirm-title" className="text-lg font-bold text-primary">Confirm acknowledgement</h3>
                <p className="mt-0.5 truncate text-sm text-secondary">{title || t("payMaintenanceBill")}</p>
              </div>
              <button type="button" onClick={() => setConfirmOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-xl text-xl text-secondary transition hover:bg-black/5" aria-label="Close">×</button>
            </div>

            <div className="space-y-4 px-5 py-5">
              <div className="rounded-2xl border p-4" style={{ background: "linear-gradient(135deg, rgba(245,158,11,.12), rgba(249,115,22,.06))", borderColor: "rgba(245,158,11,.28)" }}>
                <div className="flex gap-3">
                  <MdWarningAmber className="mt-0.5 shrink-0 text-amber-500" size={23} />
                  <div>
                    <p className="text-sm font-bold text-primary">Have you already paid this bill?</p>
                    <p className="mt-1 text-sm leading-5 text-secondary">Only continue if you paid outside the app. Your acknowledgement will be reviewed by the society Admin.</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-2xl border px-4 py-3" style={{ background: "var(--card-inner-bg)", borderColor: "var(--glass-border)" }}>
                <span className="text-sm text-secondary">Amount to acknowledge</span>
                <strong className="text-xl text-accent">₹{Number(displayAmount || 0).toLocaleString("en-IN")}</strong>
              </div>
              <div className="flex items-center justify-center gap-2 text-xs text-secondary">
                <span className="h-2 w-2 rounded-full bg-accent" /> Acknowledgement <span className="text-secondary/50">→</span> Admin review <span className="text-secondary/50">→</span> Paid
              </div>
            </div>

            <div className="flex gap-3 border-t px-5 py-4" style={{ borderColor: "var(--glass-border)", background: "var(--card-inner-bg)" }}>
              <button type="button" onClick={() => setConfirmOpen(false)} className="h-11 flex-1 rounded-xl border text-sm font-bold text-primary transition hover:bg-black/5" style={{ borderColor: "var(--glass-border)" }}>Cancel</button>
              <button type="button" onClick={submitAcknowledgement} disabled={confirming} className="btn-primary h-11 flex-1 justify-center rounded-xl text-sm font-bold shadow-lg disabled:opacity-60">{confirming ? "Submitting..." : "Submit acknowledgement"}</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
