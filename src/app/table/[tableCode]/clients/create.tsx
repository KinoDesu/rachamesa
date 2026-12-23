import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import { showError } from "@/components/CustomToast";
import ErrorEnum from "@/constants/errorEnum";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { openTable } from "@/services/api";
import { ClientService } from "@/services/clientService";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextInput, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";

export default function registerClients() {
    // quantity e tableName vêm do menu "Editar mesa"; nada é gravado até o botão.
    const { tableCode, quantity, tableName } = useLocalSearchParams<{
        tableCode: string;
        quantity?: string;
        tableName?: string;
    }>();

    const baseStyle = useBaseStyle();

    const { table, setTable } = useTable();

    const [loading, setLoading] = useState({ status: false, message: "" });

    const [clientNames, setClientNames] = useState<string[]>([]);

    const [newClientQuantity, setNewClientQuantity] = useState(0);
    const [initialIndex, setInitialIndex] = useState(0);

    useEffect(() => {
        setLoading({ status: true, message: "Recuperando mesa" });

        openTable(tableCode)
            .then(() => TableService.getTableDataByCode(tableCode))
            .then((table) => {
                setTable(table);

                if (!table || !table.tableId) {
                    showError(
                        ErrorEnum.ERROR.description,
                        "Falha ao recuperar mesa"
                    );
                    return;
                }

                return ClientService.getTableClients(table.tableId).then(
                    (clientList) => {
                        setNewClientQuantity((Number(quantity) || table.clientQuantity) - clientList.length)
                        setInitialIndex(clientList.length + 1)
                    }
                );
            })
            .catch((error) => {
                handleError(error, "Não foi possível recuperar a mesa");
                router.replace("/table/join");
            })
            .finally(() => {
                setLoading({ status: false, message: "" });
            });
    }, [tableCode]);

    return (
        <>

            {
                loading.status ? (
                    <LoadingScreen message={loading.message} />
                ) : (

                    <View style={baseStyle.style.app}>
                        <Background type="home" />
                        <KeyboardAwareScrollView
                            bottomOffset={150}
                            extraKeyboardSpace={200}
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={{ flexGrow: 1 }}
                        >
                            <View style={baseStyle.style.container}>
                                {
                                    loading.status ? (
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
                                    ) : null
                                }

                                <View style={baseStyle.style.inputContainer}>

                                    {Array.from(
                                        { length: Math.max(newClientQuantity, 0) },
                                        (_, index) => (
                                            <TextInput
                                                style={baseStyle.style.inputStyle}
                                                key={index}
                                                placeholder={`Nome do cliente ${initialIndex + index}`}
                                                placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                                                value={clientNames[index] ?? ""}
                                                onChangeText={(value) => {
                                                    setClientNames((current) => {
                                                        const names = [...current];
                                                        names[index] = value;
                                                        return names;
                                                    });
                                                }}
                                                maxLength={50}
                                            />
                                        )
                                    )}

                                </View>
                                <ThemedButton
                                    title="Registrar clientes"
                                    onPress={async () => {
                                        // O array pode ter "buracos" se o usuário pulou campos.
                                        const names = Array.from(
                                            { length: Math.max(newClientQuantity, 0) },
                                            (_, i) => clientNames[i] ?? ""
                                        );
                                        const hasEmptyName = names.some(
                                            (name) => name.trim() === ""
                                        );

                                        if (hasEmptyName) {
                                            showError(
                                                ErrorEnum.WARNING.description,
                                                "Todos os clientes precisam ter um nome"
                                            );
                                            return;
                                        }

                                        setLoading({
                                            status: true,
                                            message: "Cadastrando clientes",
                                        });

                                        try {
                                            if (!table?.tableId) {
                                                throw new Error("Mesa sem identificador");
                                            }

                                            await TableService.updateTable({
                                                tableId: table.tableId,
                                                tableName: tableName ?? table.name,
                                                clientQuantity: Number(quantity) || table.clientQuantity,
                                                clientNames: names.map((name) => name.trim()),
                                            });

                                            if (router.canGoBack()) {
                                                router.back();
                                            } else {
                                                router.replace({
                                                    pathname: "/table/[tableCode]",
                                                    params: { tableCode },
                                                });
                                            }
                                        } catch (error) {
                                            handleError(error, "Não foi possível cadastrar as pessoas");
                                        } finally {
                                            setLoading({
                                                status: false,
                                                message: "",
                                            });
                                        }
                                    }}
                                />
                            </View>
                        </KeyboardAwareScrollView>
                        <KeyboardToolbar opacity="00" />
                    </View>
                )
            }

        </>
    );
};
