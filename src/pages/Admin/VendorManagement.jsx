import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { MdAdd, MdArrowBack, MdCheck, MdClose, MdSearch, MdStorefront, MdCheckCircle, MdPauseCircle, MdPendingActions, MdEventRepeat, MdEdit, MdDeleteOutline } from "react-icons/md";
import GlobalTable from "../../components/common/GlobalTable";
import GlobalModal from "../../components/common/GlobalModal";
import StatCard from "../../components/common/StatCard";
import { getVendorOverview, getVendors, getVendorCategories, createVendor, updateVendor, createVendorCategory, getPendingVendorInvoices, getVendor, getVendorDocuments, createVendorDocument, archiveVendorDocument, getVendorAgreements, createVendorAgreement, getVendorInvoices, createVendorInvoice, submitVendorInvoice, getVendorPayments, getVendorRatings, approveVendorInvoice, rejectVendorInvoice, generateSettlementStatement, saveVendorRating } from "../../services/vendorService";
import { getExpenseCategories } from "../../services/accountingService";
import "./VendorManagement.css";

const STATUS_BADGE = {
  ACTIVE: "vm-badge-green",
  INACTIVE: "vm-badge-slate",
  ARCHIVED: "vm-badge-slate",
  SUBMITTED: "vm-badge-amber",
  APPROVED: "vm-badge-blue",
  PARTIALLY_PAID: "vm-badge-amber",
  PAID: "vm-badge-green",
  REJECTED: "vm-badge-red",
  DRAFT: "vm-badge-slate",
  POSTED: "vm-badge-green",
  REVERSED: "vm-badge-red",
  SUPERSEDED: "vm-badge-slate",
  EXPIRED: "vm-badge-red",
};

