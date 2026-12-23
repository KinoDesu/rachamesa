import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import { showError } from "@/components/CustomToast";
import { environment } from "@/config/environment";
import ErrorEnum from "@/constants/errorEnum";
import { useSession } from "@/contexts/SessionContext";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { TableKeyStore } from "@/services/tableKeyStore";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";

/** Segunda página da criação: os nomes dos demais. Grava tudo de uma vez. */
export default function Participants() {
    const baseStyle = useBaseStyle();
    const { saveSession } = useSession();
    const { draft, setDraft, setTable } = useTable();
    const [loading, setLoading] = useState(false);
    const [created, setCreated] = useState(false);

    async function handleCreate() {
        if (!draft) {
            return;
        }

        // O array pode ter "buracos" se o usuário pulou campos.
        const others = Array.from(
            { length: draft.clientQuantity - 1 },
            (_, index) => (draft.otherNames[index] ?? "").trim()
        );

        if (others.some((name) => !name)) {
            showError(
                ErrorEnum.WARNING.description,
                "Todos os clientes precisam ter um nome"
            );
            return;
        }

        if (!environment.appDeepLink) {
            showError(
                ErrorEnum.ERROR.description,
                "Este app foi gerado sem o endereço do link de convite."
            );
            return;
        }

        try {
            setLoading(true);

            const table = await TableService.registerTable({
                tableName: draft.tableName,
                clientQuantity: draft.clientQuantity,
                redirectUrl: environment.appDeepLink,
                clientNames: [draft.creatorName, ...others],
            });

            await TableKeyStore.save(table.code!, table.tableKey!);
            setTable(table);

            await saveSession({
                tableId: table.tableId!,
                tableCode: table.code!,
                clientId: table.creatorClientId!,
            });

            setCreated(true);
            setDraft(null);

            // Tira as páginas de criação da pilha: "voltar" não recria a mesa.
            if (router.canDismiss()) {
                router.dismissAll();
            }
            router.push({
                pathname: "/table/[tableCode]",
                params: { tableCode: table.code! },
            });
        } catch (error) {
            handleError(error, "Não foi possível criar a mesa");
        } finally {
            setLoading(false);
        }
    }

    // Aberta sem passar pela primeira página (ex.: recarregar no navegador).
    if (!draft) {
        return created ? null : <Redirect href="/table/create" />;
    }

    if (loading) {
        return <LoadingScreen message="Criando mesa" />;
    }

    return (
        <View style={baseStyle.style.app}>
            <Background type="home" />
            <KeyboardAwareScrollView
                bottomOffset={150}
                extraKeyboardSpace={200}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ flexGrow: 1 }}
            >
                <View style={baseStyle.style.container}>
                    <View style={baseStyle.style.inputContainer}>
                        {Array.from({ length: draft.clientQuantity - 1 }, (_, index) => (
                            <TextInput
                                style={baseStyle.style.inputStyle}
                                key={index}
                                placeholder={`Nome do cliente ${index + 2}`}
                                placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                                value={draft.otherNames[index] ?? ""}
                                onChangeText={(value) => {
                                    const otherNames = [...draft.otherNames];
                                    otherNames[index] = value;
                                    setDraft({ ...draft, otherNames });
                                }}
                                maxLength={50}
                            />
                        ))}
                    </View>
                    <ThemedButton title="Registrar clientes" onPress={handleCreate} />
                </View>
            </KeyboardAwareScrollView>
            <KeyboardToolbar opacity="00" />
        </View>
    );
}
