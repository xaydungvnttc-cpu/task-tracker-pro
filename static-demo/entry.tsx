import { createRoot } from "react-dom/client";
import { useEffect, type ComponentType } from "react";
import { AppProvider } from "@/components/app-provider";
import { Toasts } from "@/components/toasts";
import AppLayout from "@/app/(app)/layout";
import LoginPage from "@/app/login/page";
import DashboardPage from "@/app/(app)/dashboard/page";
import TodayPage from "@/app/(app)/today/page";
import TasksPage from "@/app/(app)/tasks/page";
import MatrixPage from "@/app/(app)/matrix/page";
import KanbanPage from "@/app/(app)/kanban/page";
import CalendarPage from "@/app/(app)/calendar/page";
import MembersPage from "@/app/(app)/members/page";
import SettingsPage from "@/app/(app)/settings/page";
import GuidePage from "@/app/(app)/guide/page";
import FlowsPage from "@/app/(app)/flows/page";
import PortfolioPage from "@/app/(app)/portfolio/page";
import DirectivesPage from "@/app/(app)/directives/page";
import ProjectsPage from "@/app/(app)/projects/page";
import ProjectPage from "@/app/(app)/projects/[id]/page";
import FilesPage from "@/app/(app)/files/page";
import HoursPage from "@/app/(app)/hours/page";
import CostsPage from "@/app/(app)/costs/page";
import ReportsPage from "@/app/(app)/reports/page";
import TemplatesPage from "@/app/(app)/templates/page";
import { usePathname } from "next/navigation";

const PAGES: Record<string, ComponentType> = {
  "/dashboard": DashboardPage,
  "/today": TodayPage,
  "/tasks": TasksPage,
  "/matrix": MatrixPage,
  "/kanban": KanbanPage,
  "/calendar": CalendarPage,
  "/members": MembersPage,
  "/settings": SettingsPage,
  "/guide": GuidePage,
  "/flows": FlowsPage,
  "/portfolio": PortfolioPage,
  "/directives": DirectivesPage,
  "/projects": ProjectsPage,
  "/files": FilesPage,
  "/hours": HoursPage,
  "/costs": CostsPage,
  "/reports": ReportsPage,
  "/templates": TemplatesPage,
};

function Router() {
  const path = usePathname();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [path]);
  if (path === "/login") return <LoginPage />;
  const Page = path.startsWith("/projects/") ? ProjectPage : (PAGES[path] ?? DashboardPage);
  return (
    <AppLayout>
      <Page />
    </AppLayout>
  );
}

createRoot(document.getElementById("root")!).render(
  <AppProvider>
    <Router />
    <Toasts />
  </AppProvider>,
);
