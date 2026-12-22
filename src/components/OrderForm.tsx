import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import ClientSelect from "@/components/ClientSelect";
import { CustomNumberInput } from "@/components/customNumberInput";
import { showError } from "@/components/CustomToast";
import ErrorEnum from "@/constants/errorEnum";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { Client } from "@/models/Client";
import { Order } from "@/models/Order";
import { OrderRegisterRequest } from "@/models/OrderRegisterRequest";
import { ClientService } from "@/services/clientService";
import { OrderService } from "@/services/orderService";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { MaterialIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
    Pressable,
    Text,
    TextInput,
    useWindowDimensions,
    View
} from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";

interface OrderFormProps {
    mode: "create" | "edit";
}

export default function OrderForm({ mode }: OrderFormProps) {

    const {
        tableCode,
        orderId,
    } = useLocalSearchParams<{
        tableCode: string;
        orderId?: string;
    }>();

    const { height: screenHeight } = useWindowDimensions();

    const baseStyle = useBaseStyle();

    const { table, setTable } = useTable();

    const [itemName, setItemName] = useState("");
    const [itemPrice, setItemPrice] = useState(0);
    const [itemPriceText, setItemPriceText] = useState("");
    const [itemQuantity, setItemQuantity] = useState(1);

    const [selectedClientId, setSelectedClientId] = useState("");
    const [selectedClientIdList, setSelectedClientIdList] = useState<string[]>([]);

    const [clients, setClients] = useState<Client[]>([]);

    const [loading, setLoading] = useState({
        status: false,
        message: "",
    });

    const [successOrder, setSuccessOrder] = useState<Order | null>(null);

    useEffect(() => {
        loadData();
    }, [tableCode, orderId, mode]);

    async function loadData() {
        try {
            setLoading({
                status: true,
                message: "Carregando mesa",
            });

            await openTable(tableCode);

            let currentTable = table;

            if (!currentTable || currentTable.code !== tableCode) {
                currentTable = await TableService.getTableDataByCode(tableCode);
                setTable(currentTable);
            }

            if (!currentTable?.tableId) {
                return;
            }

            if (!(await loadClients(currentTable.tableId))) {
                return;
            }

            if (mode === "edit") {
                if (!orderId) {
                    showError(
                        ErrorEnum.ERROR.description,
                        "Pedido não identificado."
                    );
                    router.back();
                    return;
                }

                await loadOrder(orderId);
            }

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

    async function loadClients(tableId: string): Promise<boolean> {
        try {
            setLoading({
                status: true,
                message: "Carregando clientes",
            });

            const clients = await ClientService.getTableClients(tableId);

            setClients(clients);

            return true;
        } catch (error) {
            handleError(error, "Não foi possível carregar os clientes");
            router.back();

            return false;
        }
    }

    async function loadOrder(id: string) {
        try {
            setLoading({
                status: true,
                message: "Carregando pedido",
            });

            const order = await OrderService.getById(id);

            setItemName(order.name);
            setItemPrice(order.unitPrice);
            setItemPriceText(
                order.unitPrice.toLocaleString("pt-BR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                })
            );
            setItemQuantity(order.quantity);

            setSelectedClientIdList(
                order.clients.map((client) => client.clientId)
            );

        } catch (error) {
            handleError(error, "Não foi possível carregar o pedido");
            router.back();
        }
    }

    function handleItemPriceChange(value: string) {
        const numericValue = value.replace(/\D/g, "");

        if (!numericValue) {
            setItemPrice(0);
            setItemPriceText("");
            return;
        }

        const price = Number(numericValue) / 100;

        setItemPrice(price);

        setItemPriceText(
            price.toLocaleString("pt-BR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
            })
        );
    }

    async function handleRegisterOrder() {
        if (!table?.tableId) {
            return;
        }

        if (selectedClientIdList.length === 0) {
            showError(
                ErrorEnum.WARNING.description,
                "Selecione ao menos um cliente para o pedido."
            );
            return;
        }

        try {
            setLoading({
                status: true,
                message: mode === "create"
                    ? "Gravando pedido"
                    : "Atualizando pedido",
            });

            const request: OrderRegisterRequest = {
                orderId: mode === "edit"
                    ? orderId ?? null
                    : null,

                name: itemName,
                unitPrice: itemPrice,
                quantity: itemQuantity,
                clientList: selectedClientIdList,
            };

            const order = await OrderService.registerOrder(
                request,
                table.tableId
            );

            if (order) {
                setSuccessOrder(order);
            }

        } catch (error) {
            handleError(
                error,
                mode === "create"
                    ? "Não foi possível registrar o pedido"
                    : "Não foi possível atualizar o pedido"
            );
        } finally {
            setLoading({
                status: false,
                message: "",
            });
        }
    }

    function formatCurrency(value: number) {
        return value.toLocaleString("pt-BR", {
            style: "currency",
            currency: "BRL",
        });
    }

    return (
        <>
            {loading.status ? (
                <LoadingScreen message={loading.message} />
            ) : (
                <View style={baseStyle.style.app}>

                    <Background type="home" />
                    <KeyboardAwareScrollView bottomOffset={150} extraKeyboardSpace={200} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>

                        <View style={baseStyle.style.container}>

                            <View style={[baseStyle.style.inputContainer, { zIndex: 20 }]}>

                                <TextInput
                                    style={baseStyle.style.inputStyle}
                                    placeholder="Item"
                                    placeholderTextColor={
                                        baseStyle.theme.inputPlaceHolder
                                    }
                                    value={itemName}
                                    onChangeText={setItemName}
                                    maxLength={100}
                                />

                                <View
                                    style={{
                                        width: "100%",
                                        display: "flex",
                                        flexDirection: "row",
                                        maxWidth: 350,
                                        justifyContent: "center",
                                        alignItems: "center",
                                        gap: 5,
                                    }}
                                >
                                    <Text style={baseStyle.style.buttonText}>
                                        R$
                                    </Text>

                                    <TextInput
                                        style={[
                                            baseStyle.style.inputStyle,
                                            { maxWidth: 200 },
                                        ]}
                                        placeholder="Valor"
                                        placeholderTextColor={
                                            baseStyle.theme.inputPlaceHolder
                                        }
                                        keyboardType="numeric"
                                        value={itemPriceText}
                                        onChangeText={handleItemPriceChange}
                                    />
                                </View>

                                <CustomNumberInput
                                    label="Quantidade"
                                    min={1}
                                    max={100}
                                    value={itemQuantity}
                                    onChange={setItemQuantity}
                                />

                                <ClientSelect
                                    clients={clients}
                                    selectedClientIds={selectedClientIdList}
                                    value={selectedClientId}
                                    onChange={(clientId) => {
                                        if (!clientId) {
                                            return;
                                        }

                                        setSelectedClientIdList((current) =>
                                            current.includes(clientId)
                                                ? current
                                                : [...current, clientId]
                                        );

                                        setSelectedClientId("");
                                    }}
                                />

                                {selectedClientIdList.length > 0 && (

                                    <View
                                        style={[
                                            baseStyle.style.selectedClientsContainer,
                                            {
                                                alignItems: "center",
                                                justifyContent: "center",
                                            },
                                        ]}
                                    >
                                        {selectedClientIdList.map((clientId) => {

                                            const client = clients.find(
                                                (client) =>
                                                    client.clientId === clientId
                                            );

                                            if (!client) {
                                                return null;
                                            }

                                            return (
                                                <View
                                                    key={clientId}
                                                    style={
                                                        baseStyle.style.selectedClientContainer
                                                    }
                                                >
                                                    <Text
                                                        style={
                                                            baseStyle.style.selectedClientName
                                                        }
                                                    >
                                                        {client.name}
                                                    </Text>

                                                    <Pressable
                                                        onPress={() => {
                                                            setSelectedClientIdList(
                                                                (current) =>
                                                                    current.filter(
                                                                        (id) => id !== clientId
                                                                    )
                                                            );
                                                        }}
                                                        style={({ pressed }) => [
                                                            baseStyle.style.removeClientButton,
                                                            {
                                                                opacity: pressed ? 0.6 : 1,
                                                            },
                                                        ]}
                                                    >
                                                        <MaterialIcons name={"close"} size={24} color={baseStyle.theme.primary} />
                                                    </Pressable>
                                                </View>
                                            );
                                        })}
                                    </View>
                                )}
                            </View>


                            <ThemedButton
                                title={
                                    mode === "create"
                                        ? "Fazer pedido"
                                        : "Salvar alterações"
                                }
                                onPress={handleRegisterOrder}
                            />

                        </View>
                    </KeyboardAwareScrollView>
                    <KeyboardToolbar opacity="00" />

                    {successOrder && (
                        <View style={baseStyle.style.modalOverlay}>
                            <View style={baseStyle.style.modalContainer}>

                                <Text style={baseStyle.style.modalTitle}>
                                    {mode === "create"
                                        ? "Pedido feito!"
                                        : "Pedido atualizado!"}
                                </Text>

                                <View style={baseStyle.style.modalContent}>

                                    <Text
                                        style={baseStyle.style.modalItemName}
                                    >
                                        {successOrder.name}
                                    </Text>

                                    <Text style={baseStyle.style.modalInfo}>
                                        Valor unitário:{" "}
                                        {formatCurrency(
                                            successOrder.unitPrice
                                        )}
                                    </Text>

                                    <Text style={baseStyle.style.modalInfo}>
                                        Quantidade:{" "}
                                        {successOrder.quantity}
                                    </Text>

                                    <Text style={baseStyle.style.modalInfo}>
                                        Total:{" "}
                                        {formatCurrency(
                                            successOrder.unitPrice *
                                            successOrder.quantity
                                        )}
                                    </Text>

                                </View>

                                <ThemedButton
                                    title="Confirmar"
                                    onPress={() => {
                                        setSuccessOrder(null);
                                        router.back();
                                    }}
                                />

                            </View>
                        </View>
                    )}

                </View>
            )}
        </>
    );
}