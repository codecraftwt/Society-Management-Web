import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  MdContentCopy,
  MdLink,
  MdShare,
  MdCheckCircle,
  MdBlock,
  MdRefresh,
  MdAccessTime,
  MdApartment,
  MdVisibility,
  MdVisibilityOff,
  MdDeleteOutline,
} from "react-icons/md";
import {
  generateRegistrationLink,
  listRegistrationLinks,
  revokeRegistrationLink,
  activateRegistrationLink,
  deleteRegistrationLink,
} from "../../services/registrationLinkService";
import { useLang } from "../../context/LanguageContext";
import GlobalModal from "../common/GlobalModal";
import GlobalButton from "../common/GlobalButton";
import Select from "../common/Select";

const EXPIRY_OPTIONS = [
  { hours: 24, key: "invExp24h", fallback: "24 hours" },
  { hours: 72, key: "invExp3d", fallback: "3 days" },
  { hours: 168, key: "invExp7d", fallback: "7 days" },
  { hours: 360, key: "invExp15d", fallback: "15 days" },
  { hours: 720, key: "invExp30d", fallback: "30 days" },
];

const STATUS_BADGE = {
  ACTIVE: {
    bg: "rgba(16, 185, 129, 0.12)",
    color: "#059669",
    border: "rgba(16, 185, 129, 0.3)",
  },
  EXPIRED: {
    bg: "rgba(245, 158, 11, 0.12)",
    color: "#d97706",
    border: "rgba(245, 158, 11, 0.3)",
  },
  REVOKED: {
    bg: "rgba(244, 63, 94, 0.12)",
    color: "#e11d48",
    border: "rgba(244, 63, 94, 0.3)",
  },
};

