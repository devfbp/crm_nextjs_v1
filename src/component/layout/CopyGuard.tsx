"use client";

import { useEffect } from "react";
import { toast } from "react-toastify";

// Role ids that may copy: 1 = Super Admin, 2 = Admin. Everyone else is blocked.
const ROLES_THAT_MAY_COPY = [1, 2];

const isField = (target: EventTarget | null) =>
  target instanceof Element && !!target.closest("input, textarea, select, [contenteditable='true']");

/*
  Makes it hard to take lead details out of the app: no copy, cut, right-click, text selection,
  dragging, saving or printing. Typing and pasting still work.
  A browser cannot stop screenshots or its own developer tools, so this is a barrier, not a lock:
  who may see which lead is decided on the server (api/lead-access.js).
*/
const CopyGuard = ({ roleId }: { roleId: number }) => {
  const active = !ROLES_THAT_MAY_COPY.includes(roleId);

  useEffect(() => {
    if (!active) return;

    const block = (e: Event) => e.preventDefault();
    const blockCopy = (e: Event) => {
      e.preventDefault();
      toast.info("Copying is turned off in this app", { toastId: "copy-off", autoClose: 2000 });
    };
    const blockSelect = (e: Event) => {
      if (!isField(e.target)) e.preventDefault();
    };
    // Save, print and view source
    const blockKeys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && ["s", "p", "u"].includes(e.key.toLowerCase())) e.preventDefault();
    };

    const root = document.documentElement;
    root.classList.add("no-copy");
    // Capture phase on window: runs before any handler in the page
    window.addEventListener("copy", blockCopy, true);
    window.addEventListener("cut", blockCopy, true);
    window.addEventListener("contextmenu", block, true);
    window.addEventListener("dragstart", block, true);
    window.addEventListener("selectstart", blockSelect, true);
    window.addEventListener("keydown", blockKeys, true);
    return () => {
      root.classList.remove("no-copy");
      window.removeEventListener("copy", blockCopy, true);
      window.removeEventListener("cut", blockCopy, true);
      window.removeEventListener("contextmenu", block, true);
      window.removeEventListener("dragstart", block, true);
      window.removeEventListener("selectstart", blockSelect, true);
      window.removeEventListener("keydown", blockKeys, true);
    };
  }, [active]);

  return null;
};

export default CopyGuard;
