import { useEffect, useState, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../../context/LanguageContext";
import { AuthContext } from "../../context/AuthContext";
import { hasPermission, isCommitteeMember } from "../../utils/permissions";
import API from "../../services/api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import {
  MdReportProblem,
  MdRefresh,
  MdCampaign,
  MdChevronRight,
  MdDashboard,
  MdOutlinePayments,
  MdApartment,
} from "react-icons/md";
import { FaUsers, FaParking, FaShieldAlt } from "react-icons/fa";
import PanelHero from "../../components/common/PanelHero";
import StatCard from "../../components/common/StatCard";
import QuickLink from "../../components/common/QuickLink";
import CreditedDebitedChart from "../../components/accounting/CreditedDebitedChart";
import PropertyOccupancyChart from "../../components/dashboard/PropertyOccupancyChart";
import ParkingUtilizationChart from "../../components/dashboard/ParkingUtilizationChart";

/* ── SKELETON LOADER ── */
function DashboardSkeleton() {
  return (
    <div className="space-y-6 w-full min-w-0 animate-pulse">
      {/* Hero Skeleton */}
      <div className="bg-card/40 border border-glass-border rounded-[18px] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-[54px] h-[54px] bg-white/10 rounded-[17px] shrink-0" />
          <div className="space-y-2">
            <div className="h-4 w-40 bg-white/10 rounded" />
            <div className="h-3 w-56 bg-white/5 rounded" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-32 bg-white/10 rounded-[10px]" />
          <div className="h-8 w-24 bg-white/10 rounded-[10px]" />
        </div>
      </div>

      {/* KPI Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card/40 border border-glass-border rounded-2xl p-5 space-y-4">
            <div className="flex justify-between items-center">
              <div className="h-4 w-24 bg-white/10 rounded" />
              <div className="w-10 h-10 bg-white/10 rounded-xl" />
            </div>
            <div className="h-8 w-16 bg-white/15 rounded-lg" />
            <div className="h-3 w-32 bg-white/5 rounded" />
          </div>
        ))}
      </div>

      {/* Charts Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-card/40 border border-glass-border rounded-2xl p-6 h-80 flex flex-col justify-between">
          <div className="h-5 w-40 bg-white/10 rounded" />
          <div className="w-36 h-36 mx-auto rounded-full bg-white/5 border-4 border-white/10" />
          <div className="flex justify-center gap-4">
            <div className="h-3 w-16 bg-white/10 rounded" />
            <div className="h-3 w-16 bg-white/10 rounded" />
          </div>
        </div>
        <div className="bg-card/40 border border-glass-border rounded-2xl p-6 h-80 flex flex-col justify-between">
          <div className="h-5 w-40 bg-white/10 rounded" />
          <div className="h-48 w-full bg-white/5 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { t } = useLang();
  const navigate = useNavigate();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getSocietyId = () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return null;
      return JSON.parse(atob(token.split(".")[1])).society_id;
    } catch {
      return null;
    }
  };

  const societyId = getSocietyId();

  const loadDashboardData = async () => {
    if (!societyId) {
      setError("dashSocietyIdMissing");
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await API.get("/dashboard/stats");
      setStats(res.data);
    } catch (err) {
      console.error("Failed to load dashboard data", err);
      setError("dashLoadError");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, []);

  const residents = stats?.residents ?? 0;
  const guards = stats?.guards ?? 0;
  const openComplaints = stats?.openComplaints ?? 0;
  const totalFlats = stats?.totalFlats ?? 0;
  const occupiedFlats = stats?.occupiedFlats ?? 0;
  const vacantFlats = stats?.vacantFlats ?? 0;

  const chartData = [
    { name: t("dashResidents") || "Residents", value: residents, color: "#22d3ee" },
    { name: t("dashGuards") || "Guards", value: guards, color: "#3b82f6" },
    { name: t("dashOpenComplaints") || "Complaints", value: openComplaints, color: "#fb7185" },
    { name: t("dashTotalFlats") || "Total Flats", value: totalFlats, color: "#a78bfa" },
  ];

  const quickLinks = [
    {
      id: "residents",
      title: t("navResidents") || "Manage Residents",
      desc: t("dashQuickResidentsDesc") || "Directory, approvals & tenant management",
      icon: FaUsers,
      path: "/admin/resident",
      color: "#2563EB",
      bg: "rgba(37, 99, 235, 0.15)",
      badge: t("dashBadgeDirectory") || "Directory",
      badgeColor: "bg-blue-600 text-white",
    },
    {
      id: "complaints",
      title: t("dashOpenComplaints") || "Open Complaints",
      desc: t("dashQuickComplaintsDesc") || "Review, assign & resolve member issues",
      icon: MdReportProblem,
      path: "/admin/complaints",
      color: "#F43F5E",
      bg: "rgba(244, 63, 94, 0.15)",
      badge: openComplaints > 0
        ? (t("dashBadgeOpenCount", { count: openComplaints }) || `${openComplaints} Open`)
        : (t("dashBadgeComplaints") || "Complaints"),
      badgeColor: openComplaints > 0 ? "bg-rose-600 text-white" : "bg-rose-600/80 text-white",
    },
    {
      id: "accounting",
      title: t("navAccounting") || "Billing & Finance",
      desc: t("dashQuickAccountingDesc") || "Invoices, payments, expense & ledger books",
      icon: MdOutlinePayments,
      path: "/admin/accounting",
      color: "#16A34A",
      bg: "rgba(22, 163, 74, 0.15)",
      badge: t("dashBadgeFinance") || "Finance",
      badgeColor: "bg-emerald-600 text-white",
    },
    {
      id: "parking",
      title: t("navParking") || "Parking Bays",
      desc: t("dashQuickParkingDesc") || "Slot allocation, vehicles & vehicle plates",
      icon: FaParking,
      path: "/admin/parking-slots",
      color: "#9333EA",
      bg: "rgba(147, 51, 234, 0.15)",
      badge: t("dashBadgeSlots") || "Slots",
      badgeColor: "bg-purple-600 text-white",
    },
    {
      id: "notices",
      title: t("navNotices") || "Notice Broadcast",
      desc: t("dashQuickNoticesDesc") || "Publish circulars & announcements",
      icon: MdCampaign,
      path: "/admin/notice",
      color: "#D97706",
      bg: "rgba(217, 119, 6, 0.15)",
      badge: t("dashBadgeCircular") || "Circular",
      badgeColor: "bg-amber-600 text-white",
    },
    {
      id: "emergency",
      title: t("navEmergency") || "Emergency Hub",
      desc: t("dashQuickEmergencyDesc") || "Security alert center & SOS contacts",
      icon: FaShieldAlt,
      path: "/admin/emergency",
      color: "#DC2626",
      bg: "rgba(220, 38, 38, 0.15)",
      badge: t("dashBadgeEmergency") || "Alert",
      badgeColor: "bg-red-600 text-white",
    },
  ];

  const { user } = useContext(AuthContext);
  const isCommittee = isCommitteeMember(user);
  const quickLinkModuleMap = {
    residents: "resident",
    complaints: "complaints",
    accounting: "accounting",
    parking: "parking_slots",
    notices: "notice",
    emergency: "emergency",
  };
  const visibleQuickLinks = quickLinks.filter((item) => {
    const mod = quickLinkModuleMap[item.id];
    return !mod || hasPermission(user, mod);
  });
  const canViewAccounting = hasPermission(user, "accounting");

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="bg-red-500/10 border border-red-500/30 rounded-2xl p-6 text-red-500 flex flex-col sm:flex-row items-center justify-between gap-4 max-w-2xl mx-auto my-8">
        <div className="flex items-center gap-3">
          <MdReportProblem size={24} className="shrink-0" />
          <p className="font-medium text-sm">{t(error)}</p>
        </div>
        <button
          onClick={loadDashboardData}
          className="btn-primary flex items-center gap-2 px-4 py-2 text-xs font-semibold shrink-0"
        >
          <MdRefresh size={16} />
          {t("dashRetryLoading")}
        </button>
      </div>
    );
  }

  return (
    <div className="dash-kpi-scope space-y-6 w-full min-w-0 max-w-400 mx-auto pb-8">
      {/* ── 1. DASHBOARD HERO HEADER ── */}
      <PanelHero societyName={stats?.societyName} />

      {/* ── 2. KEY METRICS KPI CARDS (4 CARDS: 2 IN A ROW) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
        <StatCard
          variant="sheen"
          tone="brand"
          icon={FaUsers}
          value={residents}
          label={t("dashResidents") || "Residents"}
          onClick={hasPermission(user, "resident") ? () => navigate("/admin/resident") : undefined}
        />

        <StatCard
          variant="sheen"
          tone="success"
          icon={FaShieldAlt}
          value={guards}
          label={t("dashGuards") || "Guards"}
          onClick={hasPermission(user, "guard") ? () => navigate("/admin/guard") : undefined}
        />

        <StatCard
          variant="sheen"
          tone="warning"
          icon={MdReportProblem}
          value={openComplaints}
          label={t("dashOpenComplaints") || "Open Complaints"}
          onClick={hasPermission(user, "complaints") ? () => navigate("/admin/complaints") : undefined}
        />

        <StatCard
          variant="sheen"
          tone="info"
          icon={MdApartment}
          value={totalFlats}
          label={t("dashTotalFlats") || "Total Flats"}
          onClick={hasPermission(user, "property") ? () => navigate("/admin/property") : undefined}
        />
      </div>


      {/* ── 3. QUICK LINKS OPERATIONS HUB (4 DISTINCT COLOR CARDS: 2 IN A ROW) ── */}
      <div className="bg-card border border-glass-border rounded-2xl p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <MdDashboard size={18} className="text-accent" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-primary">
                {t("dashQuickLinks") || "Quick Operations"}
              </h2>
              <p className="text-xs text-secondary">
                {t("dashQuickLinksSub") || "1-Click administrative operations & tools"}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {visibleQuickLinks.slice(0, 4).map((action, idx) => (
            <QuickLink
              key={action.id}
              title={action.title}
              desc={action.desc}
              icon={action.icon}
              badge={action.badge}
              badgeColor={action.badgeColor}
              color={action.color}
              bg={action.bg}
              path={action.path}
              onClick={action.onClick}
              style={{ animationDelay: `${idx * 60}ms` }}
            />
          ))}
        </div>
      </div>


      {/* ── 4. MAIN ANALYTICS CHARTS (2 COLUMNS: OCCUPANCY & PARKING) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full min-w-0">
        <PropertyOccupancyChart data={stats?.occupancy} loading={loading} />
        <ParkingUtilizationChart data={stats?.parking} loading={loading} />
      </div>

      {/* ── 5. FINANCIAL OVERVIEW ── */}
      <CreditedDebitedChart linkTo="/admin/accounting" />
    </div>
  );
}