import { useState, useEffect, useContext } from "react";
import { createPortal } from "react-dom";
import { Outlet, useNavigate } from "react-router-dom";
import API from "../../services/api";
import { LanguageProvider, useLang } from "../../context/LanguageContext";
import LanguageSelector from "../../components/common/LanguageSelector";
import { FaUsers, FaUserShield, FaParking } from "react-icons/fa";
import {
  MdApartment,
  MdCampaign,
  MdReportProblem,
  MdMenu,
  MdLogout,
  MdDashboard,
  MdAccountBalance,
  MdWarning,
  MdVerified,
  MdBuild,
  MdEmergency,
  MdSecurity,
  MdReceiptLong,
  MdPayments,
  MdAttachMoney,
  MdListAlt,
  MdHistory,
  MdInventory2,
  MdCleaningServices,
  MdGavel,
  MdEventNote,
  MdCategory,
  MdGroups,
  MdLocationOn,
  MdLocalParking,
} from "react-icons/md";
import NotificationBell from "../../components/common/NotificationBell";
import AdminEmergencyModal from "../../components/admin/AdminEmergencyModal";
import SOSModal from "../../components/emergency/SOSModal";
import { AuthContext } from "../../context/AuthContext";
import { useSidebar } from "../../context/SidebarContext";
import Sidebar from "../../components/common/Sidebar";
import AppHeader from "../../components/common/AppHeader";
import { useRoleTheme } from "../../context/ThemeContext";
import RoleSwitcher from "../../components/RoleSwitcher";
import "./Admin.css";

import { hasPermission, isCommitteeMember } from "../../utils/permissions";
import useEmergencyAlerts from "../../hooks/useEmergencyAlerts";

