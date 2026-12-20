import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";
import { RefObject } from "react";
import { SummaryViewRef } from "@/components/BillSummary";
import { Platform } from "react-native";
import { captureRef } from "react-native-view-shot";

async function capture(ref: RefObject<SummaryViewRef | null>): Promise<string> {
    if (!ref.current) {
        throw new Error("Resumo da conta indisponível");
    }

    return captureRef(ref, {
        format: "png",
        quality: 1,
        // Na web o arquivo é baixado a partir de um data URI.
        result: Platform.OS === "web" ? "data-uri" : "tmpfile",
    });
}

function downloadOnWeb(uri: string, fileName: string) {
    const link = document.createElement("a");
    link.href = uri;
    link.download = fileName;
    link.click();
}

/** Abre a folha de compartilhamento (WhatsApp etc.). Na web, baixa a imagem. */
export async function shareBillImage(ref: RefObject<SummaryViewRef | null>, fileName: string) {
    const uri = await capture(ref);

    if (Platform.OS === "web" || !(await Sharing.isAvailableAsync())) {
        downloadOnWeb(uri, fileName);
        return;
    }

    await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: "Compartilhar conta" });
}

/** Salva a imagem na galeria. Na web, baixa a imagem. Retorna false se sem permissão. */
export async function saveBillImage(ref: RefObject<SummaryViewRef | null>, fileName: string): Promise<boolean> {
    const uri = await capture(ref);

    if (Platform.OS === "web") {
        downloadOnWeb(uri, fileName);
        return true;
    }

    const permission = await MediaLibrary.requestPermissionsAsync(true);

    if (!permission.granted) {
        return false;
    }

    await MediaLibrary.saveToLibraryAsync(uri);

    return true;
}
