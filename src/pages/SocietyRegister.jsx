import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCheck,
  FiLock,
  FiMail,
  FiMapPin,
  FiPhone,
  FiUser,
  FiEye,
  FiEyeOff,
} from "react-icons/fi";
import { HiOutlineBuildingOffice2 } from "react-icons/hi2";
import { MdMyLocation, MdSearch } from "react-icons/md";
import "leaflet/dist/leaflet.css";
import "../components/common/SocietyLocationSettings.css";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LanguageContext";
import SocietyLocationMap from "../components/common/SocietyLocationMap";
import {
  autocompletePlacesNew,
  getPlaceDetailsNew,
  reverseGeocodeGoogle,
} from "../services/googleMapsService";
import { getEmailError, getMobileError, getTitleError } from "../utils/validators";
import loginBackgroundLight from "../assets/Photos/Login_page/Login_BG_light.png";
import loginBackgroundDark from "../assets/Photos/Login_page/Login_BG_dark.png";
import loginBackgroundMobile from "../assets/Photos/Login_page/Login_BG_mobile.jpg";
import homeBrandLogo from "../assets/Photos/Home/smartEsociety_new_logo.png";
import brandLogo from "../assets/Photos/Home/icon.png";
import "./Register.css";
import "./Login.css";

const PW_RULES = [
  { key: "len", test: (v) => v.length >= 8, label: "At least 8 characters" },
  { key: "upper", test: (v) => /[A-Z]/.test(v), label: "1 uppercase" },
  { key: "lower", test: (v) => /[a-z]/.test(v), label: "1 lowercase" },
  { key: "num", test: (v) => /\d/.test(v), label: "1 number" },
  { key: "spec", test: (v) => /[\W_]/.test(v), label: "1 special char" },
];

