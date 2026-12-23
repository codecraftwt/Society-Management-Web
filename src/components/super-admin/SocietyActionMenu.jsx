import { useState, useEffect, useRef } from "react";
import { MdMoreVert, MdManageAccounts, MdDelete, MdPalette, MdPlace, MdSecurity, MdBlock, MdCheckCircle } from "react-icons/md";
import { BiSolidEdit } from "react-icons/bi";

/**
 * SocietyActionMenu
 *
 * Props:
 *   onEditAdmin      – called when "Edit Admin" / "Assign Admin" is clicked
 *   onManage         – called when "Manage" is clicked
 *   onCustomizeTheme – called when "Customize Theme" is clicked
 *   onDelete         – called when "Delete" is clicked
 *   hasAdmin         – boolean, changes label between Edit / Assign
 *   t                – translation function
 */
export default function SocietyActionMenu({
  onEditAdmin,
  onManage,
  onCustomizeTheme,
  onSetLocation,
  onManagePermissions,
  onToggleStatus,
  onDelete,
  hasAdmin,
  isActive = true,
  t,
}) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const menuRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open]);

  const toggleMenu = (e) => {
    e.stopPropagation();
    if (!open && menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 220);
    }
    setOpen((p) => !p);
  };

  const handleItem = (fn) => (e) => {
    e.stopPropagation();
    setOpen(false);
    if (fn) fn();
  };

  return (
    <div
      className="sa-action-menu-wrap"
      ref={menuRef}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        className="sa-action-dots"
        onClick={toggleMenu}
        aria-label={t("saSocActionsAria", "Society actions")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <MdMoreVert size={20} />
      </button>

      {open && (
        <div
          className="sa-action-dropdown"
          role="menu"
          style={openUpward ? { top: "auto", bottom: "calc(100% + 6px)" } : {}}
        >
          <button
            role="menuitem"
            className="sa-action-item"
            onClick={handleItem(onEditAdmin)}
          >
            <BiSolidEdit size={15} />
            {hasAdmin ? t("saEditAdmin") : t("saAssignAdmin")}
          </button>

          <button
            role="menuitem"
            className="sa-action-item"
            onClick={handleItem(onManage)}
          >
            <MdManageAccounts size={15} />
            {t("saManageBtn")}
          </button>

          {onSetLocation && (
            <button
              role="menuitem"
              className="sa-action-item"
              onClick={handleItem(onSetLocation)}
            >
              <MdPlace size={15} />
              {t("asLocationTab", "Society Location")}
            </button>
          )}

          {onCustomizeTheme && (
            <button
              role="menuitem"
              className="sa-action-item"
              onClick={handleItem(onCustomizeTheme)}
            >
              <MdPalette size={15} />
              {t("saCustomizeTheme", "Theme & Branding")}
            </button>
          )}

          {onManagePermissions && (
            <button
              role="menuitem"
              className="sa-action-item"
              onClick={handleItem(onManagePermissions)}
            >
              <MdSecurity size={15} />
              Manage Permissions
            </button>
          )}

          {onToggleStatus && (
            <button
              role="menuitem"
              className="sa-action-item"
              onClick={handleItem(onToggleStatus)}
              style={{ color: isActive ? "#d97706" : "#059669" }}
            >
              {isActive ? <MdBlock size={15} /> : <MdCheckCircle size={15} />}
              {isActive ? "Deactivate Society" : "Activate Society"}
            </button>
          )}

          <div className="sa-action-divider" />

          <button
            role="menuitem"
            className="sa-action-item sa-action-item-danger"
            onClick={handleItem(onDelete)}
          >
            <MdDelete size={15} />
            {t("mpDelete")}
          </button>
        </div>
      )}
    </div>
  );
}
