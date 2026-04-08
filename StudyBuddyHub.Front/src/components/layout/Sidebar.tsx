import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  CheckSquare,
  FileText,
  Layers,
  Calendar,
  BarChart3,
  Settings,
  ChevronLeft,
  Stethoscope,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Matérias", href: "/materias", icon: BookOpen },
  { name: "Tarefas", href: "/tarefas", icon: CheckSquare },
  { name: "Resumos", href: "/resumos", icon: FileText },
  { name: "Flashcards", href: "/flashcards", icon: Layers },
  { name: "Calendário", href: "/calendario", icon: Calendar },
  { name: "Estatísticas", href: "/estatisticas", icon: BarChart3 },
];

const bottomNavigation = [
  { name: "Configurações", href: "/config", icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

export function Sidebar({ collapsed, onToggleCollapsed }: SidebarProps) {
  const location = useLocation();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen bg-sidebar border-r border-sidebar-border transition-all duration-300 ease-in-out",
        collapsed ? "w-20" : "w-64"
      )}
    >
      <div className="flex h-full flex-col">
        {/* Logo */}
        <div className="flex h-16 items-center justify-between px-4 border-b border-sidebar-border">
          <div className={cn("flex items-center gap-3", collapsed && "justify-center w-full")}>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-glow">
              <Stethoscope className="h-5 w-5 text-primary-foreground" />
            </div>
            {!collapsed && (
              <div className="animate-fade-in">
                <h1 className="font-display text-lg font-bold text-sidebar-foreground">
                  MedStudy
                </h1>
                <p className="text-xs text-muted-foreground">Organize seus estudos</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {navigation.map((item, index) => {
            const isActive = location.pathname === item.href;
            return (
              <NavLink
                key={item.name}
                to={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground",
                  collapsed && "justify-center px-2"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <item.icon
                  className={cn(
                    "h-5 w-5 flex-shrink-0 transition-colors",
                    isActive ? "text-sidebar-primary" : "text-muted-foreground group-hover:text-sidebar-primary"
                  )}
                />
                {!collapsed && (
                  <span className="animate-fade-in">{item.name}</span>
                )}
                {isActive && !collapsed && (
                  <Sparkles className="ml-auto h-3.5 w-3.5 text-sidebar-primary animate-pulse" />
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom section */}
        <div className="border-t border-sidebar-border px-3 py-4 space-y-1">
          {bottomNavigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <NavLink
                key={item.name}
                to={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                  isActive
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50",
                  collapsed && "justify-center px-2"
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0 text-muted-foreground group-hover:text-sidebar-primary" />
                {!collapsed && <span>{item.name}</span>}
              </NavLink>
            );
          })}

          {/* Collapse button */}
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleCollapsed}
            className={cn(
              "w-full mt-2 text-muted-foreground hover:text-foreground",
              collapsed && "px-2"
            )}
          >
            <ChevronLeft
              className={cn(
                "h-4 w-4 transition-transform duration-200",
                collapsed && "rotate-180"
              )}
            />
            {!collapsed && <span className="ml-2">Recolher</span>}
          </Button>
        </div>

        {/* User card */}
        {!collapsed && (
          <div className="p-4 border-t border-sidebar-border animate-fade-in">
            <div className="flex items-center gap-3 rounded-lg bg-gradient-to-r from-primary-light to-accent-light p-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground font-semibold text-sm">
                <GraduationCap className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">
                  Estudante de Medicina
                </p>
                <p className="text-xs text-muted-foreground">
                  Período atual: 5º
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
