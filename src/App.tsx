import { AppProvider, useApp } from './context/AppContext';
import { LoginView } from './components/LoginView';
import { AgencyShell } from './components/AgencyShell';
import { ClientShell } from './components/ClientShell';
import { ToastContainer } from './components/ToastContainer';

function RootRouter() {
  const { ready, currentUser } = useApp();

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#64748B]">
        Chargement sécurisé du portail…
      </div>
    );
  }

  if (!currentUser) {
    return <LoginView />;
  }

  if (currentUser.role === 'CHEF_AGENCE') {
    return <AgencyShell />;
  }

  return <ClientShell />;
}

export default function App() {
  return (
    <AppProvider>
      <RootRouter />
      <ToastContainer />
    </AppProvider>
  );
}
