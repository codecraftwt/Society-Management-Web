import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { MdAdd, MdArrowBack, MdCheck, MdClose, MdSearch, MdStorefront, MdCheckCircle, MdPauseCircle, MdPendingActions, MdEventRepeat, MdEdit, MdDeleteOutline, MdCategory, MdReceiptLong, MdDescription, MdUploadFile, MdHistory, MdPayments, MdVisibility, MdBlock, MdCloudUpload, MdOpenInNew, MdDownload } from "react-icons/md";
import GlobalTable from "../../components/common/GlobalTable";
import ExpandableSearch from "../../components/common/ExpandableSearch";
import GlobalModal from "../../components/common/GlobalModal";
import { downloadAuthorizedMedia, openAuthorizedMedia, useAuthorizedMediaUrl } from "../../components/common/AuthMedia";
import { BASE_URL } from "../../config/apiConfig";
import StatCard from "../../components/common/StatCard";
import { getVendorOverview, getVendors, getVendorCategories, createVendor, updateVendor, createVendorCategory, updateVendorCategory, deleteVendorCategory, getPendingVendorInvoices, getAllVendorInvoices, getVendor, getVendorDocuments, createVendorDocument, updateVendorDocument, archiveVendorDocument, getVendorAgreements, createVendorAgreement, getVendorInvoices, createVendorInvoice, submitVendorInvoice, getVendorPayments, getVendorRatings, approveVendorInvoice, rejectVendorInvoice, saveVendorRating, recordVendorPayment, uploadVendorInvoiceDocument, getVendorInvoiceHistory } from "../../services/vendorService";
import { getExpenseCategories, getFinancialAccounts } from "../../services/accountingService";
import "./VendorManagement.css";

const STATUS_BADGE = {
  ACTIVE: "vm-badge-green",
  INACTIVE: "vm-badge-slate",
  ARCHIVED: "vm-badge-slate",
  SUBMITTED: "vm-badge-amber",
  APPROVED: "vm-badge-blue",
  PARTIALLY_PAID: "vm-badge-amber",
  PAID: "vm-badge-green",
  WAITING_FOR_INVOICE: "vm-badge-amber",
  REJECTED: "vm-badge-red",
  DRAFT: "vm-badge-slate",
  POSTED: "vm-badge-green",
  REVERSED: "vm-badge-red",
  SUPERSEDED: "vm-badge-slate",
  EXPIRED: "vm-badge-red",
};

const badgeClass = (status) => `vm-badge ${STATUS_BADGE[status] || "vm-badge-slate"}`;
const fmtCurrency = (val) => `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const resolveVendorFileUrl = (storageKey, fallbackFolder = "vendor-documents") => {
  if (!storageKey) return "";
  const clean = String(storageKey).replace(/^\/+/, "");
  if (clean.startsWith("private/")) return `${BASE_URL}/api/files/${clean}`;
  return `${BASE_URL}/api/files/private/${fallbackFolder}/${clean}`;
};

function VendorFilePreview({ storageKey, fallbackFolder = "vendor-documents", title = "Document Preview" }) {
  const src = resolveVendorFileUrl(storageKey, fallbackFolder);
  const effectiveSrc = useAuthorizedMediaUrl(src);
  const isPdf = String(storageKey || "").toLowerCase().endsWith(".pdf");

  return (
    <div
      style={{
        height: "66vh",
        borderRadius: 14,
        border: "1px solid var(--border-color, #e2e8f0)",
        background: "var(--surface-secondary, #f8fafc)",
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {!effectiveSrc ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "var(--text-secondary, #64748b)", fontSize: 13 }}>
          <MdDescription size={28} style={{ opacity: 0.5 }} />
          <span>Loading document preview...</span>
        </div>
      ) : isPdf ? (
        <iframe
          src={`${effectiveSrc}#navpanes=0&view=FitH`}
          title={title}
          style={{ width: "100%", height: "100%", border: "none", display: "block" }}
        />
      ) : (
        <div style={{ width: "100%", height: "100%", padding: 16, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <img
            src={effectiveSrc}
            alt={title}
            style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10, objectFit: "contain", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)" }}
          />
        </div>
      )}
    </div>
  );
}

export default function VendorManagement() {
  const { id } = useParams();
  const location = useLocation();
  if (id) return <VendorDetails id={id} />;
  if (location.pathname.endsWith("/all")) return <VendorDirectory />;
  if (location.pathname.endsWith("/approvals")) return <VendorApprovals />;
  if (location.pathname.endsWith("/categories")) return <VendorCategories />;
  return <VendorOverview />;
}