function AdminLayoutInner() {
  const navigate = useNavigate();
  const { t } = useLang();
  const { openMobile } = useSidebar();
  useRoleTheme();

  const { alerts, refresh: refreshEmergencies } = useEmergencyAlerts();
  const [showEmergency, setShowEmergency] = useState(false);
  const [showSOS, setShowSOS] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const { user, refreshPermissions } = useContext(AuthContext);

  const base = "/admin";
  const isCommittee = isCommitteeMember(user);

  useEffect(() => {
    const handlePermChange = () => {
      if (refreshPermissions) refreshPermissions();
    };
    window.addEventListener("permissions_updated", handlePermChange);
    return () => window.removeEventListener("permissions_updated", handlePermChange);
  }, [refreshPermissions]);

  /* Menu definitions with non-breaking grouping metadata */
  const menu = [
    {
      label: t("adminMenuDashboard"),
      path: `${base}`,
      icon: MdDashboard,
      group: "OVERVIEW",
      module: "dashboard",
    },
    {
      label: t("saMenuUsers", "Users"),
      path: `${base}/resident`,
      icon: FaUsers,
      group: "COMMUNITY & PROPERTY",
      module: "resident",
    },
    {
      label: t("adminMenuAssignFlat"),
      path: `${base}/assign-flat`,
      icon: MdApartment,
      group: "COMMUNITY & PROPERTY",
      module: "resident",
      action: "create",
    },
    {
      label: t("adminManageProperty"),
      path: `${base}/property`,
      icon: MdApartment,
      group: "COMMUNITY & PROPERTY",
      module: "property",
    },
    {
      label: t("adminMenuParking"),
      path: `${base}/parking-slots`,
      icon: FaParking,
      group: "COMMUNITY & PROPERTY",
      module: "parking_slots",
    },
    {
      label: t("adminMenuFlatHistory"),
      path: `${base}/flat-history`,
      icon: MdVerified,
      group: "COMMUNITY & PROPERTY",
      module: "flat_history",
    },
    {
      label: t("adminMenuTenantApprovals"),
      path: `${base}/tenant-management`,
      icon: FaUsers,
      group: "COMMUNITY & PROPERTY",
      module: "tenant_management",
    },
    {
      label: t("adminMenuGuards"),
      path: `${base}/guard`,
      icon: FaUserShield,
      group: "SECURITY & LOGS",
      module: "guard",
    },
    {
      label: t("adminMenuVisitorLogs"),
      path: `${base}/visitor-logs`,
      icon: MdCampaign,
      group: "SECURITY & LOGS",
      module: "visitor_logs",
    },
    {
      label: t("adminMenuCleaningStaff") || "Cleaning Staff",
      path: `${base}/cleaning-staff`,
      icon: MdCleaningServices,
      group: "SECURITY & LOGS",
      module: "cleaning_staff",
    },
    {
      label: t("adminMenuParcels"),
      path: `${base}/parcels`,
      icon: MdInventory2,
      group: "SECURITY & LOGS",
      module: "parcel",
    },
    {
      label: t("adminMenuNotices"),
      path: `${base}/notice`,
      icon: MdCampaign,
      group: "COMMUNICATION",
      module: "notice",
    },
    {
      label: t("adminMenuEvents", "Events"),
      path: `${base}/events`,
      icon: MdCampaign,
      group: "COMMUNICATION",
      module: "events",
    },
    {
      label: t("adminMenuRules", "Rules & Policies"),
      path: `${base}/rules`,
      icon: MdGavel,
      group: "COMMUNICATION",
      module: "rules",
    },
    {
      label: t("adminMenuMeetingMinutes", "Meeting Minutes"),
      path: `${base}/meeting-minutes`,
      icon: MdEventNote,
      group: "COMMUNICATION",
      module: "meeting_minutes",
    },
    {
      label: t("adminMenuComplaints"),
      path: `${base}/complaints`,
      icon: MdReportProblem,
      group: "COMMUNICATION",
      module: "complaints",
    },
    {
      label: t("adminMenuSOS"),
      path: `${base}/emergency`,
      icon: MdSecurity,
      group: "COMMUNICATION",
      module: "emergency",
    },
    {
      label: t("adminMenuAccountant") || "Accountants Directory",
      path: `${base}/accountant`,
      icon: MdAccountBalance,
      group: "FINANCE & BILLS",
      module: "accountant",
    },
    {
      label: t("adminMenuAccounting"),
      path: `${base}/accounting`,
      icon: MdReceiptLong,
      group: "FINANCE & BILLS",
      module: "accounting",
    },
    // Vendor Management navigation is temporarily hidden from the sidebar.
    // Routes and vendor functionality remain available for later re-enabling.
    // {
    //   label: "Overview",
    //   path: `${base}/vendors`,
    //   exact: true,
    //   icon: MdAccountBalance,
    //   group: "Vendor Management",
    //   module: "vendors",
    // },
    // {
    //   label: "All Vendors",
    //   path: `${base}/vendors/all`,
    //   icon: MdAccountBalance,
    //   group: "Vendor Management",
    //   module: "vendors",
    // },
    // {
    //   label: "Vendor Invoices",
    //   path: `${base}/vendors/approvals`,
    //   icon: MdReceiptLong,
    //   group: "Vendor Management",
    //   module: "vendors",
    // },
    // {
    //   label: "Categories",
    //   path: `${base}/vendors/categories`,
    //   icon: MdAccountBalance,
    //   group: "Vendor Management",
    //   module: "vendors",
    // },
    {
      label: t("adminMenuManageBills") || "Billing & Invoices",
      path: `${base}/manage-bills`,
      icon: MdAccountBalance,
      group: "FINANCE & BILLS",
      module: "manage_bills",
    },
    {
      label: t("adminMenuMaintenance"),
      path: `${base}/maintenance`,
      icon: MdBuild,
      group: "FINANCE & BILLS",
      module: "maintenance",
    },
    {
      label: t("adminMenuPayments"),
      path: `${base}/payments`,
      icon: MdPayments,
      group: "FINANCE & BILLS",
      module: "payments",
    },
    {
      label: t("adminMenuAmenities"),
      path: `${base}/amenities`,
      icon: MdVerified,
      group: "SERVICES & REPORTS",
      module: "amenities",
    },
    {
      label: t("adminMenuReports"),
      path: `${base}/reports`,
      icon: MdReportProblem,
      group: "SERVICES & REPORTS",
      module: "reports",
    },
    {
      label: t("adminMenuDocument"),
      path: `${base}/society_documents`,
      icon: MdVerified,
      group: "SERVICES & REPORTS",
      module: "society_documents",
    },
    {
      label: t("masterMenuPropertyType", "Property Type"),
      path: `${base}/master/property-types`,
      icon: MdApartment,
      group: "MASTER",
      module: "property",
    },
    {
      label: t("masterMenuParkingType", "Parking Type"),
      path: `${base}/master/parking-types`,
      icon: MdLocalParking,
      group: "MASTER",
      module: "parking_slots",
    },
    {
      label: t("masterMenuExpenseCat", "Expense Category"),
      path: `${base}/master/expense-categories`,
      icon: MdCategory,
      group: "MASTER",
      module: "expenses",
    },
    {
      label: t("masterMenuMeetingType", "Meeting Type"),
      path: `${base}/master/meeting-types`,
      icon: MdGroups,
      group: "MASTER",
      module: "meeting_minutes",
    },
    {
      label: t("masterMenuShiftPlace", "Guard Shift Location"),
      path: `${base}/master/guard-shift-locations`,
      icon: MdLocationOn,
      group: "MASTER",
      module: "guard",
    },
    {
      label: t("masterMenuNoticeCat", "Notice Category"),
      path: `${base}/master/notice-categories`,
      icon: MdCampaign,
      group: "MASTER",
      module: "notice",
    },
    {
      label: t("masterMenuRuleCat", "Rules & Policies Category"),
      path: `${base}/master/rule-categories`,
      icon: MdGavel,
      group: "MASTER",
      module: "rules",
    },
  ];

  const visibleMenu = menu.filter((item) => {
    if (!item.module) return true;
    const reqAction = item.action || "view";
    return hasPermission(user, item.module, reqAction);
  });

  /* Logout */
  const confirmLogout = () => {
    localStorage.clear();
    navigate("/login", { replace: true });
  };

  return (
    <div
      className="h-screen overflow-hidden bg-app flex admin-root"
      style={{ color: "var(--text-primary)" }}
    >
      {/* ── REUSABLE SIDEBAR ── */}
      <Sidebar
        menu={visibleMenu}
        brandTitle={
          <span className="text-accent">
            {isCommittee ? t("committeePanel") : t("adminPanelLabel")}
            {t("panelSuffix")}
          </span>
        }
        brandSubtitle={isCommittee ? (user?.committee_position || user?.designation || t("sbViewCommittee")) : t("sbViewAdmin")}
        base={base}
        drawerExtra={<RoleSwitcher fullWidth />}
        defaultOpenGroups={["COMMUNICATION", "FINANCE & BILLS", "COMMUNITY & PROPERTY"]}
      />

      {/* ── MAIN CONTENT ── */}
      <div className="main-content-layout min-w-0">
        <AppHeader
          title={null}
          subtitle={null}
          actions={
            <>
              {/* ROLE SWITCHER */}
              <RoleSwitcher />

              {/* SOS button — admin & committee can raise a society-wide SOS */}
              {hasPermission(user, "emergency", "trigger") && (
                <button
                  onClick={() => setShowSOS(true)}
                  className="header-sos-btn"
                  title={t("raiseSos")}
                >
                  <span className="header-sos-pulse-icon"><MdEmergency size={15} /></span>
                  <span className="hidden sm:inline">SOS</span>
                </button>
              )}

              {/* Emergency alert */}
              {alerts.length > 0 && (
                <button
                  onClick={() => setShowEmergency(true)}
                  className="header-action-btn relative bg-red-600! border-red-500! text-white! shadow-md shadow-red-500/30 animate-pulse"
                  title={t("adminActiveEmergencies")}
                >
                  <MdWarning size={18} />
                  <span className="header-sos-count absolute -top-1 -right-1 bg-white text-red-600 text-[10px] font-bold min-w-4.5 h-4.5 flex items-center justify-center rounded-full leading-none px-1">
                    {alerts.length}
                  </span>
                </button>
              )}
            </>
          }
          onLogout={() => setShowLogoutConfirm(true)}
          settingsPath={`${base}/settings`}
        />

        {/* PAGE CONTENT */}
        <main className="flex-1 overflow-y-auto overflow-x-clip scrollbar-hide py-4 sm:py-6 lg:py-8 px-3 sm:px-4 lg:px-6">
          <Outlet />
        </main>
      </div>

      {/* LOGOUT CONFIRM MODAL */}
      {showLogoutConfirm &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center animate-fadeIn"
            style={{
              background: "var(--overlay-bg)",
              backdropFilter: "blur(6px)",
              zIndex: 1200,
            }}
            onClick={() => setShowLogoutConfirm(false)}
          >
            <div
              className="acct-logout-card p-8 rounded-2xl w-[90%] max-w-sm text-center animate-scaleIn"
              style={{
                background: "var(--modal-bg)",
                border: "1.5px solid var(--glass-border)",
                boxShadow: "var(--shadow-glass)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2
                className="text-lg font-semibold mb-2"
                style={{ color: "var(--text-primary)" }}
              >
                {t("confirmLogout")}
              </h2>
              <p className="text-secondary text-sm mb-6">
                {isCommittee
                  ? "Are you sure you want to logout from the committee member panel?"
                  : t("adminLogoutMsg")}
              </p>
              <div className="flex justify-center gap-4">
                <button onClick={confirmLogout} className="btn-danger">
                  {t("yesLogout")}
                </button>
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="btn-primary"
                >
                  {t("cancel")}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* EMERGENCY MODAL */}
      <AdminEmergencyModal
        alerts={alerts}
        isOpen={showEmergency}
        onClose={() => setShowEmergency(false)}
        refresh={refreshEmergencies}
      />

      {/* SOS MODAL */}
      <SOSModal
        key={String(showSOS)}
        isOpen={showSOS}
        onClose={() => setShowSOS(false)}
        onRefresh={refreshEmergencies}
        alerts={alerts}
        senderLabel="sosSenderSOS"
        modalTitle="sosSocietySOSCenter"
      />
    </div>
  );
}

export default function AdminLayout() {
  return (
    <LanguageProvider role="admin">
      <AdminLayoutInner />
    </LanguageProvider>
  );
}
