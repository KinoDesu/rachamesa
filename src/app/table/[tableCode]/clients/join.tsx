import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import { showError } from "@/components/CustomToast";
import ErrorEnum from "@/constants/errorEnum";
import { useSession } from "@/contexts/SessionContext";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { Client } from "@/models/Client";
import { ClientService } from "@/services/clientService";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";

export default function joinClient() {

    const { tableCode } = useLocalSearchParams<{
        tableCode: string;
    }>();

    const baseStyle = useBaseStyle();
    const { table, setTable } = useTable();

    const [clientList, setClientList] = useState<Client[]>([]);

    const [loading, setLoading] = useState({
        status: false,
        message: "",
    });

    const { saveSession } = useSession();

    useEffect(() => {
        loadTable();
    }, [tableCode]);

    async function loadTable() {
        try {
            setLoading({
                status: true,
                message: "Carregando mesa",
            });

            await openTable(tableCode);
            const table = await TableService.getTableDataByCode(tableCode)
            setTable(table);

            const clientList = await ClientService.getTableClients(table.tableId!);
            setClientList(clientList);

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


    return (

        <>
            {
                loading.status ? (
                    <LoadingScreen message={loading.message} />
                ) : !table ? null : (
                    <View style={baseStyle.style.app}>
                        <Background type="home" />
                        <View style={baseStyle.style.container}>
                            <ScrollView style={{
                                width: "100%",
                                paddingHorizontal: 15,
                                flex: 1,
                                ...(Platform.OS === "web" && {
                                    scrollbarWidth: "thin",
                                    scrollbarColor: `${baseStyle.theme.primary} transparent`,
                                })
                            }} contentContainerStyle={{
                                alignItems: "center",
                                flexGrow: 1,
                                gap: 15,
                            }}>

                                {clientList.length > 0 ? (
                                    clientList.map((client) => (
                                        <ThemedButton
                                            key={client.clientId}
                                            title={client.name}
                                            onPress={() => {
                                                goToTable(client.clientId);
                                            }}
                                        />

                                    ))
                                ) :
                                    (
                                        <Text style={baseStyle.style.textStyle}>
                                            Nenhum cliente cadastrado nesta mesa. Peça para quem criou a mesa registrar os clientes.
                                        </Text>
                                    )}

                            </ScrollView>
                        </View>
                    </View>
                )
            }
        </>
    );

    async function goToTable(clientId: string) {

        if (!table || !table.tableId) {
            showError(
                ErrorEnum.WARNING.description,
                "Valor da mesa inválido"
            )
            return;
        }

        await saveSession({
            tableId: table.tableId,
            tableCode: tableCode,
            clientId: clientId
        });

        router.replace({
            pathname: "/table/[tableCode]",
            params: {
                tableCode,
            },
        });
    }
}