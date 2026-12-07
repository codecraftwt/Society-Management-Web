import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../../context/LanguageContext";
import { toast } from "react-toastify";
import API from "../../services/api";
import {
  MdAdd, MdApartment, MdHomeWork, MdWarning, MdPalette, MdRefresh, MdLocationOn
} from "react-icons/md";
import { FaBuilding, FaUserShield } from "react-icons/fa";
import Select from "../../components/common/Select";
import { getTitleError, getRequiredError, getEmailError } from "../../utils/validators";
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
  
  // Add Society form states
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [propertyType, setPropertyType] = useState("Apartments");
  const [addLoading, setAddLoading] = useState(false);

  // Admin Modal states
  const [showModal, setShowModal] = useState(false);
  const [selectedSocietyId, setSelectedSocietyId] = useState(null);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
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

  const addSociety = async (e) => {
    if (e) e.preventDefault();
    const nameErr = getTitleError(name, "Society name");
    if (nameErr) { toast.error(nameErr); return; }
    const addressErr = getRequiredError(address, "Address");
    if (addressErr) { toast.error(addressErr); return; }
    try {
      setAddLoading(true);
      const res = await API.post("/societies", { name: name.trim(), address: address.trim(), property_type: propertyType });
      setSocieties((p) => [...p, { ...res.data, societyAdmins: null }]);
      setName(""); setAddress(""); setPropertyType("Apartments"); setShowAddForm(false);
      toast.success(t("saToastSocietyCreated"));
    } catch {
      toast.error(t("saErrCreateSociety"));
    } finally {
      setAddLoading(false);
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
    try {
      setSaveLoading(true);
      await API.post(`/users/societies/${selectedSocietyId}/admin`, {
        name: adminName.trim(), email: adminEmail.trim(), password: DEFAULT_PASSWORD,
      });
      loadSocieties();
      setShowModal(false); setAdminName(""); setAdminEmail(""); setIsEditMode(false);
      toast.success(isEditMode ? t("saToastAdminUpdated") : t("saToastAdminAssigned"));
    } catch {
      toast.error(t("saErrSaveAdmin"));
    } finally {
      setSaveLoading(false);
    }
  };

  const openAdminModal = useCallback((s) => {
    setSelectedSocietyId(s.id);
    setAdminName(s.societyAdmins?.name || "");
    setAdminEmail(s.societyAdmins?.email || "");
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
              boxShadow: "0 8px 20px rgba(158, 88, 255, 0.3)",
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

      {/* ── ADD SOCIETY MODAL ── */}
      <GlobalModal
        isOpen={showAddForm}
        onClose={() => setShowAddForm(false)}
        title={t("saCreateSocietyTitle")}
        subtitle={t("saCreateSocietySub")}
        icon={MdApartment}
        size="md"
        showFooter
        submitLabel={t("saCreateSocietyBtn")}
        cancelLabel={t("cancel")}
        onSubmit={addSociety}
        submitLoading={addLoading}
        submitDisabled={addLoading || Boolean(getTitleError(name, "Society name")) || Boolean(getRequiredError(address, "Address"))}
        submitIcon={MdAdd}
      >
        <form onSubmit={addSociety} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: "12px" }}>
          <div className="sa-input-group">
            <label className="sa-label">{t("saSocietyName")}</label>
            <div className="sa-input">
              <MdApartment size={16} className="sa-input-icon" />
              <input
                placeholder={t("saSocietyNamePlaceholder")}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="sa-input-group">
            <label className="sa-label">{t("saSocietyAddress")}</label>
            <div className="sa-input">
              <MdHomeWork size={16} className="sa-input-icon" />
              <input
                placeholder={t("saSocietyAddressPlaceholder")}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="sa-input-group" style={{ gridColumn: "1 / -1" }}>
            <label className="sa-label">{t("saSocPropTypeLabel", "Property Type")}</label>
            <Select className="input" value={propertyType} onChange={(e) => setPropertyType(e.target.value)}>
              <option value="Apartments">{t("saSocTypeApt", "Apartments / Flats")}</option>
              <option value="Row Houses">{t("saSocTypeRow", "Row Houses / Villas")}</option>
              <option value="Mixed">{t("saSocTypeMixed", "Mixed (Flats & Villas)")}</option>
              <option value="Commercial">{t("saSocTypeCom", "Commercial Complex")}</option>
            </Select>
          </div>
        </form>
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
                    t={t}
                    onEditAdmin={() => openAdminModal(s)}
                    onManage={() => {
                      localStorage.setItem("superadmin_society_filter", String(s.id));
                      navigate(`/superadmin/property?societyId=${s.id}`);
                    }}
                    onSetLocation={() => openSocietyLocation(s)}
                    onCustomizeTheme={() => openThemeModal(s)}
                    onManagePermissions={() => openSocietyPermissions(s)}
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
                    <span className={`sa-soc-status ${s.societyAdmins ? "sa-soc-active" : "sa-soc-pending"}`}>
                      <span className="sa-soc-dot" />
                      {s.societyAdmins ? t("saBadgeActive") : t("saBadgePending")}
                    </span>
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
        <div className="sa-modal-body" style={{ padding: 0 }}>
          <div className="sa-input-group">
            <label className="sa-label">{t("saAdminName")}</label>
            <input className="input" placeholder={t("saAdminNamePlaceholder")}
              value={adminName} onChange={(e) => setAdminName(e.target.value)} />
          </div>
          <div className="sa-input-group">
            <label className="sa-label">{t("saAdminEmail")}</label>
            <input className="input" placeholder={t("saAdminEmailPlaceholder")}
              value={adminEmail} disabled={isEditMode}
              onChange={(e) => setAdminEmail(e.target.value)}
              style={isEditMode ? { opacity: 0.6, cursor: "not-allowed" } : {}} />
          </div>
          <div className="sa-input-group">
            <label className="sa-label">{t("saDefaultPassword")}</label>
            <input className="input" value={DEFAULT_PASSWORD} readOnly
              style={{ opacity: 0.6, cursor: "default" }} />
            <p className="sa-hint">{t("saPasswordHint")}</p>
          </div>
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
        t={t}
      />
    </div>
  );
}
