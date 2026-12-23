import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import { showError, showToast } from "@/components/CustomToast";
import { QRCodeScanner } from "@/components/QRCodeScanner";
import ErrorEnum from "@/constants/errorEnum";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { TableSessionService } from "@/services/tableSessionService";
import { asApiException, handleError } from "@/utils/handleError";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    Text,
    TextInput,
    View
} from "react-native";

export default function JoinTable() {
    const baseStyle = useBaseStyle();

    const [tableCode, setTableCode] = useState("");
    const [loading, setLoading] = useState({
        status: false,
        message: "",
    });
    const [showResumeModal, setShowResumeModal] = useState(false);
    const { table, setTable } = useTable();
    const [, setSessionClientId] = useState("");

    useFocusEffect(
        useCallback(() => {
            checkSavedSession();

        }, [])
    );

    async function checkSavedSession() {
        try {
            setLoading({ status: true, message: "Carregando mesa" })

            const session = await TableSessionService.get();

            if (!session) {
                return;
            }

            await openTable(session.tableCode);
            const table = await TableService.getTableDataByCode(session.tableCode);
            setTable(table);
            setSessionClientId(session.clientId ?? "");
            setShowResumeModal(true);
        } catch (error) {
            if (asApiException(error)?.isNotFound) {
                // A mesa salva não existe mais: só aí a sessão é descartada.
                await TableSessionService.clear();
                showToast(
                    ErrorEnum.INFO.toastType,
                    ErrorEnum.INFO.description,
                    "Sua última mesa não está mais disponível."
                );
            } else {
                // Sem conexão ou falha do servidor: mantém a sessão para tentar depois.
                handleError(error, "Não foi possível verificar sua última mesa");
            }
        } finally {
            setLoading({ status: false, message: "" })
        }
    }

    function goToTable(rawCode: string) {
        const tableCode = (rawCode ?? "").trim().toUpperCase();

        if (!tableCode) {
            showError(
                ErrorEnum.ERROR.description,
                "Código da mesa não encontrado"
            );
            return;
        }

        // Mesas criadas antes da mudança ainda têm código de 5.
        if (tableCode.length !== 5 && tableCode.length !== 6) {
            showError(
                ErrorEnum.WARNING.description,
                "O código da mesa tem 6 caracteres."
            );
            return;
        }

        router.push({
            pathname: "/table/[tableCode]/clients/join",
            params: {
                tableCode: tableCode,
            },
        });
    }

    function resumeTable() {
        if (!table) {
            return;
        }

        setShowResumeModal(false);

        router.push({
            pathname: "/table/[tableCode]",
            params: {
                tableCode: table.code ?? "",
            },
        });
    }

    async function rejectSavedTable() {
        await TableSessionService.clear();
        setTable(null);
        setShowResumeModal(false);
    }

    return (
        <>
            {loading.status ? (

                <LoadingScreen message={loading.message} />

            ) : (
                <View style={baseStyle.style.app}>
                    <Background type="joinTable" />

                    <View style={baseStyle.style.container}>
                        <View style={baseStyle.style.inputContainer}>
                            <QRCodeScanner
                                onRead={(data) => {
                                    let code: string | undefined;

                                    try {
                                        code = new URL(data).pathname.split("/").filter(Boolean).pop();
                                    } catch {
                                        code = undefined;
                                    }

                                    if (!code) {
                                        showError(
                                            ErrorEnum.WARNING.description,
                                            "QR code inválido. Escaneie o QR code de uma mesa."
                                        );
                                        return;
                                    }

                                    setTableCode(code);
                                    goToTable(code);
                                }}
                            />

                            <TextInput
                                style={baseStyle.style.inputStyle}
                                placeholder="Código da sala"
                                placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                                onChangeText={(newValue) =>
                                    setTableCode(newValue)
                                }
                                maxLength={6}
                            />

                            {loading.status ? (
                                <View>
                                    <ActivityIndicator
                                        size="large"
                                        color={baseStyle.theme.primary}
                                    />

                                    <Text
                                        style={[
                                            baseStyle.style.textStyle,
                                            {
                                                marginTop: 16,
                                            },
                                        ]}
                                    >
                                        {loading.message}
                                    </Text>
                                </View>
                            ) : null}
                        </View>

                        <ThemedButton
                            title="Continuar"
                            onPress={() => goToTable(tableCode)}
                        />
                    </View>

                    <Modal
                        visible={showResumeModal}
                        transparent
                        animationType="fade"
                        onRequestClose={rejectSavedTable}
                    >
                        <View
                            style={{
                                flex: 1,
                                backgroundColor: "rgba(0, 0, 0, 0.5)",
                                justifyContent: "center",
                                alignItems: "center",
                                padding: 24,
                            }}
                        >
                            <View
                                style={{
                                    width: "100%",
                                    maxWidth: 400,
                                    backgroundColor: baseStyle.theme.background,
                                    borderRadius: 20,
                                    padding: 24,
                                }}
                            >
                                <Text
                                    style={[
                                        baseStyle.style.headerTitleStyle,
                                        {
                                            marginBottom: 12,
                                        },
                                    ]}
                                >
                                    Voltar para a mesa?
                                </Text>

                                <Text
                                    style={[
                                        baseStyle.style.textStyle,
                                        {
                                            marginBottom: 24,
                                        },
                                    ]}
                                >
                                    Você estava na mesa{" "}
                                    <Text style={{ fontWeight: "bold" }}>
                                        {table?.name}
                                    </Text>
                                    .
                                    {"\n\n"}
                                    Deseja voltar para ela?
                                </Text>

                                <ThemedButton
                                    title="Voltar para a mesa"
                                    onPress={resumeTable}
                                />

                                <View style={{ marginTop: 12 }}>
                                    <ThemedButton
                                        title="Entrar em outra mesa"
                                        onPress={rejectSavedTable}
                                    />
                                </View>
                            </View>
                        </View>
                    </Modal>
                </View>
            )}
        </>
    );
}