import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../../context/LanguageContext";
import { toast } from "react-toastify";
import API from "../../services/api";
import {
  MdAdd, MdApartment, MdHomeWork, MdWarning, MdPalette, MdRefresh, MdLocationOn, MdMyLocation, MdSearch
} from "react-icons/md";
import {
  FiArrowLeft, FiArrowRight, FiCheck, FiEye, FiEyeOff, FiLock, FiMail, FiMapPin, FiPhone, FiUser
} from "react-icons/fi";
import { FaBuilding, FaUserShield } from "react-icons/fa";
import "leaflet/dist/leaflet.css";
import "../../components/common/SocietyLocationSettings.css";
import Select from "../../components/common/Select";
import { getTitleError, getRequiredError, getEmailError, getMobileError } from "../../utils/validators";
import SocietyLocationMap from "../../components/common/SocietyLocationMap";
import {
  autocompletePlacesNew,
  getPlaceDetailsNew,
  reverseGeocodeGoogle,
} from "../../services/googleMapsService";
import SocietyActionMenu from "../../components/super-admin/SocietyActionMenu";
import SocietyDetailModal from "../../components/super-admin/SocietyDetailModal";
import SocietyLogo from "../../components/super-admin/SocietyLogo";
import GlobalButton from "../../components/common/GlobalButton";
import GlobalModal from "../../components/common/GlobalModal";
import GlobalConfirmDialog from "../../components/common/GlobalConfirmDialog";
import ExpandableSearch from "../../components/common/ExpandableSearch";
import SlidingTabs from "../../components/common/SlidingTabs";
import ThemeBrandingEditor from "../../components/common/ThemeBrandingEditor";
import { isValidHexColor } from "../../utils/themeUtils";

const DEFAULT_PASSWORD = "Admin@123";

const CARD_ACCENTS = ["#7657d9", "#3f78c8", "#0f9f96", "#c26a3d", "#bb5793"];

/** Decorative watermark glyph shown on the coloured cover of a society card. */
const socTypeGlyph = (pt) => {
  if (pt === "Row Houses") return MdHomeWork;
  if (pt === "Commercial") return FaBuilding;
  return MdApartment;
};

const socPropTypeLabel = (pt, t) => {
  const map = {
    Apartments: t("saAnPropApt", "Apartments"),
    "Row Houses": t("saAnPropRow", "Row Houses"),
    Mixed: t("saAnPropMixed", "Mixed"),
    Commercial: t("saAnPropCom", "Commercial"),
  };
  return map[pt] || pt;
};

