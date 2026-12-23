import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiAlertTriangle, FiArrowLeft, FiLoader } from "react-icons/fi";
import Register from "./Register";
import { validateRegistrationLink } from "../services/registrationLinkService";
import { useLang } from "../context/LanguageContext";
import brandLogo from "../assets/Photos/Home/icon.png";
import loginBackgroundLight from "../assets/Photos/Login_page/Login_BG_light.png";
import loginBackgroundDark from "../assets/Photos/Login_page/Login_BG_dark.png";
import loginBackgroundMobile from "../assets/Photos/Login_page/Login_BG_mobile.jpg";
import "./Register.css";

export default function ResidentRegister() {
  const { society_slug: societySlug } = useParams();
  const navigate = useNavigate();
  const { t } = useLang();

  const [status, setStatus] = useState("validating"); // validating | valid | invalid
  const [errorMsg, setErrorMsg] = useState("");
  const [society, setSociety] = useState(null);
  const tokenRef = useRef("");

  useEffect(() => {
    // Enforce no-referrer while token-bearing registration page is mounted
    let meta = document.querySelector('meta[name="referrer"]');
    const hadMeta = Boolean(meta);
    const previousContent = meta?.getAttribute("content") || "";
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "referrer");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "no-referrer");

    return () => {
      if (!hadMeta && meta?.parentNode) {
        meta.parentNode.removeChild(meta);
      } else if (meta && previousContent) {
        meta.setAttribute("content", previousContent);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    // Extract token from URL once into memory, then immediately strip from visible URL
    const params = new URLSearchParams(window.location.search);
    const urlToken = (params.get("token") || "").trim();
    if (urlToken) {
      tokenRef.current = urlToken;
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const activeToken = tokenRef.current;
    if (!societySlug) {
      setStatus("invalid");
      setErrorMsg(
        t(
          "regMissingTokenMsg",
          "This registration link is missing a valid invitation token. Please request a new link from your Society Admin."
        )
      );
      return undefined;
    }

    setStatus("validating");
    validateRegistrationLink({ slug: societySlug, token: activeToken || undefined })
      .then((data) => {
        if (!active) return;
        if (data?.valid && data?.society?.id) {
          setSociety(data.society);
          setStatus("valid");
        } else {
          setStatus("invalid");
          setErrorMsg(t("regInvalidLinkMsg", "This registration link is invalid or expired."));
        }
      })
      .catch((err) => {
        if (!active) return;
        setStatus("invalid");
        setErrorMsg(
          err?.response?.data?.message ||
            t("regInvalidLinkMsg", "This registration link is invalid, expired, or has been revoked.")
        );
      });

    return () => {
      active = false;
    };
  }, [societySlug, t]);

  if (status === "valid" && society) {
    return (
      <Register
        invitationContext={{
          society,
          societySlug,
          registrationToken: tokenRef.current,
        }}
      />
    );
  }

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
      <main className="reg-layout" style={{ alignItems: "center", justifyContent: "center" }}>
        <section
          className="reg-form-card"
          style={{ maxWidth: 480, width: "100%", padding: "36px 28px", textAlign: "center" }}
        >
          <img
            src={brandLogo}
            alt="SmartEsociety"
            className="reg-card-brand-logo"
            style={{ margin: "0 auto 14px" }}
          />

          {status === "validating" ? (
            <>
              <div style={{ display: "flex", justifyContent: "center", marginBottom: 12, color: "#50132D" }}>
                <FiLoader size={28} className="animate-spin" />
              </div>
              <h1 className="reg-title" style={{ marginBottom: 8 }}>
                {t("regValidatingTitle", "Verifying Invitation Link")}
              </h1>
              <p className="reg-subtitle">
                {t("regValidatingDesc", "Please wait while we verify your society registration link...")}
              </p>
            </>
          ) : (
            <>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  margin: "0 auto 14px",
                  background: "rgba(225, 29, 72, 0.1)",
                  color: "#e11d48",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <FiAlertTriangle size={26} />
              </div>
              <h1 className="reg-title" style={{ marginBottom: 10 }}>
                {t("regInvalidTitle", "Invalid or Expired Invitation")}
              </h1>
              <p className="reg-subtitle" style={{ marginBottom: 22, lineHeight: 1.6 }}>
                {errorMsg}
              </p>
              <button
                type="button"
                className="reg-btn-primary"
                style={{ margin: "0 auto" }}
                onClick={() => navigate("/login")}
              >
                <FiArrowLeft size={16} />
                <span>{t("regBackToLogin", "Back to Login")}</span>
              </button>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
