/**
 * Formato das listagens paginadas. Cada feature estende e declara `items` com o tipo concreto,
 * para o OpenAPI publicar o tipo certo (abstract: a subclasse precisa declarar):
 *
 *   export class AccountPageResponse extends PageResponse<AccountResponse> {
 *     items: AccountResponse[];
 *   }
 */
export abstract class PageResponse<T> {
  abstract items: T[];
  total: number;
  page: number;
  pageSize: number;
}
