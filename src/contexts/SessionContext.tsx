import { TableSession } from "@/models/TableSession";
import { TableSessionService } from "@/services/tableSessionService";
import {
    createContext,
    ReactNode,
    useContext,
    useEffect,
    useState,
} from "react";

interface SessionContextData {
    session: TableSession | null;
    loading: boolean;
    saveSession: (session: TableSession) => Promise<void>;
    clearSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextData | null>(null);

interface SessionProviderProps {
    children: ReactNode;
}

export function SessionProvider({
    children,
}: SessionProviderProps) {
    const [session, setSession] = useState<TableSession | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadSession();
    }, []);

    async function loadSession() {
        try {
            const savedSession = await TableSessionService.get();

            setSession(savedSession);
        } catch (error) {
            // Sem sessão salva legível: o app abre normalmente, só sem retomar a mesa.
            if (__DEV__) {
                console.warn("[SessionContext] Falha ao ler a sessão salva", error);
            }
            setSession(null);
        } finally {
            setLoading(false);
        }
    }

    async function saveSession(newSession: TableSession) {
        await TableSessionService.save(newSession);

        setSession(newSession);
    }

    async function clearSession() {
        await TableSessionService.clear();

        setSession(null);
    }

    return (
        <SessionContext.Provider
            value={{
                session,
                loading,
                saveSession,
                clearSession,
            }}
        >
            {children}
        </SessionContext.Provider>
    );
}

export function useSession() {
    const context = useContext(SessionContext);

    if (!context) {
        throw new Error("useSession deve ser usado dentro de SessionProvider");
    }

    return context;
}