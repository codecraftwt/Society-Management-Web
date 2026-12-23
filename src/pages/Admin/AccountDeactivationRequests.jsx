import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
  MdArrowBack,
  MdBlock,
  MdCheck,
  MdClose,
  MdPersonOff,
  MdVisibility,
  MdWarningAmber,
} from "react-icons/md";
import { useLang } from "../../context/LanguageContext";
import StatCard from "../../components/common/StatCard";
import ExpandableSearch from "../../components/common/ExpandableSearch";
import GlobalTable from "../../components/common/GlobalTable";
import GlobalModal from "../../components/common/GlobalModal";
import GlobalConfirmDialog from "../../components/common/GlobalConfirmDialog";
import GlobalButton from "../../components/common/GlobalButton";
import UserAvatar from "../../components/common/UserAvatar";
import {
  approveDeactivationRequest,
  getAdminDeactivationRequestDetail,
  getAdminDeactivationRequests,
  rejectDeactivationRequest,
} from "../../services/accountDeactivationService";

const STATUS_BADGE = {
  PENDING: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30",
  APPROVED: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30",
  REJECTED: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30",
  CANCELLED: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border border-slate-500/30",
};

const ROLE_BADGE = {
  RESIDENT: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  TENANT: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  GUARD: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
  COMMITTEE_MEMBER: "bg-purple-500/15 text-purple-600 dark:text-purple-400",
  ACCOUNTANT: "bg-teal-500/15 text-teal-600 dark:text-teal-400",
  SOCIETY_ADMIN: "bg-rose-500/15 text-rose-600 dark:text-rose-400",
};

