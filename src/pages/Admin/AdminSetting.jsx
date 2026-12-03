import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import { resolveMediaUrl } from "../../config/apiConfig";
import {
  MdSettings,
  MdPerson,
  MdLock,
  MdSecurity,
  MdShield,
  MdCameraAlt,
  MdEdit,
  MdClose,
  MdCheck,
  MdCheckCircle,
  MdArrowBack,
  MdChevronRight,
  MdEmail,
  MdPhone,
  MdHome,
  MdApartment,
  MdBadge,
  MdFingerprint,
  MdDeleteOutline,
  MdCloudUpload,
  MdVpnKey,
  MdWarningAmber,
  MdInfoOutline,
  MdPalette,
  MdPlace,
  MdRefresh,
} from "react-icons/md";
import API from "../../services/api";
import { useLang } from "../../context/LanguageContext";
import { useAuthContext } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { isValidHexColor } from "../../utils/themeUtils";
import RolePermissions from "./RolePermissions";
import ProfilePictureUploader from "../../components/common/ProfilePictureUploader";
import UserAvatar from "../../components/common/UserAvatar";
import GlobalModal from "../../components/common/GlobalModal";
import GlobalConfirmDialog from "../../components/common/GlobalConfirmDialog";
import GlobalButton from "../../components/common/GlobalButton";
import ThemeBrandingEditor from "../../components/common/ThemeBrandingEditor";
import SocietyLogoUploader from "../../components/common/SocietyLogoUploader";
import SocietyLocationSettings from "../../components/common/SocietyLocationSettings";
import "./AdminSetting.css";

/* ── helpers ─────────────────────────────────────────────────────────────── */

const PHONE_RE = /^[+\d][\d\s()-]{5,19}$/;
const MAX_BYTES = 2 * 1024 * 1024;
const SECTIONS = ["profile", "password", "roles", "theme", "location"];
const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
];

/** "SOCIETY_ADMIN" -> "Society Admin" */
const titleCaseRole = (r) =>
  String(r || "")
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

/** 0-4 score. Mirrors the previous inline implementation exactly. */
function getStrength(pw) {
  let s = 0;
  if (pw.length >= 8) s += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s += 1;
  if (/\d/.test(pw)) s += 1;
  if (/[^A-Za-z0-9]/.test(pw)) s += 1;
  return s;
}

function EyeIcon({ open }) {
  return open ? (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function LockIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function CheckIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd"
        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0 l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293 a1 1 0 011.414 0z"
        clipRule="evenodd" />
    </svg>
  );
}

function ErrorIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
      <path fillRule="evenodd"
        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
        clipRule="evenodd" />
    </svg>
  );
}

