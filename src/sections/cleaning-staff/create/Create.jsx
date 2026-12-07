import { useState } from "react";
import { toast } from "react-toastify";
import { MdCleaningServices } from "react-icons/md";

import { useLang } from "../../../context/LanguageContext";
import { getErrorMessage } from "../../../utils/validators";
import GlobalModal from "../../../components/common/GlobalModal";
import CleaningStaffForm from "../CleaningStaffForm";
import { createCleaningStaff } from "../cleaningStaffService";
import { todayIST } from "../format";

const blankForm = () => ({
  name: "",
  phone: "",
  email: "",
  address: "",
  designation: "",
  joining_date: todayIST(),
});

export default function Create({ isOpen, onClose, onCreated, isSuperAdmin = false, societies = [], societyId = "", onSocietyChange }) {
  const { t } = useLang();

  const [submitting, setSubmitting] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [form, setForm] = useState(blankForm);

  const reset = () => {
    setForm(blankForm());
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  const handleSubmit = async () => {
    if (isSuperAdmin && !societyId) {
      toast.error(t("selectSocietyPlaceholder", "Choose a society first."));
      return;
    }
    setSubmitting(true);
    try {
      await createCleaningStaff({ ...form, ...(isSuperAdmin ? { society_id: societyId } : {}) }, photoFile);
      toast.success(t("csCreateSuccess", "Cleaning staff added."));
      reset();
      onClose();
      onCreated?.();
    } catch (err) {
      toast.error(getErrorMessage(err, t("csCreateFail", "Could not add cleaning staff.")));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlobalModal
      isOpen={isOpen}
      onClose={onClose}
      title={t("csCreateTitle", "Add Cleaning Staff")}
      subtitle={t("csCreateSubtitle", "Manage cleaning staff profile and attendance")}
      icon={MdCleaningServices}
      size="md"
      showFooter
      submitLabel={t("csAddStaff", "Add Staff")}
      cancelLabel={t("cancel", "Cancel")}
      onSubmit={handleSubmit}
      submitLoading={submitting}
      submitIcon={MdCleaningServices}
      submitVariant="primary"
    >
      <CleaningStaffForm
        mode="create"
        form={form}
        setForm={setForm}
        photoFile={photoFile}
        setPhotoFile={setPhotoFile}
        photoPreview={photoPreview}
        setPhotoPreview={setPhotoPreview}
      />
      {isSuperAdmin && (
        <div className="cs-field" style={{ marginBottom: 14 }}>
          <label className="sa-label">{t("selectSociety", "Select society")} *</label>
          <select className="input" value={societyId || ""} onChange={(e) => onSocietyChange?.(e.target.value)}>
            <option value="">{t("selectSocietyPlaceholder", "Choose a society")}</option>
            {societies.map((society) => <option key={society.id} value={society.id}>{society.name}</option>)}
          </select>
        </div>
      )}
    </GlobalModal>
  );
}