export default function SocietyRegister() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { t } = useLang();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    society_name: "",
    admin_name: "",
    admin_email: "",
    admin_phone: "",
    address: "",
    latitude: null,
    longitude: null,
    location_radius: 50,
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [registeredInfo, setRegisteredInfo] = useState(null);
  const [flyCount, setFlyCount] = useState(0);
  const [placeQuery, setPlaceQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const searchTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const handlePlaceSearch = (q) => {
    setForm((prev) => ({ ...prev, address: q }));
    setPlaceQuery(q);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!q || q.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    searchTimerRef.current = setTimeout(async () => {
      setSearchingPlaces(true);
      try {
        const res = await autocompletePlacesNew(q.trim(), {
          lat: form.latitude,
          lng: form.longitude,
        });
        setSuggestions(Array.isArray(res) ? res : []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearchingPlaces(false);
      }
    }, 350);
  };

  const handlePickSuggestion = async (item) => {
    setSuggestions([]);
    const fallbackLabel = item?.label || item?.title || "";
    setForm((prev) => ({ ...prev, address: fallbackLabel || prev.address }));
    setPlaceQuery(fallbackLabel);
    try {
      const details = await getPlaceDetailsNew(item.placeId);
      if (details) {
        const resolved = details.formattedAddress || fallbackLabel;
        setForm((prev) => ({
          ...prev,
          address: resolved || prev.address,
          latitude: details.lat ?? prev.latitude,
          longitude: details.lng ?? prev.longitude,
        }));
        if (resolved) setPlaceQuery(resolved);
        setFlyCount((c) => c + 1);
      }
    } catch {
      // Fallback: keep manual text
    }
  };

  const handleMapMove = async (lat, lng, forceUpdateAddress = false) => {
    setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
    try {
      const addr = await reverseGeocodeGoogle(lat, lng);
      const resolved =
        addr?.formattedAddress ||
        (forceUpdateAddress ? `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : "");
      if (resolved) {
        setForm((prev) => {
          const nextAddr = forceUpdateAddress ? resolved : (prev.address || resolved);
          if (forceUpdateAddress || !prev.address) setPlaceQuery(resolved);
          return { ...prev, address: nextAddr };
        });
      }
    } catch {
      if (forceUpdateAddress) {
        const coordsText = `${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
        setForm((prev) => ({ ...prev, address: coordsText }));
        setPlaceQuery(coordsText);
      }
    }
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Geolocation is not supported by your browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        handleMapMove(latitude, longitude, true);
        setFlyCount((c) => c + 1);
      },
      () => {
        toast.error("Unable to fetch your current location.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateStep1 = () => {
    const socNameErr = getTitleError(form.society_name, "Society name");
    if (socNameErr) {
      toast.error(socNameErr);
      return false;
    }
    const adminNameErr = getTitleError(form.admin_name, "Admin name");
    if (adminNameErr) {
      toast.error(adminNameErr);
      return false;
    }
    const phoneErr = getMobileError(form.admin_phone);
    if (phoneErr) {
      toast.error(phoneErr);
      return false;
    }
    const emailErr = getEmailError(form.admin_email);
    if (emailErr) {
      toast.error(emailErr);
      return false;
    }
    if (PW_RULES.some((r) => !r.test(form.password))) {
      toast.error("Password must meet all security requirements.");
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (step === 1) {
      handleNextStep();
      return;
    }

    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (!form.address.trim() || form.address.trim().length < 5) {
      return toast.error("Please enter the society address.");
    }

    setSubmitting(true);
    try {
      const res = await API.post("/auth/register-society", {
        society_name: form.society_name.trim(),
        admin_name: form.admin_name.trim(),
        admin_email: form.admin_email.trim().toLowerCase(),
        admin_phone: form.admin_phone.trim(),
        address: form.address.trim(),
        latitude: form.latitude,
        longitude: form.longitude,
        location_radius: Number(form.location_radius) || 50,
        password: form.password,
      });

      const data = res?.data;
      toast.success(
        data?.message || "Society registered! Your 30-day free trial is now active."
      );

      if (data?.token && data?.user) {
        login(data.user, data.token);
      }
      setRegisteredInfo({
        society: data?.society || { name: form.society_name.trim() },
        user: data?.user || { name: form.admin_name.trim(), email: form.admin_email.trim() },
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to register society.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="reg-root reg-root--ref"
      style={{
        "--auth-bg-light": `url("${loginBackgroundLight}")`,
        "--auth-bg-dark": `url("${loginBackgroundDark}")`,
        "--auth-bg-mobile": `url("${loginBackgroundMobile}")`,
      }}
    >
      <img className="reg-background-image" src={loginBackgroundLight} alt="" aria-hidden="true" />

      <main className="reg-layout">
        <aside className="reg-visual-panel">
          <div className="reg-hero-brand">
            <Link
              to="/"
              className="reg-hero-brand-link"
              style={{
                background: "rgba(255, 255, 255, 0.96)",
                padding: "10px 18px",
                borderRadius: 14,
                boxShadow: "0 10px 26px rgba(15, 23, 42, 0.14)",
              }}
            >
              <img src={homeBrandLogo} alt="Smart eSociety" className="reg-hero-logo" />
            </Link>
          </div>

          <div
            className="reg-hero-copy"
            style={{
              background: "rgba(255, 255, 255, 0.84)",
              backdropFilter: "blur(8px)",
              WebkitBackdropFilter: "blur(8px)",
              border: "1px solid rgba(80, 19, 45, 0.14)",
              borderRadius: 20,
              padding: "20px 24px",
              boxShadow: "0 12px 32px rgba(80, 19, 45, 0.10)",
            }}
          >
            <h2 className="reg-hero-heading">
              Launch Your{" "}
              <span className="reg-hero-heading-accent">Smart Society</span>
            </h2>
            <p className="reg-hero-description">
              Register your residential community in minutes and enjoy a full-featured 30-day free trial with instant admin access.
            </p>
          </div>

          <div className="reg-feature-highlights">
            <div className="reg-feature-item">
              <div className="reg-feature-icon-box"><HiOutlineBuildingOffice2 size={18} /></div>
              <span className="reg-feature-label">30-Day Free Trial</span>
            </div>
            <div className="reg-feature-item">
              <div className="reg-feature-icon-box"><FiMapPin size={18} /></div>
              <span className="reg-feature-label">Map & Geofence</span>
            </div>
            <div className="reg-feature-item">
              <div className="reg-feature-icon-box"><FiUser size={18} /></div>
              <span className="reg-feature-label">Invite-Only Residents</span>
            </div>
            <div className="reg-feature-item">
              <div className="reg-feature-icon-box"><FiLock size={18} /></div>
              <span className="reg-feature-label">Instant Dashboard</span>
            </div>
          </div>
        </aside>

        {/* Crisp White Card */}
        <section
          className="w-full max-w-[590px] rounded-[24px] border border-[#50132D]/15 shadow-2xl p-5 sm:p-6 flex flex-col"
          style={{
            background: "rgba(255, 255, 255, 0.97)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            color: "#1E1B24",
          }}
        >
          {/* Compact Top Bar + Centered Brand Icon */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <button
              type="button"
              onClick={() => (step === 2 ? setStep(1) : navigate("/login"))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold text-[#1E1B24] bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors shrink-0"
            >
              <FiArrowLeft size={14} />
              <span>{step === 2 ? "Back" : (t("authBack", "Back"))}</span>
            </button>

            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center p-1.5 shrink-0"
              style={{
                background: "linear-gradient(145deg, #ffffff 0%, #fdf2f6 100%)",
                border: "1.5px solid rgba(163, 50, 98, 0.22)",
                boxShadow: "0 8px 20px rgba(163, 50, 98, 0.16)",
              }}
            >
              <img
                src={brandLogo}
                alt="SmartEsociety"
                className="w-full h-full object-contain"
              />
            </div>

            <span
              className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border shrink-0"
              style={{
                background: "rgba(163, 50, 98, 0.08)",
                borderColor: "rgba(163, 50, 98, 0.22)",
                color: "#A33262",
              }}
            >
              30-Day Free Trial
            </span>
          </div>

          {/* Title */}
          <div className="text-center mb-2">
            <h1 className="text-xl font-extrabold text-[#1E1B24] tracking-tight">
              {t("socRegTitle", "Register Your Society")}
            </h1>
          </div>

          {/* 2-Step Progress Indicator (1 -> 2) */}
          <div className="flex items-center justify-center gap-3 mb-2.5">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="flex items-center gap-2 text-xs font-bold"
              style={{ color: step >= 1 ? "#A33262" : "#94a3b8", background: "transparent" }}
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
                style={{
                  background: step > 1 ? "#059669" : "#A33262",
                  color: "#ffffff",
                }}
              >
                {step > 1 ? <FiCheck size={13} /> : "1"}
              </span>
              <span>Society &amp; Admin</span>
            </button>

            <div
              className="h-[2px] w-12 rounded-full transition-colors"
              style={{ background: step === 2 ? "#A33262" : "#e2e8f0" }}
            />

            <button
              type="button"
              onClick={() => { if (step === 2) return; handleNextStep(); }}
              className="flex items-center gap-2 text-xs font-bold"
              style={{ color: step === 2 ? "#A33262" : "#94a3b8", background: "transparent" }}
            >
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0"
                style={{
                  background: step === 2 ? "#A33262" : "#e2e8f0",
                  color: step === 2 ? "#ffffff" : "#64748b",
                }}
              >
                2
              </span>
              <span>Address &amp; Map</span>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {step === 1 && (
              <div className="space-y-3 animate-fadeIn">
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2">
                  <span className="block text-[11px] font-extrabold uppercase tracking-wider" style={{ color: "#A33262" }}>
                    Society Information
                  </span>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Society Name *
                    </label>
                    <div className="reg-input-wrap bg-white">
                      <HiOutlineBuildingOffice2 className="reg-icon-left" size={18} />
                      <input
                        type="text"
                        required
                        placeholder="e.g. Ayodhya Park Co-op Housing Society"
                        value={form.society_name}
                        onChange={(e) => setForm((p) => ({ ...p, society_name: e.target.value }))}
                        className="reg-input"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-2.5">
                  <span className="block text-[11px] font-extrabold uppercase tracking-wider" style={{ color: "#A33262" }}>
                    Society Admin Account
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Society Admin Name *
                      </label>
                      <div className="reg-input-wrap bg-white">
                        <FiUser className="reg-icon-left" size={17} />
                        <input
                          type="text"
                          required
                          placeholder="Full name"
                          value={form.admin_name}
                          onChange={(e) => setForm((p) => ({ ...p, admin_name: e.target.value }))}
                          className="reg-input"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Admin Contact Number *
                      </label>
                      <div className="reg-input-wrap bg-white">
                        <FiPhone className="reg-icon-left" size={17} />
                        <input
                          type="tel"
                          required
                          maxLength={10}
                          placeholder="10-digit mobile number"
                          value={form.admin_phone}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, admin_phone: e.target.value.replace(/\D/g, "") }))
                          }
                          className="reg-input"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Admin Email *
                      </label>
                      <div className="reg-input-wrap bg-white">
                        <FiMail className="reg-icon-left" size={17} />
                        <input
                          type="email"
                          required
                          placeholder="admin@society.com"
                          value={form.admin_email}
                          onChange={(e) => setForm((p) => ({ ...p, admin_email: e.target.value }))}
                          className="reg-input"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Password *
                      </label>
                      <div className="reg-input-wrap bg-white">
                        <FiLock className="reg-icon-left" size={17} />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          placeholder="8+ chars password"
                          value={form.password}
                          onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                          className="reg-input pr-10"
                        />
                        <button
                          type="button"
                          className="reg-eye-btn"
                          onClick={() => setShowPassword((s) => !s)}
                          aria-label="Toggle password"
                        >
                          {showPassword ? <FiEyeOff size={17} /> : <FiEye size={17} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {form.password.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {PW_RULES.map((r) => {
                      const ok = r.test(form.password);
                      return (
                        <span
                          key={r.key}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                            ok
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <FiCheck size={11} />
                          {r.label}
                        </span>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleNextStep}
                  className="w-full py-3.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-all hover:opacity-95"
                  style={{
                    background: "linear-gradient(135deg, #A33262 0%, #7A1E45 100%)",
                    color: "#ffffff",
                    boxShadow: "0 10px 24px rgba(163, 50, 98, 0.28)",
                  }}
                >
                  <span>Continue to Address &amp; Map</span>
                  <FiArrowRight size={16} />
                </button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-2.5 animate-fadeIn">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Society Address &amp; Map Search *
                    </label>
                    <button
                      type="button"
                      onClick={handleUseCurrentLocation}
                      className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                      style={{ color: "#A33262", background: "transparent" }}
                    >
                      <MdMyLocation size={14} />
                      <span>Use Current Location</span>
                    </button>
                  </div>

                  <div className="relative">
                    <div className="reg-input-wrap">
                      <MdSearch className="reg-icon-left" size={18} />
                      <input
                        type="text"
                        required
                        placeholder="Type society address or search area on map..."
                        value={form.address}
                        onChange={(e) => handlePlaceSearch(e.target.value)}
                        className="reg-input"
                      />
                    </div>
                    {(suggestions.length > 0 || searchingPlaces) && (
                      <div
                        className="absolute left-0 right-0 top-full mt-1 rounded-xl bg-white border border-slate-200 shadow-2xl max-h-48 overflow-y-auto"
                        style={{ zIndex: 2000 }}
                      >
                        {searchingPlaces && (
                          <div className="px-3.5 py-2.5 text-xs text-slate-500">Searching places...</div>
                        )}
                        {suggestions.map((s) => (
                          <button
                            key={s.id || s.placeId}
                            type="button"
                            onClick={() => handlePickSuggestion(s)}
                            className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-rose-50/60 border-b border-slate-100 last:border-0 transition-colors"
                          >
                            <div className="font-semibold text-slate-900">
                              {s.title || s.label}
                            </div>
                            {s.subtitle && (
                              <div className="text-slate-500 mt-0.5">{s.subtitle}</div>
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    className="set-loc__map w-full rounded-xl overflow-hidden border border-[#A33262]/20 shadow-sm relative"
                    style={{ height: 225, minHeight: 225 }}
                  >
                    <SocietyLocationMap
                      latitude={form.latitude}
                      longitude={form.longitude}
                      radius={form.location_radius}
                      flyCount={flyCount}
                      onMove={handleMapMove}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Click or drag the red pin to fine-tune location</span>
                    {form.latitude != null && form.longitude != null && (
                      <span className="font-mono text-slate-600">
                        {Number(form.latitude).toFixed(4)}, {Number(form.longitude).toFixed(4)}
                      </span>
                    )}
                  </div>

                  {/* Compact Geofence Radius Setting */}
                  <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-700">Geofence Radius</span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {[25, 50, 100, 150, 200].map((preset) => {
                          const active = form.location_radius === preset;
                          return (
                            <button
                              key={preset}
                              type="button"
                              onClick={() =>
                                setForm((prev) => ({ ...prev, location_radius: preset }))
                              }
                              className="px-2 py-0.5 rounded-md text-[11px] font-bold transition-all border"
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
                        <span
                          className="ml-1 px-2 py-0.5 rounded-full text-[11px] font-extrabold"
                          style={{
                            background: "rgba(163, 50, 98, 0.12)",
                            color: "#A33262",
                          }}
                        >
                          {form.location_radius}m
                        </span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={10}
                      max={200}
                      step={5}
                      value={form.location_radius}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, location_radius: Number(e.target.value) }))
                      }
                      className="w-full h-1.5 rounded-lg cursor-pointer"
                      style={{ accentColor: "#A33262" }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 inline-flex items-center gap-1.5"
                  >
                    <FiArrowLeft size={15} />
                    <span>Back</span>
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-3.5 rounded-xl text-sm font-bold transition-all disabled:opacity-60 hover:opacity-95"
                    style={{
                      background: "linear-gradient(135deg, #A33262 0%, #7A1E45 100%)",
                      color: "#ffffff",
                      boxShadow: "0 10px 24px rgba(163, 50, 98, 0.28)",
                    }}
                  >
                    {submitting
                      ? "Creating Society & Activating Trial..."
                      : "Register Society & Start 30-Day Free Trial"}
                  </button>
                </div>
              </div>
            )}

            <div className="text-center text-xs text-slate-500 pt-1">
              Already have an account?{" "}
              <button
                type="button"
                className="font-bold text-[#50132D] hover:underline"
                onClick={() => navigate("/login")}
              >
                Sign in
              </button>
            </div>
          </form>
        </section>
      </main>

      {registeredInfo &&
        createPortal(
          <div
            className="fixed inset-0 z-[2500] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-md rounded-3xl bg-white border border-[#50132D]/15 shadow-2xl p-7 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center bg-emerald-50 border border-emerald-200 text-emerald-600 shadow-sm">
                <FiCheck size={32} strokeWidth={3} />
              </div>

              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border"
                style={{
                  background: "rgba(80, 19, 45, 0.08)",
                  borderColor: "rgba(80, 19, 45, 0.2)",
                  color: "#50132D",
                }}
              >
                30-Day Free Trial Activated
              </span>

              <div>
                <h2 className="text-2xl font-extrabold text-[#1E1B24] tracking-tight">
                  Society Registered!
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                  Your society is registered and ready to go. Your 30-day free trial is now active — head to your dashboard to start managing your community.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left text-xs space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-medium">Society</span>
                  <span className="font-bold text-slate-900 text-right">
                    {registeredInfo.society?.name}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500 font-medium">Admin</span>
                  <span className="font-bold text-slate-900 text-right">
                    {registeredInfo.user?.name}
                  </span>
                </div>
                {registeredInfo.society?.trial_ends_at && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500 font-medium">Free Trial Ends</span>
                    <span className="font-bold text-emerald-700 text-right">
                      {new Date(registeredInfo.society.trial_ends_at).toLocaleDateString(undefined, {
                        dateStyle: "medium",
                      })}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => navigate("/admin", { replace: true })}
                className="w-full py-3.5 rounded-xl text-sm font-bold text-white shadow-lg inline-flex items-center justify-center gap-2 transition-all hover:opacity-95"
                style={{ background: "linear-gradient(135deg, #6A1B3D 0%, #50132D 100%)" }}
              >
                <span>Go to Dashboard</span>
                <FiArrowRight size={16} />
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