const badgeClass = (status) => `vm-badge ${STATUS_BADGE[status] || "vm-badge-slate"}`;
const fmtCurrency = (val) => `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
        <StatCard title="Total Vendors" value={loading ? "—" : overview.total_vendors ?? 0} icon={MdStorefront} color="blue" />
        <StatCard title="Active Vendors" value={loading ? "—" : overview.active_vendors ?? 0} icon={MdCheckCircle} color="green" />
        <StatCard title="Inactive Vendors" value={loading ? "—" : overview.inactive_vendors ?? 0} icon={MdPauseCircle} color="slate" />
        <StatCard title="Pending Approvals" value={loading ? "—" : overview.pending_invoice_approvals ?? 0} icon={MdPendingActions} color="amber" />
        <StatCard title="Expiring Agreements" value={loading ? "—" : overview.agreements_expiring_soon ?? 0} icon={MdEventRepeat} color="purple" />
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
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [editingVendor, setEditingVendor] = useState(null);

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
      setVendors(vRes?.items || vRes || []);
      setCategories(Array.isArray(cRes) ? cRes : []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter]);

  useEffect(() => { load(); }, [load]);

  const columns = [
    { key: "name", header: "Vendor Name", render: (v) => <strong>{v.name}</strong> },
    { key: "vendor_type", header: "Type", render: (v) => <span className="vm-badge vm-badge-blue">{v.vendor_type}</span> },
    { key: "contact_person", header: "Contact Person", render: (v) => v.contact_person || "—" },
    { key: "mobile", header: "Mobile", render: (v) => v.mobile || "—" },
    {
      key: "categories",
      header: "Service Categories",
      render: (v) => (v.categories || []).map((c) => c.name).join(", ") || "—",
    },
    { key: "status", header: "Status", render: (v) => <span className={badgeClass(v.status)}>{v.status}</span> },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (v) => (
        <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }} onClick={(e) => e.stopPropagation()}>
          <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => navigate(`/admin/vendors/${v.id}`)}>
            Details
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
              onClick={async () => {
                if (!window.confirm(`Archive vendor "${v.name}"?`)) return;
                await updateVendor(v.id, { status: "ARCHIVED" });
                load();
              }}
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
          <h1 className="vm-title">All Vendors</h1>
          <p className="vm-subtitle">Search, filter, and manage registered service providers and suppliers.</p>
        </div>
        <button type="button" className="vm-btn vm-btn-primary" onClick={() => setShowAdd(true)}>
          <MdAdd size={18} /> Add Vendor
        </button>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-card">
        <div className="vm-toolbar">
          <div className="vm-search-box">
            <MdSearch className="vm-search-icon" size={18} />
            <input
              className="vm-input"
              placeholder="Search by vendor name, mobile, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="vm-select vm-filter-select" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <select className="vm-select vm-filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </div>

        <GlobalTable
          columns={columns}
          data={vendors}
          loading={loading}
          emptyMessage="No vendors found matching your filters."
          onRowClick={(v) => navigate(`/admin/vendors/${v.id}`)}
        />
      </div>

      <VendorRegistrationModal
        isOpen={showAdd}
        editingVendor={editingVendor}
        onClose={() => { setShowAdd(false); setEditingVendor(null); }}
        onCreated={load}
      />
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
    pan_number: "",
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
        pan_number: editingVendor?.pan_number || "",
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
      <div className="vm-stepper">
        {["Basic Info", "Business Info", "Review"].map((label, idx) => {
          const num = idx + 1;
          const cls = step === num ? "active" : step > num ? "done" : "";
          return (
            <div key={label} className={`vm-step ${cls}`}>
              <span className="vm-step-num">{step > num ? "✓" : num}</span>
              <span>{label}</span>
            </div>
          );
        })}
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      {step === 1 && (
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
            <div className="vm-field">
              <label className="vm-label">Contact Person</label>
              <input className="vm-input" placeholder="Primary contact name" value={form.contact_person} onChange={(e) => setForm({ ...form, contact_person: e.target.value })} />
            </div>
          )}
          <div className="vm-field">
            <label className="vm-label">Mobile Number</label>
            <input className="vm-input" placeholder="10-digit mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">Alternate Mobile</label>
            <input className="vm-input" placeholder="Optional" value={form.alt_mobile} onChange={(e) => setForm({ ...form, alt_mobile: e.target.value })} />
          </div>
          <div className="vm-field">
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
      )}

      {step === 2 && (
        <div className="vm-form-grid">
          <div className="vm-field">
            <label className="vm-label">Business Type</label>
            <input className="vm-input" placeholder="e.g. Contractor, Supplier" value={form.business_type} onChange={(e) => setForm({ ...form, business_type: e.target.value })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">PAN Number</label>
            <input className="vm-input" placeholder="ABCDE1234F" value={form.pan_number} onChange={(e) => setForm({ ...form, pan_number: e.target.value.toUpperCase() })} />
          </div>
          <div className="vm-field">
            <label className="vm-label">GST Number</label>
            <input className="vm-input" placeholder="Optional 15-char GSTIN" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value.toUpperCase() })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Service Categories</label>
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
                    {cat.name}
                  </button>
                ))
              )}
            </div>
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Description</label>
            <textarea className="vm-textarea" rows={3} placeholder="Brief description of services..." value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="vm-list">
          <div className="vm-list-item">
            <span className="vm-list-sub">Vendor</span>
            <strong className="vm-list-name">{form.name} ({form.vendor_type})</strong>
          </div>
          <div className="vm-list-item">
            <span className="vm-list-sub">Contact</span>
            <span className="vm-list-name">{form.mobile || "—"} · {form.email || "—"}</span>
          </div>
          <div className="vm-list-item">
            <span className="vm-list-sub">PAN / GST</span>
            <span className="vm-list-name">{form.pan_number || "—"} / {form.gst_number || "—"}</span>
          </div>
          <div className="vm-field" style={{ marginTop: 8 }}>
            <label className="vm-label">Upload PAN Card Image / PDF (Optional)</label>
            <input type="file" className="vm-input" accept="image/*,.pdf" onChange={(e) => setPanFile(e.target.files?.[0] || null)} />
          </div>
          <p className="vm-subtitle" style={{ marginTop: 4 }}>
            Additional documents (Trade License, Insurance) can be uploaded from the Vendor Details → Documents tab.
          </p>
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
  const [docForm, setDocForm] = useState({ document_name: "", document_type: "OTHER", expiry_date: "", file: null });
  const [showAgrModal, setShowAgrModal] = useState(false);
  const [agrForm, setAgrForm] = useState({ title: "", start_date: "", end_date: "", amount: "", terms: "" });
  const [showInvModal, setShowInvModal] = useState(false);
  const [invForm, setInvForm] = useState({ invoice_number: "", invoice_date: "", due_date: "", total_amount: "", expense_category_id: "", description: "" });
  const [expenseCategories, setExpenseCategories] = useState([]);

  useEffect(() => {
    getExpenseCategories().then((res) => setExpenseCategories(Array.isArray(res) ? res : res?.data || res?.items || [])).catch(() => { });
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

  const handleApprove = async (invoiceId) => {
    await approveVendorInvoice(invoiceId);
    loadTab();
  };

  const handleSettlement = async (invoiceId) => {
    await generateSettlementStatement(invoiceId);
    loadTab();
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
              <div className="vm-list-item"><span className="vm-list-sub">PAN / GST</span><strong>{vendor?.pan_number || "—"} / {vendor?.gst_number || "—"}</strong></div>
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
            <button type="button" className="vm-btn vm-btn-primary vm-btn-sm" onClick={() => setShowInvModal(true)}>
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
                    {r.status === "SUBMITTED" && (
                      <button type="button" className="vm-btn vm-btn-success vm-btn-sm" onClick={() => handleApprove(r.id)}>
                        Approve
                      </button>
                    )}
                    {r.status === "PAID" && (
                      <button type="button" className="vm-btn vm-btn-secondary vm-btn-sm" onClick={() => handleSettlement(r.id)}>
                        Settlement PDF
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
              onClick={() => (tab === "Documents" ? setShowDocModal(true) : setShowAgrModal(true))}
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
                      {item.expiry_date ? ` · Expires ${item.expiry_date}` : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className={badgeClass(item.status)}>{item.status || "ACTIVE"}</span>
                    {tab === "Documents" && item.status !== "ARCHIVED" && (
                      <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={async () => { await archiveVendorDocument(id, item.id); loadTab(); }}>
                        Archive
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

      <GlobalModal isOpen={showDocModal} onClose={() => setShowDocModal(false)} title="Upload Vendor Document" size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={() => setShowDocModal(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-primary" onClick={async () => {
              const fd = new FormData();
              fd.append("document_name", docForm.document_name);
              fd.append("document_type", docForm.document_type);
              if (docForm.expiry_date) fd.append("expiry_date", docForm.expiry_date);
              if (docForm.file) fd.append("file", docForm.file);
              await createVendorDocument(id, fd);
              setShowDocModal(false);
              setDocForm({ document_name: "", document_type: "OTHER", expiry_date: "", file: null });
              loadTab();
            }}>Upload</button>
          </div>
        }
      >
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
          <div className="vm-field vm-field-full">
            <label className="vm-label">File (Image or PDF) *</label>
            <input type="file" className="vm-input" accept="image/*,.pdf" onChange={(e) => setDocForm({ ...docForm, file: e.target.files?.[0] || null })} />
          </div>
        </div>
      </GlobalModal>

      <GlobalModal isOpen={showAgrModal} onClose={() => setShowAgrModal(false)} title="Add Vendor Agreement" size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={() => setShowAgrModal(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-primary" onClick={async () => {
              await createVendorAgreement(id, agrForm);
              setShowAgrModal(false);
              setAgrForm({ title: "", start_date: "", end_date: "", amount: "", terms: "" });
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
        </div>
      </GlobalModal>

      <GlobalModal isOpen={showInvModal} onClose={() => setShowInvModal(false)} title="Add Vendor Invoice" size="md"
        footer={
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" className="vm-btn vm-btn-secondary" onClick={() => setShowInvModal(false)}>Cancel</button>
            <button type="button" className="vm-btn vm-btn-primary" onClick={async () => {
              await createVendorInvoice(id, { ...invForm, total_amount: Number(invForm.total_amount), expense_category_id: Number(invForm.expense_category_id) });
              setShowInvModal(false);
              setInvForm({ invoice_number: "", invoice_date: "", due_date: "", total_amount: "", expense_category_id: "", description: "" });
              loadTab();
            }}>Save Invoice</button>
          </div>
        }
      >
        <div className="vm-form-grid">
          <div className="vm-field">
            <label className="vm-label">Invoice Number *</label>
            <input className="vm-input" placeholder="INV-2026-001" value={invForm.invoice_number} onChange={(e) => setInvForm({ ...invForm, invoice_number: e.target.value })} />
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
            <label className="vm-label">Due Date</label>
            <input type="date" className="vm-input" value={invForm.due_date} onChange={(e) => setInvForm({ ...invForm, due_date: e.target.value })} />
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Expense Category *</label>
            <select className="vm-select" value={invForm.expense_category_id} onChange={(e) => setInvForm({ ...invForm, expense_category_id: e.target.value })}>
              <option value="">Select Expense Category</option>
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="vm-field vm-field-full">
            <label className="vm-label">Description *</label>
            <textarea className="vm-textarea" rows={2} placeholder="Invoice description / work details" value={invForm.description} onChange={(e) => setInvForm({ ...invForm, description: e.target.value })} />
          </div>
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

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPendingVendorInvoices();
      setRows(Array.isArray(res) ? res : []);
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (id) => {
    try {
      await approveVendorInvoice(id);
      load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  };

  const handleReject = async (id) => {
    const reason = window.prompt("Enter rejection reason:");
    if (!reason) return;
    try {
      await rejectVendorInvoice(id, reason);
      load();
    } catch (e) {
      setError(e.response?.data?.message || e.message);
    }
  };

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <h1 className="vm-title">Pending Invoice Approvals</h1>
          <p className="vm-subtitle">Review and approve or reject submitted vendor invoices.</p>
        </div>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-card">
        <GlobalTable
          columns={[
            { key: "invoice_number", header: "Invoice #" },
            { key: "vendor", header: "Vendor", render: (r) => r.vendor?.name || `Vendor #${r.vendor_id}` },
            { key: "total_amount", header: "Amount", render: (r) => fmtCurrency(r.total_amount) },
            { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
            {
              key: "actions",
              header: "Actions",
              align: "right",
              render: (r) => (
                <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
                  <button type="button" className="vm-btn vm-btn-success vm-btn-sm" onClick={() => handleApprove(r.id)}>
                    <MdCheck size={15} /> Approve
                  </button>
                  <button type="button" className="vm-btn vm-btn-danger vm-btn-sm" onClick={() => handleReject(r.id)}>
                    <MdClose size={15} /> Reject
                  </button>
                </div>
              ),
            },
          ]}
          data={rows}
          loading={loading}
          emptyMessage="No pending vendor invoices."
        />
      </div>
    </div>
  );
}

