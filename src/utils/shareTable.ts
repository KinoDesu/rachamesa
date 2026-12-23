import { environment } from "@/config/environment";
import * as Clipboard from "expo-clipboard";
import { Platform, Share } from "react-native";

/** Mensagem de convite. Os *asteriscos* viram negrito no WhatsApp. */
export function buildInviteMessage(tableName: string, tableCode: string): string {
    const base = environment.appDeepLink.replace(/\/+$/, "");
    const link = base ? ` ou, se preferir, ${base}/table/${tableCode}` : "";

    return `Cola com a gente na mesa *${tableName}*! O código é *${tableCode}*${link}`;
}

/**
 * Abre a folha de compartilhamento. Em navegadores sem esse recurso, copia a
 * mensagem. Retorna "copied" nesse caso, para a tela avisar o usuário.
 */
export async function shareTableInvite(tableName: string, tableCode: string): Promise<"shared" | "copied"> {
    const message = buildInviteMessage(tableName, tableCode);

    if (Platform.OS === "web" && !navigator.share) {
        await Clipboard.setStringAsync(message);
        return "copied";
    }

    try {
        await Share.share({ message });
    } catch (error) {
        // Na web, fechar a folha sem escolher um app chega como erro.
        if ((error as Error)?.name !== "AbortError") {
            throw error;
        }
    }

    return "shared";
}