export default function Societies() {
  const { t } = useLang();
  const navigate = useNavigate();

  const [societies, setSocieties] = useState([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  
  // Add Society form states (2-step with admin & map)
  const [addStep, setAddStep] = useState(1);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [propertyType, setPropertyType] = useState("Apartments");
  const [addAdminName, setAddAdminName] = useState("");
  const [addAdminEmail, setAddAdminEmail] = useState("");
  const [addAdminPhone, setAddAdminPhone] = useState("");
  const [addAdminPassword, setAddAdminPassword] = useState("");
  const [showAddPw, setShowAddPw] = useState(false);
  const [addLat, setAddLat] = useState(null);
  const [addLng, setAddLng] = useState(null);
  const [addRadius, setAddRadius] = useState(50);
  const [addFlyCount, setAddFlyCount] = useState(0);
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeSuggestions, setPlaceSuggestions] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const placeTimerRef = useRef(null);
  const [addLoading, setAddLoading] = useState(false);

  // Admin Modal states
  const [showModal, setShowModal] = useState(false);
  const [selectedSocietyId, setSelectedSocietyId] = useState(null);
  const [editingAdminId, setEditingAdminId] = useState(null);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPhone, setAdminPhone] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  // Theme Customization Modal states
  const [showThemeModal, setShowThemeModal] = useState(false);
  const [themeSociety, setThemeSociety] = useState(null);
  const [primaryColor, setPrimaryColor] = useState("#a05aff");
  const [accentColor, setAccentColor] = useState("#9e58ff");
  const [themeLoading, setThemeLoading] = useState(false);
  const [themeSaveLoading, setThemeSaveLoading] = useState(false);
  const [themeResetLoading, setThemeResetLoading] = useState(false);

  // Delete Confirm Dialog state
  const [deleteConfirm, setDeleteConfirm] = useState({ isOpen: false, id: null, loading: false });
  const [statusConfirm, setStatusConfirm] = useState({ isOpen: false, society: null, nextStatus: null, loading: false });
  const [deletePreview, setDeletePreview] = useState(null);
  const [deleteName, setDeleteName] = useState("");
  const [deletePreviewLoading, setDeletePreviewLoading] = useState(false);

  // Society detail modal state
  const [detailSociety, setDetailSociety] = useState(null);

  const openThemeModal = useCallback((s) => {
    const url = `/superadmin/society-theme?societyId=${s.id}&societyName=${encodeURIComponent(s.name)}`;
    navigate(url);
  }, [navigate]);

  const openSocietyLocation = useCallback((society) => {
    if (!society?.id) return;
    localStorage.setItem("superadmin_society_filter", String(society.id));
    window.dispatchEvent(new Event("superadmin-society-scope-change"));
    navigate(`/superadmin/society-location?societyId=${society.id}`);
  }, [navigate]);

  const openSocietyPermissions = useCallback((society) => {
    if (!society?.id) return;
    localStorage.setItem("superadmin_society_filter", String(society.id));
    window.dispatchEvent(new Event("superadmin-society-scope-change"));
    navigate(`/superadmin/role-permissions?societyId=${encodeURIComponent(society.id)}`);
  }, [navigate]);

  const saveSocietyTheme = async () => {
    if (!themeSociety) return;
    if (!isValidHexColor(primaryColor)) {
      toast.error("Please enter a valid primary HEX color (e.g. #7c3aed)");
      return;
    }
    if (accentColor && !isValidHexColor(accentColor)) {
      toast.error("Please enter a valid accent HEX color (e.g. #8b5cf6)");
      return;
    }
    try {
      setThemeSaveLoading(true);
      await API.put(`/societies/${themeSociety.id}/theme`, {
        primary: primaryColor,
        accent: accentColor || primaryColor,
      });
      toast.success(t("saToastThemeSaved", "Society branding saved successfully"));
      setShowThemeModal(false);
    } catch (err) {
      toast.error(err.response?.data?.message || t("saErrSaveTheme", "Failed to save society theme"));
    } finally {
      setThemeSaveLoading(false);
    }
  };

  const handleResetTheme = async () => {
    if (!themeSociety) return;
    try {
      setThemeResetLoading(true);
      await API.post(`/societies/${themeSociety.id}/theme/reset`);
      setPrimaryColor("#a05aff");
      setAccentColor("#9e58ff");
      toast.success(t("saToastThemeReset", "Theme reset to system default"));
    } catch (err) {
      toast.error(err.response?.data?.message || t("saErrResetTheme", "Failed to reset theme"));
    } finally {
      setThemeResetLoading(false);
    }
  };

  const loadSocieties = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get("/societies");
      setSocieties(res.data || []);
    } catch {
      toast.error(t("saErrLoadSocieties"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadSocieties();
  }, [loadSocieties]);

  const resetAddForm = () => {
    setAddStep(1);
    setName("");
    setAddress("");
    setPropertyType("Apartments");
    setAddAdminName("");
    setAddAdminEmail("");
    setAddAdminPhone("");
    setAddAdminPassword("");
    setShowAddPw(false);
    setAddLat(null);
    setAddLng(null);
    setAddRadius(50);
    setPlaceQuery("");
    setPlaceSuggestions([]);
  };

  const handlePlaceSearch = (q) => {
    setAddress(q);
    setPlaceQuery(q);
    if (placeTimerRef.current) clearTimeout(placeTimerRef.current);
    if (!q || q.trim().length < 3) {
      setPlaceSuggestions([]);
      return;
    }
    placeTimerRef.current = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const res = await autocompletePlacesNew(q.trim(), { lat: addLat, lng: addLng });
        setPlaceSuggestions(Array.isArray(res) ? res : []);
      } catch {
        setPlaceSuggestions([]);
      } finally {
        setSearchingPlaces(false);
      }
    }, 350);
  };

  const handlePickSuggestion = async (item) => {
    setPlaceSuggestions([]);
    const fallbackLabel = item?.label || item?.title || "";
    setAddress(fallbackLabel);
    setPlaceQuery(fallbackLabel);
    try {
      const details = await getPlaceDetailsNew(item.placeId);
      if (details) {
        const resolved = details.formattedAddress || fallbackLabel || address;
        setAddress(resolved);
        setPlaceQuery(resolved);
        if (details.lat != null) setAddLat(details.lat);
        if (details.lng != null) setAddLng(details.lng);
        setAddFlyCount((c) => c + 1);
      }
    } catch {
      // keep manual address
    }
  };

  const handleAddMapMove = async (lat, lng, forceUpdateAddress = false) => {
    setAddLat(lat);
    setAddLng(lng);
    try {
      const addr = await reverseGeocodeGoogle(lat, lng);
      const resolved =
        addr?.formattedAddress ||
        (forceUpdateAddress ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : "");
      if (resolved && (forceUpdateAddress || !address.trim())) {
        setAddress(resolved);
        setPlaceQuery(resolved);
      }
    } catch {
      if (forceUpdateAddress) {
        const coordsText = `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
        setAddress(coordsText);
        setPlaceQuery(coordsText);
      }
    }
  };

  const handleAddUseLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        handleAddMapMove(pos.coords.latitude, pos.coords.longitude, true);
        setAddFlyCount((c) => c + 1);
      },
      () => toast.error("Unable to fetch current location."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateAddStep1 = () => {
    const nameErr = getTitleError(name, "Society name");
    if (nameErr) { toast.error(nameErr); return false; }
    const admNameErr = getTitleError(addAdminName, "Admin name");
    if (admNameErr) { toast.error(admNameErr); return false; }
    const admPhoneErr = getMobileError(addAdminPhone);
    if (admPhoneErr) { toast.error(admPhoneErr); return false; }
    const admEmailErr = getEmailError(addAdminEmail);
    if (admEmailErr) { toast.error(admEmailErr); return false; }
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/.test(addAdminPassword)) {
      toast.error("Password must be at least 8 chars with uppercase, lowercase, number & special character.");
      return false;
    }
    return true;
  };

  const addSociety = async (e) => {
    if (e) e.preventDefault();
    if (addStep === 1) {
      if (validateAddStep1()) setAddStep(2);
      return;
    }
    if (!validateAddStep1()) {
      setAddStep(1);
      return;
    }
    const addressErr = getRequiredError(address, "Address");
    if (addressErr) { toast.error(addressErr); return; }
    try {
      setAddLoading(true);
      const res = await API.post("/societies", {
        name: name.trim(),
        address: address.trim(),
        property_type: propertyType,
        latitude: addLat,
        longitude: addLng,
        location_radius: Number(addRadius) || 50,
        admin_name: addAdminName.trim(),
        admin_email: addAdminEmail.trim().toLowerCase(),
        admin_phone: addAdminPhone.trim(),
        password: addAdminPassword,
      });
      setSocieties((p) => [...p, { ...res.data, societyAdmins: res.data?.societyAdmins || null }]);
      resetAddForm();
      setShowAddForm(false);
      toast.success(t("saToastSocietyCreated"));
    } catch (err) {
      toast.error(err.response?.data?.message || t("saErrCreateSociety"));
    } finally {
      setAddLoading(false);
    }
  };

  const handleToggleSocietyStatus = async () => {
    const target = statusConfirm.society;
    const nextStatus = statusConfirm.nextStatus;
    if (!target || !nextStatus) return;
    try {
      setStatusConfirm((prev) => ({ ...prev, loading: true }));
      await API.put(`/societies/${target.id}/status`, { status: nextStatus });
      setSocieties((prev) =>
        prev.map((item) => (item.id === target.id ? { ...item, status: nextStatus } : item))
      );
      toast.success(
        nextStatus === "INACTIVE"
          ? `${target.name} deactivated. Active members have been logged out.`
          : `${target.name} activated successfully.`
      );
      setStatusConfirm({ isOpen: false, society: null, nextStatus: null, loading: false });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update society status.");
      setStatusConfirm((prev) => ({ ...prev, loading: false }));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm.id) return;
    try {
      setDeleteConfirm((prev) => ({ ...prev, loading: true }));
      await API.delete(`/societies/${deleteConfirm.id}`);
      setSocieties((p) => p.filter((s) => s.id !== deleteConfirm.id));
      toast.success(t("saToastSocietyDeleted"));
      setDeleteConfirm({ isOpen: false, id: null, loading: false });
    } catch (err) {
      toast.error(err.response?.data?.message || t("saErrDeleteFail"));
      setDeleteConfirm((prev) => ({ ...prev, loading: false }));
    }
  };

  const openDeletePreview = async (society) => {
    setDeleteName("");
    setDeletePreview(null);
    setDeletePreviewLoading(true);
    setDeleteConfirm({ isOpen: true, id: society.id, name: society.name, loading: false });
    try {
      const response = await API.get(`/societies/${society.id}/delete-preview`);
      setDeletePreview(response.data?.data || null);
    } catch (err) {
      setDeleteConfirm({ isOpen: false, id: null, loading: false });
      toast.error(err.response?.data?.message || t("saErrDeleteFail"));
    } finally { setDeletePreviewLoading(false); }
  };

  const saveAdmin = async () => {
    const nameErr = getTitleError(adminName, "Admin name");
    if (nameErr) { toast.error(nameErr); return; }
    const emailErr = getEmailError(adminEmail);
    if (emailErr) { toast.error(emailErr); return; }
    if (adminPhone.trim()) {
      const phoneErr = getMobileError(adminPhone.trim());
      if (phoneErr) { toast.error(phoneErr); return; }
    }
    if (isEditMode && (oldPassword.trim() || newPassword.trim())) {
      if (!oldPassword.trim()) {
        toast.error("Please enter the current (old) password to change password.");
        return;
      }
      if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/.test(newPassword.trim())) {
        toast.error("New password must be at least 8 characters with uppercase, lowercase, number & special character.");
        return;
      }
    }
    try {
      setSaveLoading(true);
      const payload = {
        admin_id: editingAdminId || undefined,
        name: adminName.trim(),
        email: adminEmail.trim().toLowerCase(),
        phone: adminPhone.trim() || undefined,
      };
      if (isEditMode) {
        if (showChangePassword && newPassword.trim()) {
          payload.old_password = oldPassword.trim();
          payload.new_password = newPassword.trim();
        }
      } else {
        payload.password = DEFAULT_PASSWORD;
      }
      await API.post(`/users/societies/${selectedSocietyId}/admin`, payload);
      loadSocieties();
      setShowModal(false);
      setEditingAdminId(null);
      setAdminName("");
      setAdminEmail("");
      setAdminPhone("");
      setOldPassword("");
      setNewPassword("");
      setIsEditMode(false);
      toast.success(isEditMode ? t("saToastAdminUpdated") : t("saToastAdminAssigned"));
    } catch (err) {
      toast.error(err.response?.data?.message || t("saErrSaveAdmin"));
    } finally {
      setSaveLoading(false);
    }
  };

  const openAdminModal = useCallback((s) => {
    setSelectedSocietyId(s.id);
    setEditingAdminId(s.societyAdmins?.id || null);
    setAdminName(s.societyAdmins?.name || "");
    setAdminEmail(s.societyAdmins?.email || "");
    setAdminPhone(s.societyAdmins?.phone || "");
    setOldPassword("");
    setNewPassword("");
    setShowOldPw(false);
    setShowNewPw(false);
    setShowChangePassword(false);
    setIsEditMode(!!s.societyAdmins);
    setShowModal(true);
  }, []);

  const filteredSocieties = useMemo(() =>
    societies.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.address.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter =
        filterStatus === "all" ? true
          : filterStatus === "assigned" ? !!s.societyAdmins
            : !s.societyAdmins;
      return matchesSearch && matchesFilter;
    }), [societies, searchQuery, filterStatus]);

  const typeColors = {
    "Row Houses": "#10b981",
    "Commercial": "#5B8DEF",
    "Mixed": "#9F87D7",
    "Apartments": "var(--accent)",
  };

  const filterBtns = [
    { id: "all", label: t("saFilterAll"), badge: societies.length },
    { id: "assigned", label: t("saFilterAssigned"), badge: societies.filter((s) => !!s.societyAdmins).length },
    { id: "unassigned", label: t("saFilterUnassigned"), badge: societies.filter((s) => !s.societyAdmins).length },
  ];

  return (
    <div className="sa-page sa-dash-page animate-fadeIn">

      {/* ── HEADER ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              flexShrink: 0,
              background: "linear-gradient(135deg, var(--accent), var(--accent-light))",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(163, 50, 98, 0.25)",
              color: "#ffffff",
            }}
          >
            <MdApartment size={22} color="#fff" />
          </div>
          <div>
            <h2 className="text-lg font-semibold" style={{ letterSpacing: "-0.02em", margin: 0 }}>
              {t("saSocPageTitle", "Manage Societies")}
            </h2>
            <p className="text-secondary text-xs mt-0.5">
              {t("saSocCountSub", "{count} societies", { count: societies.length })}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 flex-wrap shrink-0">
          <SlidingTabs value={filterStatus} onChange={setFilterStatus} items={filterBtns} />
          <ExpandableSearch
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={t("saSearchPlaceholder")}
            maxWidth={280}
          />
          <GlobalButton
            variant="add"
            borderDraw
            icon={MdAdd}
            className="w-full sm:w-auto justify-center shrink-0"
            style={{ fontWeight: 700 }}
            onClick={() => setShowAddForm(true)}
          >
            {t("saAddSocietyBtn")}
          </GlobalButton>
        </div>
      </div>

      {/* ── ADD SOCIETY MODAL (2-Step with Admin + Map) ── */}
      <GlobalModal
        isOpen={showAddForm}
        onClose={() => { setShowAddForm(false); resetAddForm(); }}
        className="sa-root"
        title={t("saCreateSocietyTitle")}
        subtitle={
          addStep === 1
            ? "Step 1 of 2 • Society & Admin Account Details"
            : "Step 2 of 2 • Society Address & Map Location"
        }
        icon={MdApartment}
        size="lg"
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <GlobalButton
              variant="secondary"
              icon={addStep === 2 ? FiArrowLeft : undefined}
              onClick={() => (addStep === 2 ? setAddStep(1) : (setShowAddForm(false), resetAddForm()))}
              disabled={addLoading}
            >
              {addStep === 2 ? "Back" : t("cancel")}
            </GlobalButton>
            {addStep === 1 ? (
              <GlobalButton
                variant="primary"
                icon={FiArrowRight}
                style={{
                  background: "linear-gradient(135deg, #A33262, #BD4B7B)",
                  borderColor: "#A33262",
                  boxShadow: "0 8px 20px rgba(163, 50, 98, 0.25)",
                }}
                onClick={() => { if (validateAddStep1()) setAddStep(2); }}
              >
                Next: Address & Map
              </GlobalButton>
            ) : (
              <GlobalButton
                variant="primary"
                icon={MdAdd}
                style={{
                  background: "linear-gradient(135deg, #A33262, #BD4B7B)",
                  borderColor: "#A33262",
                  boxShadow: "0 8px 20px rgba(163, 50, 98, 0.25)",
                }}
                onClick={addSociety}
                loading={addLoading}
                disabled={addLoading || Boolean(getRequiredError(address, "Address"))}
              >
                {t("saCreateSocietyBtn")}
              </GlobalButton>
            )}
          </div>
        }
      >
        <div className="space-y-4">
          {/* Modern 2-Step Pill Stepper */}
          <div
            className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border"
            style={{
              background: "rgba(163, 50, 98, 0.05)",
              borderColor: "rgba(163, 50, 98, 0.14)",
            }}
          >
            <button
              type="button"
              onClick={() => setAddStep(1)}
              className="flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all"
              style={
                addStep === 1
                  ? {
                      background: "#ffffff",
                      color: "#A33262",
                      boxShadow: "0 4px 12px rgba(163, 50, 98, 0.12)",
                      border: "1px solid rgba(163, 50, 98, 0.18)",
                    }
                  : { color: "#059669", background: "transparent" }
              }
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold text-white shrink-0"
                style={{ background: addStep > 1 ? "#059669" : "#A33262" }}
              >
                {addStep > 1 ? <FiCheck size={13} /> : "1"}
              </span>
              <span>Society & Admin</span>
            </button>

            <button
              type="button"
              onClick={() => { if (addStep === 2 || validateAddStep1()) setAddStep(2); }}
              className="flex items-center justify-center gap-2.5 py-2.5 px-3 rounded-xl text-xs font-bold transition-all"
              style={
                addStep === 2
                  ? {
                      background: "#ffffff",
                      color: "#A33262",
                      boxShadow: "0 4px 12px rgba(163, 50, 98, 0.12)",
                      border: "1px solid rgba(163, 50, 98, 0.18)",
                    }
                  : { color: "#64748b", background: "transparent" }
              }
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
                style={{
                  background: addStep === 2 ? "#A33262" : "#e2e8f0",
                  color: addStep === 2 ? "#fff" : "#64748b",
                }}
              >
                2
              </span>
              <span>Address & Map</span>
            </button>
          </div>

          {addStep === 1 ? (
            <div className="space-y-4">
              {/* Group 1: Society Details */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: "#A33262" }}>
                    Society Information
                  </span>
                  <span className="text-[11px] text-slate-400 font-medium">30-day free trial included</span>
                </div>
                <div className="sa-input-group">
                  <label className="sa-label">{t("saSocietyName")} *</label>
                  <div className="sa-input bg-white">
                    <MdApartment size={16} className="sa-input-icon shrink-0" />
                    <input
                      className="flex-1 min-w-0"
                      placeholder={t("saSocietyNamePlaceholder")}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                </div>
              </div>

              {/* Group 2: Society Admin Account */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3">
                <span className="block text-[11px] font-extrabold uppercase tracking-wider" style={{ color: "#A33262" }}>
                  Society Admin Account
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sa-input-group">
                    <label className="sa-label">{t("saAdminName")} *</label>
                    <div className="sa-input bg-white">
                      <FiUser size={15} className="sa-input-icon shrink-0" />
                      <input
                        className="flex-1 min-w-0"
                        placeholder={t("saAdminNamePlaceholder")}
                        value={addAdminName}
                        onChange={(e) => setAddAdminName(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="sa-input-group">
                    <label className="sa-label">Admin Contact Number *</label>
                    <div className="sa-input bg-white">
                      <FiPhone size={15} className="sa-input-icon shrink-0" />
                      <input
                        type="tel"
                        className="flex-1 min-w-0"
                        maxLength={10}
                        placeholder="10-digit mobile number"
                        value={addAdminPhone}
                        onChange={(e) => setAddAdminPhone(e.target.value.replace(/\D/g, ""))}
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sa-input-group">
                    <label className="sa-label">{t("saAdminEmail")} *</label>
                    <div className="sa-input bg-white">
                      <FiMail size={15} className="sa-input-icon shrink-0" />
                      <input
                        type="email"
                        className="flex-1 min-w-0"
                        placeholder={t("saAdminEmailPlaceholder")}
                        value={addAdminEmail}
                        onChange={(e) => setAddAdminEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="sa-input-group">
                    <label className="sa-label">Password *</label>
                    <div className="sa-input bg-white relative">
                      <FiLock size={15} className="sa-input-icon shrink-0" />
                      <input
                        type={showAddPw ? "text" : "password"}
                        className="flex-1 min-w-0 pr-8"
                        placeholder="Strong password (8+ chars)"
                        value={addAdminPassword}
                        onChange={(e) => setAddAdminPassword(e.target.value)}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowAddPw((s) => !s)}
                        aria-label={showAddPw ? "Hide password" : "Show password"}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors"
                      >
                        {showAddPw ? <FiEyeOff size={15} /> : <FiEye size={15} />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="sa-label mb-0">{t("saSocietyAddress")} &amp; Map Search *</label>
                  <button
                    type="button"
                    onClick={handleAddUseLocation}
                    className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                    style={{ color: "#A33262" }}
                  >
                    <MdMyLocation size={14} />
                    <span>Use Current Location</span>
                  </button>
                </div>

                <div className="relative w-full">
                  <div className="sa-input bg-white w-full">
                    <MdSearch size={16} className="sa-input-icon shrink-0" />
                    <input
                      className="flex-1 min-w-0"
                      placeholder="Type society address or search area on map..."
                      value={address}
                      onChange={(e) => handlePlaceSearch(e.target.value)}
                      required
                    />
                  </div>
                  {(placeSuggestions.length > 0 || searchingPlaces) && (
                    <div
                      className="absolute left-0 right-0 top-full mt-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl max-h-44 overflow-y-auto"
                      style={{ zIndex: 2000 }}
                    >
                      {searchingPlaces && (
                        <div className="px-3 py-2 text-xs text-slate-500">Searching places...</div>
                      )}
                      {placeSuggestions.map((s) => (
                        <button
                          key={s.id || s.placeId}
                          type="button"
                          onClick={() => handlePickSuggestion(s)}
                          className="w-full text-left px-3 py-2 text-xs hover:bg-rose-50/60 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-0"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{s.title || s.label}</div>
                          {s.subtitle && <div className="text-slate-500 dark:text-slate-400">{s.subtitle}</div>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div
                  className="set-loc__map w-full rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 relative"
                  style={{ height: 240, minHeight: 240 }}
                >
                  <SocietyLocationMap
                    latitude={addLat}
                    longitude={addLng}
                    radius={addRadius}
                    flyCount={addFlyCount}
                    onMove={handleAddMapMove}
                  />
                </div>

                {/* Geofence Radius Setting */}
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-700">Geofence Radius</span>
                      <span className="text-[11px] text-slate-400">(Guard &amp; attendance boundary)</span>
                    </div>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-extrabold"
                      style={{
                        background: "rgba(163, 50, 98, 0.12)",
                        color: "#A33262",
                      }}
                    >
                      {addRadius} m
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={addRadius}
                      onChange={(e) => setAddRadius(Number(e.target.value))}
                      className="flex-1 h-1.5 rounded-lg cursor-pointer"
                      style={{ accentColor: "#A33262" }}
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[25, 50, 100, 150, 200].map((preset) => {
                      const active = addRadius === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setAddRadius(preset)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all border"
                          style={
                            active
                              ? {
                                  background: "#A33262",
                                  color: "#ffffff",
                                  borderColor: "#A33262",
                                }
                              : {
                                  background: "#ffffff",
                                  color: "#64748b",
                                  borderColor: "#e2e8f0",
                                }
                          }
                        >
                          {preset}m
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </GlobalModal>

      {/* ── SOCIETIES CARDS GRID ── */}
      {loading ? (
        <div className="sa-loading-state">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="sa-skeleton-card" />)}
        </div>
      ) : filteredSocieties.length === 0 ? (
        <div className="sa-empty-state">
          <FaBuilding size={48} style={{ color: "var(--text-secondary)", opacity: 0.3 }} />
          <p className="sa-empty-title">{t("saEmptyTitle")}</p>
          <p className="sa-empty-subtitle">
            {searchQuery ? t("saEmptySearchSub") : t("saEmptyDefaultSub")}
          </p>
          {!searchQuery && (
            <GlobalButton
              variant="add"
              icon={MdAdd}
              borderDraw
              onClick={() => setShowAddForm(true)}
              style={{ marginTop: 12 }}
            >
              {t("saAddSocietyBtn")}
            </GlobalButton>
          )}
        </div>
      ) : (
        <div className="sa-society-grid" key={`${filterStatus}-${searchQuery.trim().toLowerCase()}`}>
          {filteredSocieties.map((s, i) => {
            const propertyType = s.property_type || "Apartments";
            // When the API does not provide a property type, keep the grid
            // visually varied while retaining the same accent for known types.
            const typeColor = s.property_type
              ? (typeColors[propertyType] || "#9F87D7")
              : CARD_ACCENTS[i % CARD_ACCENTS.length];
            const Glyph = socTypeGlyph(propertyType);
            return (
              <div
                key={s.id}
                className="sa-society-card animate-fadeIn"
                style={{ animationDelay: `${i * 30}ms`, cursor: "pointer", "--soc-accent": typeColor }}
                onClick={() => setDetailSociety(s)}
              >
                {/* ── Branded cover ── */}
                <div className="sa-soc-cover" aria-hidden="true">
                  <span className="sa-soc-cover-eyebrow">
                    <span className="sa-soc-cover-eyebrow-dot" />
                    {t("saResidentialCommunity", "RESIDENTIAL COMMUNITY")}
                  </span>
                  <span className="sa-soc-cover-glyph">
                    <Glyph size={104} />
                  </span>
                  <span className="sa-soc-cover-name" title={s.name}>{s.name}</span>
                </div>

                {/* ── Floating action menu ── */}
                <div className="sa-soc-cover-actions">
                  <SocietyActionMenu
                    hasAdmin={!!s.societyAdmins}
                    isActive={s.status !== "INACTIVE"}
                    t={t}
                    onEditAdmin={() => openAdminModal(s)}
                    onManage={() => {
                      localStorage.setItem("superadmin_society_filter", String(s.id));
                      navigate(`/superadmin/property?societyId=${s.id}`);
                    }}
                    onSetLocation={() => openSocietyLocation(s)}
                    onCustomizeTheme={() => openThemeModal(s)}
                    onManagePermissions={() => openSocietyPermissions(s)}
                    onToggleStatus={() =>
                      setStatusConfirm({
                        isOpen: true,
                        society: s,
                        nextStatus: s.status === "INACTIVE" ? "ACTIVE" : "INACTIVE",
                        loading: false,
                      })
                    }
                    onDelete={() => openDeletePreview(s)}
                  />
                </div>

                {/* ── Logo badge (overlaps the cover) ── */}
                <div className="sa-soc-logo-slot">
                  <SocietyLogo
                    src={s.logo_url}
                    name={s.name}
                    propertyType={propertyType}
                    size={64}
                    tone={typeColor}
                  />
                </div>

                {/* ── Body ── */}
                <div className="sa-soc-card-body">
                  {s.address && (
                    <p className="sa-soc-addr" title={s.address}>
                      <MdLocationOn size={13} />
                      <span>{s.address}</span>
                    </p>
                  )}

                  <div className="sa-soc-pills">
                    {s.status === "INACTIVE" ? (
                      <span
                        className="sa-soc-status"
                        style={{
                          background: "rgba(225, 29, 72, 0.10)",
                          color: "#be123c",
                          border: "1px solid rgba(225, 29, 72, 0.22)",
                        }}
                      >
                        <span className="sa-soc-dot" style={{ background: "#e11d48" }} />
                        Inactive
                      </span>
                    ) : (
                      <span className={`sa-soc-status ${s.societyAdmins ? "sa-soc-active" : "sa-soc-pending"}`}>
                        <span className="sa-soc-dot" />
                        {s.societyAdmins ? t("saBadgeActive") : t("saBadgePending")}
                      </span>
                    )}
                    <span className="sa-soc-type-badge">{socPropTypeLabel(propertyType, t)}</span>
                  </div>

                  <div className="sa-soc-divider" />

                  {/* Admin row */}
                  {s.societyAdmins ? (
                    <div className="sa-soc-admin-bar">
                      <span className="sa-soc-avatar">
                        {s.societyAdmins.name?.charAt(0).toUpperCase()}
                      </span>
                      <span className="sa-soc-admin-meta">
                        <span className="sa-soc-admin-role">{t("saSocRowAdmin", "ADMIN")}</span>
                        <span className="sa-soc-admin-name">{s.societyAdmins.name}</span>
                        {s.societyAdmins.phone && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {s.societyAdmins.phone}
                          </span>
                        )}
                      </span>
                    </div>
                  ) : (
                    <div className="sa-soc-admin-bar sa-soc-admin-bar--empty">
                      <span className="sa-soc-avatar sa-soc-avatar--empty">
                        <MdWarning size={14} />
                      </span>
                      <span className="sa-soc-admin-meta">
                        <span className="sa-soc-admin-role">{t("saSocRowAdmin", "ADMIN")}</span>
                        <span className="sa-soc-unassigned">{t("saNotAssigned")}</span>
                      </span>
                    </div>
                  )}
                  <span className="sa-soc-card-arrow" aria-hidden="true">›</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── ADMIN MODAL ── */}
      <GlobalModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={isEditMode ? t("saModalUpdateTitle") : t("saModalAssignTitle")}
        subtitle={isEditMode ? t("saModalUpdateSub") : t("saModalAssignSub")}
        icon={FaUserShield}
        size="md"
        showFooter
        submitLabel={isEditMode ? t("saModalUpdateBtn") : t("saModalAssignBtn")}
        cancelLabel={t("cancel")}
        onSubmit={saveAdmin}
        submitLoading={saveLoading}
        submitDisabled={saveLoading || Boolean(getTitleError(adminName, "Admin name")) || Boolean(getEmailError(adminEmail))}
      >
        <div className="space-y-4 overflow-x-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sa-input-group min-w-0">
              <label className="sa-label">{t("saAdminName")} *</label>
              <div className="sa-input w-full min-w-0">
                <FiUser size={15} className="sa-input-icon shrink-0" />
                <input
                  className="min-w-0 flex-1"
                  placeholder={t("saAdminNamePlaceholder")}
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                />
              </div>
            </div>
            <div className="sa-input-group min-w-0">
              <label className="sa-label">Mobile Number</label>
              <div className="sa-input w-full min-w-0">
                <FiPhone size={15} className="sa-input-icon shrink-0" />
                <input
                  className="min-w-0 flex-1"
                  type="tel"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value.replace(/\D/g, ""))}
                />
              </div>
            </div>
          </div>

          <div className="sa-input-group min-w-0">
            <label className="sa-label">{t("saAdminEmail")} *</label>
            <div className="sa-input w-full min-w-0">
              <FiMail size={15} className="sa-input-icon shrink-0" />
              <input
                className="min-w-0 flex-1"
                type="email"
                placeholder={t("saAdminEmailPlaceholder")}
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
            </div>
          </div>

          {isEditMode ? (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70">
              {!showChangePassword ? (
                <button
                  type="button"
                  onClick={() => setShowChangePassword(true)}
                  className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-left"
                >
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ background: "#50132D" }}
                    >
                      <FiLock size={15} />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Change Password
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Optional — click to verify current password and set a new one
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-[#50132D] dark:text-rose-300 shrink-0">
                    Update
                  </span>
                </button>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <FiLock size={13} className="text-[#50132D] dark:text-rose-300" />
                      Change Password
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowChangePassword(false);
                        setOldPassword("");
                        setNewPassword("");
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sa-input-group min-w-0">
                      <label className="sa-label">Current (Old) Password *</label>
                      <div className="sa-input w-full min-w-0">
                        <FiLock size={14} className="sa-input-icon shrink-0" />
                        <input
                          className="min-w-0 flex-1"
                          type={showOldPw ? "text" : "password"}
                          placeholder="Old password"
                          value={oldPassword}
                          onChange={(e) => setOldPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowOldPw((s) => !s)}
                          className="text-slate-400 hover:text-slate-600 px-1 shrink-0"
                        >
                          {showOldPw ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                        </button>
                      </div>
                    </div>
                    <div className="sa-input-group min-w-0">
                      <label className="sa-label">New Password *</label>
                      <div className="sa-input w-full min-w-0">
                        <FiLock size={14} className="sa-input-icon shrink-0" />
                        <input
                          className="min-w-0 flex-1"
                          type={showNewPw ? "text" : "password"}
                          placeholder="New strong password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((s) => !s)}
                          className="text-slate-400 hover:text-slate-600 px-1 shrink-0"
                        >
                          {showNewPw ? <FiEyeOff size={14} /> : <FiEye size={14} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="sa-input-group">
              <label className="sa-label">{t("saDefaultPassword")}</label>
              <input className="input" value={DEFAULT_PASSWORD} readOnly
                style={{ opacity: 0.6, cursor: "default" }} />
              <p className="sa-hint">{t("saPasswordHint")}</p>
            </div>
          )}
        </div>
      </GlobalModal>

      {/* ── THEME CUSTOMIZATION MODAL ── */}
      <GlobalModal
        isOpen={showThemeModal}
        onClose={() => setShowThemeModal(false)}
        title={t("saThemeModalTitle", "Society Branding & Theme")}
        subtitle={
          themeSociety
            ? `${themeSociety.name} · Custom brand color tokens`
            : t("saThemeModalSub", "Configure society-specific brand palette")
        }
        icon={MdPalette}
        size="lg"
        showFooter
        submitLabel={t("saThemeSaveBtn", "Save Theme")}
        cancelLabel={t("cancel")}
        onSubmit={saveSocietyTheme}
        submitLoading={themeSaveLoading}
        submitDisabled={themeSaveLoading || !isValidHexColor(primaryColor)}
        footer={
          <div className="flex items-center justify-between w-full gap-3">
            <GlobalButton
              variant="secondary"
              icon={MdRefresh}
              onClick={handleResetTheme}
              loading={themeResetLoading}
              title="Revert to default application theme"
            >
              {t("saResetToDefault", "Reset to Default")}
            </GlobalButton>
            <div className="flex items-center gap-2">
              <GlobalButton
                variant="secondary"
                onClick={() => setShowThemeModal(false)}
                disabled={themeSaveLoading || themeResetLoading}
              >
                {t("cancel", "Cancel")}
              </GlobalButton>
              <GlobalButton
                variant="primary"
                onClick={saveSocietyTheme}
                loading={themeSaveLoading}
                disabled={!isValidHexColor(primaryColor) || themeResetLoading}
              >
                {t("saSaveTheme", "Save Theme")}
              </GlobalButton>
            </div>
          </div>
        }
      >
        <div className="py-2">
          {themeLoading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-2">
              <div className="w-8 h-8 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin" />
              <p className="text-xs text-secondary">Loading society branding configuration…</p>
            </div>
          ) : (
            <ThemeBrandingEditor
              primaryColor={primaryColor}
              accentColor={accentColor}
              onChangePrimary={setPrimaryColor}
              onChangeAccent={setAccentColor}
              onApplyPreset={(p) => {
                setPrimaryColor(p.primary);
                setAccentColor(p.accent);
              }}
              societyName={themeSociety?.name || "Society"}
            />
          )}
        </div>
      </GlobalModal>

      {/* ── ACTIVATE / DEACTIVATE SOCIETY CONFIRM DIALOG ── */}
      <GlobalConfirmDialog
        isOpen={statusConfirm.isOpen}
        onClose={() => setStatusConfirm({ isOpen: false, society: null, nextStatus: null, loading: false })}
        onConfirm={handleToggleSocietyStatus}
        title={
          statusConfirm.nextStatus === "INACTIVE"
            ? `Deactivate "${statusConfirm.society?.name}"?`
            : `Activate "${statusConfirm.society?.name}"?`
        }
        message={
          statusConfirm.nextStatus === "INACTIVE"
            ? "All active members of this society will be logged out immediately and blocked from logging in until the society is reactivated."
            : "Members of this society will be able to log in and access the platform again."
        }
        confirmLabel={statusConfirm.nextStatus === "INACTIVE" ? "Deactivate Society" : "Activate Society"}
        cancelLabel={t("cancel") || "Cancel"}
        variant={statusConfirm.nextStatus === "INACTIVE" ? "danger" : "primary"}
        loading={statusConfirm.loading}
      />

      {/* ── DELETE CONFIRM DIALOG ── */}
      <GlobalConfirmDialog
        isOpen={deleteConfirm.isOpen}
        onClose={() => setDeleteConfirm({ isOpen: false, id: null, loading: false })}
        onConfirm={handleDeleteConfirm}
        title={t("saConfirmDelete") || "Delete Society"}
        subtitle={deleteConfirm.name || ""}
        message={deletePreviewLoading ? t("saSocDeleteLoading") : t("saSocDeleteMsg", "Are you sure you want to delete this society? This will remove all associated units, records, and accounts. This action cannot be undone.")}
        confirmLabel={t("saSocDeleteLabel", "Delete Society")}
        cancelLabel={t("cancel") || "Cancel"}
        variant="danger"
        loading={deleteConfirm.loading}
        confirmDisabled={deletePreviewLoading || deleteName !== (deleteConfirm.name || "")}
        size="lg"
        className="society-delete-dialog"
        bodyStyle={{ padding: "22px 28px 24px", overflowY: "visible" }}
        children={deletePreview && (
          <div style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "grid", gap: 3, padding: "2px 0 4px", color: "var(--text-secondary)" }}>
              <strong style={{ color: "var(--text-primary)", fontSize: 13 }}>{t("saSocDeletePermanent")}</strong>
              <span style={{ fontSize: 12, lineHeight: 1.5 }}>{t("saSocDeleteSharedUsers")}</span>
            </div>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 9 }}>
                <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color: "var(--text-secondary)" }}>{t("saSocDeleteImpact")}</span>
                <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{Object.values(deletePreview.counts || {}).reduce((sum, count) => sum + Number(count || 0), 0)} {t("saSocDeleteRecords")}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, maxHeight: 190, overflowY: "auto", paddingRight: 4 }}>
                {Object.entries(deletePreview.counts || {}).filter(([, count]) => count > 0).map(([module, count]) => <div key={module} style={{ padding: "10px 11px", borderRadius: 12, background: "var(--glass-bg)", border: "1px solid var(--glass-border)", display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}><span style={{ fontSize: 12, color: "var(--text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{module.replaceAll("_", " ")}</span><strong style={{ fontSize: 13, color: "var(--text-primary)" }}>{count}</strong></div>)}
              </div>
            </div>
            <label style={{ display: "grid", gap: 7, fontSize: 12, fontWeight: 700, color: "var(--text-primary)" }}><span>{t("saSocDeleteTypeName")}</span><input className="input" value={deleteName} onChange={(e) => setDeleteName(e.target.value)} placeholder={deleteConfirm.name || ""} style={{ height: 46, borderRadius: 13, padding: "0 14px", border: deleteName === (deleteConfirm.name || "") ? "1px solid #22c55e" : undefined }} /></label>
          </div>
        )}
      />

      {/* ── SOCIETY DETAIL MODAL ── */}
      <SocietyDetailModal
        society={detailSociety}
        onClose={() => setDetailSociety(null)}
        onEditAdmin={() => {
          const s = detailSociety;
          setDetailSociety(null);
          if (s) openAdminModal(s);
        }}
        onManage={() => {
          const s = detailSociety;
          setDetailSociety(null);
          if (s) {
            localStorage.setItem("superadmin_society_filter", String(s.id));
            navigate(`/superadmin/property?societyId=${s.id}`);
          }
        }}
        onSetLocation={() => {
          const s = detailSociety;
          setDetailSociety(null);
          if (s) openSocietyLocation(s);
        }}
        onToggleStatus={() => {
          const s = detailSociety;
          setDetailSociety(null);
          if (s) {
            setStatusConfirm({
              isOpen: true,
              society: s,
              nextStatus: s.status === "INACTIVE" ? "ACTIVE" : "INACTIVE",
              loading: false,
            });
          }
        }}
        t={t}
      />
    </div>
  );
}