/* ── 1. OVERVIEW DASHBOARD ── */
function VendorOverview() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState({});
  const [recentVendors, setRecentVendors] = useState([]);
  const [pendingInvoices, setPendingInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [ov, vRes, pRes] = await Promise.all([
        getVendorOverview(),
        getVendors({ page: 1, limit: 5 }),
        getPendingVendorInvoices(),
      ]);
      setOverview(ov || {});
      setRecentVendors(vRes?.items || vRes || []);
      setPendingInvoices(Array.isArray(pRes) ? pRes.slice(0, 5) : []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <h1 className="vm-title">Vendor Management</h1>
          <p className="vm-subtitle">Overview of society vendors, pending invoice approvals, and upcoming agreement renewals.</p>
        </div>
        <div className="vm-header-actions">
          <button type="button" className="vm-btn vm-btn-secondary" onClick={() => navigate("/admin/vendors/all")}>
            All Vendors
          </button>
          <button type="button" className="vm-btn vm-btn-primary" onClick={() => setShowAdd(true)}>
            <MdAdd size={18} /> Add Vendor
          </button>
        </div>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-kpi-grid">
        <StatCard variant="sheen" tone="brand" label="Total Vendors" value={loading ? "—" : overview.total_vendors ?? 0} icon={MdStorefront} description="Registered providers" />
        <StatCard variant="sheen" tone="success" label="Active Vendors" value={loading ? "—" : overview.active_vendors ?? 0} icon={MdCheckCircle} description="Currently available" />
        <StatCard variant="sheen" tone="neutral" label="Inactive Vendors" value={loading ? "—" : overview.inactive_vendors ?? 0} icon={MdPauseCircle} description="Needs attention" />
        <StatCard variant="sheen" tone="warning" label="Pending Approvals" value={loading ? "—" : overview.pending_invoice_approvals ?? 0} icon={MdPendingActions} description="Invoices to review" />
        <StatCard variant="sheen" tone="info" label="Expiring Agreements" value={loading ? "—" : overview.agreements_expiring_soon ?? 0} icon={MdEventRepeat} description="Next 30 days" />
      </div>

      <div className="vm-overview-grid">
        <div className="vm-card">
          <div className="vm-card-header">
            <h2 className="vm-card-title">Recently Added Vendors</h2>
            <Link to="/admin/vendors/all" className="vm-back-link">View All</Link>
          </div>
          {recentVendors.length === 0 ? (
            <div className="vm-empty">No vendors added yet.</div>
          ) : (
            <div className="vm-list">
              {recentVendors.map((v) => (
                <Link key={v.id} to={`/admin/vendors/${v.id}`} className="vm-list-item" style={{ textDecoration: "none" }}>
                  <div className="vm-list-main">
                    <span className="vm-list-name">{v.name}</span>
                    <span className="vm-list-sub">{v.vendor_type} · {v.mobile || "No mobile"}</span>
                  </div>
                  <span className={badgeClass(v.status)}>{v.status}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="vm-card">
          <div className="vm-card-header">
            <h2 className="vm-card-title">Pending Approvals</h2>
            <Link to="/admin/vendors/approvals" className="vm-back-link">View All</Link>
          </div>
          {pendingInvoices.length === 0 ? (
            <div className="vm-empty">No pending invoice approvals.</div>
          ) : (
            <div className="vm-list">
              {pendingInvoices.map((inv) => (
                <Link key={inv.id} to={`/admin/vendors/${inv.vendor_id}`} className="vm-list-item" style={{ textDecoration: "none" }}>
                  <div className="vm-list-main">
                    <span className="vm-list-name">{inv.invoice_number}</span>
                    <span className="vm-list-sub">{inv.vendor?.name || `Vendor #${inv.vendor_id}`} · {fmtCurrency(inv.total_amount)}</span>
                  </div>
                  <span className={badgeClass(inv.status)}>{inv.status}</span>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="vm-card">
          <div className="vm-card-header">
            <h2 className="vm-card-title">Upcoming Agreement Expirations</h2>
          </div>
          {(overview.expiring_agreements || []).length === 0 ? (
            <div className="vm-empty">No agreements expiring in the next 30 days.</div>
          ) : (
            <div className="vm-list">
              {overview.expiring_agreements.map((agr) => (
                <Link key={agr.id} to={`/admin/vendors/${agr.vendor_id}`} className="vm-list-item" style={{ textDecoration: "none" }}>
                  <div className="vm-list-main">
                    <span className="vm-list-name">{agr.title}</span>
                    <span className="vm-list-sub">Ends {agr.end_date}</span>
                  </div>
                  <span className={badgeClass(agr.status)}>{agr.status}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <VendorRegistrationModal isOpen={showAdd} onClose={() => setShowAdd(false)} onCreated={load} />
    </div>
  );
}

/* ── 2. ALL VENDORS DIRECTORY ── */
function VendorDirectory() {
  const navigate = useNavigate();
  const [vendors, setVendors] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);
  const [searchOpen, setSearchOpen] = useState(true);
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [vRes, cRes] = await Promise.all([
        getVendors({
          search: search || undefined,
          status: statusFilter || undefined,
          category_id: categoryFilter || undefined,
          page: 1,
          limit: 50,
        }),
        getVendorCategories(),
      ]);
      const vendorRows = vRes?.items || vRes || [];
      setVendors(vendorRows.map((vendor) => ({ ...vendor, categories: vendor.categories || (vendor.categoryMaps || []).map((map) => map.category).filter(Boolean) })));
      setCategories(Array.isArray(cRes) ? cRes : []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter]);

  useEffect(() => { load(); }, [load]);

  const activeCount = vendors.filter((v) => v.status === "ACTIVE").length;
  const inactiveOrArchivedCount = vendors.filter((v) => v.status !== "ACTIVE").length;
  const getInitials = (name) => String(name || "V").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  const hasVendorFilters = Boolean(search || categoryFilter || statusFilter !== "ACTIVE");
  const clearVendorFilters = () => { setSearch(""); setCategoryFilter(""); setStatusFilter(""); };

  const columns = [
    {
      key: "name",
      header: "Vendor",
      render: (v) => (
        <div className="vm-cell-entity">
          <div className="vm-avatar-badge">{getInitials(v.name)}</div>
          <div>
            <strong>{v.name}</strong>
            <div className="vm-list-sub">{v.business_type || v.email || "Registered provider"}</div>
          </div>
        </div>
      ),
    },
    { key: "vendor_type", header: "Type", render: (v) => <span className="vm-badge vm-badge-blue">{v.vendor_type}</span> },
    { key: "mobile", header: "Mobile", render: (v) => v.mobile || "—" },
    {
      key: "categories",
      header: "Service Categories",
      render: (v) =>
        (v.categories || []).length ? (
          <div className="vm-inline-pills">
            {v.categories.map((c) => (
              <span key={c.id} className="vm-cat-pill">{c.name}</span>
            ))}
          </div>
        ) : (
          "—"
        ),
    },
    { key: "status", header: "Status", render: (v) => <span className={badgeClass(v.status)}>{v.status}</span> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (v) => (
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
          <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => navigate(`/admin/vendors/${v.id}`)} title="View Details">
            <MdVisibility size={14} /> Details
          </button>
          <button
            type="button"
            className="vm-btn vm-btn-secondary vm-btn-sm"
            onClick={() => { setEditingVendor(v); setShowAdd(true); }}
            title="Edit Vendor"
          >
            <MdEdit size={14} />
          </button>
          {v.status !== "ARCHIVED" && (
            <button
              type="button"
              className="vm-btn vm-btn-danger vm-btn-sm"
              onClick={() => setArchiveTarget(v)}
              title="Archive Vendor"
            >
              <MdDeleteOutline size={14} />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <div className="vm-heading-line"><span className="vm-heading-icon"><MdStorefront size={20} /></span><h1 className="vm-title">All Vendors</h1></div>
          <p className="vm-subtitle">Search, filter, and manage registered service providers and suppliers.</p>
        </div>
        <button type="button" className="vm-btn vm-btn-primary" onClick={() => setShowAdd(true)}>
          <MdAdd size={18} /> Add Vendor
        </button>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-kpi-grid vm-kpi-grid-3">
        <StatCard variant="sheen" tone="brand" label="Showing Vendors" value={loading ? "—" : vendors.length} icon={MdStorefront} description="Matching current filters" />
        <StatCard variant="sheen" tone="success" label="Active" value={loading ? "—" : activeCount} icon={MdCheckCircle} description="Ready for invoices & POs" />
        <StatCard variant="sheen" tone="neutral" label="Inactive / Archived" value={loading ? "—" : inactiveOrArchivedCount} icon={MdPauseCircle} description="Restricted from new work" />
      </div>

      <div className="vm-card">
        <div className={`vm-toolbar vm-directory-toolbar ${searchOpen ? "search-expanded" : "search-collapsed"}`}>
          <ExpandableSearch value={search} onChange={setSearch} isOpen={searchOpen} onOpenChange={setSearchOpen} placeholder="Search vendor, contact person, mobile..." maxWidth={420} className="vm-directory-search" />
          <div className="vm-filter-panel"><select className="vm-select vm-filter-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="">All Categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select className="vm-select vm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="">All Statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="ARCHIVED">Archived</option></select></div>
        </div>

        <GlobalTable
          columns={columns}
          data={vendors}
          loading={loading}
          emptyMessage="No vendors found"
          emptySubtext={hasVendorFilters ? "No vendors match the current search and filter selections." : "Add your first vendor to start managing service providers."}
          emptyIcon={MdStorefront}
          emptyAction={<div className="vm-empty-actions">{hasVendorFilters && <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={clearVendorFilters}>Clear filters</button>}<button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => setShowAdd(true)}><MdAdd size={15} /> Add Vendor</button></div>}
          onRowClick={(v) => navigate(`/admin/vendors/${v.id}`)}
        />
      </div>

      <VendorRegistrationModal
        isOpen={showAdd}
        editingVendor={editingVendor}
        onClose={() => { setShowAdd(false); setEditingVendor(null); }}
        onCreated={load}
      />

      <GlobalModal isOpen={Boolean(archiveTarget)} onClose={() => { if (!archiving) setArchiveTarget(null); }} title="Archive vendor?" subtitle={archiveTarget ? archiveTarget.name : ""} icon={MdDeleteOutline} size="sm" footer={<div className="vm-modal-actions"><button type="button" className="vm-btn vm-btn-secondary" disabled={archiving} onClick={() => setArchiveTarget(null)}>Cancel</button><button type="button" className="vm-btn vm-btn-danger" disabled={archiving} onClick={async () => { setArchiving(true); try { await updateVendor(archiveTarget.id, { status: "ARCHIVED" }); setArchiveTarget(null); await load(); } catch (e) { setError(e.response?.data?.message || e.message); } finally { setArchiving(false); } }}>{archiving ? "Archiving…" : "Archive Vendor"}</button></div>}>
        <div className="vm-confirm-dialog"><div className="vm-confirm-icon"><MdDeleteOutline size={25} /></div><h3>This will archive the vendor</h3><p>The vendor will be removed from active vendor management. All related invoices, documents, agreements, payments, and history will remain linked to this vendor and may no longer be available for active operations.</p><strong>Do you want to continue?</strong></div>
      </GlobalModal>
    </div>
  );
}

/* ── 3-STEP VENDOR REGISTRATION / EDIT WIZARD ── */
function VendorRegistrationModal({ isOpen, editingVendor = null, onClose, onCreated }) {
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [panFile, setPanFile] = useState(null);
  const [form, setForm] = useState({
    vendor_type: "COMPANY",
    name: "",
    contact_person: "",
    mobile: "",
    alt_mobile: "",
    email: "",
    address: "",
    city: "",
    state: "",
    pin_code: "",
    business_type: "",
    category_ids: [],
    gst_number: "",
    description: "",
  });

  useEffect(() => {
    if (isOpen) {
      getVendorCategories().then((c) => setCategories(Array.isArray(c) ? c : [])).catch(() => { });
      setStep(1);
      setError("");
      setPanFile(null);
      setForm({
        vendor_type: editingVendor?.vendor_type || "COMPANY",
        name: editingVendor?.name || "",
        contact_person: editingVendor?.contact_person || "",
        mobile: editingVendor?.mobile || "",
        alt_mobile: editingVendor?.alt_mobile || "",
        email: editingVendor?.email || "",
        address: editingVendor?.address || "",
        city: editingVendor?.city || "",
        state: editingVendor?.state || "",
        pin_code: editingVendor?.pin_code || "",
        business_type: editingVendor?.business_type || "",
        category_ids: (editingVendor?.categories || []).map((c) => c.id),
        gst_number: editingVendor?.gst_number || "",
        description: editingVendor?.description || "",
      });
    }
  }, [isOpen, editingVendor]);

  const toggleCategory = (catId) => {
    setForm((prev) => ({
      ...prev,
      category_ids: prev.category_ids.includes(catId)
        ? prev.category_ids.filter((x) => x !== catId)
        : [...prev.category_ids, catId],
    }));
  };

  const handleSubmit = async () => {
    setSaving(true);
    setError("");
    try {
      const saved = editingVendor
        ? await updateVendor(editingVendor.id, form)
        : await createVendor(form);
      if (panFile && saved?.id) {
        const fd = new FormData();
        fd.append("document_name", "PAN Card");
        fd.append("document_type", "PAN_CARD");
        fd.append("file", panFile);
        await createVendorDocument(saved.id, fd);
      }
      onCreated?.();
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      title={editingVendor ? "Edit Vendor" : "Register New Vendor"}
      subtitle={`Step ${step} of 3 • ${step === 1 ? "Basic Information" : step === 2 ? "Business Information" : "Review & Save"}`}
      icon={MdStorefront}
      size="lg"
      footer={
        <div style={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 10 }}>
          <button type="button" className="vm-btn vm-btn-secondary" onClick={step === 1 ? onClose : () => setStep(step - 1)}>
            {step === 1 ? "Cancel" : "Back"}
          </button>
          {step < 3 ? (
            <button
              type="button"
              className="vm-btn vm-btn-primary"
              disabled={step === 1 && !form.name.trim()}
              onClick={() => setStep(step + 1)}
            >
              Continue
            </button>
          ) : (
            <button type="button" className="vm-btn vm-btn-primary" disabled={saving} onClick={handleSubmit}>
              {saving ? "Saving..." : "Save Vendor"}
            </button>
          )}
        </div>
      }
    >
      <div className="vm-stepper vm-stepper-pro">
        {["Basic Info", "Business Info", "Review & KYC"].map((label, idx) => {
          const num = idx + 1;
          const cls = step === num ? "active" : step > num ? "done" : "";
          return (
            <div key={label} className={`vm-step ${cls}`}>
              <span className="vm-step-num">{step > num ? <MdCheck size={14} /> : num}</span>
              <span className="vm-step-label">{label}</span>
            </div>
          );
        })}
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      {step === 1 && (
        <div className="vm-wizard-stack">
          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">Vendor Identity</div>
            <div className="vm-form-grid">
              <div className="vm-field">
                <label className="vm-label">Vendor Type</label>
                <select className="vm-select" value={form.vendor_type} onChange={(e) => setForm({ ...form, vendor_type: e.target.value })}>
                  <option value="COMPANY">Company</option>
                  <option value="INDIVIDUAL">Individual</option>
                </select>
              </div>
              <div className="vm-field">
                <label className="vm-label">Vendor Name *</label>
                <input className="vm-input" required placeholder="e.g. Vinay Electricals" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              {form.vendor_type === "COMPANY" && (
                <div className="vm-field vm-field-full">
                  <label className="vm-label">Contact Person</label>
                  <input className="vm-input" placeholder="Primary contact name" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
                </div>
              )}
            </div>
          </div>

          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">Contact &amp; Address</div>
            <div className="vm-form-grid">
              <div className="vm-field">
                <label className="vm-label">Mobile Number</label>
                <input className="vm-input" placeholder="10-digit mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">Alternate Mobile</label>
                <input className="vm-input" placeholder="Optional" value={form.alt_mobile} onChange={(e) => setForm({ ...form, alt_mobile: e.target.value })} />
              </div>
              <div className="vm-field vm-field-full">
                <label className="vm-label">Email Address</label>
                <input className="vm-input" type="email" placeholder="vendor@example.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <div className="vm-field vm-field-full">
                <label className="vm-label">Business Address</label>
                <input className="vm-input" placeholder="Street / Area" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">City</label>
                <input className="vm-input" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">State</label>
                <input className="vm-input" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">PIN Code</label>
                <input className="vm-input" value={form.pin_code} onChange={(e) => setForm({ ...form, pin_code: e.target.value })} />
              </div>
            </div>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="vm-wizard-stack">
          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">Business &amp; Tax Details</div>
            <div className="vm-form-grid">
              <div className="vm-field">
                <label className="vm-label">Business Type</label>
                <input className="vm-input" placeholder="e.g. Contractor, Supplier" value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">GST Number</label>
                <input className="vm-input" placeholder="Optional 15-char GSTIN" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value.toUpperCase() })} />
              </div>
              <div className="vm-field vm-field-full">
                <label className="vm-label">Description</label>
                <textarea className="vm-textarea" rows={3} placeholder="Brief description of services..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">Service Categories</div>
            <div className="vm-chip-grid">
              {categories.length === 0 ? (
                <span className="vm-list-sub">No categories created yet.</span>
              ) : (
                categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    className={`vm-chip ${form.category_ids.includes(cat.id) ? "selected" : ""}`}
                    onClick={() => toggleCategory(cat.id)}
                  >
                    {form.category_ids.includes(cat.id) && <MdCheck size={14} />} {cat.name}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="vm-wizard-stack">
          <div className="vm-review-hero">
            <div className="vm-review-avatar">{String(form.name || "V").slice(0, 2).toUpperCase()}</div>
            <div className="vm-review-hero-info">
              <div className="vm-review-name-row">
                <strong>{form.name || "Unnamed Vendor"}</strong>
                <span className="vm-badge vm-badge-blue">{form.vendor_type}</span>
              </div>
              <span className="vm-list-sub">
                {[form.business_type, [form.city, form.state].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "Ready for registration"}
              </span>
            </div>
          </div>

          <div className="vm-review-grid">
            <div className="vm-review-box">
              <span className="vm-list-sub">Mobile</span>
              <strong>{form.mobile || "—"}</strong>
            </div>
            <div className="vm-review-box">
              <span className="vm-list-sub">Email</span>
              <strong>{form.email || "—"}</strong>
            </div>
            <div className="vm-review-box">
              <span className="vm-list-sub">GST Number</span>
              <strong>{form.gst_number || "—"}</strong>
            </div>
            <div className="vm-review-box">
              <span className="vm-list-sub">Categories</span>
              <strong>
                {form.category_ids.length
                  ? categories.filter((c) => form.category_ids.includes(c.id)).map((c) => c.name).join(", ")
                  : "None selected"}
              </strong>
            </div>
          </div>

          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">PAN Card Document (Optional)</div>
            {panFile ? (
              <div className="vm-dropzone vm-dropzone-filled">
                <div className="vm-dropzone-icon vm-dropzone-icon-ok"><MdCheckCircle size={20} /></div>
                <div className="vm-dropzone-meta">
                  <strong>{panFile.name}</strong>
                  <span>{(panFile.size / 1024).toFixed(1)} KB · Ready to upload</span>
                </div>
                <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={() => setPanFile(null)} title="Remove file">
                  <MdClose size={15} /> Remove
                </button>
              </div>
            ) : (
              <label className="vm-dropzone">
                <input type="file" hidden accept="image/*,.pdf" onChange={(e) => setPanFile(e.target.files?.[0] || null)} />
                <div className="vm-dropzone-icon"><MdCloudUpload size={22} /></div>
                <div className="vm-dropzone-meta">
                  <strong>Click to upload PAN Card</strong>
                  <span>Supports JPG, PNG, or PDF · Max 5 MB</span>
                </div>
                <span className="vm-btn vm-btn-secondary vm-btn-sm">Browse</span>
              </label>
            )}
            <p className="vm-subtitle" style={{ marginTop: 10, fontSize: 12 }}>
              Additional documents (Trade License, Insurance) can be uploaded from Vendor Details → Documents.
            </p>
          </div>
        </div>
      )}
    </GlobalModal>
  );
}

/* ── 3. CENTRALIZED VENDOR DETAILS PAGE (6 TABS) ── */
function VendorDetails({ id }) {
  const [vendor, setVendor] = useState(null);
  const [tab, setTab] = useState("Overview");
  const [rows, setRows] = useState([]);
  const [ratingVal, setRatingVal] = useState(5);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [showDocModal, setShowDocModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [docSaving, setDocSaving] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docForm, setDocForm] = useState({ document_name: "", document_type: "OTHER", expiry_date: "", file: null });
  const [showAgrModal, setShowAgrModal] = useState(false);
  const [agrForm, setAgrForm] = useState({ title: "", start_date: "", end_date: "", amount: "", terms: "", file: null });
  const [showInvModal, setShowInvModal] = useState(false);
  const [invForm, setInvForm] = useState({ invoice_number: "", invoice_date: "", due_date: "", total_amount: "", expense_category_id: "", description: "" });
  const [financialAccounts, setFinancialAccounts] = useState([]);
  const [paymentInvoice, setPaymentInvoice] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: "", payment_date: "", payment_mode: "CASH", financial_account_id: "", reference_no: "", file: null, allow_invoice_later: false });
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [uploadTarget, setUploadTarget] = useState(null);
  const [uploadFile, setUploadFile] = useState(null);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const today = new Date().toISOString().slice(0, 10);

  const openInvoiceModal = async () => {
    let nextNumber = 100;
    try {
      const existing = await getVendorInvoices(id);
      const numbers = (Array.isArray(existing) ? existing : []).map((invoice) => {
        const match = String(invoice.invoice_number || "").match(/^INV-(\d+)$/i);
        return match ? Number(match[1]) : 0;
      });
      nextNumber = Math.max(99, ...numbers) + 1;
    } catch {
      // The API also generates the next number when none is supplied.
    }
    setInvForm({ invoice_number: `INV-${nextNumber}`, invoice_date: today, due_date: today, total_amount: "", expense_category_id: "", description: "" });
    setShowInvModal(true);
  };

  useEffect(() => {
    getExpenseCategories().then((res) => setExpenseCategories(Array.isArray(res) ? res : res?.data || res?.items || [])).catch(() => { });
    getFinancialAccounts({ status: "ACTIVE" }).then((res) => {
      const accounts = Array.isArray(res) ? res : res?.items || res?.data || [];
      // Cash is represented by the single explicit option below. Exclude all
      // persisted CASH rows and remove duplicate account records from the API
      // response so the selector cannot show Cash in Hand repeatedly.
      const uniqueBankAccounts = Array.from(
        new Map(accounts
          .filter((account) => String(account.account_type || "").toUpperCase() !== "CASH")
          .map((account) => [account.id, account])).values()
      );
      setFinancialAccounts(uniqueBankAccounts);
    }).catch(() => { });
  }, []);

  const loadVendor = useCallback(() => {
    getVendor(id).then(setVendor).catch((e) => setError(e.response?.data?.message || e.message));
  }, [id]);

  const loadTab = useCallback(() => {
    const loaders = {
      Documents: getVendorDocuments,
      Agreements: getVendorAgreements,
      Invoices: getVendorInvoices,
      Payments: getVendorPayments,
      Ratings: getVendorRatings,
    };
    if (!loaders[tab]) return;
    loaders[tab](id)
      .then((res) => setRows(Array.isArray(res) ? res : res?.items || []))
      .catch((e) => setError(e.response?.data?.message || e.message));
  }, [id, tab]);

  useEffect(() => { loadVendor(); }, [loadVendor]);
  useEffect(() => { loadTab(); }, [loadTab]);

  const openPayment = (invoice) => {
    setPaymentInvoice(invoice);
    setPaymentForm({ amount: invoice.outstanding_amount, payment_date: today, payment_mode: invoice.payment_mode || "CASH", financial_account_id: invoice.financial_account_id || "", reference_no: "", file: null, allow_invoice_later: false });
  };
  const openHistory = async (invoice) => {
    setHistoryInvoice(invoice);
    try { setHistoryRows(await getVendorInvoiceHistory(invoice.id)); } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const submitPayment = async () => {
    if (!paymentInvoice || (!paymentForm.file && !paymentForm.allow_invoice_later)) return;
    if (!paymentForm.financial_account_id && paymentForm.payment_mode !== "CASH") return;
    try {
      if (paymentForm.file) await uploadVendorInvoiceDocument(paymentInvoice.id, paymentForm.file);
      await recordVendorPayment({ vendor_id: id, vendor_invoice_id: paymentInvoice.id, expense_category_id: paymentInvoice.expense_category_id, amount: Number(paymentForm.amount), payment_date: paymentForm.payment_date, payment_mode: paymentForm.payment_mode, financial_account_id: paymentForm.financial_account_id || undefined, reference_no: paymentForm.reference_no || undefined, allow_invoice_later: paymentForm.allow_invoice_later, idempotency_key: `vendor-invoice-${paymentInvoice.id}-${Date.now()}` });
      setPaymentInvoice(null);
      loadTab();
    } catch (e) { setError(e.response?.data?.message || e.message); }
  };
  const submitMissingInvoice = async () => {
    if (!uploadTarget || !uploadFile) return;
    try { await uploadVendorInvoiceDocument(uploadTarget.id, uploadFile); setUploadTarget(null); setUploadFile(null); loadTab(); } catch (e) { setError(e.response?.data?.message || e.message); }
  };

  const handleSaveRating = async (e) => {
    e.preventDefault();
    await saveVendorRating(id, { rating: Number(ratingVal), feedback });
    setFeedback("");
    loadTab();
  };

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <Link to="/admin/vendors/all" className="vm-back-link">
            <MdArrowBack size={16} /> Back to All Vendors
          </Link>
          <h1 className="vm-title">{vendor?.name || "Vendor Details"}</h1>
          <p className="vm-subtitle">
            {vendor?.vendor_type || "—"} · {vendor?.mobile || "No mobile"} · {vendor?.email || "No email"}
          </p>
        </div>
        {vendor?.status && <span className={badgeClass(vendor.status)}>{vendor.status}</span>}
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-tabs">
        {["Overview", "Documents", "Agreements", "Invoices", "Payments", "Ratings"].map((name) => (
          <button key={name} type="button" className={`vm-tab ${tab === name ? "active" : ""}`} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="vm-overview-grid">
          <div className="vm-card">
            <div className="vm-card-header"><h2 className="vm-card-title">Vendor Information</h2></div>
            <div className="vm-list">
              <div className="vm-list-item"><span className="vm-list-sub">Type</span><strong>{vendor?.vendor_type || "—"}</strong></div>
              <div className="vm-list-item"><span className="vm-list-sub">Contact Person</span><strong>{vendor?.contact_person || "—"}</strong></div>
              <div className="vm-list-item"><span className="vm-list-sub">GST Number</span><strong>{vendor?.gst_number || "—"}</strong></div>
              <div className="vm-list-item"><span className="vm-list-sub">Address</span><strong>{[vendor?.address, vendor?.city, vendor?.state, vendor?.pin_code].filter(Boolean).join(", ") || "—"}</strong></div>
            </div>
          </div>
          <div className="vm-card">
            <div className="vm-card-header"><h2 className="vm-card-title">Financial Summary</h2></div>
            <div className="vm-list">
              <div className="vm-list-item"><span className="vm-list-sub">Total Invoiced</span><strong>{fmtCurrency(vendor?.total_invoiced)}</strong></div>
              <div className="vm-list-item"><span className="vm-list-sub">Total Paid</span><strong>{fmtCurrency(vendor?.total_paid)}</strong></div>
              <div className="vm-list-item"><span className="vm-list-sub">Outstanding</span><strong>{fmtCurrency(vendor?.outstanding_amount)}</strong></div>
            </div>
          </div>
        </div>
      )}

      {tab === "Invoices" && (
        <div className="vm-card">
          <div className="vm-card-header">
            <h2 className="vm-card-title">Invoices</h2>
            <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={openInvoiceModal}>
              <MdAdd size={16} /> Add Invoice
            </button>
          </div>
          <GlobalTable
            columns={[
              { key: "invoice_number", header: "Invoice #" },
              { key: "invoice_date", header: "Date" },
              { key: "total_amount", header: "Total", render: (r) => fmtCurrency(r.total_amount) },
              { key: "paid_amount", header: "Paid", render: (r) => fmtCurrency(r.paid_amount) },
              { key: "outstanding_amount", header: "Outstanding", render: (r) => fmtCurrency(r.outstanding_amount) },
              { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
              {
                key: "actions",
                header: "Actions",
                render: (r) => (
                  <div style={{ display: "flex", gap: 6 }}>
                    {r.status === "DRAFT" && (
                      <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={async () => { await submitVendorInvoice(r.id); loadTab(); }}>
                        Submit
                      </button>
                    )}
                    {r.status === "SUBMITTED" && <span className="vm-badge vm-badge-amber">Pending Approval</span>}
                    {(r.status === "APPROVED" || r.status === "PARTIALLY_PAID") && (
                      <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => openPayment(r)}>Mark as Paid</button>
                    )}
                    {r.status === "WAITING_FOR_INVOICE" && (
                      <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => setUploadTarget(r)}>Upload Invoice</button>
                    )}
                    {r.status !== "DRAFT" && <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => openHistory(r)}>History</button>}
                    {r.storage_key && (
                      <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => setPreviewDoc({ ...r, _storageFolder: "vendor-invoices" })}>
                        <MdVisibility size={14} /> View Receipt
                      </button>
                    )}
                  </div>
                ),
              },
            ]}
            data={rows}
            emptyMessage="No invoices recorded for this vendor."
          />
        </div>
      )}

      {tab === "Payments" && (
        <div className="vm-card">
          <GlobalTable
            columns={[
              { key: "payment_date", header: "Date" },
              { key: "purpose", header: "Purpose", render: (r) => <span className="vm-badge vm-badge-blue">{r.purpose}</span> },
              { key: "payment_mode", header: "Mode" },
              { key: "amount", header: "Amount", render: (r) => fmtCurrency(r.amount) },
              { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
            ]}
            data={rows}
            emptyMessage="No payments recorded for this vendor."
          />
        </div>
      )}

      {(tab === "Documents" || tab === "Agreements") && (
        <div className="vm-card">
          <div className="vm-card-header">
            <h2 className="vm-card-title">{tab}</h2>
            <button
              type="button"
              className="vm-btn vm-btn-primary vm-btn-sm"
              onClick={() => {
                if (tab === "Documents") {
                  setEditingDoc(null);
                  setDocForm({ document_name: "", document_type: "OTHER", expiry_date: "", file: null });
                  setShowDocModal(true);
                } else {
                  setShowAgrModal(true);
                }
              }}
            >
              <MdAdd size={16} /> Add {tab === "Documents" ? "Document" : "Agreement"}
            </button>
          </div>
          {rows.length === 0 ? (
            <div className="vm-empty">No {tab.toLowerCase()} found.</div>
          ) : (
            <div className="vm-list">
              {rows.map((item) => (
                <div key={item.id} className="vm-list-item">
                  <div className="vm-list-main">
                    <span className="vm-list-name">{item.document_name || item.title}</span>
                    <span className="vm-list-sub">
                      {item.document_type || `${item.start_date || ""} → ${item.end_date || ""}`}
                      {item.version ? ` · v${item.version}` : ""}
                      {item.expiry_date ? ` · Expires ${item.expiry_date}` : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span className={badgeClass(item.status)}>{item.status || "ACTIVE"}</span>
                    {item.storage_key && (
                      <button
                        type="button"
                        className="vm-btn vm-btn-secondary vm-btn-sm"
                        onClick={() => setPreviewDoc({ ...item, _storageFolder: tab === "Agreements" ? "vendor-agreements" : "vendor-documents" })}
                        title="View File"
                      >
                        <MdVisibility size={14} /> View
                      </button>
                    )}
                    {tab === "Documents" && item.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        className="vm-btn vm-btn-secondary vm-btn-sm"
                        onClick={() => {
                          setEditingDoc(item);
                          setDocForm({
                            document_name: item.document_name || "",
                            document_type: item.document_type || "OTHER",
                            expiry_date: item.expiry_date || "",
                            file: null,
                          });
                          setShowDocModal(true);
                        }}
                        title="Edit Document"
                      >
                        <MdEdit size={14} /> Edit
                      </button>
                    )}
                    {tab === "Documents" && item.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        className="vm-btn vm-btn-danger vm-btn-sm"
                        onClick={async () => { await archiveVendorDocument(id, item.id); loadTab(); }}
                        title="Archive Document"
                      >
                        <MdDeleteOutline size={14} /> Archive
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "Ratings" && (
        <div className="vm-overview-grid">
          <div className="vm-card">
            <div className="vm-card-header"><h2 className="vm-card-title">Submit Rating</h2></div>
            <form onSubmit={handleSaveRating} className="vm-list">
              <div className="vm-field">
                <label className="vm-label">Rating (1–5)</label>
                <select className="vm-select" value={ratingVal} onChange={(e) => setRatingVal(e.target.value)}>
                  {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} Stars</option>)}
                </select>
              </div>
              <div className="vm-field">
                <label className="vm-label">Feedback</label>
                <textarea className="vm-textarea" rows={3} value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Share service feedback..." />
              </div>
              <button type="submit" className="vm-btn vm-btn-primary">Save Rating</button>
            </form>
          </div>
          <div className="vm-card" style={{ gridColumn: "span 2" }}>
            <div className="vm-card-header"><h2 className="vm-card-title">Committee Ratings</h2></div>
            {rows.length === 0 ? (
              <div className="vm-empty">No ratings submitted yet.</div>
            ) : (
              <div className="vm-list">
                {rows.map((r) => (
                  <div key={r.id} className="vm-list-item">
                    <div className="vm-list-main">
                      <span className="vm-list-name">{r.rating} / 5 Stars</span>
                      <span className="vm-list-sub">{r.feedback || "No comment"}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <GlobalModal isOpen={Boolean(paymentInvoice)} onClose={() => setPaymentInvoice(null)} title="Mark Vendor Invoice as Paid" subtitle={paymentInvoice ? `${vendor?.name || ""} · ${paymentInvoice.invoice_number}` : ""} icon={MdPayments} size="md"
        footer={<div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><button type="button" className="vm-btn vm-btn-secondary" onClick={() => setPaymentInvoice(null)}>Cancel</button><button type="button" className="vm-btn vm-btn-primary" disabled={!paymentForm.file && !paymentForm.allow_invoice_later} onClick={submitPayment}>Record Payment</button></div>}
      >
        {paymentInvoice && <div className="vm-form-grid">
          <div className="vm-field vm-field-full"><strong>{vendor?.name}</strong><span className="vm-list-sub">Invoice {paymentInvoice.invoice_number} · Outstanding {fmtCurrency(paymentInvoice.outstanding_amount)}</span></div>
          <div className="vm-field"><label className="vm-label">Amount *</label><input type="number" max={paymentInvoice.outstanding_amount} className="vm-input" value={paymentInvoice.outstanding_amount} readOnly disabled aria-readonly="true" /></div>
          <div className="vm-field"><label className="vm-label">Payment Date *</label><input type="date" className="vm-input" value={paymentForm.payment_date} onChange={(e) => setPaymentForm({ ...paymentForm, payment_date: e.target.value })} /></div>
          <div className="vm-field"><label className="vm-label">Payment Mode *</label><select className="vm-select" value={paymentForm.payment_mode} onChange={(e) => setPaymentForm({ ...paymentForm, payment_mode: e.target.value })}><option value="CASH">Cash in Hand</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="UPI">UPI</option><option value="CHEQUE">Cheque</option><option value="OTHER">Other</option></select></div>
          <div className="vm-field"><label className="vm-label">Account</label><select className="vm-select" value={paymentForm.financial_account_id} onChange={(e) => setPaymentForm({ ...paymentForm, financial_account_id: e.target.value })}><option value="">Cash in Hand</option>{financialAccounts.map((a) => <option key={a.id} value={a.id}>{a.account_name} ({a.account_type})</option>)}</select></div>
          <div className="vm-field vm-field-full"><label className="vm-label">Transaction Reference</label><input className="vm-input" value={paymentForm.reference_no} onChange={(e) => setPaymentForm({ ...paymentForm, reference_no: e.target.value })} /></div>
          <div className="vm-field vm-field-full"><label className="vm-label">Vendor Invoice Document *</label><input type="file" className="vm-input" accept="image/*,.pdf" onChange={(e) => setPaymentForm({ ...paymentForm, file: e.target.files?.[0] || null })} /><label className="vm-checkbox"><input type="checkbox" checked={paymentForm.allow_invoice_later} onChange={(e) => setPaymentForm({ ...paymentForm, allow_invoice_later: e.target.checked })} /> I will upload the invoice later</label></div>
        </div>}
      </GlobalModal>

      <GlobalModal isOpen={Boolean(uploadTarget)} onClose={() => setUploadTarget(null)} title="Upload Missing Invoice" subtitle={uploadTarget ? uploadTarget.invoice_number : ""} icon={MdUploadFile} size="sm" footer={<div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><button type="button" className="vm-btn vm-btn-secondary" onClick={() => setUploadTarget(null)}>Cancel</button><button type="button" className="vm-btn vm-btn-primary" disabled={!uploadFile} onClick={submitMissingInvoice}>Upload Invoice</button></div>}>
        <div className="vm-field"><label className="vm-label">Invoice PDF or image *</label><input type="file" className="vm-input" accept="image/*,.pdf" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} /></div>
      </GlobalModal>

      <GlobalModal isOpen={Boolean(historyInvoice)} onClose={() => setHistoryInvoice(null)} title="Invoice History" subtitle={historyInvoice ? historyInvoice.invoice_number : ""} icon={MdHistory} size="md">
        <div className="vm-list">{historyRows.length ? historyRows.map((h) => <div className="vm-list-item" key={h.id}><div className="vm-list-main"><strong>{h.event_type}</strong><span className="vm-list-sub">{h.reason || h.to_status || ""} · {h.created_at ? new Date(h.created_at).toLocaleString() : ""}</span></div></div>) : <div className="vm-empty">No invoice history found.</div>}</div>
      </GlobalModal>

      <GlobalModal
        isOpen={showDocModal}
        onClose={() => { if (!docSaving) { setShowDocModal(false); setEditingDoc(null); } }}
        title={editingDoc ? "Edit Vendor Document" : "Upload Vendor Document"}
        subtitle={editingDoc ? `Update details or replace file for ${editingDoc.document_name}` : "Attach KYC, license, or compliance certificate"}
        icon={MdDescription}
        size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" disabled={docSaving} onClick={() => { setShowDocModal(false); setEditingDoc(null); }}>Cancel</button>
            <button
              type="button"
              className="vm-btn vm-btn-primary"
              disabled={docSaving || !docForm.document_name.trim() || (!editingDoc && !docForm.file)}
              onClick={async () => {
                setDocSaving(true);
                setError("");
                try {
                  const fd = new FormData();
                  fd.append("document_name", docForm.document_name.trim());
                  fd.append("document_type", docForm.document_type);
                  if (docForm.expiry_date) fd.append("expiry_date", docForm.expiry_date);
                  if (docForm.file) fd.append("file", docForm.file);
                  if (editingDoc) {
                    await updateVendorDocument(id, editingDoc.id, fd);
                  } else {
                    await createVendorDocument(id, fd);
                  }
                  setShowDocModal(false);
                  setEditingDoc(null);
                  setDocForm({ document_name: "", document_type: "OTHER", expiry_date: "", file: null });
                  loadTab();
                } catch (e) {
                  setError(e.response?.data?.message || e.message);
                } finally {
                  setDocSaving(false);
                }
              }}
            >
              {docSaving ? "Saving..." : editingDoc ? "Save Changes" : "Upload Document"}
            </button>
          </div>
        }
      >
        <div className="vm-wizard-stack">
          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">Document Details</div>
            <div className="vm-form-grid">
              <div className="vm-field vm-field-full">
                <label className="vm-label">Document Name *</label>
                <input className="vm-input" placeholder="e.g. PAN Card, Trade License" value={docForm.document_name} onChange={(e) => setDocForm({ ...docForm, document_name: e.target.value })} />
              </div>
              <div className="vm-field">
                <label className="vm-label">Document Type</label>
                <select className="vm-select" value={docForm.document_type} onChange={(e) => setDocForm({ ...docForm, document_type: e.target.value })}>
                  <option value="PAN_CARD">PAN Card</option>
                  <option value="BUSINESS_REGISTRATION">Business Registration</option>
                  <option value="TRADE_LICENSE">Trade License</option>
                  <option value="INSURANCE">Insurance Certificate</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="vm-field">
                <label className="vm-label">Expiry Date (Optional)</label>
                <input type="date" className="vm-input" value={docForm.expiry_date} onChange={(e) => setDocForm({ ...docForm, expiry_date: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="vm-wizard-section">
            <div className="vm-wizard-section-title">{editingDoc ? "Replace File (Optional)" : "Document File *"}</div>
            {docForm.file ? (
              <div className="vm-dropzone vm-dropzone-filled">
                <div className="vm-dropzone-icon vm-dropzone-icon-ok"><MdCheckCircle size={20} /></div>
                <div className="vm-dropzone-meta">
                  <strong>{docForm.file.name}</strong>
                  <span>{(docForm.file.size / 1024).toFixed(1)} KB · Ready to upload</span>
                </div>
                <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={() => setDocForm({ ...docForm, file: null })}>
                  <MdClose size={15} /> Remove
                </button>
              </div>
            ) : (
              <label className="vm-dropzone">
                <input type="file" hidden accept="image/*,.pdf" onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] || null })} />
                <div className="vm-dropzone-icon"><MdCloudUpload size={22} /></div>
                <div className="vm-dropzone-meta">
                  <strong>{editingDoc ? "Click to replace existing file" : "Click to upload Image or PDF"}</strong>
                  <span>Supports JPG, PNG, or PDF · Max 5 MB</span>
                </div>
                <span className="vm-btn vm-btn-secondary vm-btn-sm">Browse</span>
              </label>
            )}
          </div>
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.document_name || previewDoc?.title || "Vendor Document"}
        subtitle={previewDoc ? `${previewDoc.document_type || "Document"}${previewDoc.version ? ` · v${previewDoc.version}` : ""}` : ""}
        icon={MdDescription}
        size="xl"
        bodyStyle={{ padding: "16px 20px" }}
        disableUnsavedWarning
        footer={
          previewDoc?.storage_key ? (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10 }}>
              <button
                type="button"
                className="vm-btn vm-btn-secondary"
                onClick={() => openAuthorizedMedia(resolveVendorFileUrl(previewDoc.storage_key, previewDoc._storageFolder || "vendor-documents"))}
              >
                <MdOpenInNew size={15} /> Open in New Tab
              </button>
              <button
                type="button"
                className="vm-btn vm-btn-primary"
                onClick={() => downloadAuthorizedMedia(resolveVendorFileUrl(previewDoc.storage_key, previewDoc._storageFolder || "vendor-documents"), `${previewDoc.document_name || previewDoc.title || "document"}`)}
              >
                <MdDownload size={15} /> Download
              </button>
            </div>
          ) : null
        }
      >
        {previewDoc?.storage_key && (
          <VendorFilePreview
            storageKey={previewDoc.storage_key}
            fallbackFolder={previewDoc._storageFolder || "vendor-documents"}
            title={previewDoc.document_name || "Document Preview"}
          />
        )}
      </GlobalModal>

      <GlobalModal isOpen={showAgrModal} onClose={() => setShowAgrModal(false)} title="Add Vendor Agreement" subtitle="Record contract dates, value, and terms" icon={MdEventRepeat} size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={() => setShowAgrModal(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-primary" onClick={async () => {
              await createVendorAgreement(id, agrForm);
              setShowAgrModal(false);
              setAgrForm({ title: "", start_date: "", end_date: "", amount: "", terms: "", file: null });
              loadTab();
            }}>Save Agreement</button>
          </div>
        }
      >
        <div className="vm-form-grid">
          <div className="vm-field vm-field-full">
            <label className="vm-label">Agreement Title *</label>
            <input className="vm-input" placeholder="e.g. Annual Maintenance Contract" value={agrForm.title} onChange={(e) => setAgrForm({ ...agrForm, title: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">Start Date *</label>
            <input type="date" className="vm-input" value={agrForm.start_date} onChange={(e) => setAgrForm({ ...agrForm, start_date: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">End Date *</label>
            <input type="date" className="vm-input" value={agrForm.end_date} onChange={(e) => setAgrForm({ ...agrForm, end_date: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Contract Amount (₹)</label>
            <input type="number" className="vm-input" value={agrForm.amount} onChange={(e) => setAgrForm({ ...agrForm, amount: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Terms</label>
            <textarea className="vm-textarea" rows={3} value={agrForm.terms} onChange={(e) => setAgrForm({ ...agrForm, terms: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Agreement File (Optional)</label>
            <input className="vm-input" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setAgrForm({ ...agrForm, file: e.target.files?.[0] || null })} />
            <span className="vm-list-sub">Upload a PDF or image of the signed agreement.</span>
          </div>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={showInvModal} onClose={() => setShowInvModal(false)} title="Add Vendor Invoice" subtitle="Create a draft or submit directly for approval" icon={MdReceiptLong} size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={() => setShowInvModal(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={async () => {
              const created = await createVendorInvoice(id, { ...invForm, total_amount: Number(invForm.total_amount), expense_category_id: Number(invForm.expense_category_id), description: invForm.description || "" });
              if (created?.id) await submitVendorInvoice(created.id);
              setShowInvModal(false);
              setInvForm({ invoice_number: "", invoice_date: "", due_date: "", total_amount: "", expense_category_id: "", description: "" });
              loadTab();
            }}>Save &amp; Submit</button>
            <button type="button" className="vm-btn vm-btn-primary" onClick={async () => {
              await createVendorInvoice(id, { ...invForm, total_amount: Number(invForm.total_amount), expense_category_id: Number(invForm.expense_category_id), description: invForm.description || "" });
              setShowInvModal(false);
              setInvForm({ invoice_number: "", invoice_date: "", due_date: "", total_amount: "", expense_category_id: "", description: "" });
              loadTab();
            }}>Save</button>
          </div>
        }
      >
        <div className="vm-form-grid">
          <div className="vm-field">
            <label className="vm-label">Invoice Number *</label>
            <input className="vm-input" placeholder="INV-100" value={invForm.invoice_number} onChange={(e) => setInvForm({ ...invForm, invoice_number: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">Total Amount (₹) *</label>
            <input type="number" className="vm-input" placeholder="0.00" value={invForm.total_amount} onChange={(e) => setInvForm({ ...invForm, total_amount: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">Invoice Date *</label>
            <input type="date" className="vm-input" value={invForm.invoice_date} onChange={(e) => setInvForm({ ...invForm, invoice_date: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">Due Date *</label>
            <input type="date" className="vm-input" value={invForm.due_date} onChange={(e) => setInvForm({ ...invForm, due_date: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <div className="flex items-center justify-between gap-3">
              <label className="vm-label">Expense Category *</label>
              <Link to="/admin/master/expense-categories" className="vm-back-link" style={{ marginBottom: 0, fontSize: 12 }}>Manage categories</Link>
            </div>
            <select className="vm-select" value={invForm.expense_category_id} onChange={(e) => setInvForm({ ...invForm, expense_category_id: e.target.value })}>
              <option value="">Select Expense Category</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Description <span className="text-secondary font-normal">(optional)</span></label>
            <textarea className="vm-textarea" rows={2} placeholder="Invoice description / work details" value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} />
          </div>
          <div className="vm-field"><label className="vm-label">Payment Mode *</label><select className="vm-select" value={invForm.payment_mode || "CASH"} onChange={(e) => setInvForm({ ...invForm, payment_mode: e.target.value })}><option value="CASH">Cash in Hand</option><option value="BANK_TRANSFER">Bank Transfer</option><option value="UPI">UPI</option><option value="CHEQUE">Cheque</option><option value="OTHER">Other</option></select></div>
          <div className="vm-field"><label className="vm-label">Payment Account</label><select className="vm-select" value={invForm.financial_account_id || ""} onChange={(e) => setInvForm({ ...invForm, financial_account_id: e.target.value })}><option value="">Cash in Hand</option>{financialAccounts.map((a) => <option key={a.id} value={a.id}>{a.account_name} ({a.account_type})</option>)}</select>{!financialAccounts.length && <Link to="/admin/accounting/accounts" className="vm-back-link" style={{ marginBottom: 0, fontSize: 12 }}>Add Bank Account</Link>}</div>
        </div>
      </GlobalModal>
    </div>
  );
}

/* ── 4. PENDING INVOICE APPROVALS ── */
function VendorApprovals() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [detailsTarget, setDetailsTarget] = useState(null);
  const [detailsVendor, setDetailsVendor] = useState(null);
  const [detailsHistory, setDetailsHistory] = useState([]);
  const [detailsPayments, setDetailsPayments] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [previewInvoiceDoc, setPreviewInvoiceDoc] = useState(null);
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [invoiceStatus, setInvoiceStatus] = useState("ALL");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let invoices = await getAllVendorInvoices();
      // Keep the page compatible with API instances that have not yet exposed
      // the aggregate invoice route: load the same society-scoped vendor
      // invoice endpoints used by the vendor detail page as a fallback.
      if (!Array.isArray(invoices) || invoices.length === 0) {
        const vendors = await getVendors({ status: "ACTIVE" });
        const vendorRows = Array.isArray(vendors) ? vendors : vendors?.items || vendors?.data || [];
        const grouped = await Promise.all(vendorRows.map((vendor) => getVendorInvoices(vendor.id)));
        invoices = grouped.flatMap((items) => Array.isArray(items) ? items : []);
      }
      const uniqueInvoices = Array.from(new Map(invoices.map((invoice) => [invoice.id, invoice])).values());
      setRows(uniqueInvoices);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filteredRows = rows.filter((invoice) => {
    const query = invoiceSearch.trim().toLowerCase();
    const matchesSearch = !query || [invoice.invoice_number, invoice.vendor?.name, invoice.description, invoice.status]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
    return matchesSearch && (invoiceStatus === "ALL" || invoice.status === invoiceStatus);
  });

  const handleApprove = async (id) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      await approveVendorInvoice(id);
      setDetailsTarget(null);
      load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally { setActionLoading(false); }
  };

  const openDetails = async (invoice) => {
    setDetailsTarget(invoice);
    setDetailsVendor(null);
    setDetailsHistory([]);
    setDetailsPayments([]);
    setDetailsLoading(true);
    try {
      const [vendorDetails, history, payments] = await Promise.all([getVendor(invoice.vendor_id), getVendorInvoiceHistory(invoice.id), getVendorPayments(invoice.vendor_id)]);
      setDetailsVendor(vendorDetails);
      setDetailsHistory(Array.isArray(history) ? history : []);
      setDetailsPayments((Array.isArray(payments) ? payments : []).filter((payment) => Number(payment.vendor_invoice_id) === Number(invoice.id)));
    }
    catch (e) { setError(e.response?.data?.message || e.message); }
    finally { setDetailsLoading(false); }
  };

  const openRejectModal = (invoice) => {
    setRejectTarget(invoice);
    setRejectReason("");
  };

  const handleReject = async () => {
    const reason = rejectReason.trim();
    if (!reason || !rejectTarget) return;
    setRejecting(true);
    try {
      await rejectVendorInvoice(rejectTarget.id, reason);
      setRejectTarget(null);
      setRejectReason("");
      load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setRejecting(false);
    }
  };

  const pendingCount = rows.filter((r) => r.status === "SUBMITTED").length;
  const approvedCount = rows.filter((r) => ["APPROVED", "PARTIALLY_PAID"].includes(r.status)).length;
  const paidCount = rows.filter((r) => r.status === "PAID").length;
  const rejectedCount = rows.filter((r) => r.status === "REJECTED").length;

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <h1 className="vm-title">Vendor Invoices &amp; Approvals</h1>
          <p className="vm-subtitle">Review submitted invoices, inspect documents, and track vendor payments in one place.</p>
        </div>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-kpi-grid vm-kpi-grid-4">
        <StatCard variant="sheen" tone="warning" label="Pending Approval" value={loading ? "—" : pendingCount} icon={MdPendingActions} description="Awaiting admin review" />
        <StatCard variant="sheen" tone="info" label="Approved / Partial" value={loading ? "—" : approvedCount} icon={MdReceiptLong} description="Ready for payout" />
        <StatCard variant="sheen" tone="success" label="Paid Invoices" value={loading ? "—" : paidCount} icon={MdCheckCircle} description="Settled in full" />
        <StatCard variant="sheen" tone="danger" label="Rejected" value={loading ? "—" : rejectedCount} icon={MdClose} description="Returned to accountant" />
      </div>

      <div className="vm-card">
        <div className="vm-invoice-toolbar">
          <div className="vm-search-wrap"><MdSearch size={18} /><input className="vm-input" value={invoiceSearch} onChange={(e) => setInvoiceSearch(e.target.value)} placeholder="Search invoice number, vendor, description..." aria-label="Search vendor invoices" /></div>
          <div className="vm-filter-pills">
            {[
              ["ALL", "All"],
              ["SUBMITTED", "Pending"],
              ["APPROVED", "Approved"],
              ["PARTIALLY_PAID", "Partial"],
              ["PAID", "Paid"],
              ["REJECTED", "Rejected"],
            ].map(([val, lbl]) => (
              <button key={val} type="button" className={`vm-chip ${invoiceStatus === val ? "selected" : ""}`} onClick={() => setInvoiceStatus(val)}>
                {lbl}
              </button>
            ))}
          </div>
        </div>
        <GlobalTable
          columns={[
            {
              key: "invoice_number",
              header: "Invoice #",
              render: (r) => (
                <div>
                  <strong>{r.invoice_number}</strong>
                  {r.description && <div className="vm-list-sub" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.description}</div>}
                </div>
              ),
            },
            { key: "vendor", header: "Vendor", render: (r) => r.vendor?.name || `Vendor #${r.vendor_id}` },
            { key: "total_amount", header: "Amount", render: (r) => <strong>{fmtCurrency(r.total_amount)}</strong> },
            { key: "due_date", header: "Due Date", render: (r) => r.due_date || "—" },
            { key: "outstanding_amount", header: "Outstanding", render: (r) => fmtCurrency(r.outstanding_amount) },
            { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              render: (r) => (
                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                  <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => openDetails(r)}>
                    <MdVisibility size={14} /> View
                  </button>
                  {r.status === "SUBMITTED" && <button type="button" className="vm-btn vm-btn-success vm-btn-sm" onClick={() => handleApprove(r.id)}>
                    <MdCheck size={15} /> Approve
                  </button>}
                  {r.status === "SUBMITTED" && <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={() => openRejectModal(r)}>
                    <MdClose size={15} /> Reject
                  </button>}
                </div>
              ),
            },
          ]}
          data={filteredRows}
          loading={loading}
          emptyMessage={rows.length ? "No invoices match the selected filters." : "No vendor invoices found for this society."}
        />
      </div>

      <GlobalModal
        isOpen={Boolean(detailsTarget)}
        onClose={() => { if (!actionLoading) setDetailsTarget(null); }}
        title="Invoice Details"
        subtitle={detailsTarget ? `${detailsTarget.invoice_number} · ${detailsTarget.vendor?.name || detailsVendor?.name || `Vendor #${detailsTarget.vendor_id}`}` : ""}
        icon={MdReceiptLong}
        size="xl"
        bodyStyle={{ padding: "18px 22px" }}
        disableUnsavedWarning
        footer={detailsTarget?.status === "SUBMITTED" ? <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}><button type="button" className="vm-btn vm-btn-danger" disabled={actionLoading} onClick={() => { setDetailsTarget(null); openRejectModal(detailsTarget); }}><MdClose size={15} /> Reject Invoice</button><button type="button" className="vm-btn vm-btn-success" disabled={actionLoading} onClick={() => handleApprove(detailsTarget.id)}><MdCheck size={15} /> Approve Invoice</button></div> : null}
      >
        {detailsTarget && (() => {
          const vendorName = detailsVendor?.name || detailsTarget.vendor?.name || `Vendor #${detailsTarget.vendor_id}`;
          const submittedByLabel = detailsTarget.submittedBy?.name || detailsTarget.submittedBy?.email || detailsHistory.find((h) => h.event_type === "SUBMITTED" || h.to_status === "SUBMITTED")?.actor?.name || detailsHistory.find((h) => h.event_type === "SUBMITTED" || h.to_status === "SUBMITTED")?.actor?.email || (detailsTarget.submitted_by ? `User #${detailsTarget.submitted_by}` : "—");
          return (
            <div className="vm-detail-stack">
              {detailsLoading ? <div className="vm-empty">Loading vendor details…</div> : <>
                <div className="vm-inv-hero">
                  <div className="vm-inv-hero-vendor">
                    <div className="vm-inv-avatar">{String(vendorName).charAt(0).toUpperCase()}</div>
                    <div style={{ minWidth: 0 }}>
                      <div className="vm-inv-vendor-name">{vendorName}</div>
                      <div className="vm-inv-contact-row">
                        {detailsVendor?.contact_person && <span className="vm-inv-chip">{detailsVendor.contact_person}</span>}
                        {detailsVendor?.mobile && <span className="vm-inv-chip">{detailsVendor.mobile}</span>}
                        {detailsVendor?.email && <span className="vm-inv-chip">{detailsVendor.email}</span>}
                        {!detailsVendor?.contact_person && !detailsVendor?.mobile && !detailsVendor?.email && <span className="vm-list-sub">No contact details</span>}
                      </div>
                    </div>
                  </div>
                  <div className="vm-inv-hero-amount">
                    <span className={badgeClass(detailsTarget.status)}>{detailsTarget.status}</span>
                    <div className="vm-inv-total">{fmtCurrency(detailsTarget.total_amount)}</div>
                    {Number(detailsTarget.outstanding_amount || 0) > 0 && (
                      <span className="vm-list-sub" style={{ fontSize: 12 }}>
                        Outstanding: {fmtCurrency(detailsTarget.outstanding_amount)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="vm-inv-grid">
                  <div className="vm-inv-col">
                    <div className="vm-inv-card">
                      <div className="vm-detail-section-title">Invoice Information</div>
                      <div className="vm-inv-meta-grid">
                        <div className="vm-inv-meta-tile"><span>Invoice Number</span><strong>{detailsTarget.invoice_number}</strong></div>
                        <div className="vm-inv-meta-tile"><span>Submitted By</span><strong>{submittedByLabel}</strong></div>
                        <div className="vm-inv-meta-tile"><span>Invoice Date</span><strong>{detailsTarget.invoice_date || "—"}</strong></div>
                        <div className="vm-inv-meta-tile"><span>Due Date</span><strong>{detailsTarget.due_date || "—"}</strong></div>
                        <div className="vm-inv-meta-tile" style={{ gridColumn: "1 / -1" }}><span>Submitted On</span><strong>{detailsTarget.submitted_at ? new Date(detailsTarget.submitted_at).toLocaleString() : "—"}</strong></div>
                      </div>
                      <div className="vm-inv-desc">
                        <strong style={{ display: "block", fontSize: 11.5, marginBottom: 3, color: "var(--text-secondary, #64748b)" }}>Description</strong>
                        {detailsTarget.description || "No description provided"}
                      </div>
                    </div>

                    <div className="vm-inv-card">
                      <div className="vm-detail-section-title">Payment &amp; Document</div>
                      {detailsPayments.length ? (
                        <div className="vm-payment-detail-list">
                          {detailsPayments.map((payment) => (
                            <div className="vm-payment-detail" key={payment.id}>
                              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                                <strong style={{ fontSize: 15 }}>{fmtCurrency(payment.amount)}</strong>
                                <span className="vm-badge vm-badge-green">{payment.payment_mode || "PAID"}</span>
                              </div>
                              <span style={{ fontSize: 13 }}>{payment.financialAccount?.account_name || "Cash in Hand"}{payment.financialAccount?.bank_name ? ` · ${payment.financialAccount.bank_name}` : ""}</span>
                              <span className="vm-list-sub">Paid on {payment.payment_date || "—"}{payment.reference_no ? ` · Ref: ${payment.reference_no}` : ""}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="vm-inv-desc" style={{ marginTop: 0 }}>
                          No payment recorded yet · Selected account: {detailsTarget.financial_account_id ? `Account #${detailsTarget.financial_account_id}` : "Cash in Hand"}
                        </div>
                      )}
                      <div className="vm-inv-doc-actions">
                        {detailsTarget.storage_key ? (
                          <>
                            <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => setPreviewInvoiceDoc(detailsTarget)}>
                              <MdVisibility size={15} /> Preview Document
                            </button>
                            <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => downloadAuthorizedMedia(resolveVendorFileUrl(detailsTarget.storage_key, "vendor-invoices"), `${detailsTarget.invoice_number}.pdf`)}>
                              <MdDownload size={15} /> Download PDF
                            </button>
                          </>
                        ) : (
                          <span className="vm-list-sub">Invoice document not uploaded yet.</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="vm-inv-card">
                    <div className="vm-detail-section-title">Workflow History</div>
                    {detailsHistory.length ? (
                      <div className="vm-timeline">
                        {detailsHistory.map((event) => (
                          <div className="vm-timeline-item" key={event.id}>
                            <strong style={{ fontSize: 13 }}>{event.event_type || event.to_status}</strong>
                            <span className="vm-list-sub">
                              {event.created_at ? new Date(event.created_at).toLocaleString() : "—"} · {event.actor?.name || event.actor?.email || (event.actor_id ? `User #${event.actor_id}` : "System")}
                              {event.reason ? ` · ${event.reason}` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="vm-list-sub">No history available.</span>
                    )}
                  </div>
                </div>
              </>}
            </div>
          );
        })()}
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(rejectTarget)}
        onClose={() => { if (!rejecting) { setRejectTarget(null); setRejectReason(""); } }}
        title="Reject Vendor Invoice"
        subtitle={rejectTarget ? `${rejectTarget.invoice_number} · ${rejectTarget.vendor?.name || `Vendor #${rejectTarget.vendor_id}`}` : ""}
        icon={MdClose}
        size="sm"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" disabled={rejecting} onClick={() => { setRejectTarget(null); setRejectReason(""); }}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-danger" disabled={rejecting || !rejectReason.trim()} onClick={handleReject}>{rejecting ? "Rejecting..." : "Reject Invoice"}</button>
          </div>
        }
      >
        <div className="vm-field">
          <label className="vm-label" htmlFor="vendor-invoice-rejection-reason">Rejection reason *</label>
          <textarea id="vendor-invoice-rejection-reason" className="vm-textarea" rows={4} autoFocus placeholder="Explain why this invoice is being rejected..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
        </div>
      </GlobalModal>

      <GlobalModal
        isOpen={Boolean(previewInvoiceDoc)}
        onClose={() => setPreviewInvoiceDoc(null)}
        title={previewInvoiceDoc?.invoice_number ? `Invoice ${previewInvoiceDoc.invoice_number}` : "Invoice Document"}
        subtitle={previewInvoiceDoc?.vendor?.name || (previewInvoiceDoc?.vendor_id ? `Vendor #${previewInvoiceDoc.vendor_id}` : "Vendor Invoice Document")}
        icon={MdReceiptLong}
        size="xl"
        bodyStyle={{ padding: "16px 20px" }}
        disableUnsavedWarning
        footer={
          previewInvoiceDoc?.storage_key ? (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 12, flexWrap: "wrap" }}>
              <span className="vm-list-sub" style={{ fontSize: 12 }}>
                {String(previewInvoiceDoc.storage_key).toLowerCase().endsWith(".pdf") ? "PDF Document" : "Image Document"} · {previewInvoiceDoc.invoice_number || "Invoice"}
              </span>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  className="vm-btn vm-btn-secondary"
                  onClick={() => openAuthorizedMedia(resolveVendorFileUrl(previewInvoiceDoc.storage_key, "vendor-invoices"))}
                >
                  <MdOpenInNew size={15} /> Open in New Tab
                </button>
                <button
                  type="button"
                  className="vm-btn vm-btn-primary"
                  onClick={() => downloadAuthorizedMedia(resolveVendorFileUrl(previewInvoiceDoc.storage_key, "vendor-invoices"), `${previewInvoiceDoc.invoice_number || "invoice"}.pdf`)}
                >
                  <MdDownload size={15} /> Download PDF
                </button>
              </div>
            </div>
          ) : null
        }
      >
        {previewInvoiceDoc?.storage_key && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
                padding: "10px 14px",
                borderRadius: 12,
                background: "var(--surface-secondary, #f8fafc)",
                border: "1px solid var(--border-color, #e2e8f0)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span className={badgeClass(previewInvoiceDoc.status)}>{previewInvoiceDoc.status}</span>
                <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary, #0f172a)" }}>
                  {fmtCurrency(previewInvoiceDoc.total_amount)}
                </span>
              </div>
              <span className="vm-list-sub" style={{ fontSize: 12 }}>
                Invoice Date: {previewInvoiceDoc.invoice_date || "—"}
              </span>
            </div>
            <VendorFilePreview
              storageKey={previewInvoiceDoc.storage_key}
              fallbackFolder="vendor-invoices"
              title={previewInvoiceDoc.invoice_number || "Invoice Document Preview"}
            />
          </div>
        )}
      </GlobalModal>
    </div>
  );
}

/* ── 5. VENDOR CATEGORIES ── */
function VendorCategories() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catForm, setCatForm] = useState({ name: "", description: "", status: "ACTIVE" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await getVendorCategories();
      setRows(Array.isArray(r) ? r : []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openModal = (cat = null) => {
    setEditingCat(cat);
    setCatForm({
      name: cat?.name || "",
      description: cat?.description || "",
      status: cat?.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!catForm.name.trim()) return;
    setSaving(true);
    setError("");
    try {
      if (editingCat) {
        await updateVendorCategory(editingCat.id, {
          name: catForm.name.trim(),
          description: catForm.description.trim() || null,
          status: catForm.status,
        });
      } else {
        await createVendorCategory({
          name: catForm.name.trim(),
          description: catForm.description.trim() || null,
        });
      }
      setModalOpen(false);
      setEditingCat(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (cat) => {
    try {
      await deleteVendorCategory(cat.id);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    return !q || r.name?.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q);
  });
  const activeCount = rows.filter((r) => r.status === "ACTIVE").length;

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <h1 className="vm-title">Vendor Categories</h1>
          <p className="vm-subtitle">Manage service categories assigned to society vendors.</p>
        </div>
        <button type="button" className="vm-btn vm-btn-primary" onClick={() => openModal(null)}>
          <MdAdd size={18} /> Add Category
        </button>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-kpi-grid vm-kpi-grid-3">
        <StatCard variant="sheen" tone="brand" label="Total Categories" value={loading ? "—" : rows.length} icon={MdCategory} description="Configured vendor trades" />
        <StatCard variant="sheen" tone="success" label="Active Categories" value={loading ? "—" : activeCount} icon={MdCheckCircle} description="Available in registration" />
        <StatCard variant="sheen" tone="neutral" label="Inactive Categories" value={loading ? "—" : rows.length - activeCount} icon={MdPauseCircle} description="Hidden from new vendors" />
      </div>

      <div className="vm-card">
        <div className="vm-invoice-toolbar">
          <div className="vm-search-wrap">
            <MdSearch size={18} />
            <input className="vm-input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search categories (e.g. Plumbing, Security, Electrical)..." />
          </div>
        </div>

        <GlobalTable
          columns={[
            {
              key: "name",
              header: "Category",
              render: (r) => (
                <div className="vm-cell-entity">
                  <div className="vm-avatar-badge vm-avatar-cat"><MdCategory size={16} /></div>
                  <div>
                    <strong>{r.name}</strong>
                    <div className="vm-list-sub">{r.description || "No description"}</div>
                  </div>
                </div>
              ),
            },
            { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              render: (r) => (
                <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                  <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => openModal(r)} title="Edit Category">
                    <MdEdit size={14} /> Edit
                  </button>
                  {r.status === "ACTIVE" && (
                    <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={() => handleDeactivate(r)} title="Deactivate Category">
                      <MdBlock size={14} />
                    </button>
                  )}
                </div>
              ),
            },
          ]}
          data={filtered}
          loading={loading}
          emptyMessage="No vendor categories created yet."
        />
      </div>

      <GlobalModal
        isOpen={modalOpen}
        onClose={() => { if (!saving) setModalOpen(false); }}
        title={editingCat ? "Edit Vendor Category" : "Add Vendor Category"}
        subtitle={editingCat ? `Update ${editingCat.name}` : "Create a service category for society vendors"}
        icon={MdCategory}
        size="sm"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" disabled={saving} onClick={() => setModalOpen(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-primary" disabled={saving || !catForm.name.trim()} onClick={handleSave}>
              {saving ? "Saving..." : editingCat ? "Save Changes" : "Create Category"}
            </button>
          </div>
        }
      >
        <div className="vm-form-grid">
          <div className="vm-field vm-field-full">
            <label className="vm-label">Category Name *</label>
            <input className="vm-input" autoFocus placeholder="e.g. Plumbing, Security, Housekeeping" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Description (Optional)</label>
            <textarea className="vm-textarea" rows={3} placeholder="Brief description of services covered..." value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
          </div>
          {editingCat && (
            <div className="vm-field vm-field-full">
              <label className="vm-label">Status</label>
              <select className="vm-select" value={catForm.status} onChange={(e) => setCatForm({ ...catForm, status: e.target.value })}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          )}
        </div>
      </GlobalModal>
    </div>
  );
}