export default function AdminSetting() {
  const { t } = useLang();
  const { user, updateUser } = useAuthContext();

  /* ── Role gate: unchanged from the previous implementation ── */
  const userRole = (user?.activeRole || user?.role || "").toUpperCase();
  const isAdminOrSocietyAdmin = ["SUPER_ADMIN", "SOCIETY_ADMIN", "ADMIN"].includes(userRole);

  /* ?section=profile deep-links straight to one section (e.g. the sidebar
     profile card) instead of dropping the user on the hub first. */
  const [searchParams] = useSearchParams();
  const deepLink = searchParams.get("section");
  const startView = deepLink && SECTIONS.includes(deepLink) ? deepLink : "hub";

  /* ── Navigation: hub by default, then one section at a time ── */
  const [view, setView] = useState(startView);
  const [loading, setLoading] = useState(true);

  const [me, setMe] = useState(null);

  const {
    societyTheme,
    applySocietyTheme,
    resetSocietyTheme,
    setCardStyle,
    setQuickLinkStyle,
  } = useTheme();
  const isSocietyAdmin = userRole === "SOCIETY_ADMIN" || (isAdminOrSocietyAdmin && !!(me?.society_id || user?.society_id));
  const activeSocietyId = me?.society_id || user?.society_id;

  /* The Society Location section is restricted to a SOCIETY_ADMIN acting on
     their own society. `isSocietyAdmin` above also admits SUPER_ADMIN/ADMIN
     who happen to have a society_id, so this gate is deliberately strict:
     exact role match, and a society of their own to edit. */
  const canManageLocation = userRole === "SOCIETY_ADMIN" && !!activeSocietyId;

  const [themePrimary, setThemePrimary] = useState(societyTheme?.primary || "#a05aff");
  const [themeAccent, setThemeAccent] = useState(societyTheme?.accent || "#9e58ff");
  const [themeCardStyle, setThemeCardStyle] = useState(societyTheme?.cardStyle || "default");
  const [themeQuickLinkStyle, setThemeQuickLinkStyle] = useState(societyTheme?.quickLinkStyle || "default");
  const [themeLogoUrl, setThemeLogoUrl] = useState(societyTheme?.logo_url || null);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [themeSaveLoading, setThemeSaveLoading] = useState(false);
  const [themeResetLoading, setThemeResetLoading] = useState(false);

  useEffect(() => {
    if (societyTheme?.primary) setThemePrimary(societyTheme.primary);
    if (societyTheme?.accent) setThemeAccent(societyTheme.accent);
    if (societyTheme?.cardStyle) setThemeCardStyle(societyTheme.cardStyle);
    if (societyTheme?.quickLinkStyle) setThemeQuickLinkStyle(societyTheme.quickLinkStyle);
    if (societyTheme?.logo_url) setThemeLogoUrl(societyTheme.logo_url);
  }, [societyTheme]);

  useEffect(() => {
    if (view === "theme" && activeSocietyId) {
      API.get(`/societies/${activeSocietyId}/theme`)
        .then((res) => {
          if (res.data?.success) {
            setThemeLogoUrl(res.data.logo_url || res.data.theme?.logo_url || null);
            if (res.data.configured) {
              setThemePrimary(res.data.theme.primary || "#a05aff");
              setThemeAccent(res.data.theme.accent || "#9e58ff");
              setThemeCardStyle(res.data.theme.cardStyle || res.data.theme.card_style || "default");
              setThemeQuickLinkStyle(res.data.theme.quickLinkStyle || res.data.theme.quick_link_style || "default");
            }
          }
        })
        .catch((err) => {
          console.error("Failed to load society theme in settings:", err);
        });
    }
  }, [view, activeSocietyId]);

  const submitSocietyTheme = async () => {
    if (!activeSocietyId) {
      toast.error(t("asErrNoSociety", "Society context not found"));
      return;
    }
    if (!isValidHexColor(themePrimary)) {
      toast.error(t("asErrThemePrimary", "Please choose a valid primary brand color"));
      return;
    }
    if (themeAccent && !isValidHexColor(themeAccent)) {
      toast.error(t("asErrThemeAccent", "Please choose a valid secondary/accent color"));
      return;
    }
    try {
      setThemeSaveLoading(true);
      await API.put(`/societies/${activeSocietyId}/theme`, {
        primary: themePrimary,
        accent: themeAccent || themePrimary,
        card_style: themeCardStyle,
        quick_link_style: themeQuickLinkStyle,
        cardStyle: themeCardStyle,
        quickLinkStyle: themeQuickLinkStyle,
      });
      applySocietyTheme({
        primary: themePrimary,
        accent: themeAccent || themePrimary,
        cardStyle: themeCardStyle,
        quickLinkStyle: themeQuickLinkStyle,
      });
      toast.success(t("asToastThemeSaved", "Society branding updated successfully!"));
    } catch (err) {
      toast.error(err.response?.data?.message || t("asErrThemeSave", "Failed to update society branding"));
    } finally {
      setThemeSaveLoading(false);
    }
  };

  const handleResetSocietyTheme = async () => {
    if (!activeSocietyId) return;
    try {
      setThemeResetLoading(true);
      await API.post(`/societies/${activeSocietyId}/theme/reset`);
      resetSocietyTheme();
      setThemePrimary("#a05aff");
      setThemeAccent("#9e58ff");
      setThemeCardStyle("default");
      setThemeQuickLinkStyle("default");
      toast.success(t("asToastThemeReset", "Theme reset to system default"));
    } catch (err) {
      toast.error(err.response?.data?.message || t("asErrThemeReset", "Failed to reset society theme"));
    } finally {
      setThemeResetLoading(false);
    }
  };


  /* `loading` starts true, so the effect never needs a synchronous setState —
     the first update lands after the request settles. */
  useEffect(() => {
    if (user?.id) {
      setMe(user);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/users/me");
        if (!cancelled) setMe(res.data);
      } catch {
        // Fall back to the auth session; the page still renders.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  /* ── Derived profile values ── */
  const name = me?.name || user?.name || "";
  const email = me?.email || user?.email || "";
  const photo = me?.profile_picture || user?.profile_picture || null;
  const roleLabel = titleCaseRole(me?.activeRole || user?.activeRole || user?.role);
  const societyLabel = me?.Society?.name || "";

  const allRolesLabel = useMemo(() => {
    const list = Array.isArray(me?.roles) ? me.roles : [];
    const mapped = (list.length ? list : [me?.role]).filter(Boolean).map(titleCaseRole);
    return mapped.join(", ") || t("asNA", "Not provided");
  }, [me, t]);

  const approvalLabel = me?.approval_status
    ? titleCaseRole(me.approval_status)
    : titleCaseRole(user?.status) || "Active";
  const statusTone =
    (me?.approval_status || user?.status) === "APPROVED" ||
    (me?.approval_status || user?.status) === "ACTIVE" ||
    (!me?.approval_status && !user?.status)
      ? "ok"
      : "warn";

  const residentTypeLabel = me?.resident_type
    ? me.resident_type === "OWNER"
      ? t("asOwner", "Owner")
      : me.resident_type === "TENANT"
        ? t("asTenant", "Tenant")
        : titleCaseRole(me.resident_type)
    : t("asNotApplicable", "Not applicable");

  /* ── Photo flow state ── */
  const uploaderRef = useRef(null);
  const fileInputRef = useRef(null);
  const [photoMenuOpen, setPhotoMenuOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [dropActive, setDropActive] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  const applyPhoto = useCallback(
    (url) => {
      setMe((prev) => (prev ? { ...prev, profile_picture: url } : prev));
      // Mirror into the auth session so the header/sidebar avatar updates too.
      updateUser({ profile_picture: url });
    },
    [updateUser]
  );

  /** Avatar click: with no photo go straight to upload, otherwise offer the menu. */
  const openAvatarEditor = () => {
    setPhotoError("");
    if (photo) setPhotoMenuOpen(true);
    else openUpload();
  };

  const openUpload = () => {
    setPhotoMenuOpen(false);
    setPhotoError("");
    setPendingFile(null);
    setUploadOpen(true);
  };

  const closeUpload = () => {
    setPendingFile(null);
    setPhotoError("");
    setUploadOpen(false);
  };

  const acceptFile = (file) => {
    if (!file) return;
    setUploadOpen(false);
    setPendingFile(null);
    setPhotoError("");
    uploaderRef.current?.openCropModal(file);
  };

  const previewUrl = useMemo(
    () => (pendingFile ? URL.createObjectURL(pendingFile) : null),
    [pendingFile]
  );
  useEffect(() => () => { if (previewUrl) URL.revokeObjectURL(previewUrl); }, [previewUrl]);

  const submitUpload = async () => {
    if (!pendingFile) return;
    setPhotoBusy(true);
    try {
      // ProfilePictureUploader owns validation, the upload request and the
      // toasts. It fires onChange(url) on success, which is applyPhoto.
      const result = await uploaderRef.current?.uploadFile(pendingFile);
      if (result) {
        setUploadOpen(false);
        setPendingFile(null);
        setPhotoError("");
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  const confirmRemove = async () => {
    setPhotoBusy(true);
    try {
      // Returns true on success and fires onChange(null) => applyPhoto(null).
      const ok = await uploaderRef.current?.remove();
      if (ok) {
        setRemoveOpen(false);
        setPhotoMenuOpen(false);
      }
    } finally {
      setPhotoBusy(false);
    }
  };

  /* ── Profile edit state ── */
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "" });

  const startEdit = useCallback(() => {
    setForm({ name: me?.name || user?.name || "", phone: me?.phone || user?.phone || "" });
    setEditing(true);
  }, [me, user]);

  const cancelEdit = useCallback(() => {
    setForm({ name: me?.name || user?.name || "", phone: me?.phone || user?.phone || "" });
    setEditing(false);
  }, [me, user]);

  const nameError = editing && !form.name.trim() ? t("asNameRequired", "Name is required.") : "";
  const phoneError =
    editing && form.phone.trim() && !PHONE_RE.test(form.phone.trim())
      ? t("asPhoneInvalid", "Enter a valid phone number.")
      : "";
  const canSaveProfile =
    !saving && !nameError && !phoneError && form.name.trim().length > 0;

  const saveProfile = async () => {
    if (!canSaveProfile) return;
    setSaving(true);
    try {
      const res = await API.put("/users/me", {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
      });
      const updated = res?.data?.user;
      if (updated) {
        setMe((prev) => (prev ? { ...prev, ...updated } : prev));
        updateUser({ name: updated.name, phone: updated.phone });
      } else {
        const fresh = await API.get("/users/me");
        setMe(fresh.data);
        updateUser({ name: fresh.data?.name, phone: fresh.data?.phone });
      }
      toast.success(t("asProfileSaved", "Profile updated successfully."));
      setEditing(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || t("asProfileSaveFailed", "Could not save your profile."));
    } finally {
      setSaving(false);
    }
  };

  /* ── Password state ── */
  const [cur, setCur] = useState("");
  const [np, setNp] = useState("");
  const [cp, setCp] = useState("");
  const [showCur, setShowCur] = useState(false);
  const [showNp, setShowNp] = useState(false);
  const [showCp, setShowCp] = useState(false);
  const [errors, setErrors] = useState({});
  const [pwLoading, setPwLoading] = useState(false);

  const score = np ? getStrength(np) : 0;
  const strength = {
    1: { label: t("cpwStrWeak", "Weak"), cls: "weak", color: "#ef4444" },
    2: { label: t("cpwStrFair", "Fair"), cls: "fair", color: "#3b82f6" },
    3: { label: t("cpwStrGood", "Good"), cls: "good", color: "#60a5fa" },
    4: { label: t("cpwStrStrong", "Strong"), cls: "strong", color: "#22c55e" },
  }[score] || null;

  const requirements = useMemo(
    () => [
      { id: "t1", label: t("cpwTip1", "At least 8 characters"), ok: np.length >= 8 },
      { id: "t2", label: t("cpwTip2", "Uppercase and lowercase letters"), ok: /[A-Z]/.test(np) && /[a-z]/.test(np) },
      { id: "t3", label: t("cpwTip3", "Contains a number"), ok: /\d/.test(np) },
      { id: "t4", label: t("cpwTip4", "Contains a special character"), ok: /[^A-Za-z0-9]/.test(np) },
    ],
    [np, t]
  );

  const npOk = score >= 2 && np.length >= 8;
  const cpOk = np === cp && cp.length > 0;
  const canSavePw = cur.length > 0 && npOk && cpOk && !pwLoading;

  const clearPwField = (f) =>
    setErrors((e) => {
      const next = { ...e };
      delete next[f];
      return next;
    });

  const resetPw = () => {
    setCur("");
    setNp("");
    setCp("");
    setErrors({});
    setShowCur(false);
    setShowNp(false);
    setShowCp(false);
  };

  const submitPassword = async () => {
    const errs = {};
    if (!cur) errs.cur = t("cpwErrCurrentRequired", "Please enter your current password");
    if (!npOk) {
      errs.np = np.length < 8
        ? t("cpwErrTooShort", "Minimum 8 characters required")
        : t("cpwErrTooWeak", "Password is too weak");
    }
    if (!cpOk) errs.cp = t("cpwErrMismatch", "Passwords do not match");
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setPwLoading(true);
    try {
      await API.put("/users/me", { currentPassword: cur, password: np });
      toast.success(t("cpwSuccessMsg", "Password updated successfully!"));
      resetPw();
    } catch (err) {
      const msg = err?.response?.data?.message || "";
      if (msg.toLowerCase().includes("current")) {
        setErrors({ cur: t("cpwErrCurrentWrong", "Current password is incorrect") });
      } else {
        toast.error(msg || t("failedSave", "Failed to update password"));
      }
    } finally {
      setPwLoading(false);
    }
  };

  /* Leave a section cleanly so no half-typed state survives the round trip. */
  const goHub = () => {
    if (editing) cancelEdit();
    if (view === "password") resetPw();
    setView("hub");
  };

  const openSection = (next) => {
    if (editing) cancelEdit();
    setView(next);
  };

  /* ══ Hub ══════════════════════════════════════════════════════════════ */

  const renderHub = () => (
    <>
      <div className="set-hub">
        {/* My Profile */}
        <button type="button" className="set-card set-card--profile" onClick={() => openSection("profile")}>
          <span className="set-card__top">
            <span className="set-card__avatar">
              <UserAvatar name={name} src={photo} size={36} radius={36} alt={name} />
              <span className="set-card__avatar-cam" aria-hidden="true">
                <MdCameraAlt size={10} />
              </span>
            </span>
            <span className="set-card__icon" aria-hidden="true">
              <MdPerson size={18} />
            </span>
          </span>

          <span className="set-card__meta">
            <span className="set-card__meta-dot" aria-hidden="true" />
            {t("asCardProfileMeta", "Personal information")}
          </span>
          <span className="set-card__title">{t("asProfileTitle", "My Profile")}</span>
          <span className="set-card__desc">
            {t("asCardProfileDesc", "Manage your profile information, profile picture and personal details.")}
          </span>

          <span className="set-card__spacer" />
          <span className="set-card__foot">
            <span className="set-card__cta">
              {t("asCardProfileCta", "View Profile")}
              <MdChevronRight size={15} aria-hidden="true" />
            </span>
            <span className="set-card__arrow" aria-hidden="true">
              <MdChevronRight size={18} />
            </span>
          </span>
        </button>

        {/* Change Password */}
        <button type="button" className="set-card set-card--password" onClick={() => openSection("password")}>
          <span className="set-card__top">
            <span className="set-card__icon" aria-hidden="true">
              <MdLock size={18} />
            </span>
          </span>

          <span className="set-card__meta">
            <span className="set-card__meta-dot" aria-hidden="true" />
            {t("asCardPasswordMeta", "Account Security")}
          </span>
          <span className="set-card__title">{t("cpwChangePassword", "Change Password")}</span>
          <span className="set-card__desc">
            {t("asCardPasswordDesc", "Update your account password and keep your account secure.")}
          </span>

          <span className="set-card__spacer" />
          <span className="set-card__foot">
            <span className="set-card__cta">
              {t("asCardPasswordCta", "Change Password")}
              <MdChevronRight size={14} aria-hidden="true" />
            </span>
            <span className="set-card__status">
              <span className="set-card__status-dot" aria-hidden="true" />
              {t("asProtected", "Password Protected")}
            </span>
          </span>
        </button>

        {/* Role & Section Permissions — role-gated, never bypassed */}
        {isAdminOrSocietyAdmin && (
          <button type="button" className="set-card set-card--roles" onClick={() => openSection("roles")}>
            <span className="set-card__top">
              <span className="set-card__icon" aria-hidden="true">
                <MdShield size={18} />
              </span>
            </span>

            <span className="set-card__meta">
              <span className="set-card__meta-dot" aria-hidden="true" />
              {t("asCardRolesMeta", "Access Control")}
            </span>
            <span className="set-card__title">{t("asRolesTab", "Role & Section Permissions")}</span>
            <span className="set-card__desc">
              {t("asCardRolesDesc", "Manage section-level access and review available permissions.")}
            </span>

            <span className="set-card__spacer" />
            <span className="set-card__foot">
              <span className="set-card__cta">
                {t("asCardRolesCta", "Manage Permissions")}
                <MdChevronRight size={14} aria-hidden="true" />
              </span>
              {roleLabel && (
                <span className="set-card__status set-card__status--violet">
                  <span className="set-card__status-dot" aria-hidden="true" />
                  {roleLabel}
                </span>
              )}
            </span>
          </button>
        )}

        {/* Theme & Branding — role-gated to society admins with a society context */}
        {isSocietyAdmin && activeSocietyId && (
          <button type="button" className="set-card set-card--theme" onClick={() => openSection("theme")}>
            <span className="set-card__top">
              <span className="set-card__icon" aria-hidden="true">
                <MdPalette size={18} />
              </span>
            </span>

            <span className="set-card__meta">
              <span className="set-card__meta-dot" aria-hidden="true" />
              {t("asCardThemeMeta", "Appearance & Brand")}
            </span>
            <span className="set-card__title">{t("asThemeTab", "Theme & Branding")}</span>
            <span className="set-card__desc">
              {t("asCardThemeDesc", "Customize your society brand colors, buttons, badges and visual theme.")}
            </span>

            <span className="set-card__spacer" />
            <span className="set-card__foot">
              <span className="set-card__cta">
                {t("asCardThemeCta", "Customize Branding")}
                <MdChevronRight size={14} aria-hidden="true" />
              </span>
              {societyLabel && (
                <span
                  className="set-card__status"
                  style={{
                    color: "var(--accent)",
                    borderColor: "rgba(var(--accent-rgb, 160, 90, 255), 0.3)",
                    background: "rgba(var(--accent-rgb, 160, 90, 255), 0.12)",
                  }}
                >
                  <span
                    className="set-card__status-dot"
                    style={{ background: "var(--accent)" }}
                    aria-hidden="true"
                  />
                  {societyLabel}
                </span>
              )}
            </span>
          </button>
        )}

        {/* Society Location — strictly SOCIETY_ADMIN, and only for the society they
            belong to. The geofence is per-society and is scoped by the API to
            the caller's own society, so nobody else is offered this card. */}
        {canManageLocation && (
          <button type="button" className="set-card set-card--location" onClick={() => openSection("location")}>
            <span className="set-card__top">
              <span className="set-card__icon" aria-hidden="true">
                <MdPlace size={18} />
              </span>
            </span>

            <span className="set-card__meta">
              <span className="set-card__meta-dot" aria-hidden="true" />
              {t("asCardLocationMeta", "Maps & Geofencing")}
            </span>
            <span className="set-card__title">{t("asLocationTab", "Society Location")}</span>
            <span className="set-card__desc">
              {t("asCardLocationDesc", "Set your society's map location and the punch-in radius for guards.")}
            </span>

            <span className="set-card__spacer" />
            <span className="set-card__foot">
              <span className="set-card__cta">
                {t("asCardLocationCta", "Configure Location")}
                <MdChevronRight size={14} aria-hidden="true" />
              </span>
              <span className="set-card__status set-card__status--emerald">
                <span className="set-card__status-dot" aria-hidden="true" />
                {t("asLocationStatus", "Geofence")}
              </span>
            </span>
          </button>
        )}
      </div>
    </>
  );

  /* ══ My Profile ═══════════════════════════════════════════════════════ */

  /* ══ My Profile ═══════════════════════════════════════════════════════ */

  const renderProfile = () => (
    <div className="set-pf">
      {/* ── One workspace. Hero, then logical groups divided by hairlines.
             No card inside a card. ── */}
      <div className="set-ws">
        {/* Identity — the avatar itself is the photo control. */}
        <div className="set-hero">
          <div className="set-avatar">
            <button
              type="button"
              className="set-avatar__btn"
              onClick={openAvatarEditor}
              aria-label={photo
                ? t("asAvatarManage", "Change or remove profile photo")
                : t("asAvatarChange", "Change profile photo")}
            >
              <UserAvatar
                name={name}
                src={photo}
                size="100%"
                radius="50%"
                alt={name || t("asProfileTitle", "My Profile")}
              />
              <span className="set-avatar__overlay" aria-hidden="true">
                <span className="set-avatar__cam">
                  <MdCameraAlt size={18} />
                </span>
                <span className="set-avatar__hint">
                  {photo ? t("asAvatarChange", "Change") : t("asAvatarUpload", "Upload")}
                </span>
              </span>
            </button>
            <span className="set-avatar__dot" aria-hidden="true" />
          </div>

          <div className="set-hero__id">
            <h3 className="set-hero__name">{name || "—"}</h3>
            <p className="set-hero__mail">
              <MdEmail size={14} />
              <span>{email || "—"}</span>
            </p>
            <div className="set-hero__chips">
              {roleLabel && (
                <span className="set-chip set-chip--role">
                  <MdShield size={11} />
                  {roleLabel}
                </span>
              )}
              <span className={`set-chip set-chip--${statusTone}`}>
                <span className="set-chip__dot" aria-hidden="true" />
                {approvalLabel}
              </span>
              {societyLabel && (
                <span className="set-chip set-chip--society">
                  <MdApartment size={11} />
                  {societyLabel}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            className={`set-btn ${editing ? "set-btn--ghost" : "set-btn--primary"}`}
            onClick={() => (editing ? cancelEdit() : startEdit())}
          >
            {editing ? <MdClose size={15} /> : <MdEdit size={15} />}
            {editing ? t("cancel", "Cancel") : t("asEditProfile", "Edit Profile")}
          </button>
        </div>

        {/* ── Personal Information: the only editable surface ── */}
        <div className="set-group">
          <div className="set-group__head">
            <h4 className="set-group__title">{t("asPersonalInfo", "Personal Information")}</h4>
            {editing && <span className="set-group__tag">{t("asEditingTag", "Editing")}</span>}
          </div>

          <div className="set-grid set-grid--2">
            <div className="set-f">
              <label className="set-f__label" htmlFor="set-name">
                {t("asFullName", "Full Name")}
              </label>
              {editing ? (
                <div className="set-field">
                  <span className="set-field__icon" aria-hidden="true"><MdPerson size={16} /></span>
                  <input
                    id="set-name"
                    className={`set-field__input${nameError ? " set-field__input--err" : ""}`}
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    aria-invalid={nameError ? "true" : undefined}
                    placeholder={t("asFullNamePh", "Enter your full name")}
                    autoFocus
                  />
                </div>
              ) : (
                <p className="set-f__value">{me?.name || t("asNA", "Not provided")}</p>
              )}
              {editing && nameError && (
                <span className="set-f__err">
                  <ErrorIcon />
                  {nameError}
                </span>
              )}
            </div>

            <div className="set-f">
              <label className="set-f__label" htmlFor="set-phone">
                {t("asPhoneLabel", "Phone Number")}
              </label>
              {editing ? (
                <div className="set-field">
                  <span className="set-field__icon" aria-hidden="true"><MdPhone size={16} /></span>
                  <input
                    id="set-phone"
                    className={`set-field__input${phoneError ? " set-field__input--err" : ""}`}
                    value={form.phone}
                    onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                    aria-invalid={phoneError ? "true" : undefined}
                    placeholder="+91 XXXXX XXXXX"
                  />
                </div>
              ) : (
                <p className="set-f__value">{me?.phone || t("asNA", "Not provided")}</p>
              )}
              {editing && phoneError && (
                <span className="set-f__err">
                  <ErrorIcon />
                  {phoneError}
                </span>
              )}
            </div>
          </div>

          {editing && (
            <div className="set-group__foot">
              <span className="set-group__hint">
                <MdInfoOutline size={15} />
                {t("asEmailReadOnly", "Email, role and status are managed by your society admin.")}
              </span>
              <span className="set-group__actions">
                <button type="button" className="set-btn set-btn--ghost" onClick={cancelEdit}>
                  {t("cancel", "Cancel")}
                </button>
                <button
                  type="button"
                  className="set-btn set-btn--primary"
                  onClick={saveProfile}
                  disabled={saving || !canSaveProfile}
                >
                  {saving ? <span className="set-spinner" /> : <MdCheck size={16} />}
                  {saving ? t("saving", "Saving…") : t("saveChanges", "Save Changes")}
                </button>
              </span>
            </div>
          )}
        </div>

        {/* ── Account Information: read-only, label + value cells ── */}
        <div className="set-group">
          <div className="set-group__head">
            <h4 className="set-group__title">{t("asAccountInfo", "Account Information")}</h4>
          </div>

          <div className="set-grid set-grid--3">
            <div className="set-cell">
              <span className="set-cell__label">{t("asEmailLabel", "Email")}</span>
              <span className="set-cell__value" title={email}>{email || t("asNA", "Not provided")}</span>
            </div>
            <div className="set-cell">
              <span className="set-cell__label">{t("asAllRolesLabel", "All Roles")}</span>
              <span className="set-cell__value" title={allRolesLabel}>{allRolesLabel}</span>
            </div>
            <div className="set-cell">
              <span className="set-cell__label">{t("asResidentTypeLabel", "Resident Type")}</span>
              <span className="set-cell__value">{residentTypeLabel}</span>
            </div>
            <div className="set-cell">
              <span className="set-cell__label">{t("asSocietyLabel", "Society")}</span>
              <span className="set-cell__value">{societyLabel || t("asNotApplicable", "Not applicable")}</span>
            </div>
            <div className="set-cell">
              <span className="set-cell__label">{t("asAccountStatusLabel", "Account Status")}</span>
              <span className={`set-status set-status--${statusTone}`}>
                <span className="set-status__dot" aria-hidden="true" />
                {approvalLabel}
              </span>
            </div>
            <div className="set-cell">
              <span className="set-cell__label">{t("asUserIdLabel", "User ID")}</span>
              <span className="set-cell__value set-cell__value--mono">#{me?.id ?? user?.id ?? "—"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  /* ══ Change Password ══════════════════════════════════════════════════ */

  const renderPassword = () => {
    const segClass = (idx) =>
      !np || score < idx ? "set-meter__seg" : `set-meter__seg set-meter__seg--${strength.cls}`;

    /* Reusable field: fixed icon slot on the left, action slot on the right.
       Both are absolutely centred so text can never overlap an icon. */
    const pwField = ({ id, label, value, onChange, type, icon, action, error, autoComplete, placeholder }) => (
      <div className="set-f">
        <label className="set-f__label" htmlFor={id}>
          {label}
          <span className="set-f__req">*</span>
        </label>
        <div className="set-field">
          <span className="set-field__icon" aria-hidden="true">{icon}</span>
          <input
            id={id}
            className={`set-field__input${action ? " has-action" : ""}${
              error ? " set-field__input--err" : ""
            }`}
            type={type}
            value={value}
            onChange={onChange}
            autoComplete={autoComplete}
            placeholder={placeholder}
            aria-invalid={error ? "true" : undefined}
            aria-describedby={error ? `${id}-err` : undefined}
          />
          {action}
        </div>
        {error && (
          <span className="set-f__err" id={`${id}-err`} role="alert">
            <ErrorIcon />
            {error}
          </span>
        )}
      </div>
    );

    const eyeBtn = (id, label, open, onClick) => (
      <button
        type="button"
        className="set-field__action"
        onClick={onClick}
        aria-label={`${label} — ${open ? t("cpwHidePw", "Hide password") : t("cpwShowPw", "Show password")}`}
        aria-pressed={open}
      >
        <EyeIcon open={open} />
      </button>
    );

    return (
      <div className="set-pw">
        {/* One workspace, two aligned columns on desktop. */}
        <div className="set-ws set-ws--split">
          {/* Left: security status + compact notice */}
          <aside className="set-pw__aside">
            <span className="set-pw__badge" aria-hidden="true">
              <MdSecurity size={20} />
            </span>
            <h3 className="set-pw__title">{t("asSecurityTitle", "Security")}</h3>
            <p className="set-pw__text">
              {t(
                "asSecurityBody",
                "Your password helps protect your account and personal information."
              )}
            </p>

            <div className="set-pw__status">
              <span className="set-pw__status-dot" aria-hidden="true" />
              <span>{t("asProtected", "Password protected")}</span>
            </div>

            <div className="set-alert">
              <MdWarningAmber size={17} className="set-alert__icon" />
              <div>
                <p className="set-alert__title">{t("asHelpTitle", "Using a shared device?")}</p>
                <p className="set-alert__text">
                  {t("asHelpNote", "Always log out after your session and never save credentials in shared browsers.")}
                </p>
              </div>
            </div>
          </aside>

          {/* Right: the form */}
          <div className="set-pw__main">
            {pwField({
              id: "set-cur",
              label: t("cpwCurrentPassword", "Current Password"),
              value: cur,
              onChange: (e) => { setCur(e.target.value); clearPwField("cur"); },
              type: showCur ? "text" : "password",
              icon: <MdVpnKey size={16} />,
              placeholder: t("cpwCurrentPasswordPh", "Enter current password"),
              autoComplete: "current-password",
              error: errors.cur,
              action: eyeBtn("set-cur", t("cpwCurrentPassword", "Current Password"), showCur, () => setShowCur((v) => !v)),
            })}

            {pwField({
              id: "set-np",
              label: t("cpwNewPassword", "New Password"),
              value: np,
              onChange: (e) => { setNp(e.target.value); clearPwField("np"); },
              type: showNp ? "text" : "password",
              icon: <LockIcon size={16} />,
              placeholder: t("cpwNewPasswordPh", "Enter new password"),
              autoComplete: "new-password",
              error: errors.np,
              action: eyeBtn("set-np", t("cpwNewPassword", "New Password"), showNp, () => setShowNp((v) => !v)),
            })}

            {/* Strength + requirements */}
            <div className="set-meter">
              <div className="set-meter__head">
                <span className="set-meter__label" id="set-strength-label">
                  {t("asHealthLabel", "Password Strength")}
                </span>
                {np && strength && (
                  <span className="set-meter__value" style={{ color: strength.color }}>
                    {strength.label}
                  </span>
                )}
              </div>

              <div
                className="set-meter__track"
                data-filled={np ? "true" : "false"}
                role="meter"
                aria-valuemin={0}
                aria-valuemax={4}
                aria-valuenow={score}
                aria-valuetext={strength?.label || ""}
                aria-labelledby="set-strength-label"
              >
                <span className={segClass(1)} />
                <span className={segClass(2)} />
                <span className={segClass(3)} />
                <span className={segClass(4)} />
              </div>

              <span className="set-meter__sublabel">{t("cpwChecklistTitle", "Requirements")}</span>
              <ul className="set-reqs">
                {requirements.map((r) => (
                  <li key={r.id} className={`set-reqs__item${r.ok ? " set-reqs__item--ok" : ""}`}>
                    <span className="set-reqs__dot" aria-hidden="true"><CheckIcon size={10} /></span>
                    <span>{r.label}</span>
                    <span className="set-sr-only">
                      {r.ok ? t("asReqMet", "met") : t("asReqUnmet", "not met")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {pwField({
              id: "set-cp",
              label: t("cpwConfirmPassword", "Confirm Password"),
              value: cp,
              onChange: (e) => { setCp(e.target.value); clearPwField("cp"); },
              type: showCp ? "text" : "password",
              icon: <LockIcon size={16} />,
              placeholder: t("cpwConfirmPasswordPh", "Re-enter new password"),
              autoComplete: "new-password",
              error: errors.cp,
              action: eyeBtn("set-cp", t("cpwConfirmPassword", "Confirm Password"), showCp, () => setShowCp((v) => !v)),
            })}

            <div className="set-formfoot">
              <button type="button" className="set-btn set-btn--ghost" onClick={resetPw}>
                {t("cpwCancelBtn", "Cancel")}
              </button>
              <button
                type="button"
                className="set-btn set-btn--primary"
                onClick={submitPassword}
                disabled={!canSavePw}
              >
                {pwLoading ? <span className="set-spinner" /> : <LockIcon size={15} />}
                {pwLoading ? t("cpwUpdating", "Updating…") : t("cpwUpdateBtn", "Update Password")}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ══ Theme & Branding ═══════════════════════════════════════════════ */

  const renderTheme = () => (
    <div className="set-pf flex flex-col gap-6">
      <div className="set-ws" style={{ padding: "24px" }}>
        {/* Society Logo Branding Hero (matches My Profile layout) */}
        <div className="set-hero set-logo-hero mb-8 pb-6 border-b border-[var(--glass-border)]">
          <div className="set-avatar set-avatar--logo">
            <button
              type="button"
              className="set-avatar__btn set-avatar__btn--logo"
              onClick={() => setLogoModalOpen(true)}
              aria-label={themeLogoUrl ? "Change or remove society logo" : "Upload society logo"}
              title={themeLogoUrl ? "Change society logo" : "Upload society logo"}
            >
              {themeLogoUrl ? (
                <img
                  key={themeLogoUrl}
                  src={resolveMediaUrl(themeLogoUrl)}
                  alt={societyLabel || user?.society_name || "Society Logo"}
                  className="w-full h-full object-contain p-1.5"
                  onLoad={(e) => {
                    e.currentTarget.style.display = "";
                    if (e.currentTarget.nextSibling) e.currentTarget.nextSibling.style.display = "none";
                  }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                    if (e.currentTarget.nextSibling) e.currentTarget.nextSibling.style.display = "flex";
                  }}
                />
              ) : null}
              <div
                style={{ display: themeLogoUrl ? "none" : "flex" }}
                className="w-full h-full items-center justify-center bg-linear-to-br from-indigo-500/20 via-purple-500/15 to-blue-500/20 text-accent"
              >
                <MdApartment size={38} />
              </div>
              <span className="set-avatar__overlay" aria-hidden="true">
                <span className="set-avatar__cam">
                  <MdCameraAlt size={18} />
                </span>
                <span className="set-avatar__hint">
                  {themeLogoUrl ? t("edit", "Edit Logo") : t("upload", "Upload Logo")}
                </span>
              </span>
            </button>
            <span
              className={`set-avatar__dot ${themeLogoUrl ? "bg-emerald-500" : "bg-amber-400"}`}
              aria-hidden="true"
            />
          </div>

          <div className="set-hero__id">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="set-hero__name text-lg font-bold">{societyLabel || user?.society_name || "Your Society"}</h3>
              <span className={`text-[11px] px-2.5 py-0.5 rounded-full font-semibold border ${
                themeLogoUrl
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                  : "bg-amber-500/10 text-amber-400 border-amber-500/30"
              }`}>
                {themeLogoUrl ? "Official Logo Active" : "Default Identity"}
              </span>
            </div>
            <p className="set-hero__mail mt-1 flex items-center gap-1.5 text-secondary">
              <MdPalette size={14} className="text-accent shrink-0" />
              <span>Theme, Identity & Visual Branding</span>
            </p>
          </div>

          <div className="set-hero__spacer" />

          <button
            type="button"
            className="set-btn set-btn--ghost flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--glass-border)] hover:border-accent hover:text-accent transition-all font-semibold text-xs"
            onClick={() => setLogoModalOpen(true)}
          >
            <MdEdit size={16} />
            <span>{themeLogoUrl ? "Edit Logo" : "Upload Logo"}</span>
          </button>
        </div>

        {/* Visual Brand Colors & Style Cards */}
        <ThemeBrandingEditor
          primaryColor={themePrimary}
          accentColor={themeAccent}
          cardStyle={themeCardStyle}
          quickLinkStyle={themeQuickLinkStyle}
          onChangePrimary={setThemePrimary}
          onChangeAccent={setThemeAccent}
          onChangeCardStyle={(style) => {
            setThemeCardStyle(style);
            setCardStyle(style);
          }}
          onChangeQuickLinkStyle={(style) => {
            setThemeQuickLinkStyle(style);
            setQuickLinkStyle(style);
          }}
          onApplyPreset={(p) => {
            setThemePrimary(p.primary);
            setThemeAccent(p.accent);
          }}
          societyName={societyLabel || user?.society_name || "Your Society"}
          logoUrl={themeLogoUrl}
        />

        <div className="flex items-center justify-between mt-6 pt-5 border-t border-[var(--glass-border)] flex-wrap gap-3">
          <GlobalButton
            variant="secondary"
            icon={MdRefresh}
            onClick={handleResetSocietyTheme}
            loading={themeResetLoading}
            title="Revert to default application theme"
          >
            {t("asResetToDefault", "Reset to Society Default")}
          </GlobalButton>

          <GlobalButton
            variant="primary"
            onClick={submitSocietyTheme}
            loading={themeSaveLoading}
            disabled={!isValidHexColor(themePrimary) || themeResetLoading}
          >
            {t("asSaveThemeBtn", "Save Society Theme")}
          </GlobalButton>
        </div>
      </div>

      {/* Society Logo Modal Popup */}
      {logoModalOpen && (
        <GlobalModal
          isOpen={logoModalOpen}
          onClose={() => setLogoModalOpen(false)}
          title={t("saSocietyLogoHeading", "Society Logo")}
          size="sm"
        >
          <SocietyLogoUploader
            societyId={activeSocietyId}
            societyName={societyLabel || user?.society_name || "Your Society"}
            currentLogoUrl={themeLogoUrl}
            onLogoUpdated={(newLogoUrl) => {
              setThemeLogoUrl(newLogoUrl);
              applySocietyTheme({
                ...societyTheme,
                logo_url: newLogoUrl,
              });
            }}
            onClose={() => setLogoModalOpen(false)}
            disabled={themeSaveLoading || themeResetLoading}
          />
        </GlobalModal>
      )}
    </div>
  );

  /* ══ Render ════════════════════════════════════════════════════════════ */

  /* Role-gated sections can be deep-linked (?section=location) before the
     profile request resolves the caller's role. Resolving the request against
     the role as soon as it is known keeps a non-admin off a section whose body
     would render nothing, without a redirecting effect. Sections that are not
     gated here map to `undefined` and are left alone. */
  const canOpenView = {
    roles: isAdminOrSocietyAdmin,
    theme: isSocietyAdmin && !!activeSocietyId,
    location: canManageLocation,
  }[view];

  const currentView = !loading && canOpenView === false ? "hub" : view;
  const inSection = currentView !== "hub";

  const sectionHead = {
    profile: {
      Icon: MdPerson,
      title: t("asProfileTitle", "My Profile"),
      desc: t("asSectionProfileDesc", "Manage your personal information and profile picture."),
    },
    password: {
      Icon: MdLock,
      title: t("cpwChangePassword", "Change Password"),
      desc: t("asSectionPasswordDesc", "Keep your account secure with a strong password."),
    },
    roles: {
      Icon: MdShield,
      title: t("asRolesTab", "Role & Section Permissions"),
      desc: t("asSectionRolesDesc", "Manage section-level access controls."),
    },
    theme: {
      Icon: MdPalette,
      title: t("asThemeTab", "Theme & Branding"),
      desc: t("asSectionThemeDesc", "Configure society-wide custom brand colors and live visual styling."),
    },
    location: {
      Icon: MdPlace,
      title: t("asLocationTab", "Society Location"),
      desc: t("asSectionLocationDesc", "Mark your society on the map and set the guard punch-in radius."),
    },
  }[currentView];

  const HeadIcon = sectionHead?.Icon;

  return (
    <div className="set-page animate-fadeIn">
      {/* Drives the modal flows only; renders a hidden input. */}
      <ProfilePictureUploader
        ref={uploaderRef}
        bare
        name={name}
        currentUrl={photo}
        onChange={applyPhoto}
      />

      <header className="set-head">
        <div className="set-head__lead">
          <span className="set-head__icon" aria-hidden="true">
            <MdSettings size={22} />
          </span>
          <div>
            <h1 className="set-head__title">{t("settings", "Settings")}</h1>
            <p className="set-head__sub">
              {t("asSubtitle", "Manage your account, security and access preferences")}
            </p>
          </div>
        </div>
        <span className="set-head__badge">
          <span className="set-head__dot" aria-hidden="true" />
          {t("asProtected", "Account Protected")}
        </span>
      </header>

      {!inSection && (
        <p className="set-head__intro">
          {t("asHubIntro", "Choose what you want to manage.")}
        </p>
      )}

      {loading ? (
        <div className="set-hub">
          <div className="set-skeleton set-skeleton--card" />
          <div className="set-skeleton set-skeleton--card" />
          <div className="set-skeleton set-skeleton--card" />
        </div>
      ) : inSection ? (
        <div className="set-section set-section__enter">
          <button type="button" className="set-back" onClick={goHub}>
            <MdArrowBack size={16} />
            {t("asBack", "Back to Settings")}
          </button>

          <div className={`set-section__head set-section--${currentView}`}>
            {HeadIcon && (
              <span className="set-section__icon" aria-hidden="true">
                <HeadIcon size={21} />
              </span>
            )}
            <div>
              <h2 className="set-section__title">{sectionHead?.title}</h2>
              <p className="set-section__desc">{sectionHead?.desc}</p>
            </div>
          </div>

          {currentView === "profile" && renderProfile()}
          {currentView === "password" && renderPassword()}
          {currentView === "roles" && isAdminOrSocietyAdmin && (
            <div className="set-roles">
              <RolePermissions embedded />
            </div>
          )}
          {currentView === "theme" && isSocietyAdmin && renderTheme()}
          {currentView === "location" && canManageLocation && (
            <div className="set-loc-section">
              <SocietyLocationSettings />
            </div>
          )}
        </div>
      ) : (
        renderHub()
      )}

      {/* ── Photo action modal (when avatar is clicked) ── */}
      <GlobalModal
        isOpen={photoMenuOpen}
        onClose={() => !photoBusy && setPhotoMenuOpen(false)}
        title={t("ppTitle", "Profile Picture")}
        subtitle={t("asPhotoMenuSub", "Update or remove your current profile photo.")}
        icon={<MdCameraAlt size={20} />}
        size="sm"
        footer={
          <button
            type="button"
            className="set-btn set-btn--ghost set-btn--block"
            onClick={() => setPhotoMenuOpen(false)}
            disabled={photoBusy}
          >
            {t("cancel", "Cancel")}
          </button>
        }
      >
        <div className="set-photomenu">
          {/* Showcase Hero Card */}
          <div className="set-photomenu__hero">
            <div className="set-photomenu__ring">
              <div className="set-photomenu__avatar-wrapper">
                <UserAvatar name={name} src={photo} size={88} radius={44} alt={name} />
              </div>
              <div className="set-photomenu__badge" aria-hidden="true">
                <MdCameraAlt size={14} />
              </div>
            </div>

            <div className="set-photomenu__meta">
              <h4 className="set-photomenu__name">{name || "—"}</h4>
              <span className={`set-photomenu__status ${photo ? "set-photomenu__status--active" : ""}`}>
                <span className="set-photomenu__dot" />
                {photo
                  ? t("asPhotoCurrent", "Current profile photo")
                  : t("asPhotoNone", "No photo uploaded")}
              </span>
            </div>
          </div>

          {/* Action Options */}
          <div className="set-photomenu__options">
            <button
              type="button"
              className="set-photomenu__tile set-photomenu__tile--primary"
              onClick={openUpload}
              disabled={photoBusy}
            >
              <div className="set-photomenu__tile-icon">
                {photoBusy ? <span className="set-spinner" /> : <MdCloudUpload size={20} />}
              </div>
              <div className="set-photomenu__tile-text">
                <span className="set-photomenu__tile-title">
                  {photo ? t("ppChange", "Change Photo") : t("ppUpload", "Upload Photo")}
                </span>
                <span className="set-photomenu__tile-sub">
                  {t("ppHint", "JPEG, PNG, WEBP, GIF or HEIC up to 2MB")}
                </span>
              </div>
              <MdChevronRight size={18} className="set-photomenu__tile-arrow" />
            </button>

            {photo && (
              <button
                type="button"
                className="set-photomenu__tile set-photomenu__tile--danger"
                onClick={() => setRemoveOpen(true)}
                disabled={photoBusy}
              >
                <div className="set-photomenu__tile-icon">
                  {photoBusy ? <span className="set-spinner" /> : <MdDeleteOutline size={20} />}
                </div>
                <div className="set-photomenu__tile-text">
                  <span className="set-photomenu__tile-title">{t("ppRemove", "Remove Photo")}</span>
                  <span className="set-photomenu__tile-sub">
                    {t("ppRemoveHint", "Revert to default initials avatar")}
                  </span>
                </div>
                <MdChevronRight size={18} className="set-photomenu__tile-arrow" />
              </button>
            )}
          </div>
        </div>
      </GlobalModal>

      {/* ── Upload modal ── */}
      <GlobalModal
        isOpen={uploadOpen}
        onClose={() => !photoBusy && closeUpload()}
        title={t("asUploadTitle", "Upload Profile Photo")}
        subtitle={t("asUploadSub", "Choose a photo to use across the application.")}
        icon={<MdCloudUpload size={19} />}
        size="sm"
        disableUnsavedWarning
        footer={
          <div style={{ display: "flex", gap: 10, width: "100%" }}>
            <button
              type="button"
              className="set-btn set-btn--ghost"
              style={{ flex: 1 }}
              onClick={closeUpload}
              disabled={photoBusy}
            >
              {t("cancel", "Cancel")}
            </button>
            <button
              type="button"
              className="set-btn set-btn--primary"
              style={{ flex: 1 }}
              onClick={submitUpload}
              disabled={!pendingFile || photoBusy}
            >
              {photoBusy ? <span className="set-spinner" /> : <MdCloudUpload size={16} />}
              {photoBusy
                ? t("asUploading", "Uploading…")
                : t("asUploadBtn", "Upload Photo")}
            </button>
          </div>
        }
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          className="set-sr-only"
          onChange={(e) => {
            acceptFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div
          className={`set-drop${dropActive ? " set-drop--active" : ""}`}
          role="button"
          tabIndex={0}
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          onDragOver={(e) => { e.preventDefault(); setDropActive(true); }}
          onDragLeave={() => setDropActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDropActive(false);
            acceptFile(e.dataTransfer?.files?.[0]);
          }}
        >
          {previewUrl ? (
            <img className="set-drop__preview" src={previewUrl} alt="" />
          ) : (
            <span className="set-drop__icon" aria-hidden="true"><MdCloudUpload size={22} /></span>
          )}

          <p className="set-drop__title">
            {previewUrl
              ? (pendingFile?.name || t("asUploadChosen", "Photo selected"))
              : t("asUploadChoose", "Drag & drop or choose a photo")}
          </p>
          <p className="set-drop__sub">
            {t("asUploadSub2", "Your photo appears on your profile and in admin lists.")}
          </p>
                  <p className="set-drop__formats">{t("ppHint", "JPEG, PNG, WEBP, GIF or HEIC. Max 2MB.")}</p>
        </div>

        {photoError && (
          <span className="set-drop__err" role="alert">
            <ErrorIcon />
            {photoError}
          </span>
        )}
      </GlobalModal>

      {/* ── Remove confirmation ── */}
      <GlobalConfirmDialog
        isOpen={removeOpen}
        onClose={() => !photoBusy && setRemoveOpen(false)}
        onConfirm={confirmRemove}
        title={t("asRemoveTitle", "Remove Profile Photo?")}
        message={t(
          "asRemoveMsg",
          "Your current profile photo will be removed and your default avatar will be restored."
        )}
        confirmLabel={t("ppRemove", "Remove Photo")}
        cancelLabel={t("cancel", "Cancel")}
        loading={photoBusy}
        icon={MdDeleteOutline}
      />
    </div>
  );
}
