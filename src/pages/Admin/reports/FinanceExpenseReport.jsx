import { useEffect, useMemo, useState, useContext } from "react";
import {
  MdAccountBalance,
  MdArrowDownward,
  MdArrowUpward,
  MdPictureAsPdf,
  MdTableChart,
  MdSearch,
  MdPayments,
  MdTrendingUp,
  MdTrendingDown,
  MdAccountBalanceWallet,
  MdCalendarToday,
  MdFilterList,
} from "react-icons/md";
import API from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";
import StatCard from "../../../components/common/StatCard";
import Select from "../../../components/common/Select";
import CustomDatePicker from "../../../components/common/CustomDatePicker";
import GlobalTable from "../../../components/common/GlobalTable";
import { exportFinanceReportPDF } from "../../../utils/exportPDF";
import { exportFinanceReportExcel } from "../../../utils/exportExcel";

const money = (v) =>
  `₹${Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (v) =>
  v
    ? new Date(v).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

function resolveBankMeta(r) {
  const accountType = String(r.account_type || "LEGACY").toUpperCase();
  if (accountType === "CASH") {
    return {
      bankKey: r.financial_account_id ? `ACC_${r.financial_account_id}` : "CASH",
      bankLabel: "Cash in Hand",
      bankName: "Cash",
      accountType: "CASH",
      accountTypeLabel: "Cash",
      maskedNumber: "CASH",
    };
  }

  const bankName = r.bank_name || r.financialAccount?.bank_name || "";
  const rawAccountName =
    r.account_name && r.account_name !== "Legacy / Unassigned"
      ? r.account_name
      : r.financialAccount?.account_name || "";
  const accountName =
    accountType === "SUMMARY" || rawAccountName === "All Accounts"
      ? "Opening Balance"
      : rawAccountName;
  const maskedNumber =
    r.masked_account_number || r.financialAccount?.masked_account_number || "";

  let bankLabel = "Legacy / Unassigned";
  if (accountType === "SUMMARY") {
    bankLabel = "Opening Balance";
  } else if (bankName && accountName && bankName.toLowerCase() !== accountName.toLowerCase()) {
    bankLabel = `${bankName} (${accountName})`;
  } else if (bankName) {
    bankLabel = bankName;
  } else if (accountName) {
    bankLabel = accountName;
  }

  const bankKey = r.financial_account_id
    ? `ACC_${r.financial_account_id}`
    : accountType === "SUMMARY"
    ? "OPENING"
    : bankName || accountName
    ? `NAME_${bankLabel}`
    : "LEGACY";

  return {
    bankKey,
    bankLabel,
    bankName: bankName || accountName || "Legacy / Unassigned",
    accountType,
    accountTypeLabel:
      accountType === "SUMMARY"
        ? "Opening"
        : accountType === "LEGACY"
        ? "Legacy"
        : accountType.charAt(0) + accountType.slice(1).toLowerCase(),
    maskedNumber,
  };
}

function FinanceSummaryCards({ summary }) {
  const { totalIncome, totalExpense, netBalance, cashInHand, cashExpense } = summary;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-3.5">
      <StatCard
        variant="sheen"
        tone="success"
        icon={MdTrendingUp}
        value={money(totalIncome)}
        label="Total Income"
        description="Money received by society"
      />
      <StatCard
        variant="sheen"
        tone="danger"
        icon={MdTrendingDown}
        value={money(totalExpense)}
        label="Total Expense"
        description="Total money paid out"
      />
      <StatCard
        variant="sheen"
        tone={netBalance >= 0 ? "brand" : "danger"}
        icon={MdAccountBalance}
        value={money(netBalance)}
        label="Net Balance"
        description="Total income minus expense"
      />
      <StatCard
        variant="sheen"
        tone="info"
        icon={MdAccountBalanceWallet}
        value={money(cashInHand)}
        label="Total Cash in Hand"
        description="Available cash balance"
      />
      <StatCard
        variant="sheen"
        tone="warning"
        icon={MdPayments}
        value={money(cashExpense)}
        label="Total Cash Expense"
        description="Paid out via cash"
      />
    </div>
  );
}

export default function FinanceExpenseReport() {
  const { user } = useContext(AuthContext);
  const isSuperAdmin =
    String(user?.activeRole || user?.role || "").toUpperCase() === "SUPER_ADMIN";

  const [societies, setSocieties] = useState([]);
  const [societyId, setSocietyId] = useState(
    () => localStorage.getItem("superadmin_society_filter") || "ALL"
  );
  const [societyName, setSocietyName] = useState(
    () => user?.society_name || user?.society?.name || "Society"
  );

  const [ledger, setLedger] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [type, setType] = useState("ALL");
  const [bankFilter, setBankFilter] = useState("ALL");
  const [datePreset, setDatePreset] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  useEffect(() => {
    if (isSuperAdmin) {
      API.get("/societies")
        .then((res) => setSocieties(res.data || []))
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    let active = true;
    const params = { page: 1, limit: 1000 };
    if (isSuperAdmin && societyId !== "ALL") params.society_id = societyId;

    Promise.resolve()
      .then(() => {
        if (!active) return null;
        setLoading(true);
        setError("");
        return Promise.all([
          API.get("/account/ledger", { params }),
          API.get("/expenses", { params }),
          API.get("/financial-accounts", { params }).catch(() => ({ data: { data: [] } })),
        ]);
      })
      .then((results) => {
        if (!active || !results) return;
        const [ledgerRes, expRes, accRes] = results;
        setLedger(ledgerRes.data?.data || []);
        if (ledgerRes.data?.society_name) {
          setSocietyName(ledgerRes.data.society_name);
        }
        setExpenses(expRes.data?.data || []);
        setAccounts(accRes.data?.data || []);
      })
      .catch((e) => {
        if (active) {
          setError(e.response?.data?.message || "Unable to load finance report.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isSuperAdmin, societyId]);

  const enrichedRows = useMemo(() => {
    const expenseMap = new Map(expenses.map((e) => [String(e.id), e]));
    return ledger
      .map((r) => {
        const exp =
          r.source === "EXPENSE"
            ? expenseMap.get(String(r.reference_id || r.expense_id))
            : null;
        const detail = r.detail || {};
        const party =
          exp?.pay_to ||
          detail.payer_name ||
          detail.booker_name ||
          r.party_name ||
          (r.source === "OPENING" ? "Opening balance" : "—");

        const bankMeta = resolveBankMeta(r);
        const dateVal = r.entry_date || r.created_at;

        return {
          ...r,
          ...bankMeta,
          direction: r.type === "CREDIT" ? "CREDIT" : "DEBIT",
          label:
            exp?.reason ||
            detail.title ||
            detail.amenity_name ||
            r.description ||
            r.source ||
            "Ledger entry",
          party,
          formattedDate: formatDate(dateVal),
        };
      })
      .sort(
        (a, b) =>
          new Date(b.entry_date || b.created_at || 0) -
          new Date(a.entry_date || a.created_at || 0)
      );
  }, [ledger, expenses]);

  const activeDateRange = useMemo(() => {
    const today = new Date();
    const toIso = (d) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    if (datePreset === "THIS_MONTH") {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: toIso(start), to: toIso(today), label: "Current Month" };
    }
    if (datePreset === "LAST_3_MONTHS") {
      const start = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      return { from: toIso(start), to: toIso(today), label: "Last 3 Months" };
    }
    if (datePreset === "CUSTOM") {
      let from = fromDate || "";
      let to = toDate || "";
      if (from && to && from > to) {
        [from, to] = [to, from];
      }
      const label =
        from && to
          ? `${from} to ${to}`
          : from
          ? `From ${from}`
          : to
          ? `Up to ${to}`
          : "Custom Period";
      return { from, to, label };
    }
    return { from: "", to: "", label: "All Time" };
  }, [datePreset, fromDate, toDate]);

  const dateFilteredRows = useMemo(() => {
    const { from, to } = activeDateRange;
    if (!from && !to) return enrichedRows;
    return enrichedRows.filter((r) => {
      const raw = r.entry_date || r.created_at;
      if (!raw) return false;
      const dStr = new Date(raw).toISOString().slice(0, 10);
      if (from && dStr < from) return false;
      if (to && dStr > to) return false;
      return true;
    });
  }, [enrichedRows, activeDateRange]);

  const bankBreakdown = useMemo(() => {
    const map = new Map();

    // Seed from financial accounts so accounts with 0 entries in the period still show balance
    accounts.forEach((acc) => {
      const meta = resolveBankMeta({
        financial_account_id: acc.id,
        account_name: acc.account_name,
        account_type: acc.account_type,
        bank_name: acc.bank_name,
        masked_account_number: acc.masked_account_number,
      });
      map.set(meta.bankKey, {
        bankKey: meta.bankKey,
        displayName: meta.bankLabel,
        bankName: meta.bankName,
        accountType: meta.accountType,
        accountTypeLabel: meta.accountTypeLabel,
        maskedNumber: meta.maskedNumber,
        income: 0,
        expense: 0,
        currentBalance: Number(acc.current_balance || 0),
        hasLiveBalance: true,
        count: 0,
      });
    });

    dateFilteredRows.forEach((r) => {
      if (!map.has(r.bankKey)) {
        map.set(r.bankKey, {
          bankKey: r.bankKey,
          displayName: r.bankLabel,
          bankName: r.bankName,
          accountType: r.accountType,
          accountTypeLabel: r.accountTypeLabel,
          maskedNumber: r.maskedNumber,
          income: 0,
          expense: 0,
          currentBalance: 0,
          hasLiveBalance: false,
          count: 0,
        });
      }
      const entry = map.get(r.bankKey);
      const amt = Number(r.amount || 0);
      if (r.direction === "CREDIT") entry.income += amt;
      else entry.expense += amt;
      entry.count += 1;
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        balance: item.hasLiveBalance
          ? item.currentBalance
          : item.income - item.expense,
      }))
      .sort((a, b) => {
        if (a.accountType === "CASH" && b.accountType !== "CASH") return -1;
        if (b.accountType === "CASH" && a.accountType !== "CASH") return 1;
        return b.income + b.expense - (a.income + a.expense);
      });
  }, [dateFilteredRows, accounts]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dateFilteredRows
      .filter((r) => type === "ALL" || r.direction === type)
      .filter((r) => bankFilter === "ALL" || r.bankKey === bankFilter)
      .filter(
        (r) =>
          !q ||
          `${r.label} ${r.party} ${r.source} ${r.bankLabel} ${r.maskedNumber}`
            .toLowerCase()
            .includes(q)
      );
  }, [dateFilteredRows, type, bankFilter, search]);

  const summary = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let cashIncome = 0;
    let cashExpense = 0;

    rows.forEach((r) => {
      const amt = Number(r.amount || 0);
      if (r.direction === "CREDIT") {
        totalIncome += amt;
        if (r.accountType === "CASH") cashIncome += amt;
      } else {
        totalExpense += amt;
        if (r.accountType === "CASH") cashExpense += amt;
      }
    });

    const cashAccounts = accounts.filter(
      (a) => String(a.account_type || "").toUpperCase() === "CASH"
    );
    const cashInHand =
      cashAccounts.length > 0 && !(isSuperAdmin && societyId === "ALL")
        ? cashAccounts.reduce((s, a) => s + Number(a.current_balance || 0), 0)
        : cashIncome - cashExpense;

    return {
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      cashInHand,
      cashExpense,
    };
  }, [rows, accounts, isSuperAdmin, societyId]);

  const activeBankLabel = useMemo(() => {
    if (bankFilter === "ALL") return "All Banks & Cash";
    return (
      bankBreakdown.find((b) => b.bankKey === bankFilter)?.displayName ||
      "Selected Account"
    );
  }, [bankFilter, bankBreakdown]);

  const filterSummary = useMemo(() => {
    const parts = [];
    if (datePreset !== "ALL") parts.push(`Period: ${activeDateRange.label}`);
    if (type !== "ALL") parts.push(type === "CREDIT" ? "Credits Only (Income)" : "Debits Only (Expense)");
    if (bankFilter !== "ALL") parts.push(`Account: ${activeBankLabel}`);
    if (search.trim()) parts.push(`Search: "${search.trim()}"`);
    return parts.join(" | ");
  }, [datePreset, activeDateRange.label, type, bankFilter, activeBankLabel, search]);

  const hasActiveFilters = Boolean(
    datePreset !== "ALL" || type !== "ALL" || bankFilter !== "ALL" || search.trim()
  );

  const clearAllFilters = () => {
    setDatePreset("ALL");
    setFromDate("");
    setToDate("");
    setType("ALL");
    setBankFilter("ALL");
    setSearch("");
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  const columns = useMemo(
    () => [
      {
        key: "date",
        header: "Date",
        render: (r) => (
          <span className="text-[13px] font-medium text-secondary whitespace-nowrap">
            {r.formattedDate}
          </span>
        ),
      },
      {
        key: "type",
        header: "Type",
        render: (r) => {
          const isCredit = r.direction === "CREDIT";
          return (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide border whitespace-nowrap ${
                isCredit
                  ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
                  : "bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25"
              }`}
            >
              {isCredit ? <MdArrowUpward size={13} /> : <MdArrowDownward size={13} />}
              {isCredit ? "Credit" : "Debit"}
            </span>
          );
        },
      },
      {
        key: "bank",
        header: "Bank / Account",
        render: (r) => {
          const isCash = r.accountType === "CASH";
          const isOpening = r.accountType === "SUMMARY";
          const isLegacy = r.accountType === "LEGACY";
          return (
            <div className="flex flex-col gap-0.5">
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold border whitespace-nowrap ${
                  isCash
                    ? "bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20"
                    : isOpening
                    ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                    : isLegacy
                    ? "bg-slate-500/10 text-secondary border-glass-border"
                    : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20"
                }`}
              >
                {isCash ? (
                  <MdPayments size={13} />
                ) : isOpening ? (
                  <MdAccountBalanceWallet size={13} />
                ) : (
                  <MdAccountBalance size={13} />
                )}
                {r.bankLabel}
              </span>
              {r.maskedNumber && !isCash && !isOpening && (
                <span className="text-[11px] text-secondary pl-1 tabular-nums">
                  {r.maskedNumber}
                </span>
              )}
            </div>
          );
        },
      },
      {
        key: "source",
        header: "Source",
        render: (r) => (
          <span className="inline-flex items-center rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-secondary border border-glass-border whitespace-nowrap">
            {r.source || "—"}
          </span>
        ),
      },
      {
        key: "particulars",
        header: "Particulars",
        render: (r) => (
          <span className="text-[13.5px] font-semibold text-primary leading-snug">
            {r.label}
          </span>
        ),
      },
      {
        key: "party",
        header: "Party",
        render: (r) => (
          <span className="text-[13px] text-secondary">{r.party}</span>
        ),
      },
      {
        key: "amount",
        header: "Amount",
        align: "right",
        render: (r) => {
          const isCredit = r.direction === "CREDIT";
          return (
            <span
              className={`text-[13.5px] font-bold whitespace-nowrap tabular-nums ${
                isCredit ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
              }`}
            >
              {isCredit ? "+" : "−"}
              {money(r.amount)}
            </span>
          );
        },
      },
      {
        key: "balance",
        header: "Balance",
        align: "right",
        render: (r) => (
          <span className="text-[13.5px] font-semibold text-primary whitespace-nowrap tabular-nums">
            {money(r.running_balance)}
          </span>
        ),
      },
    ],
    []
  );

  const exportMeta = useMemo(
    () => ({
      generatedBy: user?.name || "Admin",
      roleLabel: user?.activeRole || user?.role || "Society Admin",
    }),
    [user]
  );

  const dateStamp = new Date().toISOString().slice(0, 10);

  const doPdf = () =>
    exportFinanceReportPDF({
      societyName,
      title: "Finance, Bank & Expense Statement",
      filterSummary,
      summary,
      bankBreakdown,
      records: rows,
      fileName: `Finance_Expense_Report_${dateStamp}`,
      meta: exportMeta,
    });

  const doExcel = () =>
    exportFinanceReportExcel({
      societyName,
      filterSummary,
      summary,
      bankBreakdown,
      records: rows,
      fileName: `Finance_Expense_Report_${dateStamp}`,
      meta: exportMeta,
    });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-accent/15 text-accent border border-accent/25">
            <MdAccountBalance size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold">Finance & Expense Report</h2>
            <p className="text-xs text-secondary mt-1">
              Society income, expenses, cash position & bank-wise ledger
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isSuperAdmin && (
            <select
              className="input text-xs"
              value={societyId}
              onChange={(e) => {
                setSocietyId(e.target.value);
                localStorage.setItem("superadmin_society_filter", e.target.value);
              }}
            >
              <option value="ALL">All Societies</option>
              {societies.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <button
            onClick={doExcel}
            disabled={!rows.length && !bankBreakdown.length}
            className="btn-export flex items-center gap-1.5 px-3 py-2 text-xs font-bold"
          >
            <MdTableChart size={16} /> Excel
          </button>
          <button
            onClick={doPdf}
            disabled={!rows.length && !bankBreakdown.length}
            className="btn-export flex items-center gap-1.5 px-3 py-2 text-xs font-bold"
          >
            <MdPictureAsPdf size={16} /> PDF
          </button>
        </div>
      </div>

      {/* 5 Summary KPI Cards */}
      <FinanceSummaryCards summary={summary} />

      {/* Search, Filters & Ledger Table */}
      <div className="bg-card border border-glass-border rounded-2xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col lg:flex-row gap-3 justify-between lg:items-center">
            <div className="relative w-full lg:max-w-sm">
              <MdSearch
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-accent"
                size={18}
              />
              <input
                className="input w-full h-10 text-sm rounded-xl border-glass-border bg-surface/70 focus:border-accent focus:ring-2 focus:ring-accent/15 transition-all"
                style={{ paddingLeft: "2.5rem", paddingRight: "2.25rem" }}
                placeholder="Search particulars, party, bank or source"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary hover:text-accent transition-colors"
                >
                  ×
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Type Filter Dropdown */}
              <div className="w-40">
                <Select
                  className="input h-10 text-xs"
                  value={type}
                  icon={<MdFilterList size={16} />}
                  onChange={(e) => setType(e.target.value)}
                >
                  <option value="ALL">All Entries</option>
                  <option value="CREDIT">Credit Only</option>
                  <option value="DEBIT">Debit Only</option>
                </Select>
              </div>

              {/* Date Period Preset */}
              <div className="w-44">
                <Select
                  className="input h-10 text-xs"
                  value={datePreset}
                  icon={<MdCalendarToday size={15} />}
                  onChange={(e) => setDatePreset(e.target.value)}
                >
                  <option value="ALL">All Time</option>
                  <option value="THIS_MONTH">Current Month</option>
                  <option value="LAST_3_MONTHS">Last 3 Months</option>
                  <option value="CUSTOM">Custom Date Range</option>
                </Select>
              </div>

              {/* Bank / Account Filter */}
              <div className="w-52">
                <Select
                  className="input h-10 text-xs"
                  value={bankFilter}
                  icon={<MdAccountBalance size={15} />}
                  onChange={(e) => setBankFilter(e.target.value)}
                >
                  <option value="ALL">All Banks & Cash</option>
                  {bankBreakdown.map((b) => (
                    <option key={b.bankKey} value={b.bankKey}>
                      {b.displayName}
                    </option>
                  ))}
                </Select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="h-10 px-3.5 rounded-xl text-xs font-semibold text-rose-500 bg-rose-500/10 hover:bg-rose-500/15 transition-colors cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {datePreset === "CUSTOM" && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div className="w-44">
                <CustomDatePicker
                  value={fromDate}
                  onChange={setFromDate}
                  placeholder="From date"
                />
              </div>
              <span className="text-xs text-secondary">to</span>
              <div className="w-44">
                <CustomDatePicker
                  value={toDate}
                  onChange={setToDate}
                  placeholder="To date"
                />
              </div>
            </div>
          )}
        </div>

        {error ? (
          <div className="py-12 text-center text-sm font-medium text-rose-500">
            {error}
          </div>
        ) : (
          <GlobalTable
            columns={columns}
            data={pagedRows}
            loading={loading}
            loadingRows={8}
            rowKey={(r, idx) => r.id ?? `opening-${idx}`}
            emptyIcon={MdAccountBalance}
            emptyMessage="No finance entries found"
            emptySubtext={
              hasActiveFilters
                ? "Try adjusting your date period, type, bank filter, or search query."
                : "No ledger or expense transactions have been recorded yet."
            }
            page={safePage}
            totalPages={totalPages}
            totalItems={rows.length}
            onPageChange={setPage}
            pageSize={pageSize}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        )}
      </div>
    </div>
  );
}
