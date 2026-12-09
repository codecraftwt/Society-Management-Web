import { useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  MdApartment,
  MdArrowBack,
  MdArrowForward,
  MdCheckCircle,
  MdClose,
  MdCloudUpload,
  MdHomeWork,
  MdPerson,
  MdSearch,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";
import API from "../../services/api";
import { listMasterCategories } from "../../services/masterCategoryService";
import GlobalButton from "../common/GlobalButton";
import Select from "../common/Select";
import ExpandableSearch from "../common/ExpandableSearch";
import ProfilePictureCropModal from "../common/ProfilePictureCropModal";

async function compressImageFile(file, maxWidth = 1280, quality = 0.78) {
  if (!file || !String(file.type || "").startsWith("image/")) return file;
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = dataUrl;
    });
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" });
  } catch {
    return file;
  }
}

export default function AdminTenantAssignWizard({ onClose, onSuccess, onSwitchToOwner }) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [vacantFlats, setVacantFlats] = useState([]);
  const [propertyCategories, setPropertyCategories] = useState([]);
  const [residents, setResidents] = useState([]);

  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [flatSearch, setFlatSearch] = useState("");
  const [selectedFlatId, setSelectedFlatId] = useState("");

  const [tenantMode, setTenantMode] = useState("new"); // "new" | "existing"
  const [existingUserId, setExistingUserId] = useState("");
  const [residentSearch, setResidentSearch] = useState("");
  const [existingKycStatus, setExistingKycStatus] = useState({ checked: false, hasKyc: false });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("Admin@123");
  const [showPassword, setShowPassword] = useState(false);

  const [monthlyRent, setMonthlyRent] = useState("");
  const [moveInDate, setMoveInDate] = useState("");
  const [moveOutDate, setMoveOutDate] = useState("");

  const [aadharFile, setAadharFile] = useState(null);
  const [panFile, setPanFile] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [cropTargetFile, setCropTargetFile] = useState(null);
  const [processingDocument, setProcessingDocument] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      API.get("/flats/tenant-assignable"),
      API.get("/users/resident?limit=1000"),
      listMasterCategories("property", { activeOnly: true }).catch(() => []),
    ])
      .then(([flatRes, resRes, cats]) => {
        if (!mounted) return;
        setVacantFlats(Array.isArray(flatRes?.data?.data) ? flatRes.data.data : []);
        const rawRes =
          resRes?.data?.residents ||
          resRes?.data?.data?.residents ||
          resRes?.data?.data ||
          resRes?.data ||
          [];
        setResidents(Array.isArray(rawRes) ? rawRes : []);
        setPropertyCategories(Array.isArray(cats) ? cats : []);
      })
      .catch((err) => {
        if (mounted) setError(err?.response?.data?.message || "Failed to load vacant properties.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (tenantMode !== "existing" || !existingUserId) {
      return;
    }
    let mounted = true;
    API.get(`/user-documents/user/${existingUserId}`)
      .then((res) => {
        if (!mounted) return;
        const doc = res?.data?.data || res?.data || {};
        setExistingKycStatus({
          checked: true,
          hasKyc: Boolean((doc?.aadhar_card_url || doc?.aadhar_url) && (doc?.pan_card_url || doc?.pan_url)),
        });
      })
      .catch(() => {
        if (mounted) setExistingKycStatus({ checked: true, hasKyc: false });
      });
    return () => {
      mounted = false;
    };
  }, [tenantMode, existingUserId]);

  const filteredFlats = useMemo(() => {
    const q = flatSearch.trim().toLowerCase();
    return vacantFlats.filter((f) => {
      if (selectedCategoryId && f.property_category_id) {
        if (String(f.property_category_id) !== String(selectedCategoryId)) return false;
      }
      if (!q) return true;
      return `${f.flat_number || ""} ${f.block_name || ""} ${f.floor_number ?? ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [vacantFlats, selectedCategoryId, flatSearch]);

  const eligibleResidents = useMemo(() => {
    const q = residentSearch.trim().toLowerCase();
    return residents.filter((r) => {
      if (String(r.status || "").toUpperCase() !== "ACTIVE") return false;
      if (String(r.approval_status || "").toUpperCase() !== "APPROVED") return false;
      if (String(r.resident_type || "").toUpperCase() === "OWNER") return false;
      if (!q) return true;
      return `${r.name || ""} ${r.email || ""} ${r.phone || ""}`.toLowerCase().includes(q);
    });
  }, [residents, residentSearch]);

  const selectedFlat = vacantFlats.find((f) => String(f.id) === String(selectedFlatId)) || null;
  const selectedResident = eligibleResidents.find((r) => String(r.id) === String(existingUserId)) || null;

  const canProceed = () => {
    if (step === 1) return Boolean(selectedFlatId);
    if (step === 2) {
      if (tenantMode === "existing") return Boolean(existingUserId);
      return Boolean(name.trim() && email.trim() && phone.trim());
    }
    if (step === 3) {
      return (
        (Boolean(aadharFile) && Boolean(panFile)) ||
        (tenantMode === "existing" && existingKycStatus.hasKyc)
      );
    }
    if (step === 4) {
      const rentNum = Number(monthlyRent);
      return Number.isFinite(rentNum) && rentNum > 0;
    }
    return true;
  };

  const handleSubmit = async () => {
    setError("");
    const rentNum = Number(monthlyRent);
    if (!Number.isFinite(rentNum) || rentNum <= 0) {
      setError("Monthly rent must be greater than zero.");
      return;
    }

    setSubmitting(true);
    setUploadProgress(0);
    try {
      const fd = new FormData();
      fd.append("flat_id", String(selectedFlatId));
      fd.append("mode", tenantMode);
      fd.append("monthly_rent", String(rentNum));
      if (moveInDate) fd.append("move_in_date", moveInDate);
      if (moveOutDate) fd.append("move_out_date", moveOutDate);

      if (tenantMode === "existing") {
        fd.append("existing_user_id", String(existingUserId));
      } else {
        fd.append("name", name.trim());
        fd.append("email", email.trim());
        fd.append("phone", phone.trim());
        if (password.trim()) fd.append("password", password.trim());
      }

      if (aadharFile) fd.append("aadhar", aadharFile);
      if (panFile) fd.append("pan", panFile);
      if (photoFile) fd.append("profile_photo", photoFile);

      await API.post("/admin/assign-tenant", fd, {
        headers: { "Content-Type": "multipart/form-data" },
        onUploadProgress: (event) => {
          if (!event.total) return;
          setUploadProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        },
      });

      toast.success("Tenant assigned to vacant property successfully.");
      onSuccess?.();
      onClose?.();
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to assign tenant.");
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const handleDocumentChange = async (event, setter, label) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setProcessingDocument(label);
    try {
      setter(await compressImageFile(file, 1280, 0.78));
    } finally {
      setProcessingDocument("");
    }
  };

  return (
    <div
      className="modal-scroll-thin"
      onClick={(e) => e.stopPropagation()}
      style={{
        width: "100%",
        maxWidth: 560,
        maxHeight: "90vh",
        overflowY: "auto",
        borderRadius: 20,
        background: "var(--card-bg, #ffffff)",
        border: "1px solid var(--glass-border, rgba(255,255,255,0.12))",
        boxShadow: "0 24px 60px rgba(0, 0, 0, 0.30)",
        padding: 24,
        display: "flex",
        flexDirection: "column",
        gap: 16,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: "var(--glass-border)" }}>
        <div className="flex items-center gap-2.5">
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: "rgba(16,185,129,0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <MdPerson size={18} style={{ color: "#10b981" }} />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)", margin: 0 }}>
              Assign Tenant
            </h3>
            <span className="text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
              Step {step} of 5
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg border cursor-pointer"
          style={{ borderColor: "var(--glass-border)", background: "transparent", color: "var(--text-secondary)" }}
        >
          <MdClose size={16} />
        </button>
      </div>

      {/* 4-Step Progress Indicator with Joining Lines */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "4px 8px 6px" }}>
        {["Property", "Tenant", "KYC", "Rent", "Confirm"].map((label, idx, arr) => {
          const n = idx + 1;
          const active = step === n;
          const done = step > n;
          const isLast = idx === arr.length - 1;
          return (
            <div key={label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", position: "relative" }}>
              {idx > 0 && (
                <div
                  style={{
                    position: "absolute",
                    top: 13,
                    left: 0,
                    right: "50%",
                    height: 2,
                    background: step >= n ? "#10b981" : "var(--glass-border)",
                    zIndex: 0,
                  }}
                />
              )}
              {!isLast && (
                <div
                  style={{
                    position: "absolute",
                    top: 13,
                    left: "50%",
                    right: 0,
                    height: 2,
                    background: step > n ? "#10b981" : "var(--glass-border)",
                    zIndex: 0,
                  }}
                />
              )}
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  position: "relative",
                  zIndex: 1,
                  background: done ? "#10b981" : active ? "var(--accent)" : "var(--card-bg, #fff)",
                  color: done || active ? "#fff" : "var(--text-secondary)",
                  border: `2px solid ${done ? "#10b981" : active ? "var(--accent)" : "var(--glass-border)"}`,
                  boxShadow: active ? "0 0 0 4px rgba(107,70,193,0.14)" : "none",
                }}
              >
                {done ? "✓" : n}
              </div>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: active ? 700 : 600,
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  marginTop: 5,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>

      {loading ? (
        <p className="text-sm py-8 text-center" style={{ color: "var(--text-secondary)" }}>
          Loading vacant properties…
        </p>
      ) : (
        <>
          {step === 1 && (
            <div className="flex flex-col gap-3">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <Select
                    value={selectedCategoryId}
                    placeholder="All Property Types"
                    onChange={(val) => setSelectedCategoryId(val?.target ? val.target.value : val)}
                    options={[
                      { value: "", label: "All Property Types" },
                      ...propertyCategories.map((cat) => ({
                        value: String(cat.id),
                        label: cat.name,
                      })),
                    ]}
                  />
                </div>
                <ExpandableSearch
                  value={flatSearch}
                  onChange={setFlatSearch}
                  placeholder="Search vacant unit or block..."
                />
              </div>

              <div className="max-h-56 overflow-y-auto flex flex-col gap-2">
                {filteredFlats.length === 0 ? (
                  <p className="text-xs py-6 text-center" style={{ color: "var(--text-secondary)" }}>
                    No completely vacant properties available for tenant assignment.
                  </p>
                ) : (
                  filteredFlats.map((f) => {
                    const active = String(selectedFlatId) === String(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFlatId(String(f.id))}
                        className="w-full text-left rounded-xl border p-3 flex items-center justify-between cursor-pointer"
                        style={{
                          borderColor: active ? "var(--accent)" : "var(--glass-border)",
                          background: active ? "var(--accent-soft)" : "var(--card-inner-bg)",
                        }}
                      >
                        <div>
                          <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                            {f.flat_number}
                            {f.block_name && !String(f.flat_number || "").toUpperCase().startsWith(String(f.block_name).toUpperCase())
                              ? ` · ${f.block_name}`
                              : ""}
                          </p>
                          <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                            {f.floor_number != null ? `Floor ${f.floor_number}` : "Independent Unit"}
                            {f.flat_type ? ` · ${f.flat_type}` : ""}
                            {f.area_sqft ? ` · ${f.area_sqft} sq.ft` : ""}
                          </p>
                        </div>
                        {active && <MdCheckCircle size={18} style={{ color: "var(--accent)" }} />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "new", label: "Create New Tenant Account" },
                  { id: "existing", label: "Select Existing Resident" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTenantMode(m.id)}
                    className="rounded-xl border p-2.5 text-xs font-bold cursor-pointer"
                    style={{
                      borderColor: tenantMode === m.id ? "var(--accent)" : "var(--input-border)",
                      background: tenantMode === m.id ? "var(--accent-soft)" : "var(--card-inner-bg)",
                      color: tenantMode === m.id ? "var(--accent)" : "var(--text-primary)",
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {tenantMode === "new" ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Full Name *"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                  <input
                    type="email"
                    placeholder="Email Address *"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                  <input
                    placeholder="Phone Number *"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Password (default: Admin@123)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border px-3 py-2 pr-9 text-xs font-semibold"
                      style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      title={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                      style={{ background: "none", border: "none", color: "var(--text-secondary)", display: "flex", padding: 2 }}
                    >
                      {showPassword ? <MdVisibilityOff size={16} /> : <MdVisibility size={16} />}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  <input
                    placeholder="Search existing non-owner resident..."
                    value={residentSearch}
                    onChange={(e) => setResidentSearch(e.target.value)}
                    className="rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                  <div className="max-h-48 overflow-y-auto flex flex-col gap-2">
                    {eligibleResidents.map((r) => {
                      const active = String(existingUserId) === String(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => setExistingUserId(String(r.id))}
                          className="w-full text-left rounded-xl border p-2.5 flex items-center justify-between cursor-pointer"
                          style={{
                            borderColor: active ? "var(--accent)" : "var(--glass-border)",
                            background: active ? "var(--accent-soft)" : "var(--card-inner-bg)",
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <MdPerson size={16} style={{ color: "var(--accent)" }} />
                            <div>
                              <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>{r.name}</p>
                              <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>{r.email} · {r.phone}</p>
                            </div>
                          </div>
                          {active && <MdCheckCircle size={16} style={{ color: "var(--accent)" }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-4">
              {tenantMode === "existing" && existingKycStatus.hasKyc ? (
                <div className="rounded-xl border p-3 text-xs font-semibold" style={{ borderColor: "#10b981", background: "rgba(16,185,129,0.08)", color: "#10b981" }}>
                  Existing verified KYC documents found and will be reused. You may optionally upload replacements below.
                </div>
              ) : null}

              {/* Modern Profile Photo Uploader */}
              <div
                className="rounded-2xl border p-3.5 flex items-center justify-between gap-3"
                style={{ borderColor: "var(--glass-border)", background: "var(--card-inner-bg)" }}
              >
                <div className="flex items-center gap-3">
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: "50%",
                      overflow: "hidden",
                      border: `2px solid ${photoFile ? "#10b981" : "var(--glass-border)"}`,
                      background: "rgba(107,70,193,0.10)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    {photoFile ? (
                      <img
                        src={URL.createObjectURL(photoFile)}
                        alt="Tenant"
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <MdPerson size={24} style={{ color: "var(--accent)" }} />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                      Profile Photo (Optional)
                    </p>
                    <p className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {photoFile ? `${photoFile.name} (${Math.round(photoFile.size / 1024)} KB)` : "Auto-compressed before upload"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {photoFile && (
                    <button
                      type="button"
                      onClick={() => setPhotoFile(null)}
                      title="Remove photo"
                      className="p-1.5 rounded-lg border cursor-pointer"
                      style={{
                        borderColor: "var(--glass-border)",
                        background: "transparent",
                        color: "var(--text-secondary)",
                      }}
                    >
                      <MdClose size={15} />
                    </button>
                  )}
                  <label
                    className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer"
                    style={{
                      borderColor: "var(--accent)",
                      background: "var(--accent-soft)",
                      color: "var(--accent)",
                    }}
                  >
                    {photoFile ? "Change" : "Upload"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setCropTargetFile(f);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Mandatory KYC Documents */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { label: "Aadhaar Card *", file: aadharFile, setter: setAadharFile },
                  { label: "PAN Card *", file: panFile, setter: setPanFile },
                ].map((doc) => (
                  <label
                    key={doc.label}
                    className="rounded-2xl border p-4 flex flex-col items-center justify-center gap-2 cursor-pointer text-center"
                    style={{
                      borderColor: doc.file ? "#10b981" : "var(--input-border)",
                      background: doc.file ? "rgba(16,185,129,0.08)" : "var(--card-inner-bg)",
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        background: doc.file ? "rgba(16,185,129,0.16)" : "rgba(107,70,193,0.12)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <MdCloudUpload size={20} style={{ color: doc.file ? "#10b981" : "var(--accent)" }} />
                    </div>
                    <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                      {doc.label}
                    </span>
                    <span className="text-[11px] truncate max-w-full" style={{ color: "var(--text-secondary)" }}>
                    {processingDocument === doc.label ? (
                      <span className="inline-flex items-center gap-1.5" style={{ color: "var(--accent)" }}>
                        <span className="h-3 w-3 rounded-full border-2 border-current border-t-transparent" style={{ animation: "spin 0.7s linear infinite" }} />
                        Preparing document…
                      </span>
                    ) : doc.file ? `${doc.file.name} (${Math.round(doc.file.size / 1024)} KB)` : "Click to upload (Image / PDF)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      className="hidden"
                      disabled={Boolean(processingDocument) || submitting}
                      onChange={(e) => handleDocumentChange(e, doc.setter, doc.label)}
                    />
                  </label>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--text-secondary)" }}>
                    Monthly Rent (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="e.g. 15000"
                    value={monthlyRent}
                    onChange={(e) => setMonthlyRent(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--text-secondary)" }}>
                    Move-in Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={moveInDate}
                    onChange={(e) => setMoveInDate(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold block mb-1" style={{ color: "var(--text-secondary)" }}>
                    Move-out Date (Optional)
                  </label>
                  <input
                    type="date"
                    value={moveOutDate}
                    onChange={(e) => setMoveOutDate(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-xs font-semibold"
                    style={{ borderColor: "var(--input-border)", background: "var(--input-bg)", color: "var(--text-primary)" }}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="rounded-xl border p-4 flex flex-col gap-2 text-xs" style={{ borderColor: "var(--glass-border)", background: "var(--card-inner-bg)" }}>
              <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>Confirm Tenant Assignment</p>
              <p style={{ color: "var(--text-secondary)" }}>
                Property: <strong style={{ color: "var(--text-primary)" }}>{selectedFlat?.flat_number} ({selectedFlat?.block_name || "Block"})</strong>
              </p>
              <p style={{ color: "var(--text-secondary)" }}>
                Tenant: <strong style={{ color: "var(--text-primary)" }}>{tenantMode === "existing" ? selectedResident?.name : `${name} (${email})`}</strong>
              </p>
              <p style={{ color: "var(--text-secondary)" }}>
                Monthly Rent: <strong style={{ color: "var(--accent)" }}>₹{Number(monthlyRent).toLocaleString("en-IN")}/month</strong>
              </p>
            </div>
          )}

          {submitting && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border px-3 py-2.5"
              style={{ borderColor: "rgba(59,130,246,0.35)", background: "rgba(59,130,246,0.08)" }}
            >
              <div className="flex items-center gap-2 text-xs font-bold" style={{ color: "var(--accent)" }}>
                <span className="h-4 w-4 rounded-full border-2 border-current border-t-transparent" style={{ animation: "spin 0.7s linear infinite" }} />
                Uploading tenant documents… {uploadProgress > 0 ? `${uploadProgress}%` : ""}
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full" style={{ background: "rgba(148,163,184,0.2)" }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${Math.max(uploadProgress, 5)}%`, background: "linear-gradient(90deg, #2563eb, #06b6d4)" }}
                />
              </div>
              <p className="mt-1 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                Please keep this window open until the upload is complete.
              </p>
            </div>
          )}
        </>
      )}

      {error && <p className="text-xs font-semibold" style={{ color: "var(--danger)" }}>{error}</p>}

      <div className="flex items-center justify-between pt-3 border-t" style={{ borderColor: "var(--glass-border)" }}>
        <GlobalButton
          type="button"
          variant="cancel"
          icon={step > 1 ? MdArrowBack : MdClose}
          onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose?.())}
          disabled={submitting || Boolean(processingDocument)}
        >
          {step > 1 ? "Back" : "Cancel"}
        </GlobalButton>
        {step < 5 ? (
          <GlobalButton
            type="button"
            variant="add"
            icon={MdArrowForward}
            disabled={!canProceed() || submitting || Boolean(processingDocument)}
            onClick={() => setStep((s) => s + 1)}
          >
            Next
          </GlobalButton>
        ) : (
          <GlobalButton
            type="button"
            variant="add"
            icon={MdCheckCircle}
            loading={submitting}
            disabled={submitting}
            onClick={handleSubmit}
          >
            Confirm & Assign Tenant
          </GlobalButton>
        )}
      </div>
      <ProfilePictureCropModal
        isOpen={Boolean(cropTargetFile)}
        file={cropTargetFile}
        onClose={() => setCropTargetFile(null)}
        onSave={async (croppedFile) => {
          const compressed = await compressImageFile(croppedFile, 800, 0.8);
          setPhotoFile(compressed);
          setCropTargetFile(null);
        }}
      />
    </div>
  );
}
