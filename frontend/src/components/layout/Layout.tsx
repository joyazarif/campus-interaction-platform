import { Outlet, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function Layout() {
  const location = useLocation();
  const [desktopOpen, setDesktopOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < 768);

  useEffect(() => {
    const onResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileOpen(false);
      }
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobile) return;
    document.body.style.overflow = mobileOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobile, mobileOpen]);

  const handleToggleSidebar = () => {
    if (isMobile) {
      setMobileOpen((value) => !value);
      return;
    }

    setDesktopOpen((value) => !value);
  };

  return (
    <div className="relative flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* DESKTOP SIDEBAR */}
      <div
        className={`hidden shrink-0 self-start border-r border-slate-200 bg-slate-50 transition-all duration-300 dark:border-slate-800 dark:bg-slate-950 md:sticky md:top-0 md:block md:h-screen ${
          desktopOpen ? "md:w-64" : "md:w-16"
        }`}
      >
        <Sidebar collapsed={!desktopOpen} />
      </div>

      {/* MOBILE SIDEBAR */}
      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
          />
          <div className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-slate-200 bg-slate-50 shadow-xl dark:border-slate-800 dark:bg-slate-950 md:hidden">
            <Sidebar collapsed={false} onNavigate={() => setMobileOpen(false)} />
          </div>
        </>
      )}

      {/* MAIN */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onToggle={handleToggleSidebar} />

        <main className="flex-1 w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
