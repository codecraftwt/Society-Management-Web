import { Children, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MdKeyboardArrowDown, MdSearch } from "react-icons/md";

const SEARCH_THRESHOLD = 8;

function buildOptions(optionsProp, children) {
  const list = [];
  const seen = new Set();
  const push = (value, label, disabled, subtitle) => {
    const key = String(value);
    if (seen.has(key)) return;
    seen.add(key);
    list.push({ value, label: label === undefined || label === null ? String(value) : label, subtitle: subtitle || null, disabled: !!disabled });
  };

  if (optionsProp) {
    optionsProp.forEach((o) => {
      if (o === null || o === undefined) return;
      if (typeof o === "object") {
        push(o.value, o.label, o.disabled, o.subtitle);
      } else {
        push(o, String(o), false, null);
      }
    });
  } else if (children != null) {
    Children.toArray(children).forEach((child) => {
      if (!child || typeof child !== "object" || child.type !== "option") return;
      const label = Children.toArray(child.props.children)
        .map((c) => (typeof c === "string" || typeof c === "number" ? c : ""))
        .join("");
      const value = child.props.value !== undefined ? child.props.value : label;
      push(value, label, child.props.disabled, child.props["data-subtitle"]);
    });
  }
  return list;
}

export default function Select({
  value,
  onChange,
  options: optionsProp,
  children,
  placeholder = "Select...",
  className = "",
  style,
  required = false,
  disabled = false,
  name,
  id,
  searchable,
  icon,
  menuClassName = "",
  anchorRef,
  rootStyle,
  menuWidth,
}) {
  const options = useMemo(() => buildOptions(optionsProp, children), [optionsProp, children]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hl, setHl] = useState(-1);
  const [pos, setPos] = useState(null);

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);

  const selected = options.find((o) => String(o.value) === String(value));
  const usesInputClass = String(className).includes("input");
  const showSearch = searchable === true || (searchable === undefined && options.length > SEARCH_THRESHOLD);

  const baseStyle = usesInputClass
    ? null
    : {
        width: "100%",
        height: "40px",
        minHeight: "40px",
        padding: "0 0.85rem",
        borderRadius: 12,
        background: "var(--input-bg)",
        border: "1px solid var(--input-border)",
        color: "var(--text-primary)",
      };

  const filtered = useMemo(() => {
    if (!query) return options;
    const q = query.trim().toLowerCase();
    return options.filter(
      (o) =>
        String(o.label).toLowerCase().includes(q) ||
        (o.subtitle && String(o.subtitle).toLowerCase().includes(q))
    );
  }, [options, query]);

  const computePos = useCallback(() => {
    const el = (anchorRef && anchorRef.current) || triggerRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const minW = Math.max(r.width, 160);
    const maxW = Math.min(420, window.innerWidth - 16);
    const explicitW = menuWidth !== undefined ? Math.min(menuWidth, window.innerWidth - 16) : null;
    const approxW = explicitW ?? minW;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - approxW - 8));

    const spaceBelow = window.innerHeight - r.bottom - 12;
    const spaceAbove = r.top - 12;
    const openUp = spaceBelow < 180 && spaceAbove > spaceBelow;

    const availableHeight = Math.max(100, openUp ? spaceAbove : spaceBelow);
    const maxHeight = Math.max(120, Math.min(availableHeight - (showSearch ? 50 : 0) - 16, 300));

    const base = {
      left,
      minWidth: explicitW ?? minW,
      maxWidth: explicitW ?? maxW,
      width: explicitW ?? "max-content",
      maxHeight,
      openUp,
    };

    if (openUp) {
      const bottom = Math.max(8, window.innerHeight - r.top + 6);
      return { ...base, bottom, top: "auto" };
    }
    const top = r.bottom + 6;
    return { ...base, top, bottom: "auto" };
  }, [showSearch, anchorRef, menuWidth]);

  useEffect(() => {
    if (!open || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const overflowRight = rect.right - (window.innerWidth - 8);
    if (overflowRight > 0) {
      setPos((prev) =>
        prev ? { ...prev, left: Math.max(8, prev.left - overflowRight) } : prev
      );
    }
  }, [open, filtered.length]);

  useEffect(() => {
    if (!open) return;
    const reposition = () => setPos(computePos());
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open, computePos]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      if (showSearch && searchRef.current) searchRef.current.focus();
      else if (menuRef.current) menuRef.current.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [open, showSearch]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (rootRef.current && rootRef.current.contains(e.target)) return;
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open && hl >= 0 && menuRef.current) {
      const item = menuRef.current.querySelector(`[data-idx="${hl}"]`);
      if (item) item.scrollIntoView({ block: "nearest" });
    }
  }, [hl, open]);

  const emit = (o) => {
    setOpen(false);
    if (onChange) onChange({ target: { name, value: o.value } });
    window.dispatchEvent(new Event("superadmin-society-scope-change"));
  };

  const openMenu = (toOpen) => {
    if (disabled) return;
    setQuery("");
    setHl(-1);
    setPos(computePos());
    setOpen(toOpen);
  };

  const onTriggerKeyDown = (e) => {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openMenu(!open);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openMenu(true);
    }
  };

  const onMenuKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHl((h) => (filtered.length ? (h + 1) % filtered.length : -1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHl((h) => (filtered.length ? (h <= 0 ? filtered.length - 1 : h - 1) : -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (filtered[hl]) emit(filtered[hl]);
    } else if (e.key === "Home") {
      e.preventDefault();
      setHl(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setHl(filtered.length - 1);
    }
  };

  return (
    <div ref={rootRef} style={{ position: "relative", ...rootStyle }}>
      {(required || name) && (
        <select
          name={name}
          id={id}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          value={value === undefined || value === null || value === "" ? "" : String(value)}
          onChange={() => {}}
          style={{ position: "absolute", opacity: 0, pointerEvents: "none", width: 0, height: 0, border: 0 }}
        >
          <option value="">&nbsp;</option>
          {options.map((o) => (
            <option key={String(o.value)} value={o.value} disabled={o.disabled} />
          ))}
        </select>
      )}

      <div
        ref={triggerRef}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-disabled={disabled}
        tabIndex={disabled ? -1 : 0}
        onClick={() => openMenu(!open)}
        onKeyDown={onTriggerKeyDown}
        className={`flex cursor-pointer items-center justify-between gap-2 select-none ${usesInputClass ? "" : "focus:outline-none"} ${disabled ? "cursor-not-allowed opacity-50" : ""} ${className}`}
        style={{
          ...baseStyle,
          ...(String(className).includes("reg-select") ? { backgroundImage: "none" } : {}),
          ...style,
          boxSizing: "border-box",
        }}
      >
        <span
          className="truncate"
          style={{ color: selected ? "var(--text-primary)" : "var(--text-secondary)", fontWeight: selected ? 500 : 400 }}
        >
          {selected ? selected.label : placeholder}
        </span>
        {icon ? (
          <span className="shrink-0" style={{ color: "var(--text-secondary)" }}>
            {icon}
          </span>
        ) : (
          <MdKeyboardArrowDown
            className="shrink-0"
            style={{
              color: "var(--text-secondary)",
              transition: "transform 0.2s ease",
              transform: open ? "rotate(180deg)" : "none",
            }}
          />
        )}
      </div>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            tabIndex={-1}
            onKeyDown={onMenuKeyDown}
            style={{
              position: "fixed",
              top: pos?.top !== undefined ? pos.top : 0,
              bottom: pos?.bottom !== undefined ? pos.bottom : "auto",
              left: pos ? pos.left : 0,
              width: pos ? pos.width : "auto",
              minWidth: pos?.minWidth,
              maxWidth: pos?.maxWidth,
              background: "var(--modal-bg)",
              backdropFilter: "blur(18px)",
              border: "1px solid var(--glass-border)",
              borderRadius: 12,
              boxShadow: "var(--shadow-glass)",
              overflow: "hidden",
              zIndex: 10000,
              outline: "none",
              transformOrigin: pos?.openUp ? "bottom center" : "top center",
              animation: "scaleIn 0.15s ease",
            }}
            className={menuClassName}
          >
            {showSearch && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  height: 44,
                  padding: "0 14px",
                  boxSizing: "border-box",
                  borderBottom: "1px solid var(--glass-border)",
                }}
              >
                <MdSearch size={17} style={{ color: "var(--text-secondary)", flexShrink: 0 }} />
                <input
                  ref={searchRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHl(0);
                  }}
                  placeholder="Search..."
                  style={{
                    width: "100%",
                    padding: 0,
                    boxSizing: "border-box",
                    background: "transparent",
                    border: "none",
                    outline: "none",
                    color: "var(--text-primary)",
                    fontSize: 14,
                  }}
                />
              </div>
            )}
            <div className="sel-menu-scroll" style={{ maxHeight: pos?.maxHeight || 280, overflowY: "auto", padding: "4px 0" }}>
              {filtered.length === 0 && (
                <div style={{ padding: "12px 14px", fontSize: 13, color: "var(--text-secondary)" }}>
                  No options
                </div>
              )}
              {filtered.map((o, i) => {
                const isSel = String(o.value) === String(value);
                const isHl = i === hl;
                return (
                  <button
                    key={String(o.value)}
                    data-idx={i}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    disabled={o.disabled}
                    onClick={() => emit(o)}
                    onMouseEnter={() => setHl(i)}
                    style={{
                      display: "block",
                      width: "100%",
                      padding: "10px 14px",
                      textAlign: "left",
                      fontSize: 13.5,
                      border: "none",
                      background: isSel
                        ? "var(--accent-soft)"
                        : isHl
                        ? "var(--row-hover)"
                          : "transparent",
                      color: isSel ? "var(--accent)" : isHl ? "var(--text-primary)" : "var(--text-secondary)",
                      fontWeight: isSel ? 600 : 400,
                      borderLeft: isSel ? "3px solid var(--accent)" : "3px solid transparent",
                      paddingLeft: isSel ? "11px" : "14px",
                      whiteSpace: "normal",
                      wordBreak: "break-word",
                      lineHeight: 1.35,
                      cursor: o.disabled ? "not-allowed" : "pointer",
                      opacity: o.disabled ? 0.4 : 1,
                    }}
                  >
                    {o.subtitle ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {o.label}
                        </span>
                        <span style={{ fontSize: 11.5, color: "var(--text-secondary)", opacity: 0.85, fontWeight: 400, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {o.subtitle}
                        </span>
                      </div>
                    ) : (
                      o.label
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
