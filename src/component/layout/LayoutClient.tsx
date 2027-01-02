"use client";

import React, { useEffect, useRef, useState } from "react";
import HeaderSection from "../header/HeaderSection";
import ProfileRightSidebar from "../sidebar/right-sidebar/ProfileRightSidebar";
import MainSidebar from "../sidebar/MainSidebar";
import CopyGuard from "./CopyGuard";
import { SMALL_NAV_PAGES, useDigiContext } from "@/context/DigiContext";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";

type Props = {
  children: React.ReactNode;
  session: any;
  encryptedString?: any;
};

const Layout = ({ children, session }: Props) => {
  const router = useRouter();
  const pathname = usePathname();

  const {
    toggleNav,
    rtlDirection,
    mainBackgroundImg,
    rootLayoutRef,
    sidebarRef,
    headerSidebarShow,
  } = useDigiContext();

  // Only for the first paint; after that DigiContext adds and removes the classes
  const [startsCollapsed] = useState(SMALL_NAV_PAGES.includes(pathname));

  useEffect(() => {
    // These two are for people who cannot log in
    if (["/login", "/forgot-password", "/update-password"].includes(pathname)) return;
    if (!session?.user_id || !session?.role_id) {
      // The login page opens this page again afterwards, for example a lead from an email
      const page = window.location.pathname + window.location.search;
      router.push(page === "/" ? "/login" : `/login?next=${encodeURIComponent(page)}`);
    }
  }, [session, router, pathname]);

  useEffect(() => {
    if (SMALL_NAV_PAGES.includes(pathname)) {
      toggleNav("small-nav");
    } else {
      toggleNav("default-nav");
    }
    // On phones and tablets the menu is a drawer: close it once a page is chosen
    sidebarRef.current?.classList.remove("sidebar-mini");
  }, [pathname]);

  // Written during render (not in an effect) so that child components which
  // read it while rendering (accessMenuRole / accessMenuCheck) see it on the
  // first render. Only rewritten when the session actually changes.
  const sessionJson = JSON.stringify(session);
  const writtenSessionJson = useRef<string | null>(null);
  if (writtenSessionJson.current !== sessionJson) {
    Cookies.set("7hLIAH2Jk3hGd6s", sessionJson, {
      path: "/",
      expires: 1,
    });
    writtenSessionJson.current = sessionJson;
  }

  const pagesWithoutLayout = [
    "/login",
    "/login-2",
    "/login-3",
    "/registration",
    "/registration-2",
    "/reset-password",
    "/forgot-password",
    "/update-password",
    "/login-status",
    "/error-400",
    "/error-403",
    "/error-404",
    "/error-408",
    "/error-500",
    "/error-503",
    "/error-504",
    "/coming-soon",
    "/coming-soon-2",
    "/pricing-table",
    "/pricing-table-2",
    "/under-construction",
    "/docs",
  ];

  const withoutLayout = pagesWithoutLayout.includes(pathname);

  if (withoutLayout) {
    return <>{children}</>;
  }

  return (
    <>
      {session?.user_id && session?.role_id && (
        <div
          className={`body-padding body-p-top ${startsCollapsed ? "expanded" : ""}`}
          style={{
            backgroundImage: mainBackgroundImg ? `url(${mainBackgroundImg})` : undefined,
            backgroundRepeat: "no-repeat",
            backgroundSize: "cover",
          }}
          dir={rtlDirection ? "rtl" : "ltr"}
          id="RootLayout"
          ref={rootLayoutRef}
        >
          <CopyGuard roleId={session.role_id} />
          <HeaderSection startsCollapsed={startsCollapsed} />
          {headerSidebarShow && <ProfileRightSidebar />}
          <MainSidebar startsCollapsed={startsCollapsed} />
          <div key={pathname} className="page-enter">{children}</div>
        </div>
      )}
    </>
  );
};

export default Layout;