import {
  MdApartment,
  MdCampaign,
  MdCategory,
  MdGavel,
  MdGroups,
  MdLocalParking,
  MdLocationOn,
} from "react-icons/md";
import { useLang } from "../../context/LanguageContext";
import MasterCategoryManager from "../../components/master/MasterCategoryManager";

export default function MasterCategoryPage({ masterType }) {
  const { t } = useLang();

  const CONFIGS = {
    property: {
      type: "property",
      title: t("masterPropertyTypeTitle", "Property Type Master"),
      subtitle: t("masterPropertyTypeSub", "Configure property types and layout modes."),
      permissionModule: "property",
      icon: MdApartment,
      hasCode: false,
      hasDescription: false,
      isPropertyType: true,
    },
    parking: {
      type: "parking",
      title: t("masterParkingTypeTitle", "Parking Type Master"),
      subtitle: t("masterParkingTypeSub", "Manage parking slot categories such as Open, Covered, Basement, and Stilt."),
      permissionModule: "parking_slots",
      icon: MdLocalParking,
      hasCode: false,
      hasDescription: true,
      actionMap: { create: "create_slot", edit: "edit_slot", delete: "delete_slot" },
    },
    expense: {
      type: "expense",
      title: t("masterExpenseCatTitle", "Expense Category Master"),
      subtitle: t("masterExpenseCatSub", "Manage expense categories used in accounting and financial reports."),
      permissionModule: "expenses",
      icon: MdCategory,
      hasCode: false,
      hasDescription: true,
    },
    meeting: {
      type: "meeting",
      title: t("masterMeetingTypeTitle", "Meeting Type Master"),
      subtitle: t("masterMeetingTypeSub", "Manage meeting categories for Meeting Minutes."),
      permissionModule: "meeting_minutes",
      icon: MdGroups,
      hasCode: false,
      hasDescription: true,
    },
    shift_place: {
      type: "shift_place",
      title: t("masterShiftPlaceTitle", "Guard Shift Location Master"),
      subtitle: t("masterShiftPlaceSub", "Manage security guard duty posts and shift locations."),
      permissionModule: "guard",
      icon: MdLocationOn,
      hasCode: false,
      hasDescription: true,
    },
    notice: {
      type: "notice",
      title: t("masterNoticeCatTitle", "Notice Category Master"),
      subtitle: t("masterNoticeCatSub", "Manage categories for society notices and circulars."),
      permissionModule: "notice",
      icon: MdCampaign,
      hasCode: false,
      hasDescription: true,
    },
    rule: {
      type: "rule",
      title: t("masterRuleCatTitle", "Rules & Policies Category Master"),
      subtitle: t("masterRuleCatSub", "Manage categories for society rules and policy documents."),
      permissionModule: "rules",
      icon: MdGavel,
      hasCode: false,
      hasDescription: true,
    },
  };

  const cfg = CONFIGS[masterType] || CONFIGS.property;
  return <MasterCategoryManager key={cfg.type} {...cfg} />;
}
