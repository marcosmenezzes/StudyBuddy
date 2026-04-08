import { useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Bell, Check, Cloud, Globe, LogOut, Moon, Palette, Shield, User } from "lucide-react";
import { useAuth } from "@/lib/auth";

const sections = [
  { id: "profile", title: "Perfil", icon: User, description: "Informacoes da conta autenticada" },
  { id: "notifications", title: "Notificacoes", icon: Bell, description: "Preferencias locais" },
  { id: "appearance", title: "Aparencia", icon: Palette, description: "Preferencias de interface" },
  { id: "sync", title: "Sincronizacao", icon: Cloud, description: "Conexao com a API" },
  { id: "integrations", title: "Integracoes", icon: Globe, description: "Pontos de extensao futuros" },
  { id: "privacy", title: "Privacidade", icon: Shield, description: "Sessao e acesso" },
];

export default function Config() {
  const { session, logout } = useAuth();
  const [notifications, setNotifications] = useState({
    tasks: true,
    exams: true,
    flashcards: true,
    weekly: true,
  });

  return (
    <AppLayout>
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground">Configuracoes</h1>
        <p className="text-muted-foreground">Preferencias da sessao atual</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-2">
          {sections.map((section, index) => (
            <div key={section.id} className={`w-full flex items-center gap-4 p-4 rounded-xl border border-border bg-card ${index === 0 ? "border-primary/50 bg-primary-light/30" : ""}`}>
              <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${index === 0 ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                <section.icon className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-foreground">{section.title}</p>
                <p className="text-xs text-muted-foreground truncate">{section.description}</p>
              </div>
            </div>
          ))}

          <button className="w-full flex items-center gap-4 p-4 rounded-xl border border-destructive/30 bg-destructive/5 text-left transition-all duration-200 hover:bg-destructive/10 mt-4" onClick={logout}>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
              <LogOut className="h-5 w-5 text-destructive" />
            </div>
            <div className="flex-1">
              <p className="font-medium text-destructive">Sair da conta</p>
            </div>
          </button>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-6">Perfil</h2>
            <div className="flex items-center gap-6 mb-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent text-3xl font-bold text-primary-foreground">
                {session?.fullName?.charAt(0) ?? "U"}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground mb-1">{session?.fullName ?? "Usuario"}</h3>
                <p className="text-sm text-muted-foreground mb-3">{session?.roles?.join(", ") || "Sem roles"}</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input id="name" value={session?.fullName ?? ""} readOnly />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" value={session?.email ?? ""} readOnly />
              </div>
            </div>
            <div className="flex justify-end mt-6">
              <Button disabled className="gap-2">
                <Check className="h-4 w-4" />
                Dados vindos da autenticacao
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-6">Notificacoes</h2>
            <div className="space-y-4">
              {Object.entries(notifications).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between py-2">
                  <span className="text-sm text-foreground capitalize">{key}</span>
                  <Switch checked={value} onCheckedChange={(checked) => setNotifications((prev) => ({ ...prev, [key]: checked }))} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold text-foreground mb-6">Aparencia e sessao</h2>
            <div className="space-y-4">
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <Moon className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-foreground">Modo escuro</span>
                </div>
                <Switch checked={false} disabled />
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  <Cloud className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm text-foreground">API conectada por proxy local</span>
                </div>
                <span className="text-xs text-success">Ativo</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