export default function RegistrationLinkModal({ open, onClose, societyName }) {
  const { t } = useLang();
  const [expiryHours, setExpiryHours] = useState(168);
  const [generating, setGenerating] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [activatingId, setActivatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [resolvedSocietyName, setResolvedSocietyName] = useState(societyName || "");
  const [links, setLinks] = useState([]);
  const [copied, setCopied] = useState(false);
  const [expandedLinkId, setExpandedLinkId] = useState(null);

  const loadLinks = useCallback(async () => {
    setLoadingList(true);
    try {
      const data = await listRegistrationLinks();
      if (data?.society?.name) {
        setResolvedSocietyName(data.society.name);
      }
      setLinks(Array.isArray(data?.links) ? data.links : []);
    } catch (err) {
      toast.error(err.response?.data?.message || t("invLoadErr", "Failed to load invitation links"));
    } finally {
      setLoadingList(false);
    }
  }, [t]);

  useEffect(() => {
    if (open) {
      setGeneratedUrl("");
      setCopied(false);
      if (societyName) setResolvedSocietyName(societyName);
      loadLinks();
    }
  }, [open, societyName, loadLinks]);

  const handleGenerate = async () => {
    if (generating) return;
    setGenerating(true);
    setCopied(false);
    try {
      const data = await generateRegistrationLink({ expiry_hours: expiryHours });
      setGeneratedUrl(data?.registration_url || "");
      if (data?.society_name) setResolvedSocietyName(data.society_name);
      toast.success(t("invGeneratedOk", "Registration invitation link generated!"));
      await loadLinks();
    } catch (err) {
      toast.error(err.response?.data?.message || t("invGenErr", "Failed to generate registration link"));
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async (urlToCopy = generatedUrl) => {
    if (!urlToCopy) return;
    try {
      await navigator.clipboard.writeText(urlToCopy);
      if (urlToCopy === generatedUrl) {
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
      }
      toast.success(t("invCopied", "Invitation link copied to clipboard"));
    } catch {
      toast.error(t("invCopyErr", "Could not copy link"));
    }
  };

  const handleShare = async (urlToShare = generatedUrl) => {
    if (!urlToShare) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${resolvedSocietyName || "SmartEsociety"} – Resident Registration`,
          text: `Register as a resident of ${resolvedSocietyName || "our society"} using this secure invitation link:`,
          url: urlToShare,
        });
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    await handleCopy(urlToShare);
  };

  const handleRevoke = async (id) => {
    if (revokingId) return;
    setRevokingId(id);
    try {
      await revokeRegistrationLink(id);
      toast.success(t("invRevokedOk", "Invitation link marked inactive"));
      await loadLinks();
    } catch (err) {
      toast.error(err.response?.data?.message || t("invRevokeErr", "Failed to deactivate link"));
    } finally {
      setRevokingId(null);
    }
  };

  const handleActivate = async (id) => {
    if (activatingId) return;
    setActivatingId(id);
    try {
      await activateRegistrationLink(id);
      toast.success(t("invActivatedOk", "Invitation link activated"));
      await loadLinks();
    } catch (err) {
      toast.error(err.response?.data?.message || t("invActivateErr", "Failed to activate link"));
    } finally {
      setActivatingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await deleteRegistrationLink(id);
      toast.success(t("invDeletedOk", "Invitation link deleted"));
      if (expandedLinkId === id) setExpandedLinkId(null);
      await loadLinks();
    } catch (err) {
      toast.error(err.response?.data?.message || t("invDeleteErr", "Failed to delete link"));
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return String(iso);
    }
  };

  return (
    <GlobalModal
      isOpen={open}
      onClose={onClose}
      title={t("invModalTitle", "Generate Registration Link")}
      subtitle={t("invModalSub", "Share a secure society-specific link for residents to register.")}
      icon={MdLink}
      size="lg"
      footer={
        <div className="flex items-center justify-end gap-2.5 w-full">
          <GlobalButton variant="secondary" onClick={onClose}>
            {t("close", "Close")}
          </GlobalButton>
          <GlobalButton
            variant="primary"
            icon={MdLink}
            onClick={handleGenerate}
            loading={generating}
            disabled={generating}
          >
            {generating
              ? t("invGenerating", "Generating...")
              : t("invGenerateBtn", "Generate Registration Link")}
          </GlobalButton>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Form Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sa-input-group">
            <label className="sa-label">{t("invSocietyName", "Society Name")}</label>
            <div className="sa-input" style={{ opacity: 0.85, cursor: "not-allowed" }}>
              <MdApartment size={16} className="sa-input-icon shrink-0" />
              <input
                type="text"
                readOnly
                value={resolvedSocietyName || "—"}
                style={{ cursor: "not-allowed" }}
              />
            </div>
          </div>

          <div className="sa-input-group">
            <label className="sa-label">{t("invExpiryLabel", "Link Expiry")}</label>
            <Select
              className="input"
              value={expiryHours}
              onChange={(e) => setExpiryHours(Number(e.target.value))}
            >
              {EXPIRY_OPTIONS.map((opt) => (
                <option key={opt.hours} value={opt.hours}>
                  {t(opt.key, opt.fallback)}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* One-time Generated URL Banner */}
        {generatedUrl && (
          <div
            className="p-4 rounded-2xl space-y-3"
            style={{
              background: "rgba(16, 185, 129, 0.08)",
              border: "1px solid rgba(16, 185, 129, 0.28)",
            }}
          >
            <div className="flex items-center gap-2 text-sm font-bold" style={{ color: "#059669" }}>
              <MdCheckCircle size={18} />
              <span>
                {t(
                  "invReadyMsg",
                  "Invitation link ready — copy or share it with your residents."
                )}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                readOnly
                value={generatedUrl}
                onClick={(e) => e.target.select()}
                className="input flex-1 text-xs font-mono"
                style={{ minWidth: 0 }}
              />
              <div className="flex items-center gap-2 shrink-0">
                <GlobalButton
                  variant="secondary"
                  size="sm"
                  icon={MdContentCopy}
                  onClick={handleCopy}
                >
                  {copied ? t("invCopiedBtn", "Copied") : t("invCopyBtn", "Copy Link")}
                </GlobalButton>
                <GlobalButton
                  variant="primary"
                  size="sm"
                  icon={MdShare}
                  onClick={handleShare}
                >
                  {t("invShareBtn", "Share")}
                </GlobalButton>
              </div>
            </div>
          </div>
        )}

        {/* Invitation Management List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              {t("invHistoryTitle", "Generated Invitation Links")}
            </h4>
            <button
              type="button"
              onClick={loadLinks}
              disabled={loadingList}
              className="inline-flex items-center gap-1 text-xs font-semibold transition-opacity hover:opacity-80"
              style={{ color: "var(--accent)" }}
            >
              <MdRefresh size={15} className={loadingList ? "animate-spin" : ""} />
              <span>{t("refresh", "Refresh")}</span>
            </button>
          </div>

          {loadingList && links.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
              {t("loading", "Loading...")}
            </div>
          ) : links.length === 0 ? (
            <div
              className="py-8 text-center text-xs rounded-2xl"
              style={{
                color: "var(--text-secondary)",
                border: "1px dashed var(--border-color, rgba(148,163,184,0.35))",
              }}
            >
              {t("invEmptyList", "No invitation links generated yet.")}
            </div>
          ) : (
            <div
              className="rounded-2xl overflow-hidden divide-y"
              style={{
                border: "1px solid var(--border-color, rgba(148,163,184,0.25))",
                background: "var(--surface-2, rgba(148,163,184,0.05))",
              }}
            >
              {links.map((item) => {
                const status = item.status || "ACTIVE";
                const badgeStyle = STATUS_BADGE[status] || STATUS_BADGE.EXPIRED;
                const statusLabel =
                  status === "ACTIVE"
                    ? t("invStatusActive", "Active")
                    : status === "REVOKED"
                    ? t("invStatusInactive", "Inactive")
                    : t("invStatusExpired", "Expired");

                return (
                  <div
                    key={item.id}
                    className="px-4 py-3 space-y-2.5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                            style={{
                              background: badgeStyle.bg,
                              color: badgeStyle.color,
                              border: `1px solid ${badgeStyle.border}`,
                            }}
                          >
                            {statusLabel}
                          </span>
                          <span style={{ color: "var(--text-secondary)" }}>
                            {t("invCreatedAt", "Created")}:{" "}
                            <strong style={{ color: "var(--text-primary)" }}>
                              {formatDate(item.created_at)}
                            </strong>
                          </span>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <MdAccessTime size={13} />
                          <span>
                            {t("invExpiresAt", "Expires")}:{" "}
                            <strong style={{ color: "var(--text-primary)" }}>
                              {formatDate(item.expires_at)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {item.registration_url && (
                          <GlobalButton
                            variant="secondary"
                            size="sm"
                            icon={expandedLinkId === item.id ? MdVisibilityOff : MdVisibility}
                            onClick={() =>
                              setExpandedLinkId((prev) => (prev === item.id ? null : item.id))
                            }
                          >
                            {expandedLinkId === item.id
                              ? t("hide", "Hide")
                              : t("view", "View")}
                          </GlobalButton>
                        )}
                        {status === "ACTIVE" ? (
                          <GlobalButton
                            variant="secondary"
                            size="sm"
                            icon={MdBlock}
                            loading={revokingId === item.id}
                            disabled={revokingId === item.id}
                            onClick={() => handleRevoke(item.id)}
                          >
                            {revokingId === item.id
                              ? t("invDeactivating", "Deactivating...")
                              : t("invDeactivateBtn", "Make Inactive")}
                          </GlobalButton>
                        ) : status === "REVOKED" ? (
                          <GlobalButton
                            variant="primary"
                            size="sm"
                            icon={MdCheckCircle}
                            loading={activatingId === item.id}
                            disabled={activatingId === item.id}
                            onClick={() => handleActivate(item.id)}
                          >
                            {activatingId === item.id
                              ? t("invActivating", "Activating...")
                              : t("invActivateBtn", "Make Active")}
                          </GlobalButton>
                        ) : null}
                        <GlobalButton
                          variant="danger"
                          size="sm"
                          icon={MdDeleteOutline}
                          loading={deletingId === item.id}
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item.id)}
                        >
                          {deletingId === item.id
                            ? t("deleting", "Deleting...")
                            : t("delete", "Delete")}
                        </GlobalButton>
                      </div>
                    </div>

                    {item.registration_url && expandedLinkId === item.id && (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                        <input
                          type="text"
                          readOnly
                          value={item.registration_url}
                          onClick={(e) => e.target.select()}
                          className="input flex-1 text-xs font-mono"
                          style={{ minWidth: 0 }}
                        />
                        {status === "ACTIVE" && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <GlobalButton
                              variant="secondary"
                              size="sm"
                              icon={MdContentCopy}
                              onClick={() => handleCopy(item.registration_url)}
                            >
                              {t("invCopyBtn", "Copy Link")}
                            </GlobalButton>
                            <GlobalButton
                              variant="primary"
                              size="sm"
                              icon={MdShare}
                              onClick={() => handleShare(item.registration_url)}
                            >
                              {t("invShareBtn", "Share")}
                            </GlobalButton>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </GlobalModal>
  );
}
