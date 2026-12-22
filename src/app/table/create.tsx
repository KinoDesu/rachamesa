import { Background } from "@/components/background";
import { LoadingScreen } from "@/components/LoadingScreen";
import { ThemedButton } from "@/components/button";
import { CustomNumberInput } from "@/components/customNumberInput";
import { showError } from "@/components/CustomToast";
import { environment } from "@/config/environment";
import ErrorEnum from "@/constants/errorEnum";
import { useSession } from "@/contexts/SessionContext";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { TableRegisterRequest } from "@/models/TableRegisterRequest";
import { TableKeyStore } from "@/services/tableKeyStore";
import { TableService } from "@/services/tableService";
import { handleError } from "@/utils/handleError";
import { router } from "expo-router";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { KeyboardAwareScrollView, KeyboardToolbar } from "react-native-keyboard-controller";


export default function createTable() {
   const baseStyle = useBaseStyle();

   const { saveSession } = useSession();

   const [clientQuantity, setClientQuantity] = useState(2);
   const [tableName, setTableName] = useState("");
   const [clientName, setClientName] = useState("");
   const [otherNames, setOtherNames] = useState<string[]>([]);
   const { setTable } = useTable();
   const [loading, setLoading] = useState({
      status: false,
      message: "",
   });

   async function handleCreateTable() {
      if (!clientName.trim()) {
         showError(
            ErrorEnum.WARNING.description,
            "Informe seu nome para continuar."
         );
         return;
      }

      if (!tableName.trim()) {
         showError(
            ErrorEnum.WARNING.description,
            "Informe um nome de mesa para continuar."
         );
         return;
      }

      // O array pode ter "buracos" se o usuário pulou campos.
      const others = Array.from(
         { length: clientQuantity - 1 },
         (_, index) => (otherNames[index] ?? "").trim()
      );

      if (others.some((name) => !name)) {
         showError(
            ErrorEnum.WARNING.description,
            "Informe o nome de todas as pessoas da mesa."
         );
         return;
      }

      try {
         setLoading({
            status: true,
            message: "Criando mesa"
         });

         if (!environment.appDeepLink) {
            showError(
               ErrorEnum.ERROR.description,
               "Este app foi gerado sem o endereço do link de convite."
            );
            return;
         }

         const tableRequest: TableRegisterRequest = {
            tableName: tableName.trim(),
            clientQuantity: clientQuantity,
            redirectUrl: environment.appDeepLink,
            clientNames: [clientName.trim(), ...others],
         };

         const createdTable = await TableService.registerTable(
            tableRequest
         );

         await TableKeyStore.save(createdTable.code!, createdTable.tableKey!);
         setTable(createdTable);

         await saveSession({
            tableId: createdTable.tableId!,
            tableCode: createdTable.code!,
            clientId: createdTable.creatorClientId!,
         });

         router.replace({
            pathname: "/table/[tableCode]",
            params: {
               tableCode: createdTable.code!,
            },
         });
      } catch (error) {
         handleError(error, "Não foi possível criar a mesa");
      } finally {
         setLoading({
            status: false,
            message: ""
         });
      }
   }

   return (
      <>
         {loading.status ? (

            <LoadingScreen message={loading.message} />
         ) : (
            <View style={baseStyle.style.app}>
               <Background type="createTable" />

               <KeyboardAwareScrollView
                  bottomOffset={150}
                  extraKeyboardSpace={200}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={{ flexGrow: 1 }}
               >
               <View style={baseStyle.style.container}>
                  <View style={baseStyle.style.inputContainer}>
                     <TextInput
                        style={baseStyle.style.inputStyle}
                        placeholder="Seu nome"
                        placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                        value={clientName}
                        onChangeText={setClientName}
                        maxLength={50}
                     />

                     <TextInput
                        style={baseStyle.style.inputStyle}
                        placeholder="Nome da mesa"
                        placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                        value={tableName}
                        onChangeText={setTableName}
                        maxLength={50}
                     />

                     <CustomNumberInput
                        label="Pessoas na mesa"
                        value={clientQuantity}
                        onChange={setClientQuantity}
                        min={2}
                        max={20}
                     />

                     {Array.from({ length: clientQuantity - 1 }, (_, index) => (
                        <TextInput
                           key={index}
                           style={baseStyle.style.inputStyle}
                           placeholder={`Nome da pessoa ${index + 2}`}
                           placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                           value={otherNames[index] ?? ""}
                           onChangeText={(value) => {
                              setOtherNames((current) => {
                                 const names = [...current];
                                 names[index] = value;
                                 return names;
                              });
                           }}
                           maxLength={50}
                        />
                     ))}

                     <View style={baseStyle.style.buttonContainer} />
                  </View>

                  <ThemedButton
                     title="Criar mesa"
                     onPress={handleCreateTable}
                  />
               </View>
               </KeyboardAwareScrollView>
               <KeyboardToolbar opacity="00" />
            </View>
         )}

      </>
   );
}