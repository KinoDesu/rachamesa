import { Background } from "@/components/background";
import { CustomMenu } from "@/components/CustomMenu";
import { showSuccess, showToast } from "@/components/CustomToast";
import { ThemedButton } from "@/components/button";
import { LoadingScreen } from "@/components/LoadingScreen";
import { OrderItemBox } from "@/components/orderItemBox";
import { PullToRefreshScrollView } from "@/components/PullToRefreshScrollView";
import { SquareButton } from "@/components/squareButton";
import ErrorEnum from "@/constants/errorEnum";
import { useBaseStyle } from "@/contexts/StyleContext";
import { useTable } from "@/contexts/TableContext";
import { usePolling } from "@/hooks/usePolling";
import { Client } from "@/models/Client";
import { Order } from "@/models/Order";
import { ClientService } from "@/services/clientService";
import { OrderService } from "@/services/orderService";
import { registerForPushNotifications } from "@/services/pushService";
import { openTable } from "@/services/api";
import { TableService } from "@/services/tableService";
import { TableSessionService } from "@/services/tableSessionService";
import { asApiException, handleError } from "@/utils/handleError";
import { isSameData } from "@/utils/isSameData";
import {
   router,
   Stack,
   useFocusEffect,
   useLocalSearchParams,
} from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
   Modal,
   Platform,
   StyleSheet,
   Text,
   View
} from "react-native";

