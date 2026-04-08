import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AuthProvider } from "@/lib/auth";
import { AppShellSkeleton } from "@/components/layout/AppShellSkeleton";

const Index = lazy(() => import("./pages/Index"));
const Materias = lazy(() => import("./pages/Materias"));
const MateriaDetalhe = lazy(() => import("./pages/MateriaDetalhe"));
const Tarefas = lazy(() => import("./pages/Tarefas"));
const Resumos = lazy(() => import("./pages/Resumos"));
const ResumoEditor = lazy(() => import("./pages/ResumoEditor"));
const Flashcards = lazy(() => import("./pages/Flashcards"));
const FlashcardEstudo = lazy(() => import("./pages/FlashcardEstudo"));
const Calendario = lazy(() => import("./pages/Calendario"));
const Busca = lazy(() => import("./pages/Busca"));
const Estatisticas = lazy(() => import("./pages/Estatisticas"));
const Config = lazy(() => import("./pages/Config"));
const Login = lazy(() => import("./pages/Login"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: false,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<AppShellSkeleton />}>
            <Routes>
              <Route path="/" element={<Navigate to="/login" replace />} />
              <Route path="/login" element={<Login />} />
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Index />} />
                <Route path="/materias" element={<Materias />} />
                <Route path="/materias/:id" element={<MateriaDetalhe />} />
                <Route path="/tarefas" element={<Tarefas />} />
                <Route path="/resumos" element={<Resumos />} />
                <Route path="/resumos/:id" element={<ResumoEditor />} />
                <Route path="/flashcards" element={<Flashcards />} />
                <Route path="/flashcards/estudo" element={<FlashcardEstudo />} />
                <Route path="/flashcards/estudo/:deckId" element={<FlashcardEstudo />} />
                <Route path="/calendario" element={<Calendario />} />
                <Route path="/busca" element={<Busca />} />
                <Route path="/estatisticas" element={<Estatisticas />} />
                <Route path="/config" element={<Config />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
