import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

export const AppShell = () => (
  <div className="flex min-h-screen bg-[#0B0F17]">
    <Sidebar />
    <div className="flex min-w-0 flex-1 flex-col">
      <Topbar />
      <main className="mx-auto w-full max-w-[1500px] flex-1 px-5 py-8 md:px-10">
        <Outlet />
      </main>
    </div>
  </div>
);
