import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { showSuccess } from "@/components/CustomToast";
import { ThemedButton } from "@/components/button";
import { SquareButton } from "@/components/squareButton";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { QrCode } from "@/models/QrCode";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { shareTableInvite } from "@/utils/shareTable";
import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Text, View } from "react-native";

export default function Invite() {
    const { tableCode } = useLocalSearchParams<{
        tableCode: string;
    }>();

    const baseStyle = useBaseStyle();

    const { table, setTable } = useTable();
    const [qrCode, setQrcode] = useState<QrCode>();

    const [loading, setLoading] = useState({
        status: false,
        message: "",
    });

    useEffect(() => {
        loadTable();
    }, [tableCode]);

    async function loadTable() {
        try {
            setLoading({
                status: true,
                message: "Resgatando mesa",
            });

            await openTable(tableCode);
            const table = await TableService.getTableDataByCode(tableCode)

            setTable(table);

            await loadQrCode(table.tableId);

        } catch (error) {
            handleError(error, "Não foi possível carregar a mesa");
            router.replace("/table/join");
        } finally {
            setLoading({
                status: false,
                message: "",
            });
        }
    }

    // Recebe o id da mesa já carregada: o `table` do contexto pode ainda estar vazio aqui.
    async function loadQrCode(tableId: string | null) {
        if (!tableId) {
            handleError(null, "Não foi possível gerar o QR code: mesa sem identificador");
            return;
        }

        try {
            const qrCode = await TableService.getQrCode(tableId);

            setQrcode(qrCode);
        } catch (error) {
            handleError(error, "Não foi possível gerar o QR code");
        }
    }

    return (
        <>
            {loading.status ? (
                <LoadingScreen message={loading.message} />
            ) : !table ? null : (
                <View style={baseStyle.style.app}>
                    <Background type="home" />
                    <View style={baseStyle.style.container}>
                        {qrCode && (
                            <View style={baseStyle.style.inputContainer}>
                                <View style={baseStyle.style.qrCodeContainer}>
                                    <View style={baseStyle.style.scanArea}>
                                        <Image
                                            source={{
                                                uri: `data:image/png;base64,${qrCode.qrCode}`,
                                            }}
                                            style={baseStyle.style.qrCode}
                                            resizeMode="contain"
                                        />
                                    </View>
                                </View>
                                <View style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    justifyContent: "center",
                                    alignItems: "center"
                                }}>
                                    <Text style={baseStyle.style.headerTitleStyle}>Código da sala</Text>
                                    <View style={{ display: "flex", flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 15 }}>
                                        <Text style={baseStyle.style.headerTitleStyle}>{qrCode.code}</Text>
                                        <SquareButton
                                            style={{ maxHeight: 30, maxWidth: 30 }}
                                            title="C"
                                            icon="content-copy"
                                            iconSize={24}
                                            onPress={async () => {
                                                try {
                                                    await Clipboard.setStringAsync(qrCode.code);
                                                    showSuccess("Código copiado!");
                                                } catch (error) {
                                                    handleError(error, "Não foi possível copiar o código");
                                                }
                                            }}
                                        />
                                    </View>
                                </View>
                            </View>

                        )}
                        <ThemedButton
                            title="Compartilhar mesa"
                            onPress={async () => {
                                try {
                                    // O código vem da mesa: o botão funciona mesmo se o QR code falhar.
                                    if ((await shareTableInvite(table.name, table.code ?? tableCode)) === "copied") {
                                        showSuccess("Convite copiado!");
                                    }
                                } catch (error) {
                                    handleError(error, "Não foi possível compartilhar a mesa");
                                }
                            }}
                        />
                    </View>
                </View>
            )}
        </>
    );
};