export default function TableRoom() {
   const { tableCode } = useLocalSearchParams<{
      tableCode: string;
   }>();

   const baseStyle = useBaseStyle();

   const { table, setTable } = useTable();
   const [orderList, setOrderList] = useState<Order[]>([]);
   const [sessionClientId, setSessionClientId] = useState("");
   const [sessionClientInfo, setSessionClientInfo] = useState<Client>();
   const [showModal, setShowModal] = useState(false);

   const [loading, setLoading] = useState({
      status: false,
      message: "",
   });

   const [filter, setFilter] = useState(false);
   const [menuVisible, setMenuVisible] = useState(false);
   const [offline, setOffline] = useState(false);
   const displayedOrderList = filter
      ? orderList.filter((order) =>
         order.clients.some(
            (client) => client.clientId === sessionClientId
         )
      )
      : orderList;

   useFocusEffect(
      useCallback(() => {
         loadTable();


      }, [tableCode])
   );

   async function loadTable() {
      // Já temos esta mesa em memória: mostra na hora e atualiza em segundo plano.
      const cached =
         !!table && table.code?.toUpperCase() === String(tableCode).toUpperCase();

      try {
         if (!cached) {
            setLoading({
               status: true,
               message: "Entrando na mesa",
            });
         }

         await openTable(tableCode);
         const freshTable = await TableService.getTableDataByCode(tableCode);

         if (!cached || !isSameData(table, freshTable)) {
            setTable(freshTable);
         }

         OrderService.getOrdersByTableId(freshTable.tableId!)
            .then((freshOrders) => {
               setOrderList((current) =>
                  isSameData(current, freshOrders) ? current : freshOrders
               );
            })
            .catch((error) => {
               handleError(error, "Não foi possível carregar os pedidos");
            })
            .finally(() => {
               setLoading({ status: false, message: "" });
            });

         const session = await TableSessionService.get();
         if (
            !session ||
            !session.clientId ||
            session.tableCode?.toUpperCase() !== String(tableCode).toUpperCase()
         ) {
            router.replace({
               pathname: "/table/[tableCode]/clients/join",
               params: {
                  tableCode: tableCode,
               },
            });
            return;
         }

         setSessionClientId(session.clientId);
         registerForPushNotifications(session.clientId);

         try {
            setSessionClientInfo(await getSessionClientInfo(session.clientId));
         } catch (error) {
            // Falha passageira ao buscar o cliente não deve expulsar da mesa.
            if (asApiException(error)?.isNotFound) {
               router.replace({
                  pathname: "/table/[tableCode]/clients/join",
                  params: { tableCode: tableCode },
               });
            } else {
               handleError(error, "Não foi possível carregar seus dados");
            }
         }
      } catch (error) {
         if (asApiException(error)?.isNotFound) {
            // Só aqui a mesa realmente não existe mais.
            notifyTableDeleted();
         } else {
            // Sem conexão ou falha do servidor: fica na tela e permite tentar de novo.
            handleError(error, "Não foi possível entrar na mesa");
         }
      } finally {
         setLoading({
            status: false,
            message: "",
         });
      }
   }

   const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

   // Sobe a cada alteração feita aqui (ex.: excluir pedido). Uma consulta que
   // começou antes da alteração traz dados antigos e é descartada.
   const localChangeVersion = useRef(0);

   // A mesa pode ser apagada (expiração) com a tela aberta: avisa uma vez e sai.
   const tableGoneNotified = useRef(false);
   const notifyTableDeleted = useCallback(() => {
      if (tableGoneNotified.current) {
         return;
      }
      tableGoneNotified.current = true;

      void TableSessionService.clear();
      showToast(
         ErrorEnum.INFO.toastType,
         ErrorEnum.INFO.description,
         "Esta mesa não está mais disponível."
      );
      router.replace("/table/join");
   }, []);

   // Busca a mesa e os pedidos sem overlay de carregamento e só atualiza o
   // estado se algo mudou. Lança erro em caso de falha (quem chama decide
   // se mostra ou não).
   const syncTable = useCallback(async () => {
      if (!table?.tableId) {
         return;
      }

      const version = localChangeVersion.current;

      try {
         const [freshTable, freshOrders] = await Promise.all([
            TableService.getTableDataByCode(tableCode),
            OrderService.getOrdersByTableId(table.tableId),
         ]);

         if (version !== localChangeVersion.current) {
            return;
         }

         // O menu reinicia os campos de edição quando `table` muda; por isso só
         // troca a referência se os dados mudaram.
         if (!isSameData(table, freshTable)) {
            setTable(freshTable);
         }

         setOrderList((current) =>
            isSameData(current, freshOrders) ? current : freshOrders
         );

         setOffline(false);
      } catch (error) {
         const apiError = asApiException(error);

         if (apiError?.isNotFound) {
            notifyTableDeleted();
         } else if (apiError?.kind === "network" || apiError?.kind === "timeout") {
            // Falha de conexão: avisa na tela em vez de ficar em silêncio.
            setOffline(true);
         }

         throw error;
      }
   }, [table, tableCode, setTable, notifyTableDeleted]);

   // Atualização manual (puxar a tela): mostra o erro, ao contrário do polling.
   const handlePullRefresh = useCallback(async () => {
      try {
         await syncTable();
      } catch (error) {
         handleError(error, "Não foi possível atualizar a mesa");
      }
   }, [syncTable]);

   // Atualização automática. Pausa com o menu ou a confirmação de exclusão
   // abertos, para a lista não mudar embaixo do que a pessoa está fazendo.
   usePolling(syncTable, {
      enabled: !loading.status && !!table && !showModal && !menuVisible,
   });

   function handleLeaveTable(): void {
      router.replace({
         pathname: "/",
      });
   }

   const handleDeleteOrder = async (orderId: string) => {
      localChangeVersion.current += 1;

      try {
         await OrderService.deleteById(orderId);

         localChangeVersion.current += 1;

         setOrderList((currentOrders) =>
            currentOrders.filter((order) => order.orderId !== orderId)
         );

         showSuccess(
            "Pedido removido com sucesso!"
         )
      } catch (error) {
         handleError(error, "Não foi possível remover o pedido");
      } finally {
         setShowModal(false);
      }
   };

   function getSessionClientInfo(clientId: string): Promise<Client> {
      const client = ClientService.getClientById(clientId);
      return client.then((response) => response);
   }

   return (
      <>
         <Stack.Screen
            options={{
               headerShown: !loading.status,
               headerStyle: baseStyle.style.headerStyle,
               headerTintColor: baseStyle.style.headerTintColor.tintColor,
               headerTitleStyle: baseStyle.style.headerTitleStyle,
               headerTitleAlign: baseStyle.style.headerTitleAlign.textAlign,
               title: table?.name ?? "",

               headerLeft: () => (
                  <View
                     style={{
                        marginLeft: Platform.OS === "web" ? 25 : 0,
                     }}
                  >
                     <SquareButton
                        title="M"
                        icon="menu"
                        onPress={() => setMenuVisible((menuVisible) => !menuVisible)}
                     />
                  </View>
               ),

               headerRight: () => (
                  <View
                     style={{
                        marginRight: Platform.OS === "web" ? 25 : 0,
                     }}
                  >
                     <SquareButton
                        title="?"
                        icon="qr-code-2"
                        href={{
                           pathname: "/table/[tableCode]/invite",
                           params: {
                              tableCode,
                           },
                        }}
                     />
                  </View>
               ),
            }}
         />

         {loading.status ? (
            <LoadingScreen message={loading.message} />
         ) : !table ? (
            <View style={baseStyle.style.app}>
               <Background type="home" />
               <View style={baseStyle.style.container}>
                  <ThemedButton title="Tentar novamente" onPress={loadTable} />
               </View>
            </View>
         ) : (
            <View style={baseStyle.style.app}>
               <Background type="home" />
               <View style={baseStyle.style.container}>
                  <PullToRefreshScrollView
                     onRefresh={handlePullRefresh}
                     disabled={showModal || menuVisible}
                     style={{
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
                  }}>
                     {offline && (
                        <Text
                           style={{
                              color: baseStyle.theme.warningIcon,
                              textAlign: "center",
                              marginBottom: 10,
                           }}
                        >
                           Sem conexão. Os dados podem estar desatualizados.
                        </Text>
                     )}
                     <View style={[baseStyle.style.orderBoxContainer, { height: "100%", alignItems: "center", justifyContent: "center" }]}>
                        {displayedOrderList.length === 0 ? (
                           <Text style={[baseStyle.style.headerTitleStyle]}>
                              Nenhum pedido registrado.
                           </Text>
                        ) : (
                           displayedOrderList.map((order) => (

                              <OrderItemBox
                                 key={order.orderId}
                                 order={order}
                                 clientId={sessionClientId}
                                 expanded={expandedOrderId === order.orderId}
                                 onPress={() => {
                                    setExpandedOrderId(
                                       expandedOrderId === order.orderId
                                          ? null
                                          : order.orderId
                                    );
                                 }}
                                 onDelete={() => { setShowModal(true); }}
                                 onCancel={() => { setShowModal(false) }}
                              />
                           ))
                        )}
                     </View>
                  </PullToRefreshScrollView>

                  <View style={styles.bottomMenuContainerStyle}>
                     <View style={styles.bottomMenuLeftContainerStyle}>
                        <SquareButton
                           title="P"
                           icon="add-shopping-cart"
                           onPress={() => {
                              router.push({
                                 pathname: "/table/[tableCode]/order/create",
                                 params: {
                                    tableCode,
                                 },
                              });
                           }}
                        />

                        <SquareButton
                           title="F"
                           icon={filter ? "filter-alt-off" : "filter-alt"}
                           onPress={() => setFilter((filter) => !filter)}
                        />
                     </View>

                     <SquareButton
                        title="C"
                        icon="payments"
                        onPress={() => {
                           router.push({
                              pathname: "/table/[tableCode]/billing",
                              params: {
                                 tableCode,
                              },
                           });
                        }}
                     />
                  </View>

               </View>
               <CustomMenu
                  visible={menuVisible}
                  table={table}
                  sessionClientId={sessionClientId}
                  sessionClientInfo={sessionClientInfo}
                  onClose={() => setMenuVisible(false)}
                  onLeaveTable={handleLeaveTable}
                  onRefresh={loadTable}
                  onLoadingChange={setLoading}
               />

               <Modal
                  visible={showModal}
                  transparent
                  animationType="fade"
                  onRequestClose={() => { return }}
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
                           maxWidth: 350,
                           backgroundColor: baseStyle.theme.button,
                           borderRadius: 20,
                           padding: 24,
                           borderWidth: 1,
                           borderColor: baseStyle.theme.inputBorder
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
                           Tem certeza?
                        </Text>

                        <View style={{ display: "flex", flexDirection: "row", gap: 5, justifyContent: "space-between" }}>
                           <SquareButton
                              title="X"
                              icon="cancel"
                              onPress={() => { setShowModal(false); }}
                           />
                           <SquareButton
                              title="O"
                              icon="check-circle"
                              onPress={async () => handleDeleteOrder(expandedOrderId ?? "")}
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


const styles = StyleSheet.create({
   bottomMenuContainerStyle: {
      display: "flex",
      flexDirection: "row",
      width: "100%",
      maxWidth: 400,
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 5,
      marginTop: 10,
   },

   bottomMenuLeftContainerStyle: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-start",
      gap: 10,
   },
});