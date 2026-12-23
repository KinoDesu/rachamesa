export type TableRegisterRequest = {
  tableId?:string,
  tableName: string;
  clientQuantity: number;
  /** Nomes de quem ainda não está cadastrado; na criação, o primeiro é o criador. */
  clientNames?: string[];
  redirectUrl?: string;
};