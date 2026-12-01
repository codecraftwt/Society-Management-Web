import { useEffect, useState, useContext, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { MdOutlineReceiptLong, MdRefresh, MdArrowForward, MdLockOutline } from "react-icons/md";
import { getChartData } from "../../services/accountingService";
import { useLang } from "../../context/LanguageContext";
import { AuthContext } from "../../context/AuthContext";
import { hasPermission } from "../../utils/permissions";
import Select from "../common/Select";

const MONTH_KEYS = {
  Jan: "monthJan", Feb: "monthFeb", Mar: "monthMar", Apr: "monthApr",
  May: "monthMay", Jun: "monthJun", Jul: "monthJul", Aug: "monthAug",
  Sep: "monthSep", Oct: "monthOct", Nov: "monthNov", Dec: "monthDec",
};

const CURRENCY = (v) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(v) || 0);

export default function CreditedDebitedChart({ linkTo, fullWidth }) {
  const navigate = useNavigate();
  const { t } = useLang();
  const { user } = useContext(AuthContext);
  const canViewAccounting = hasPermission(user, "accounting");
  const [data, setData] = useState(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [error, setError] = useState("");
  const [forbidden, setForbidden] = useState(false);

  const loadChart = useCallback(async () => {
    if (!canViewAccounting) {
      setForbidden(true);
      setError("");
      setData(null);
      return;
    }

    try {
      setForbidden(false);
      setError("");
      const res = await getChartData({ year }, { silentForbidden: true });
      setData(res);
    } catch (e) {
      if (e?.response?.status === 403 || e?.response?.data?.code === "PERMISSION_DENIED") {
        setForbidden(true);
        setError("");
        return;
      }
      console.error("Failed to load financial chart", e);
      setError(t("chartLoadError"));
    }
  }, [year, t, canViewAccounting]);

  useEffect(() => {
    loadChart();
  }, [loadChart]);

  const months = data?.months || [];
  const chartData = months.map((m) => ({
    name: t(MONTH_KEYS[m.label] || m.label),
    credited: m.credited,
    debited: m.debited,
  }));
  const creditedLabel = t("chartCredited");
  const debitedLabel = t("chartDebited");

  return (
    <div
      className={`bg-card p-5 sm:p-6 rounded-xl shadow border ${fullWidth ? "" : "h-full"} min-w-0`}
      style={{ borderColor: "var(--glass-border)" }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <MdOutlineReceiptLong size={18} style={{ color: "var(--accent)" }} />
          <div>
            <h3 className="font-semibold" style={{ color: "var(--text-primary)" }}>
              {t("chartCreditedVsDebited")}
            </h3>
            <p className="text-xs text-secondary">{t("chartMonthlyIncomeVsExpenses", { year })}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="shrink-0" style={{ width: 108 }}>
            <Select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              searchable={false}
              className="text-xs font-semibold"
              style={{
                height: 34,
                minHeight: 34,
                padding: "0 0.6rem",
                background: "var(--card-inner-bg)",
                borderColor: "var(--glass-border)",
                color: "var(--text-primary)",
                borderRadius: 10,
              }}
              options={[
                new Date().getFullYear() - 1,
                new Date().getFullYear(),
                new Date().getFullYear() + 1,
              ].map((y) => ({ value: y, label: String(y) }))}
            />
          </div>
          {linkTo && !forbidden && (
            <button
              onClick={() => navigate(linkTo)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              {t("chartDetails")} <MdArrowForward size={13} />
            </button>
          )}
        </div>
      </div>

      {forbidden ? (
        <div
          className="h-64 flex flex-col items-center justify-center text-center gap-2 px-4 rounded-xl border"
          style={{ background: "var(--card-inner-bg)", borderColor: "var(--glass-border)" }}
        >
          <div className="w-10 h-10 rounded-full flex items-center justify-center bg-rose-500/15 text-rose-500">
            <MdLockOutline size={20} />
          </div>
          <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
            {t("accessDeniedTitle", "Access Denied")}
          </p>
          <p className="text-xs text-secondary max-w-sm">
            {t("chartAccessDeniedDesc", "You don't have permission to view this financial chart.")}
          </p>
        </div>
      ) : error ? (
        <div className="flex items-center justify-between gap-3 py-10 px-4 rounded-xl" style={{ background: "var(--card-inner-bg)" }}>
          <p className="text-sm" style={{ color: "var(--danger)" }}>
            {error}
          </p>
          <button
            onClick={loadChart}
            className="inline-flex items-center gap-1.5 text-xs font-semibold btn-primary px-3 py-1.5 rounded-lg"
          >
            <MdRefresh size={13} /> {t("chartRetry")}
          </button>
        </div>
      ) : !data ? (
        <div className="h-64 flex items-center justify-center text-secondary text-sm animate-pulse">
          {t("chartLoading")}
        </div>
      ) : (
        <div className="w-full h-64 min-h-0">
          <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={220}>
            <BarChart data={chartData} barCategoryGap={8}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--glass-border)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 11, fill: "var(--text-secondary)" }}
                axisLine={{ stroke: "var(--glass-border)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--text-secondary)" }}
                axisLine={{ stroke: "var(--glass-border)" }}
                tickLine={false}
                tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))}
              />
              <Tooltip
                formatter={(v, name) => [CURRENCY(v), name]}
                cursor={{ fill: "rgba(255,255,255,0.03)" }}
                contentStyle={{
                  background: "var(--card-bg)",
                  borderColor: "var(--glass-border)",
                  borderRadius: "12px",
                  color: "var(--text-primary)",
                  fontSize: "12px",
                  fontWeight: "600",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "11px" }} />
              <Bar dataKey="credited" name={creditedLabel} fill="#6366f1" radius={[5, 5, 0, 0]} />
              <Bar dataKey="debited" name={debitedLabel} fill="#fb7185" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
