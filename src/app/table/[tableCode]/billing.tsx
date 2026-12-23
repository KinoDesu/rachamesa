import { Background } from "@/components/background";
import { BillSummary, SummaryViewRef } from "@/components/BillSummary";
import { ThemedButton } from "@/components/button";
import { showSuccess, showError } from "@/components/CustomToast";
import ClientSelect from "@/components/ClientSelect";
import { CustomNumberInput } from "@/components/customNumberInput";
import { LoadingScreen } from "@/components/LoadingScreen";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { usePolling } from "@/hooks/usePolling";
import { useTableService } from "@/hooks/useTableService";
import { Client } from "@/models/Client";
import { Order } from "@/models/Order";
import { ClientService } from "@/services/clientService";
import { OrderService } from "@/services/orderService";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { TableSessionService } from "@/services/tableSessionService";
import { asApiException, handleError } from "@/utils/handleError";
import { isSameData } from "@/utils/isSameData";
import { saveBillImage, shareBillImage } from "@/utils/shareBill";
import { MaterialIcons } from "@expo/vector-icons";
import {
    router,
    useFocusEffect,
    useLocalSearchParams,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
    Pressable,
    Text,
    View
} from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from 'react-native-keyboard-controller';

export default function Billing() {
    const { tableCode } = useLocalSearchParams<{ tableCode: string }>();

    const baseStyle = useBaseStyle();
    const { table, setTable } = useTable();

    const [orderList, setOrderList] = useState<Order[]>([]);
    const [sessionClientId, setSessionClientId] = useState("");
    const [tableClients, setTableClients] = useState<Client[]>([]);
    const [selectedClientId, setSelectedClientId] = useState("");
    const [selectedClientIdList, setSelectedClientIdList] = useState<
        string[]
    >([]);

    const {
        servicePercent: billingService,
        changeService: setBillingService,
        serviceVersion,
    } = useTableService(table, setTable);
    const [personalTotal, setPersonalTotal] = useState(0);
    const [combinedTotal, setCombinedTotal] = useState(0);

    const [loading, setLoading] = useState({
        status: false,
        message: "",
    });

    // Mantém a mesa atual em uma ref: assim `loadTable` não é recriado (e
    // disparado de novo) toda vez que `setTable` troca a referência.
    const tableRef = useRef(table);
    tableRef.current = table;
    const hasLoaded = useRef(false);
    const summaryRef = useRef<SummaryViewRef>(null);
    const [sharing, setSharing] = useState(false);

    const loadTable = useCallback(async () => {
        if (!tableCode) {
            return;
        }

        try {
            // Só mostra a tela de carregamento na primeira vez.
            if (!hasLoaded.current) {
                setLoading({
                    status: true,
                    message: "Carregando mesa...",
                });
            }

            await openTable(tableCode);

            const currentTable = await TableService.getTableDataByCode(tableCode);

            if (!isSameData(tableRef.current, currentTable)) {
                setTable(currentTable);
            }

            if (!currentTable?.tableId) {
                router.replace("/");
                return;
            }

            const session = await TableSessionService.get();

            if (!session?.clientId || session.tableCode?.toUpperCase() !== String(tableCode).toUpperCase()) {
                router.replace({
                    pathname: "/table/[tableCode]/clients/join",
                    params: { tableCode },
                });
                return;
            }

            setSessionClientId(session.clientId);

            const [clients, orders] = await Promise.all([
                ClientService.getTableClients(currentTable.tableId),
                OrderService.getOrdersByTableId(currentTable.tableId),
            ]);

            setTableClients((current) => isSameData(current, clients) ? current : clients);
            setOrderList((current) => isSameData(current, orders) ? current : orders);
            hasLoaded.current = true;
        } catch (error) {
            if (asApiException(error)?.isNotFound) {
                handleError(error, "Esta mesa não está mais disponível");
                router.replace("/");
            } else {
                // Falha passageira: mantém o que já está na tela.
                handleError(error, "Não foi possível carregar a conta");
            }
        } finally {
            setLoading({
                status: false,
                message: "",
            });
        }
    }, [tableCode, setTable]);

    useFocusEffect(
        useCallback(() => {
            loadTable();
        }, [loadTable])
    );

    // Atualização automática dos pedidos e dos clientes, sem overlay de
    // carregamento. Só troca o estado se algo mudou, para não re-renderizar
    // (nem atrapalhar quem está digitando o serviço) a cada consulta.
    const syncBilling = useCallback(async () => {
        const tableId = table?.tableId;

        if (!tableId) {
            return;
        }

        const version = serviceVersion.current;

        const [freshTable, clients, orders] = await Promise.all([
            TableService.getTableDataByCode(tableCode),
            ClientService.getTableClients(tableId),
            OrderService.getOrdersByTableId(tableId),
        ]);

        // Traz o serviço alterado por outra pessoa, sem desfazer o que mudou aqui.
        if (version === serviceVersion.current && !isSameData(tableRef.current, freshTable)) {
            setTable(freshTable);
        }

        setTableClients((current) =>
            isSameData(current, clients) ? current : clients
        );
        setOrderList((current) =>
            isSameData(current, orders) ? current : orders
        );
    }, [table?.tableId, tableCode, setTable, serviceVersion]);

    usePolling(syncBilling, {
        enabled: !loading.status && !!table?.tableId,
    });

    useFocusEffect(
        useCallback(() => {
            handlePersonalTotal(sessionClientId, orderList);
        }, [sessionClientId, orderList, billingService])
    );

    useFocusEffect(
        useCallback(() => {
            handleCombinedBilling(selectedClientIdList);
        }, [billingService, selectedClientIdList, orderList])
    );

    const handleSubtotal = () => {
        return orderList.reduce((total, order) => {
            return total + Number(order.quantity * order.unitPrice || 0);
        }, 0);
    };

    const handleTotal = () => {
        const subtotal = handleSubtotal();

        return subtotal + subtotal * (billingService / 100);
    };


    function handlePersonalTotal(
        clientId: string,
        orders: Order[]
    ) {
        if (!clientId) {
            setPersonalTotal(0);
            return;
        }

        const total = orders.reduce(
            (total, order) => {
                order.clients.forEach((client) => {

                    if (client.clientId === clientId) {

                        total +=
                            client.amount;
                    }
                });

                return total;
            },
            0
        );

        setPersonalTotal(
            total * (1 + billingService / 100)
        );
    }

    function handleCombinedBilling(selectedClientIdList: string[]) {
        const total = orderList.reduce((total, order) => {
            order.clients.forEach((client) => {
                if (selectedClientIdList.includes(client.clientId)) {
                    total += client.amount
                }
            })
            return total;
        }, 0);
        setCombinedTotal(total * (1 + (billingService / 100)));
    }

    const handleSelectClient = (clientId: string) => {
        if (!clientId) {
            return;
        }

        setSelectedClientIdList((currentList) => {
            if (currentList.includes(clientId)) {
                return currentList;
            }

            return [...currentList, clientId];
        });

        setSelectedClientId("");
    };

    const handleRemoveClient = (clientId: string) => {
        setSelectedClientIdList((currentList) =>
            currentList.filter((id) => id !== clientId)
        );
    };

    function handleClientAmount(clientId: string) {
        if (!clientId) {
            return 0;
        }

        const total = orderList.reduce(
            (total, order) => {
                order.clients.forEach((client) => {

                    if (client.clientId === clientId) {

                        total +=
                            client.amount;
                    }
                });

                return total;
            },
            0
        );

        return total * (1 + billingService / 100);
    }

    const subtotal = handleSubtotal();
    const total = handleTotal();

    const summaryRows = tableClients
        .map((client) => ({
            name: client.name,
            amount: handleClientAmount(client.clientId),
        }))
        .filter((row) => row.amount > 0);

    async function handleShareSummary(action: "share" | "save") {
        if (sharing) {
            return;
        }

        setSharing(true);

        try {
            const fileName = `conta-${table?.name ?? "mesa"}.png`;

            if (action === "share") {
                await shareBillImage(summaryRef, fileName);
            } else if (await saveBillImage(summaryRef, fileName)) {
                showSuccess("Imagem da conta salva!");
            } else {
                showError(
                    "WARNING",
                    "Sem permissão para salvar na galeria. Use \"Compartilhar\" ou libere o acesso nas configurações."
                );
            }
        } catch (error) {
            handleError(error, "Não foi possível gerar a imagem da conta");
        } finally {
            setSharing(false);
        }
    }

    if (loading.status) {
        return <LoadingScreen message={loading.message} />;
    }

    return (
        <View style={baseStyle.style.app}>
            <Background type="home" />
            <KeyboardAwareScrollView bottomOffset={150} extraKeyboardSpace={200} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
                <View style={baseStyle.style.container}>
                    <View style={baseStyle.style.inputContainer}>
                        <View
                            style={{
                                width: "100%",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                alignItems: "center",
                            }}
                        >
                            <Text style={baseStyle.style.headerTitleStyle}>
                                Subtotal
                            </Text>

                            <Text style={baseStyle.style.billPriceText}>
                                {subtotal.toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                })}
                            </Text>
                        </View>

                        <View
                            style={{
                                width: "100%",
                                flexDirection: "row",
                                justifyContent: "center",
                                alignItems: "center",
                            }}
                        >
                            <CustomNumberInput
                                label="Serviço (%)"
                                value={billingService}
                                onChange={setBillingService}
                                min={0}
                                max={100}
                            />
                        </View>

                        <View
                            style={{
                                width: "100%",
                                flexDirection: "column",
                                justifyContent: "center",
                                alignItems: "center",
                            }}
                        >
                            <Text
                                style={[
                                    baseStyle.style.headerTitleStyle,
                                    { fontWeight: "bold" },
                                ]}
                            >
                                Total
                            </Text>

                            <Text
                                style={[
                                    baseStyle.style.billPriceText,
                                    { fontWeight: "bold" },
                                ]}
                            >
                                {total.toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                })}
                            </Text>
                        </View>

                        <View
                            style={{
                                width: "100%",
                                flexDirection: "column",
                                justifyContent: "center",
                                alignItems: "center",
                                marginTop: 5,
                            }}
                        >
                            <Text style={baseStyle.style.headerTitleStyle}>
                                Minha conta
                            </Text>

                            <Text
                                style={[
                                    baseStyle.style.billPriceText,
                                    { fontWeight: "bold" },
                                ]}
                            >
                                {personalTotal.toLocaleString("pt-BR", {
                                    style: "currency",
                                    currency: "BRL",
                                })}
                            </Text>
                        </View>

                        <ClientSelect
                            clients={tableClients}
                            selectedClientIds={selectedClientIdList}
                            value={selectedClientId}
                            onChange={handleSelectClient}
                        />

                        {selectedClientIdList.length > 0 && (
                            <View
                                style={{
                                    width: "100%",
                                    alignItems: "center",
                                    gap: 15,
                                }}
                            >
                                <View
                                    style={
                                        baseStyle.style.selectedClientsContainer
                                    }
                                >
                                    {selectedClientIdList.map((clientId) => {
                                        const client = tableClients.find(
                                            (item) =>
                                                item.clientId === clientId
                                        );

                                        if (!client) {
                                            return null;
                                        }

                                        return (
                                            <View
                                                key={client.clientId}
                                                style={
                                                    baseStyle.style
                                                        .selectedClientContainer
                                                }
                                            >
                                                <View>
                                                    <Text
                                                        style={
                                                            baseStyle.style
                                                                .selectedClientName
                                                        }
                                                        numberOfLines={1}
                                                    >
                                                        {client.name}
                                                    </Text>

                                                    <Text
                                                        style={
                                                            baseStyle.style
                                                                .selectedClientName
                                                        }
                                                        numberOfLines={1}
                                                    >
                                                        {handleClientAmount(clientId).toLocaleString("pt-BR", {
                                                            style: "currency",
                                                            currency: "BRL",
                                                        })}
                                                    </Text>
                                                </View>

                                                <Pressable
                                                    style={
                                                        baseStyle.style
                                                            .removeClientButton
                                                    }
                                                    onPress={() =>
                                                        handleRemoveClient(
                                                            client.clientId
                                                        )
                                                    }
                                                >
                                                    <MaterialIcons name={"close"} size={24} color={baseStyle.theme.primary} />
                                                </Pressable>
                                            </View>
                                        );
                                    })}
                                </View>

                                <View
                                    style={{
                                        width: "100%",
                                        flexDirection: "column",
                                        justifyContent: "center",
                                        alignItems: "center",
                                    }}
                                >
                                    <Text
                                        style={[
                                            baseStyle.style.headerTitleStyle,
                                            { fontWeight: "bold" },
                                        ]}
                                    >
                                        Total
                                    </Text>

                                    <Text
                                        style={[
                                            baseStyle.style.billPriceText,
                                            { fontWeight: "bold" },
                                        ]}
                                    >
                                        {combinedTotal.toLocaleString("pt-BR", {
                                            style: "currency",
                                            currency: "BRL",
                                        })}
                                    </Text>
                                </View>
                                <View
                                    style={{
                                        width: "100%",
                                        flexDirection: "column",
                                        justifyContent: "center",
                                        alignItems: "center",
                                    }}
                                >
                                    <Text
                                        style={[
                                            baseStyle.style.headerTitleStyle,
                                            { fontWeight: "bold" },
                                        ]}
                                    >
                                        Por Pessoa
                                    </Text>

                                    <Text
                                        style={[
                                            baseStyle.style.billPriceText,
                                            { fontWeight: "bold" },
                                        ]}
                                    >
                                        {(combinedTotal / (selectedClientIdList.length)).toLocaleString("pt-BR", {
                                            style: "currency",
                                            currency: "BRL",
                                        })}
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>

                    <View style={{ width: "100%", alignItems: "center", gap: 12, marginTop: 20 }}>
                        <ThemedButton
                            title="Compartilhar conta"
                            onPress={() => handleShareSummary("share")}
                            disabled={sharing || summaryRows.length === 0}
                        />
                        <ThemedButton
                            title="Salvar imagem"
                            onPress={() => handleShareSummary("save")}
                            disabled={sharing || summaryRows.length === 0}
                        />
                    </View>
                </View>

            </KeyboardAwareScrollView>
            {/* Fora da tela: existe só para virar a imagem compartilhada ou salva. */}
            <View
                pointerEvents="none"
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{ position: "absolute", left: -10000, top: 0, width: 360 }}
            >
                <BillSummary
                    ref={summaryRef}
                    tableName={table?.name ?? ""}
                    subtotal={subtotal}
                    servicePercent={billingService}
                    total={total}
                    rows={summaryRows}
                />
            </View>
            <KeyboardToolbar opacity="00" />
        </View>
    );
}