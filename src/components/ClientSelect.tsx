import { useBaseStyle } from "@/contexts/StyleContext";
import { Client } from "@/models/Client";
import { MaterialIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import {
    Platform,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";

interface ClientSelectProps {
    clients: Client[];
    selectedClientIds: string[];
    value: string | null;
    onChange: (clientId: string) => void;
}

export default function ClientSelect({
    clients,
    selectedClientIds,
    value,
    onChange,
}: ClientSelectProps) {
    const baseStyle = useBaseStyle();

    const [open, setOpen] = useState(false);
    const [clientName, setClientName] = useState("");

    useEffect(() => {
        if (!value) {
            setClientName("");
            return;
        }

        const selectedClient = clients.find(
            (client) => client.clientId === value
        );

        setClientName(selectedClient?.name ?? "");
    }, [value, clients]);

    const filteredClients = clients.filter((client) => {
        const alreadySelected = selectedClientIds.includes(client.clientId);

        if (alreadySelected) {
            return false;
        }

        if (!clientName.trim()) {
            return true;
        }

        return client.name
            .toLowerCase()
            .includes(clientName.toLowerCase());
    });

    const handleChangeName = (text: string) => {
        setClientName(text);
        setOpen(true);

        if (!text.trim()) {
            onChange("");
        }
    };

    const handleSelectClient = (client: Client) => {
        setClientName("");
        setOpen(false);
        onChange(client.clientId);
    };

    // Na web a lista flutua por cima do conteúdo (precisa de zIndex alto no
    // contêiner pai). No celular (nativo) ela fica no fluxo da tela: um filho
    // absoluto fora dos limites do pai não recebe toque nem rolagem no Android.
    const listStyle =
        Platform.OS === "web"
            ? baseStyle.style.clientInputListContainer
            : [baseStyle.style.clientInputListContainer, {
                position: "relative" as const,
                top: 0,
                marginTop: 5,
            }];

    return (
        <View style={{ width: "100%", maxWidth: 300, zIndex: 10 }}>
        <View style={baseStyle.style.clientSelectContainer}>
            <TextInput
                value={clientName}
                onChangeText={handleChangeName}
                placeholder="Adicionar cliente"
                placeholderTextColor={baseStyle.theme?.inputPlaceHolder}
                style={baseStyle.style.inputStyle}
                autoCapitalize="words"
                maxLength={50}
            />
            <Pressable
                onPress={() => setOpen((current) => !current)}
                disabled={clients.length === 0}
                style={({ hovered, pressed }) => [
                    baseStyle.style.clientInputButtonStyle,
                    {
                        opacity: clients.length === 0 ? 0.5 : 1,
                        transform: [
                            {
                                scale: pressed ? 0.95 : 1,
                            },
                        ],
                    },
                    hovered &&
                    clients.length > 0 && {
                        opacity: 0.85,
                    },
                ]}
            >

                <MaterialIcons name={open ? "arrow-drop-up" : "arrow-drop-down"} size={36} color={baseStyle.theme.primary} />
            </Pressable>
        </View>

            {open && (
                <View style={listStyle}>
                    {filteredClients.length === 0 ? (
                        <View
                            style={{
                                padding: 16,
                            }}
                        >
                            <Text style={baseStyle.style.textStyle}>
                                Nenhum cliente encontrado
                            </Text>
                        </View>
                    ) : (
                        <ScrollView
                            style={{
                                height: Math.min(filteredClients.length * 48, 250),
                                maxHeight: 250,
                                flexGrow: 0,
                            }}
                            nestedScrollEnabled={true}
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={true}
                            onStartShouldSetResponder={() => true}
                        >
                            {filteredClients.map((client) => (
                                <Pressable
                                    key={client.clientId}
                                    onPress={() => handleSelectClient(client)}
                                    style={{
                                        paddingHorizontal: 16,
                                        paddingVertical: 14,
                                    }}
                                >
                                    <Text style={baseStyle.style.textStyle}>
                                        {client.name}
                                    </Text>
                                </Pressable>
                            ))}
                        </ScrollView>
                    )}
                </View>
            )}
        </View>
    );
}