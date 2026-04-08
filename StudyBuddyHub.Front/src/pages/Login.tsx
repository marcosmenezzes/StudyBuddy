import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Loader2, LogIn, ShieldCheck, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";

export default function Login() {
  const { isAuthenticated, login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login({ email, password });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao autenticar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(45,212,191,0.22),_transparent_35%),radial-gradient(circle_at_bottom_right,_rgba(251,146,60,0.18),_transparent_30%),linear-gradient(180deg,_rgba(252,251,247,1)_0%,_rgba(248,245,238,1)_100%)]">
      <div className="mx-auto grid min-h-screen max-w-7xl grid-cols-1 gap-8 px-6 py-10 lg:grid-cols-[1.15fr_0.85fr] lg:px-10">
        <section className="hidden rounded-[2rem] border border-white/60 bg-white/55 p-10 shadow-[0_30px_80px_rgba(31,41,55,0.08)] backdrop-blur lg:flex lg:flex-col lg:justify-between">
          <div className="space-y-8">
            <div className="inline-flex items-center gap-3 rounded-full border border-primary/15 bg-primary/10 px-4 py-2 text-sm font-medium text-primary">
              <Stethoscope className="h-4 w-4" />
              Study Buddy Hub
            </div>
            <div className="max-w-xl space-y-5">
              <p className="text-sm font-semibold uppercase tracking-[0.22em] text-accent">
                Ambiente protegido
              </p>
              <h1 className="font-display text-5xl font-bold leading-tight text-foreground">
                Seu painel de estudos com acesso controlado desde a primeira tela.
              </h1>
              <p className="max-w-lg text-lg leading-8 text-muted-foreground">
                Entre com sua conta para acessar materias, tarefas, resumos, flashcards e calendario em um fluxo unico.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-3xl border border-border/70 bg-white/80 p-5">
              <ShieldCheck className="mb-4 h-8 w-8 text-primary" />
              <p className="mb-1 text-sm font-semibold text-foreground">Roles ativas</p>
              <p className="text-sm text-muted-foreground">
                Administrador, Gerente, Supervisor e Vendedor prontas para controle de acesso.
              </p>
            </div>
            <div className="rounded-3xl border border-border/70 bg-white/80 p-5">
              <LogIn className="mb-4 h-8 w-8 text-accent" />
              <p className="mb-1 text-sm font-semibold text-foreground">Acesso inicial</p>
              <p className="text-sm text-muted-foreground">
                O admin seed pode ser configurado por ambiente sem expor credenciais no repositorio.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center">
          <Card className="w-full max-w-md overflow-hidden border-border/70 bg-white/88 shadow-[0_30px_80px_rgba(31,41,55,0.12)] backdrop-blur">
            <CardContent className="space-y-8 p-8 md:p-10">
              <div className="space-y-3 text-center">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,_rgba(45,212,191,1),_rgba(20,184,166,1))] shadow-glow">
                  <Stethoscope className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h2 className="text-3xl font-bold text-foreground">Entrar</h2>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">
                    Informe as credenciais configuradas na API.
                  </p>
                </div>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="voce@exemplo.com"
                    autoComplete="email"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Sua senha"
                    autoComplete="current-password"
                    required
                  />
                </div>

                {error ? (
                  <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                    {error}
                  </div>
                ) : null}

                <Button type="submit" className="h-12 w-full text-base font-semibold" disabled={loading}>
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
                  Acessar plataforma
                </Button>
              </form>
            </CardContent>
          </Card>
        </section>
      </div>
    </div>
  );
}
