import { Background } from "@/components/background";
import { ThemedButton } from "@/components/button";
import { CustomNumberInput } from "@/components/customNumberInput";
import { showError } from "@/components/CustomToast";
import ErrorEnum from "@/constants/errorEnum";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { router } from "expo-router";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";


export default function createTable() {
   const baseStyle = useBaseStyle();

   const [clientQuantity, setClientQuantity] = useState(2);
   const [tableName, setTableName] = useState("");
   const [clientName, setClientName] = useState("");
   const { draft, setDraft } = useTable();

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

      // A mesa só é criada na próxima página, junto com todos os nomes.
      setDraft({
         creatorName: clientName.trim(),
         tableName: tableName.trim(),
         clientQuantity,
         otherNames: draft?.otherNames ?? [],
      });

      router.push("/table/participants");
   }

   return (
      <View style={baseStyle.style.app}>
         <Background type="createTable" />

         <View style={baseStyle.style.container}>
            <View style={baseStyle.style.inputContainer}>
               <TextInput
                  style={baseStyle.style.inputStyle}
                  placeholder="Seu nome"
                  placeholderTextColor={baseStyle.theme.inputPlaceHolder}
                  onChangeText={setClientName}
                  maxLength={50}
               />

               <TextInput
                  style={baseStyle.style.inputStyle}
                  placeholder="Nome da mesa"
                  placeholderTextColor={baseStyle.theme.inputPlaceHolder}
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

               <View style={baseStyle.style.buttonContainer} />
            </View>

            <ThemedButton
               title="Criar mesa"
               onPress={handleCreateTable}
            />
         </View>
      </View>
   );
}