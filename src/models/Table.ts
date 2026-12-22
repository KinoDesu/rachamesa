export type Table = {
  tableId: string | null;
  name: string;
  code: string | null;
  clientQuantity: number;
  /** Só vem ao criar a mesa ou pedir uma chave. */
  tableKey?: string | null;
  creatorClientId?: string | null;
};