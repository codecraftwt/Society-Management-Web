import { useContext, useState } from "react";
import { toast } from "react-toastify";
import { MdCampaign } from "react-icons/md";
import API from "../../../services/api";
import { AuthContext } from "../../../context/AuthContext";
import { useLang } from "../../../context/LanguageContext";
import { getTitleError, getDescriptionError, getErrorMessage } from "../../../utils/validators";
import GlobalModal from "../../../components/common/GlobalModal";
import NoticeForm from "../NoticeForm";

export default function Create({
  isOpen,
  onClose,
  onCreated,
  isSuperAdmin,
  societiesList,
  defaultSocietyId,
}) {
  const { t } = useLang();
  const { user } = useContext(AuthContext);

  const [submitting, setSubmitting] = useState(false);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState(() => ({
    title: "",
    description: "",
    society_id: defaultSocietyId,
    acknowledgement_required: false,
    target_type: "SOCIETY",
    target_flat_id: "",
    notice_category_id: "",
  }));

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    const titleErr = getTitleError(form.title, "Title");
    if (titleErr) { toast.error(titleErr); return; }
    const descErr = getDescriptionError(form.description, "Description");
    if (descErr) { toast.error(descErr); return; }
    if (isSuperAdmin && !form.society_id) { toast.error(t("noticeSelectSocietyErr", "Please select a society.")); return; }
    if (form.target_type === "FLAT" && !form.target_flat_id) {
      toast.error(t("noticeSelectFlatErr", "Please select a target flat."));
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("title", form.title.trim());
      formData.append("description", form.description.trim());
      formData.append("acknowledgement_required", form.acknowledgement_required ? "true" : "false");
      formData.append("target_type", form.target_type || "SOCIETY");
      if (form.target_type === "FLAT" && form.target_flat_id) {
        formData.append("target_flat_id", form.target_flat_id);
      }
      if (form.notice_category_id) {
        formData.append("notice_category_id", form.notice_category_id);
      }

      const targetSocId = isSuperAdmin ? (form.society_id || defaultSocietyId) : user?.society_id;
      if (targetSocId) formData.append("society_id", targetSocId);
      if (file) formData.append("file", file);

      await API.post("/notices", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success(t("noticePublishSuccess", "Notice published successfully"));

      setForm({
        title: "",
        description: "",
        society_id: "",
        acknowledgement_required: false,
        target_type: "SOCIETY",
        target_flat_id: "",
      });
      setFile(null);
      if (typeof onClose === "function") onClose();
      if (typeof onCreated === "function") onCreated();
    } catch (err) {
      toast.error(getErrorMessage(err, t("noticePublishFail", "Failed to publish notice")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      disableUnsavedWarning={submitting}
      title={t("noticeCreateTitle")}
      subtitle={t("noticeModalSubtitle")}
      icon={MdCampaign}
      size="lg"
      showFooter
      submitLabel={t("noticePublish")}
      cancelLabel={t("cancel") || "Cancel"}
      onSubmit={handleSubmit}
      submitLoading={submitting}
      submitDisabled={submitting || Boolean(getTitleError(form.title, "Title")) || Boolean(getDescriptionError(form.description, "Description")) || (isSuperAdmin && !form.society_id)}
      submitIcon={MdCampaign}
      submitVariant="primary"
    >
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <NoticeForm
          isSuperAdmin={isSuperAdmin}
          societiesList={societiesList}
          form={form}
          setForm={setForm}
          file={file}
          setFile={setFile}
        />
      </form>
    </GlobalModal>
  );
}