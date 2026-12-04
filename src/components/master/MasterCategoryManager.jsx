import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MdAdd,
  MdCategory,
  MdCheckCircle,
  MdDelete,
  MdEdit,
  MdPauseCircle,
  MdRefresh,
  MdToggleOff,
  MdToggleOn,
} from "react-icons/md";
import API from "../../services/api";
import { AuthContext } from "../../context/AuthContext";
import { useLang } from "../../context/LanguageContext";
import { hasPermission } from "../../utils/permissions";
import GlobalButton from "../common/GlobalButton";
import GlobalModal from "../common/GlobalModal";
import GlobalConfirmDialog from "../common/GlobalConfirmDialog";
import StatCard from "../common/StatCard";
import ExpandableSearch from "../common/ExpandableSearch";
import Select from "../common/Select";
import SlidingTabs from "../common/SlidingTabs";
import {
  createMasterCategory,
  deleteMasterCategory,
  listMasterCategories,
  updateMasterCategory,
} from "../../services/masterCategoryService";
import "./MasterCategoryManager.css";

function isItemActive(item, type) {
  if (type === "expense") {
    return String(item?.status || "ACTIVE").toUpperCase() === "ACTIVE";
  }
  return item?.is_active !== false && item?.is_active !== 0;
}

export default function MasterCategoryManager({
  type,
  title,
  subtitle,
  permissionModule,
  icon: HeaderIcon = MdCategory,
  hasCode = true,
  hasDescription = true,
  isPropertyType = false,
  actionMap = { create: "create", edit: "edit", delete: "delete" },
}) {
  const { user } = useContext(AuthContext);
  const { t } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();

  const effectiveRole = String(user?.activeRole || user?.role || "").toUpperCase();
  const isSuperAdmin = effectiveRole === "SUPER_ADMIN";

  const [societies, setSocieties] = useState([]);
  const [selectedSocietyId, setSelectedSocietyId] = useState(
    () => searchParams.get("societyId") || localStorage.getItem("superadmin_society_filter") || ""
  );

  const activeSocietyId = isSuperAdmin ? selectedSocietyId : user?.society_id;

  const canCreate = isSuperAdmin || hasPermission(user, permissionModule, actionMap.create || "create");
  const canEdit = isSuperAdmin || hasPermission(user, permissionModule, actionMap.edit || "edit");
  const canDelete = isSuperAdmin || hasPermission(user, permissionModule, actionMap.delete || "delete");

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    layout_mode: "MULTI_FLOOR",
    supports_floors: true,
    supports_bhk: true,
    supports_area: true,
    supports_individual_units: false,
    is_active: true,
  });

  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    API.get("/societies")
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.societies || res.data?.data || [];
        setSocieties(list);
        if (!selectedSocietyId && list.length > 0) {
          const firstId = String(list[0].id);
          setSelectedSocietyId(firstId);
        }
      })
      .catch(() => {});
  }, [isSuperAdmin]);

  const handleSocietyChange = (newId) => {
    setSelectedSocietyId(newId);
    if (newId) {
      localStorage.setItem("superadmin_society_filter", newId);
      setSearchParams({ societyId: newId });
    } else {
      localStorage.removeItem("superadmin_society_filter");
      setSearchParams({});
    }
  };

  const fetchItems = useCallback(async () => {
    if (!activeSocietyId) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const data = await listMasterCategories(type, { societyId: activeSocietyId });
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || t("masterLoadError", "Failed to load categories."));
    } finally {
      setLoading(false);
    }
  }, [activeSocietyId, type, t]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchItems();
    }, 0);
    return () => clearTimeout(timer);
  }, [fetchItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const active = isItemActive(item, type);
      if (statusFilter === "ACTIVE" && !active) return false;
      if (statusFilter === "INACTIVE" && active) return false;
      if (!q) return true;
      return (
        String(item.name || "").toLowerCase().includes(q) ||
        String(item.code || "").toLowerCase().includes(q) ||
        String(item.description || "").toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter, type]);

  const stats = useMemo(() => {
    const total = items.length;
    const active = items.filter((i) => isItemActive(i, type)).length;
    const inUse = items.filter((i) => Number(i.usage_count || 0) > 0).length;
    return { total, active, inUse };
  }, [items, type]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      name: "",
      code: "",
      description: "",
      layout_mode: "MULTI_FLOOR",
      supports_floors: true,
      supports_bhk: true,
      supports_area: true,
      supports_individual_units: false,
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name || "",
      code: item.code || "",
      description: item.description || "",
      layout_mode: item.layout_mode || "MULTI_FLOOR",
      supports_floors: item.supports_floors !== undefined ? Boolean(item.supports_floors) : true,
      supports_bhk: item.supports_bhk !== undefined ? Boolean(item.supports_bhk) : true,
      supports_area: item.supports_area !== undefined ? Boolean(item.supports_area) : true,
      supports_individual_units: Boolean(item.supports_individual_units),
      is_active: isItemActive(item, type),
    });
    setModalOpen(true);
  };

  const handleLayoutModeChange = (mode) => {
    if (mode === "INDIVIDUAL_UNIT") {
      setForm((prev) => ({
        ...prev,
        layout_mode: mode,
        supports_floors: false,
        supports_bhk: false,
        supports_area: true,
        supports_individual_units: true,
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        layout_mode: mode,
        supports_floors: true,
        supports_bhk: true,
        supports_area: true,
        supports_individual_units: false,
      }));
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    if (!activeSocietyId) {
      toast.warning(t("masterSelectSociety", "Please select a society first."));
      return;
    }
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      toast.error(t("masterNameRequired", "Category name is required."));
      return;
    }

    const payload = {
      name: trimmedName,
      ...(hasDescription ? { description: form.description.trim() || null } : {}),
    };

    if (hasCode && !editingItem) {
      if (form.code.trim()) payload.code = form.code.trim();
    } else if (hasCode && editingItem && Number(editingItem.usage_count || 0) === 0 && form.code.trim()) {
      payload.code = form.code.trim();
    }

    if (type === "expense") {
      payload.status = form.is_active ? "ACTIVE" : "INACTIVE";
    } else {
      payload.is_active = Boolean(form.is_active);
    }

    if (isPropertyType) {
      payload.layout_mode = form.layout_mode;
      payload.supports_floors = Boolean(form.supports_floors);
      payload.supports_bhk = Boolean(form.supports_bhk);
      payload.supports_area = Boolean(form.supports_area);
      payload.supports_individual_units = Boolean(form.supports_individual_units);
    }

    setSaving(true);
    try {
      if (editingItem) {
        await updateMasterCategory(type, editingItem.id, payload, activeSocietyId);
        toast.success(t("masterUpdated", "Category updated successfully."));
      } else {
        await createMasterCategory(type, payload, activeSocietyId);
        toast.success(t("masterCreated", "Category created successfully."));
      }
      setModalOpen(false);
      fetchItems();
    } catch (err) {
      toast.error(err?.response?.data?.message || t("masterSaveError", "Failed to save category."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item) => {
    if (!canEdit) return;
    const currentlyActive = isItemActive(item, type);
    const payload =
      type === "expense"
        ? { status: currentlyActive ? "INACTIVE" : "ACTIVE" }
        : { is_active: !currentlyActive };

    try {
      await updateMasterCategory(type, item.id, payload, activeSocietyId);
      toast.success(
        currentlyActive
          ? t("masterDeactivated", "Category deactivated.")
          : t("masterActivated", "Category activated.")
      );
      fetchItems();
    } catch (err) {
      toast.error(err?.response?.data?.message || t("masterToggleError", "Failed to update status."));
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const res = await deleteMasterCategory(type, confirmDelete.id, activeSocietyId);
      toast.success(
        res?.message ||
          (res?.softDeleted
            ? t("masterSoftDeactivated", "Category is in use and was deactivated.")
            : t("masterDeleted", "Category deleted."))
      );
      setConfirmDelete(null);
      fetchItems();
    } catch (err) {
      toast.error(err?.response?.data?.message || t("masterDeleteError", "Failed to delete category."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="ad-page-icon">
            <HeaderIcon size={22} />
          </div>
          <div>
            <h2 className="text-lg font-semibold" style={{ letterSpacing: "-0.02em" }}>
              {title}
            </h2>
            <p className="text-secondary text-xs mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isSuperAdmin && (
            <div style={{ minWidth: 200 }}>
              <Select
                value={selectedSocietyId}
                onChange={(e) => handleSocietyChange(e.target.value)}
                style={{ height: 38, borderRadius: 10, fontSize: 13, fontWeight: 600 }}
              >
                <option value="">{t("selectSociety", "Select Society...")}</option>
                {societies.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <ExpandableSearch
            value={search}
            onChange={setSearch}
            placeholder={t("masterSearchPh", "Search categories...")}
          />

          <GlobalButton variant="secondary" icon={MdRefresh} onClick={fetchItems} title={t("refresh", "Refresh")}>
            {t("refresh", "Refresh")}
          </GlobalButton>

          {canCreate && activeSocietyId && (
            <GlobalButton variant="add" borderDraw icon={MdAdd} onClick={openCreateModal}>
              {t("masterAddCategory", "Add Category")}
            </GlobalButton>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      {activeSocietyId && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard label={t("masterTotal", "Total Categories")} value={stats.total} icon={<HeaderIcon />} tone="info" />
          <StatCard label={t("active", "Active")} value={stats.active} icon={<MdCheckCircle />} tone="success" />
          <StatCard label={t("masterInUse", "In Use")} value={stats.inUse} icon={<MdPauseCircle />} tone="brand" />
        </div>
      )}

      {/* Status Filter */}
      {activeSocietyId && (
        <SlidingTabs
          value={statusFilter}
          onChange={setStatusFilter}
          items={[
            { id: "ALL", label: `${t("all", "All")} (${stats.total})` },
            { id: "ACTIVE", label: `${t("active", "Active")} (${stats.active})` },
            { id: "INACTIVE", label: `${t("inactive", "Inactive")} (${stats.total - stats.active})` },
          ]}
        />
      )}

      {/* Content */}
      {!activeSocietyId ? (
        <div className="card p-10 text-center">
          <p className="text-secondary text-sm">
            {t("masterSelectSocietyHint", "Select a society above to view and manage categories.")}
          </p>
        </div>
      ) : loading ? (
        <div className="card p-10 text-center text-secondary text-sm">
          {t("loading", "Loading...")}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card p-10 text-center text-secondary text-sm">
          {t("masterEmpty", "No categories found matching your filter.")}
        </div>
      ) : (
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>{t("name", "Name")}</th>
                {hasCode && <th>{t("masterCode", "Code")}</th>}
                {isPropertyType && <th>{t("masterLayoutMode", "Layout Mode")}</th>}
                {hasDescription && <th>{t("description", "Description")}</th>}
                <th>{t("masterUsage", "Usage")}</th>
                <th>{t("status", "Status")}</th>
                {(canEdit || canDelete) && <th style={{ textAlign: "right" }}>{t("actions", "Actions")}</th>}
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const active = isItemActive(item, type);
                const usage = Number(item.usage_count || 0);
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="master-category-name">{item.name}</div>
                      <div className="master-category-subtitle">
                        {usage > 0 ? `${usage} ${t("masterRecords", "record(s)")}` : t("masterAvailable", "Available")}
                      </div>
                    </td>
                    {hasCode && (
                      <td>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-black/5 dark:bg-white/10">
                          {item.code || "—"}
                        </span>
                      </td>
                    )}
                    {isPropertyType && (
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-400">
                            {item.layout_mode === "INDIVIDUAL_UNIT"
                              ? t("masterLayoutIndividual", "Individual Unit")
                              : t("masterLayoutMultiFloor", "Multi-Floor")}
                          </span>
                          {item.supports_floors && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400">
                              {t("masterFloors", "Floors")}
                            </span>
                          )}
                          {item.supports_bhk && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                              BHK
                            </span>
                          )}
                          {item.supports_area && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">
                              {t("masterArea", "Area")}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {hasDescription && (
                      <td className="text-secondary text-xs">{item.description || "—"}</td>
                    )}
                    <td>
                      <span className="text-xs font-semibold">
                        {usage} {t("masterRecords", "record(s)")}
                      </span>
                    </td>
                    <td>
                      <span className={`master-status-pill ${active ? "is-active" : "is-inactive"}`}>
                        <span className="master-status-dot" aria-hidden="true" />
                        {active ? t("active", "Active") : t("inactive", "Inactive")}
                      </span>
                    </td>
                    {(canEdit || canDelete) && (
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          {canEdit && (
                            <>
                              <GlobalButton
                                size="xs"
                                variant="secondary"
                                icon={active ? MdToggleOn : MdToggleOff}
                                onClick={() => handleToggleActive(item)}
                                className="master-icon-action"
                                aria-label={active ? t("masterDeactivate", "Deactivate") : t("masterActivate", "Activate")}
                                title={active ? t("masterDeactivate", "Deactivate") : t("masterActivate", "Activate")}
                              />
                              <GlobalButton
                                size="xs"
                                variant="info"
                                icon={MdEdit}
                                onClick={() => openEditModal(item)}
                                title={t("edit", "Edit")}
                              />
                            </>
                          )}
                          {canDelete && (
                            <GlobalButton
                              size="xs"
                              variant="danger"
                              icon={MdDelete}
                              onClick={() => setConfirmDelete(item)}
                              title={usage > 0 ? t("masterDeactivate", "Deactivate") : t("delete", "Delete")}
                            />
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <GlobalModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingItem ? t("masterEditCategory", "Edit Category") : t("masterAddCategory", "Add Category")}
        size="md"
        showFooter
        submitLabel={editingItem ? t("save", "Save") : t("create", "Create")}
        cancelLabel={t("cancel", "Cancel")}
        onSubmit={handleSubmit}
        submitLoading={saving}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-secondary mb-1.5">
              {t("name", "Name")} *
            </label>
            <input
              type="text"
              className="input w-full"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder={t("masterNamePh", "Enter category name")}
              maxLength={100}
              required
            />
          </div>

          {hasCode && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-secondary mb-1.5">
                {t("masterCode", "Code")}
              </label>
              <input
                type="text"
                className="input w-full font-mono"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder={t("masterCodePh", "Auto-generated from name if blank")}
                maxLength={50}
                disabled={Boolean(editingItem && Number(editingItem.usage_count || 0) > 0)}
              />
            </div>
          )}

          {isPropertyType && (
            <div className="space-y-3 p-3 rounded-xl border" style={{ borderColor: "var(--glass-border)" }}>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-secondary mb-1.5">
                  {t("masterLayoutMode", "Layout Mode")} *
                </label>
                <Select
                  value={form.layout_mode}
                  onChange={(e) => handleLayoutModeChange(e.target.value)}
                  disabled={Boolean(editingItem && Number(editingItem.usage_count || 0) > 0)}
                >
                  <option value="MULTI_FLOOR">
                    {t("masterLayoutMultiFloorDesc", "Multi-Floor (Towers / Apartments / Commercial)")}
                  </option>
                  <option value="INDIVIDUAL_UNIT">
                    {t("masterLayoutIndividualDesc", "Individual Unit (Row Houses / Villas / Bungalows)")}
                  </option>
                </Select>
              </div>

            </div>
          )}

          {hasDescription && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-secondary mb-1.5">
                {t("description", "Description")}
              </label>
              <textarea
                className="input w-full"
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder={t("masterDescPh", "Optional description")}
                maxLength={255}
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
            />
            <span>{t("active", "Active")}</span>
          </label>
        </form>
      </GlobalModal>

      {/* Delete / Deactivate Confirmation */}
      <GlobalConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleConfirmDelete}
        title={
          Number(confirmDelete?.usage_count || 0) > 0
            ? t("masterDeactivateTitle", "Deactivate Category")
            : t("masterDeleteTitle", "Delete Category")
        }
        message={
          Number(confirmDelete?.usage_count || 0) > 0
            ? t(
                "masterDeactivateWarn",
                `"${confirmDelete?.name}" is used by ${confirmDelete?.usage_count} record(s). It will be deactivated instead of deleted so historical data remains intact.`
              )
            : t("masterDeleteConfirm", `Are you sure you want to delete "${confirmDelete?.name}"?`)
        }
        confirmLabel={
          Number(confirmDelete?.usage_count || 0) > 0
            ? t("masterDeactivate", "Deactivate")
            : t("delete", "Delete")
        }
        variant={Number(confirmDelete?.usage_count || 0) > 0 ? "warning" : "danger"}
        loading={deleting}
      />
    </div>
  );
}