export default function AccountDeactivationRequests() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({ ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [detailTarget, setDetailTarget] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [approveTarget, setApproveTarget] = useState(null);
  const [approving, setApproving] = useState(false);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminDeactivationRequests({
        status: statusFilter,
        role: roleFilter,
        search: search.trim() || undefined,
        page,
        limit: 15,
      });
      setRows(Array.isArray(data?.items) ? data.items : []);
      setCounts(data?.counts || { ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, CANCELLED: 0 });
      setTotalPages(Math.max(1, Number(data?.pagination?.pages || 1)));
    } catch (e) {
      setError(e.response?.data?.message || e.message || "Failed to load deactivation requests.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, roleFilter, search, page]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetails = async (row) => {
    setDetailTarget(row);
    setDetailLoading(true);
    try {
      const fresh = await getAdminDeactivationRequestDetail(row.id);
      if (fresh) setDetailTarget(fresh);
    } catch (e) {
      toast.error(e.response?.data?.message || e.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmApprove = async () => {
    if (!approveTarget || approving) return;
    setApproving(true);
    try {
      await approveDeactivationRequest(approveTarget.id);
      toast.success(t("deactApproveSuccess", "Account deactivation approved. User account is now inactive."));
      setApproveTarget(null);
      if (detailTarget?.id === approveTarget.id) setDetailTarget(null);
      await load();
    } catch (e) {
      const msg = e.response?.data?.message || e.message || "Unable to approve deactivation.";
      toast.error(msg);
      if (e.response?.status === 409 && e.response?.data?.data?.blocking_obligations) {
        setDetailTarget({
          ...approveTarget,
          eligibility: {
            eligible: false,
            blocking_obligations: e.response.data.data.blocking_obligations,
            summary: e.response.data.data.summary,
          },
        });
      }
      setApproveTarget(null);
    } finally {
      setApproving(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget || rejecting || !rejectReason.trim()) return;
    setRejecting(true);
    try {
      await rejectDeactivationRequest(rejectTarget.id, rejectReason.trim());
      toast.success(t("deactRejectSuccess", "Account deactivation request rejected."));
      setRejectTarget(null);
      setRejectReason("");
      if (detailTarget?.id === rejectTarget.id) setDetailTarget(null);
      await load();
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || "Unable to reject deactivation request.");
    } finally {
      setRejecting(false);
    }
  };

  const obligations = detailTarget?.eligibility?.blocking_obligations || [];
  const hasBlocking = obligations.length > 0;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header matching Resident Directory */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="ad-page-icon">
            <MdPersonOff size={22} color="#fff" />
          </div>
          <div>
            <h2 className="text-lg font-semibold" style={{ letterSpacing: "-0.02em" }}>
              {t("deactAdminTitle", "Account Deactivation Requests")}
            </h2>
            <p className="text-secondary text-xs mt-0.5">
              {t(
                "deactAdminSubtitle",
                "Review deactivation requests from existing Residents, Tenants, and Guards."
              )}
            </p>
          </div>
        </div>

        <GlobalButton
          variant="secondary"
          icon={MdArrowBack}
          onClick={() => navigate("../resident")}
        >
          {t("backToUsers", "Back to Users")}
        </GlobalButton>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* KPI Stat Cards matching Resident Directory */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label={t("deactFilterPending", "Pending Review")}
          value={counts.PENDING || 0}
          tone="amber"
          interactive
          selected={statusFilter === "PENDING"}
          onClick={() => { setStatusFilter("PENDING"); setPage(1); }}
        />
        <StatCard
          label={t("deactFilterApproved", "Approved")}
          value={counts.APPROVED || 0}
          tone="green"
          interactive
          selected={statusFilter === "APPROVED"}
          onClick={() => { setStatusFilter("APPROVED"); setPage(1); }}
        />
        <StatCard
          label={t("deactFilterRejected", "Rejected")}
          value={counts.REJECTED || 0}
          tone="red"
          interactive
          selected={statusFilter === "REJECTED"}
          onClick={() => { setStatusFilter("REJECTED"); setPage(1); }}
        />
        <StatCard
          label={t("deactFilterAll", "All Requests")}
          value={counts.ALL || 0}
          tone="blue"
          interactive
          selected={statusFilter === "ALL"}
          onClick={() => { setStatusFilter("ALL"); setPage(1); }}
        />
      </div>

      {/* Main Directory Card */}
      <div className="card-theme rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", "RESIDENT", "TENANT", "GUARD", "COMMITTEE_MEMBER", "ACCOUNTANT", "SOCIETY_ADMIN"].map((r) => {
              const active = roleFilter === r;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => { setRoleFilter(r); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? "bg-blue-600 text-white shadow-sm"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {r === "ALL" ? t("all", "All Roles") : r}
                </button>
              );
            })}
          </div>
          <ExpandableSearch
            value={search}
            onChange={(val) => { setSearch(val); setPage(1); }}
            placeholder={t("deactSearchPlaceholder", "Search user name, email, or phone...")}
          />
        </div>

        <GlobalTable
          columns={[
            {
              key: "user",
              header: t("user", "User"),
              render: (r) => (
                <div className="flex items-center gap-2.5">
                  <UserAvatar user={r.user} size={36} />
                  <div>
                    <div className="font-semibold text-sm">{r.user?.name || `User #${r.user_id}`}</div>
                    <div className="text-xs text-secondary">{r.user?.email || r.user?.phone || "—"}</div>
                  </div>
                </div>
              ),
            },
            {
              key: "role",
              header: t("role", "Role"),
              render: (r) => (
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${ROLE_BADGE[r.role_at_request] || "bg-slate-500/15 text-slate-600"}`}>
                  {r.role_at_request}
                </span>
              ),
            },
            {
              key: "flat_unit",
              header: t("flatUnit", "Flat / Unit"),
              render: (r) => <span className="text-sm font-medium">{r.flat_unit || "—"}</span>,
            },
            {
              key: "created_at",
              header: t("deactRequestedOn", "Requested On"),
              render: (r) => (
                <span className="text-sm text-secondary">
                  {r.created_at ? new Date(r.created_at).toLocaleDateString() : "—"}
                </span>
              ),
            },
            {
              key: "obligations",
              header: t("deactObligations", "Obligations"),
              render: (r) => {
                const count = Number(r.eligibility?.summary?.total_count || 0);
                return count > 0 ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                    {count} {t("deactBlocking", "Blocking")}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    {t("deactEligible", "Clear")}
                  </span>
                );
              },
            },
            {
              key: "status",
              header: t("status", "Status"),
              render: (r) => (
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_BADGE[r.status] || "bg-slate-500/15 text-slate-600"}`}>
                  {r.status}
                </span>
              ),
            },
            {
              key: "actions",
              header: t("actions", "Actions"),
              align: "right",
              render: (r) => {
                const blocked = Number(r.eligibility?.summary?.total_count || 0) > 0;
                return (
                  <div className="flex items-center justify-end gap-2">
                    <GlobalButton
                      variant="secondary"
                      size="sm"
                      icon={MdVisibility}
                      onClick={() => openDetails(r)}
                    >
                      {t("view", "View")}
                    </GlobalButton>
                    {r.status === "PENDING" && (
                      <>
                        <GlobalButton
                          variant="success"
                          size="sm"
                          icon={MdCheck}
                          disabled={blocked}
                          title={blocked ? t("deactBlockedTooltip", "Resolve outstanding obligations before approving") : ""}
                          onClick={() => setApproveTarget(r)}
                        >
                          {t("approve", "Approve")}
                        </GlobalButton>
                        <GlobalButton
                          variant="danger"
                          size="sm"
                          icon={MdClose}
                          onClick={() => { setRejectTarget(r); setRejectReason(""); }}
                        >
                          {t("reject", "Reject")}
                        </GlobalButton>
                      </>
                    )}
                  </div>
                );
              },
            },
          ]}
          data={rows}
          loading={loading}
          emptyMessage={t("deactEmpty", "No account deactivation requests found.")}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2 pt-2">
            <GlobalButton variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t("previous", "Previous")}
            </GlobalButton>
            <span className="text-xs font-medium text-secondary px-2">
              {page} / {totalPages}
            </span>
            <GlobalButton variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              {t("next", "Next")}
            </GlobalButton>
          </div>
        )}
      </div>

      {/* Request Details Modal */}
      <GlobalModal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={t("deactDetailTitle", "Account Deactivation Request")}
        subtitle={detailTarget ? `${detailTarget.user?.name || `User #${detailTarget.user_id}`} · ${detailTarget.role_at_request}` : ""}
        icon={MdPersonOff}
        size="lg"
        disableUnsavedWarning
        footer={
          detailTarget?.status === "PENDING" ? (
            <div className="flex justify-end gap-2">
              <GlobalButton
                variant="danger"
                icon={MdClose}
                onClick={() => { setRejectTarget(detailTarget); setRejectReason(""); }}
              >
                {t("deactRejectBtn", "Reject Deactivation")}
              </GlobalButton>
              <GlobalButton
                variant="success"
                icon={MdCheck}
                disabled={hasBlocking || detailLoading}
                onClick={() => setApproveTarget(detailTarget)}
              >
                {t("deactApproveBtn", "Approve Deactivation")}
              </GlobalButton>
            </div>
          ) : null
        }
      >
        {detailTarget && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3">
                {t("deactUserInfo", "User & Request Information")}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div><span className="text-xs text-secondary block">{t("name", "Name")}</span><strong>{detailTarget.user?.name || "—"}</strong></div>
                <div><span className="text-xs text-secondary block">{t("role", "Role")}</span><strong>{detailTarget.role_at_request}</strong></div>
                <div><span className="text-xs text-secondary block">{t("email", "Email")}</span><strong>{detailTarget.user?.email || "—"}</strong></div>
                <div><span className="text-xs text-secondary block">{t("phone", "Phone")}</span><strong>{detailTarget.user?.phone || "—"}</strong></div>
                <div><span className="text-xs text-secondary block">{t("society", "Society")}</span><strong>{detailTarget.society?.name || `Society #${detailTarget.society_id}`}</strong></div>
                <div><span className="text-xs text-secondary block">{t("flatUnit", "Flat / Unit")}</span><strong>{detailTarget.flat_unit || "—"}</strong></div>
                <div><span className="text-xs text-secondary block">{t("deactRequestedOn", "Requested On")}</span><strong>{detailTarget.created_at ? new Date(detailTarget.created_at).toLocaleString() : "—"}</strong></div>
                <div><span className="text-xs text-secondary block">{t("status", "Status")}</span><strong>{detailTarget.status}</strong></div>
                <div className="sm:col-span-2">
                  <span className="text-xs text-secondary block">{t("deactUserReason", "User Reason")}</span>
                  <div className="mt-0.5">{detailTarget.reason || t("deactNoReason", "No reason provided")}</div>
                </div>
                {detailTarget.rejection_reason && (
                  <div className="sm:col-span-2">
                    <span className="text-xs text-secondary block">{t("deactRejectionReason", "Rejection Reason")}</span>
                    <div className="mt-0.5 text-rose-600 dark:text-rose-400 font-medium">{detailTarget.rejection_reason}</div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-800/40">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 mb-3">
                {t("deactObligationCheck", "Outstanding Obligations Check")}
              </div>
              {detailLoading ? (
                <div className="text-sm text-secondary">{t("loading", "Checking obligations...")}</div>
              ) : hasBlocking ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-600 dark:text-rose-400 text-xs font-medium">
                    <MdWarningAmber size={16} />
                    <span>
                      {t(
                        "deactBlockedBanner",
                        "Deactivation cannot be approved until all outstanding obligations below are resolved."
                      )}
                    </span>
                  </div>
                  {obligations.map((ob, idx) => (
                    <div
                      key={`${ob.type}-${ob.reference_id}-${idx}`}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-sm">{ob.title}</strong>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-600 dark:text-rose-400">
                          {ob.category}
                        </span>
                      </div>
                      <div className="text-xs text-secondary mt-1">{ob.detail}</div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <MdCheck size={14} />
                  {t("deactAllClear", "No blocking financial, booking, complaint, or operational obligations found.")}
                </div>
              )}
            </div>
          </div>
        )}
      </GlobalModal>

      {/* Approve Confirmation Dialog */}
      <GlobalConfirmDialog
        isOpen={Boolean(approveTarget)}
        onClose={() => { if (!approving) setApproveTarget(null); }}
        onConfirm={handleConfirmApprove}
        loading={approving}
        variant="danger"
        title={t("deactApproveConfirmTitle", "Approve Account Deactivation?")}
        message={
          approveTarget
            ? t(
                "deactApproveConfirmMsg",
                `This will set ${approveTarget.user?.name || "this user"}'s account status to INACTIVE, revoke all active Web and Mobile sessions immediately, and block future login until reactivated by an admin. Historical records will be preserved.`
              )
            : ""
        }
        confirmLabel={t("deactApproveBtn", "Approve Deactivation")}
      />

      {/* Reject Reason Modal */}
      <GlobalModal
        isOpen={Boolean(rejectTarget)}
        onClose={() => { if (!rejecting) { setRejectTarget(null); setRejectReason(""); } }}
        title={t("deactRejectModalTitle", "Reject Account Deactivation Request")}
        subtitle={rejectTarget ? `${rejectTarget.user?.name || `User #${rejectTarget.user_id}`} · ${rejectTarget.role_at_request}` : ""}
        icon={MdBlock}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <GlobalButton
              variant="secondary"
              disabled={rejecting}
              onClick={() => { setRejectTarget(null); setRejectReason(""); }}
            >
              {t("cancel", "Cancel")}
            </GlobalButton>
            <GlobalButton
              variant="danger"
              loading={rejecting}
              disabled={rejecting || !rejectReason.trim()}
              onClick={handleConfirmReject}
            >
              {t("deactRejectBtn", "Reject Deactivation")}
            </GlobalButton>
          </div>
        }
      >
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-secondary" htmlFor="deact-rejection-reason">
            {t("deactRejectionReasonLabel", "Rejection Reason *")}
          </label>
          <textarea
            id="deact-rejection-reason"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-transparent p-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={4}
            autoFocus
            placeholder={t("deactRejectionPlaceholder", "Explain why this deactivation request is being rejected...")}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
          />
        </div>
      </GlobalModal>
    </div>
  );
}