/* ── 5. VENDOR CATEGORIES ── */
function VendorCategories() {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => {
    getVendorCategories().then((r) => setRows(Array.isArray(r) ? r : [])).catch((e) => setError(e.response?.data?.message || e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await createVendorCategory({ name });
      setName("");
      load();
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    }
  };

  return (
    <div className="vm-page">
      <div className="vm-header">
        <div className="vm-title-wrap">
          <h1 className="vm-title">Vendor Categories</h1>
          <p className="vm-subtitle">Manage service categories assigned to society vendors.</p>
        </div>
      </div>

      {error && <div className="vm-error-banner">{error}</div>}

      <div className="vm-card" style={{ marginBottom: 16 }}>
        <form onSubmit={save} className="vm-toolbar" style={{ marginBottom: 0 }}>
          <input className="vm-input" style={{ flex: 1 }} required placeholder="New category name (e.g. Plumbing, Security, Housekeeping)" value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="vm-btn vm-btn-primary">
            <MdAdd size={18} /> Add Category
          </button>
        </form>
      </div>

      <div className="vm-card">
        <GlobalTable
          columns={[
            { key: "name", header: "Category Name", render: (r) => <strong>{r.name}</strong> },
            { key: "status", header: "Status", render: (r) => <span className={badgeClass(r.status)}>{r.status}</span> },
          ]}
          data={rows}
          emptyMessage="No vendor categories created yet."
        />
      </div>
    </div>
  );
}
