"use client";
import { useDigiContext } from "@/context/DigiContext";
import Link from "next/link";
import React from "react";
import { usePathname } from "next/navigation";
import { useCachedJson } from "../utils/api-cache";
import { accessMenuCheck } from "../utils/common";

// Many pages share one icon in the database, so they look alike when the sidebar
// is collapsed. A shared icon is replaced by the page's own from this list; an icon
// that only one page uses is kept as it is.
const PAGE_ICONS = {
  "/": "fa-house",
  "/leads": "fa-address-book",
  "/website-lead": "fa-globe",
  "/project": "fa-buildings",
  "/lead-status": "fa-tags",
  "/source": "fa-bullhorn",
  "/sub-soruce": "fa-diagram-subtask",
  "/reports/due_over_due": "fa-calendar-clock",
  "/reports/dead_leads_report": "fa-user-slash",
  "/reports/leads_assigned_day": "fa-inbox-in",
  "/reports/leads_calling_done_day": "fa-phone-volume",
  "/reports/svd_report": "fa-house-circle-check",
};

const AppsPart = (props) => {
  // Cached: the sidebar is remounted whenever it is collapsed or expanded
  const menuData = useCachedJson("menu", null);
  const pathname = usePathname();
  const allIcons = menuData?.flatMap((group) => group?.menuItems?.map((item) => item?.icon) ?? []) ?? [];
  const iconOf = (item) => {
    const shared = allIcons.filter((icon) => icon === item?.icon).length > 1;
    return (shared && PAGE_ICONS[item?.link]) || item?.icon;
  };
  const isActive = (link) =>
    Boolean(link) && (pathname === link || (link !== "/" && pathname.startsWith(`${link}/`)));
  const {
    toggleMainSidebarDropdown,
    mainSidebarDropdown,
    openSubMenu,
    toggleSubMenu,
    mainRef,
    navQuickToggle
  } = useDigiContext();

  return (
    <>
      {
        menuData?.map((groupitem, groupindex) => (

          <React.Fragment key={groupitem?.menu_group_id}>
            {accessMenuCheck(groupitem?.menu_group_id, 0) === true &&
              groupitem?.link != null ?
              <li className="sidebar-item" key={groupitem?.menu_group_id} title={groupitem?.menu_group_name}>
                <div className="sidebar-dropdown-item">
                  <Link
                    href={groupitem?.link}
                    className={`sidebar-link ${isActive(groupitem?.link) ? "active" : ""}`}
                    aria-current={isActive(groupitem?.link) ? "page" : undefined}
                  >
                    <span className="nav-icon">
                      <i className={`fa-light ${groupitem?.icon || PAGE_ICONS[groupitem?.link] || "fa-gear"}`}></i>
                    </span>{" "}
                    <span className="sidebar-txt">{groupitem?.menu_group_name}</span>
                  </Link>
                </div>
              </li>
              :
              <>
                {accessMenuCheck(groupitem?.menu_group_id, 0) === true &&
                  <li className="sidebar-item" key={groupitem?.menu_group_id} title={groupitem?.menu_group_name}>
                    <a
                      role="button"
                      className={`sidebar-link-group-title has-sub  ${mainSidebarDropdown.includes(groupitem?.menu_group_id) ? "" : "show"
                        }`}
                      onClick={() => toggleMainSidebarDropdown(groupitem?.menu_group_id)}
                    >{groupitem?.menu_group_name}</a>
                    <ul
                      className={`sidebar-link-group  ${mainSidebarDropdown.includes(groupitem?.menu_group_id) ? "" : "show"
                        }`}
                    >
                      {
                        groupitem?.menuItems?.map((item, index) => (
                          accessMenuCheck(item?.menu_id, 1) === true &&
                          <li className="sidebar-dropdown-item" key={item?.menu_id} title={item?.menu_name}>
                            <Link
                              href={item?.link}
                              className={`sidebar-link ${isActive(item?.link) ? "active" : ""}`}
                              aria-current={isActive(item?.link) ? "page" : undefined}
                            >
                              <span className="nav-icon">
                                <i className={`fa-light ${iconOf(item)}`}></i>
                              </span>{" "}
                              <span className="sidebar-txt">{item?.menu_name}</span>
                            </Link>
                          </li>

                        ))
                      }
                    </ul>
                  </li>
                }
              </>
            }
          </React.Fragment>
        ))}
    </>
  );
};

export default AppsPart;