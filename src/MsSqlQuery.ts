import {
  avg as aggregateAvg,
  avgDistinct as aggregateAvgDistinct,
  sum,
  sumDistinct,
  type AggregateDecoder,
} from './aggregate';
import { coalesce, type CoalesceOutput, type CoalesceDecoder } from './coalesce';
import {
  SQL,
  StringChunk,
  isTable,
  isTableAlias,
  is,
  sql,
  count,
  eq,
  getColumnTable,
  getTableColumns,
  Subquery,
  and as drizzleAnd,
  or as drizzleOr,
  asc as drizzleAsc,
  desc as drizzleDesc,
  min as drizzleMin,
  max as drizzleMax,
  type Placeholder,
  type DriverValueDecoder,
  type GetDecoderResult,
} from 'drizzle-orm';
import {
  MsSqlTable,
  MsSqlColumn,
  MsSqlSelectBase,
  getTableConfig,
  type MsSqlUpdateSetSource,
} from 'drizzle-orm/mssql-core';
import { alias as drizzleAlias } from 'drizzle-orm/mssql-core/alias';
import type { SelectedFields } from 'drizzle-orm/operations';
import type { SQLWrapper } from 'drizzle-orm';
import type { TypedQueryBuilder } from 'drizzle-orm/query-builders/query-builder';
import type { GetSelectTableName } from 'drizzle-orm/query-builders/select.types';
import type {
  AnyMsSqlSelectQueryBuilder,
  MsSqlSelectKind,
  MsSqlSelectHKT,
  GetMsSqlSetOperators,
  MsSqlJoin,
  MsSqlSetOperatorWithResult,
  SetOperatorRightSelect,
} from 'drizzle-orm/mssql-core/query-builders/select.types';
import type { MsSqlViewBase } from 'drizzle-orm/mssql-core/view-base';
import type {
  MsSqlColumnSelectionName,
  MsSqlSelectedNamedColumnUnion,
  MsSqlSelectedNamedColumns,
  MsSqlSelectedTableColumns,
  MsSqlAliasTable,
} from './columns';
import { TableColumns } from './columns';
import {
  getColumnPolicies,
  getTablePolicy,
  type TableMutationPolicy,
  type TablePrimaryKeyColumns,
  type ExtraColumnKey,
} from './mssqlTable';
import type { MsSqlInsertValue } from 'drizzle-orm/mssql-core/query-builders/insert';
import type {
  MsSqlAddData,
  MsSqlEditData,
  MsSqlCompareValues,
  MsSqlColumnName,
  MsSqlArrayCompareValues,
  MsSqlRangeCompareValues,
  MsSqlPatternCompareValues,
  MsSqlNullConditionInput,
  MsSqlAndConditions,
  MsSqlOrConditions,
} from './@types';
import { createConditions } from './conditions';
import { configureSelectNoLock, hasNoLock, noLock, requireNoLockTable } from './noLock';
import type { NodeMsSqlDatabase, NodeMsSqlPreparedQueryHKT } from 'drizzle-orm/node-mssql';

/********************************************************************************************************************
 * MsSqlQuery
 * ******************************************************************************************************************/
export class MsSqlQuery<
  TTable extends MsSqlTable,
  AD extends MsSqlAddData<TTable> = MsSqlAddData<TTable>,
  ED extends MsSqlEditData<TTable> = MsSqlEditData<TTable>,
  AR = AddResult<TTable>,
> {
  // Table
  readonly t: TTable;

  /********************************************************************************************************************
   * constructor
   * ******************************************************************************************************************/
  constructor(
    table: TTable,
    private readonly current: (() => NodeMsSqlDatabase) & { getTimestamp?: () => unknown },
    private readonly getTimestamp?: () => unknown
  ) {
    this.t = table;
  }

  coalesce<
    N extends MsSqlColumnName<TTable>,
    TSecond extends Parameters<typeof coalesce>[1],
    TDecoder extends CoalesceDecoder | undefined = undefined,
  >(name: N, fallback: TSecond, decoder?: TDecoder): SQL<CoalesceOutput<TTable['_']['columns'][N], TSecond, TDecoder>>;

  coalesce<
    TFirst extends SQLWrapper,
    TSecond extends Parameters<typeof coalesce>[1],
    TDecoder extends CoalesceDecoder | undefined = undefined,
  >(expression: TFirst, fallback: TSecond, decoder?: TDecoder): SQL<CoalesceOutput<TFirst, TSecond, TDecoder>>;

  coalesce<TResult>(
    first: MsSqlColumnName<TTable> | SQLWrapper,
    fallback: Parameters<typeof coalesce>[1],
    decoder?: CoalesceDecoder
  ): SQL<TResult>;

  coalesce(first: string | SQLWrapper, fallback: Parameters<typeof coalesce>[1], decoder?: CoalesceDecoder): SQL {
    if (typeof first !== 'string') return coalesce(first, fallback, decoder);
    const columns = getTableColumns(this.t);
    const column = columns[first];
    if (!Object.hasOwn(columns, first) || column === undefined) {
      throw new Error(`coalesce: unknown column "${first}".`);
    }
    return coalesce(column, fallback, decoder);
  }

  coalesceNumber<TFirst extends MsSqlColumnName<TTable> | SQLWrapper, TSecond extends Parameters<typeof coalesce>[1]>(
    first: TFirst,
    fallback: TSecond
  ): SQL<
    CoalesceOutput<
      TFirst extends MsSqlColumnName<TTable> ? TTable['_']['columns'][TFirst] : TFirst,
      TSecond,
      NumberConstructor
    >
  >;

  coalesceNumber<TResult>(
    first: MsSqlColumnName<TTable> | SQLWrapper,
    fallback: Parameters<typeof coalesce>[1]
  ): SQL<TResult>;

  coalesceNumber(first: MsSqlColumnName<TTable> | SQLWrapper, fallback: Parameters<typeof coalesce>[1]): SQL {
    return this.coalesce<unknown>(first, fallback, Number);
  }

  coalesceString<TFirst extends MsSqlColumnName<TTable> | SQLWrapper, TSecond extends Parameters<typeof coalesce>[1]>(
    first: TFirst,
    fallback: TSecond
  ): SQL<
    CoalesceOutput<
      TFirst extends MsSqlColumnName<TTable> ? TTable['_']['columns'][TFirst] : TFirst,
      TSecond,
      StringConstructor
    >
  >;

  coalesceString<TResult>(
    first: MsSqlColumnName<TTable> | SQLWrapper,
    fallback: Parameters<typeof coalesce>[1]
  ): SQL<TResult>;

  coalesceString(first: MsSqlColumnName<TTable> | SQLWrapper, fallback: Parameters<typeof coalesce>[1]): SQL {
    return this.coalesce<unknown>(first, fallback, String);
  }

  coalesceBoolean<TFirst extends MsSqlColumnName<TTable> | SQLWrapper, TSecond extends Parameters<typeof coalesce>[1]>(
    first: TFirst,
    fallback: TSecond
  ): SQL<
    CoalesceOutput<
      TFirst extends MsSqlColumnName<TTable> ? TTable['_']['columns'][TFirst] : TFirst,
      TSecond,
      BooleanConstructor
    >
  >;

  coalesceBoolean<TResult>(
    first: MsSqlColumnName<TTable> | SQLWrapper,
    fallback: Parameters<typeof coalesce>[1]
  ): SQL<TResult>;

  coalesceBoolean(first: MsSqlColumnName<TTable> | SQLWrapper, fallback: Parameters<typeof coalesce>[1]): SQL {
    return this.coalesce<unknown>(first, fallback, Boolean);
  }

  sum<TDecoder extends AggregateDecoder>(
    columnOrName: MsSqlColumnName<TTable> | SQLWrapper,
    decoder: TDecoder
  ): SQL<GetDecoderResult<TDecoder> | null>;

  sum<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper, decoder: AggregateDecoder): SQL<TResult>;

  sum(columnOrName: string | SQLWrapper, decoder: AggregateDecoder): SQL {
    const expression =
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName;
    return sum(expression, decoder);
  }

  sumDistinct<TDecoder extends AggregateDecoder>(
    columnOrName: MsSqlColumnName<TTable> | SQLWrapper,
    decoder: TDecoder
  ): SQL<GetDecoderResult<TDecoder> | null>;

  sumDistinct<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper, decoder: AggregateDecoder): SQL<TResult>;

  sumDistinct(columnOrName: string | SQLWrapper, decoder: AggregateDecoder): SQL {
    const expression =
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName;
    return sumDistinct(expression, decoder);
  }

  sumNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<number | null>;

  sumNumber<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sum(columnOrName, Number);
  }

  sumBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<boolean | null>;

  sumBoolean<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sum(columnOrName, Boolean);
  }

  sumString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<string | null>;

  sumString<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sum(columnOrName, String);
  }

  sumDistinctNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<number | null>;

  sumDistinctNumber<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumDistinctNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sumDistinct(columnOrName, Number);
  }

  sumDistinctBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<boolean | null>;

  sumDistinctBoolean<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumDistinctBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sumDistinct(columnOrName, Boolean);
  }

  sumDistinctString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<string | null>;

  sumDistinctString<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  sumDistinctString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return this.sumDistinct(columnOrName, String);
  }

  avgNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<number | null>;

  avgNumber<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvg(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      Number
    );
  }

  avgBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<boolean | null>;

  avgBoolean<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvg(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      Boolean
    );
  }

  avgString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<string | null>;

  avgString<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvg(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      String
    );
  }

  avgDistinctNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<number | null>;

  avgDistinctNumber<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgDistinctNumber(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvgDistinct(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      Number
    );
  }

  avgDistinctBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<boolean | null>;

  avgDistinctBoolean<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgDistinctBoolean(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvgDistinct(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      Boolean
    );
  }

  avgDistinctString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<string | null>;

  avgDistinctString<TResult>(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL<TResult>;

  avgDistinctString(columnOrName: MsSqlColumnName<TTable> | SQLWrapper): SQL {
    return aggregateAvgDistinct(
      typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName,
      String
    );
  }

  private readonly drizzle = { ...createConditions({}), sqlNumber: (value: number) => sql`${value}`.mapWith(Number) };

  /********************************************************************************************************************
   * alias
   * ******************************************************************************************************************/
  alias<TAlias extends string>(name: TAlias): MsSqlAliasTable<TTable, TAlias> {
    return drizzleAlias(this.t, name) as MsSqlAliasTable<TTable, TAlias>;
  }

  /********************************************************************************************************************
   * (PROTECTED) getTx
   * ******************************************************************************************************************/
  protected getTx() {
    return this.current();
  }

  /********************************************************************************************************************
   * col
   * ******************************************************************************************************************/
  col(): MsSqlSelectedTableColumns<TTable>;
  col<N extends MsSqlColumnSelectionName<TTable>>(...names: N[]): MsSqlSelectedNamedColumnUnion<TTable, N>;

  col(...names: string[]): unknown {
    const table: MsSqlTable = this.t;
    return TableColumns(table, ...(names as MsSqlColumnSelectionName<MsSqlTable>[]));
  }

  /********************************************************************************************************************
   * min / max
   * ******************************************************************************************************************/
  min<N extends keyof TTable['_']['columns'] & string>(
    name: N
  ): ReturnType<typeof drizzleMin<TTable['_']['columns'][N]>>;

  min<C extends MsSqlColumn>(column: C): ReturnType<typeof drizzleMin<C>>;

  min<TResult>(columnOrName: MsSqlColumnName<TTable> | MsSqlColumn): SQL<TResult>;

  min(columnOrName: string | MsSqlColumn): SQL<unknown> {
    return drizzleMin(this.resolveAggregateColumn(columnOrName, this.t));
  }

  max<N extends keyof TTable['_']['columns'] & string>(
    name: N
  ): ReturnType<typeof drizzleMax<TTable['_']['columns'][N]>>;

  max<C extends MsSqlColumn>(column: C): ReturnType<typeof drizzleMax<C>>;

  max<TResult>(columnOrName: MsSqlColumnName<TTable> | MsSqlColumn): SQL<TResult>;

  max(columnOrName: string | MsSqlColumn): SQL<unknown> {
    return drizzleMax(this.resolveAggregateColumn(columnOrName, this.t));
  }

  private resolveAggregateColumn(columnOrName: string | MsSqlColumn, table: MsSqlTable | Subquery): MsSqlColumn {
    if (typeof columnOrName !== 'string') return columnOrName;
    const columns = is(table, Subquery) ? sourceColumns(table) : getTableColumns(table);
    if (!Object.hasOwn(columns, columnOrName)) throw new Error(`aggregate: unknown column "${columnOrName}".`);
    return columns[columnOrName] as MsSqlColumn;
  }

  private resolveOrderColumn(name: string | undefined, table: MsSqlTable | Subquery): MsSqlColumn {
    if (name === undefined) throw new Error('orderBy: column name is required.');
    const columns = is(table, Subquery) ? sourceColumns(table) : getTableColumns(table);
    if (!Object.hasOwn(columns, name)) throw new Error(`orderBy: unknown column "${name}".`);
    return columns[name] as MsSqlColumn;
  }

  private resolveConditionColumn(name: string, table: MsSqlTable): MsSqlColumn {
    const columns = getTableColumns(table);
    if (!Object.hasOwn(columns, name)) throw new Error(`Condition: unknown column "${name}".`);
    return columns[name] as MsSqlColumn;
  }

  /********************************************************************************************************************
   * asc
   * ******************************************************************************************************************/
  asc(name: MsSqlColumnName<TTable>): SQL;
  asc<TAlias extends string>(
    table: MsSqlAliasTable<TTable, TAlias>,
    name: MsSqlColumnName<MsSqlAliasTable<TTable, TAlias>>
  ): SQL;

  asc(tableOrName: MsSqlTable | string, name?: string): SQL {
    const table = typeof tableOrName === 'string' ? this.t : tableOrName;
    const columnName = typeof tableOrName === 'string' ? tableOrName : name;
    return drizzleAsc(this.resolveOrderColumn(columnName, table));
  }

  /********************************************************************************************************************
   * desc
   * ******************************************************************************************************************/
  desc(name: MsSqlColumnName<TTable>): SQL;
  desc<TAlias extends string>(
    table: MsSqlAliasTable<TTable, TAlias>,
    name: MsSqlColumnName<MsSqlAliasTable<TTable, TAlias>>
  ): SQL;

  desc(tableOrName: MsSqlTable | string, name?: string): SQL {
    const table = typeof tableOrName === 'string' ? this.t : tableOrName;
    const columnName = typeof tableOrName === 'string' ? tableOrName : name;
    return drizzleDesc(this.resolveOrderColumn(columnName, table));
  }

  private resolveFields(fields: unknown, table: MsSqlTable | Subquery = this.t): FieldSet | undefined {
    if (Array.isArray(fields) && fields.length > 0 && fields.every((field) => typeof field === 'string')) {
      return sourceColumns(table, fields as string[]);
    }
    if (typeof fields !== 'function') return normalizeFields(fields, table);
    const query = {
      t: table,
      col: (...names: string[]) => sourceColumns(table, names),
      min: (columnOrName: string | MsSqlColumn) => drizzleMin(this.resolveAggregateColumn(columnOrName, table)),
      max: (columnOrName: string | MsSqlColumn) => drizzleMax(this.resolveAggregateColumn(columnOrName, table)),
    };
    return normalizeFields(fields(query), table);
  }

  /********************************************************************************************************************
   * select
   * ******************************************************************************************************************/

  select<const TArgs extends SelectArgs<TTable>>(
    ...args: TArgs
  ): TArgs extends readonly [infer TAlias extends MsSqlTable, ...infer TRest]
    ? SelectFrom<TAlias, ResolveSelectInput<TAlias, TRest[0]>>
    : SelectFrom<TTable, ResolveSelectInput<TTable, TArgs[0]>>;

  select<
    TAlias extends MsSqlAliasTable<TTable, string>,
    const TSelection extends FieldSet | SelectionGroups<SelectFieldInput<TAlias>>,
  >(
    alias: TAlias,
    fields: (query: FieldsQuery<TAlias>) => TSelection
  ): SelectFrom<TAlias, ResolveSelectInput<TAlias, () => TSelection>>;

  select<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(
    source: TSource,
    ...args: TArgs
  ): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;

  select(fieldsOrAlias?: unknown, fields?: unknown): any {
    return this.buildSelectQuery(fieldsOrAlias, fields, false);
  }

  selectNoLock<const TArgs extends SelectArgs<TTable>>(
    ...args: TArgs
  ): TArgs extends readonly [infer TAlias extends MsSqlTable, ...infer TRest]
    ? SelectFrom<TAlias, ResolveSelectInput<TAlias, TRest[0]>>
    : SelectFrom<TTable, ResolveSelectInput<TTable, TArgs[0]>>;

  selectNoLock<
    TAlias extends MsSqlAliasTable<TTable, string>,
    const TSelection extends FieldSet | SelectionGroups<SelectFieldInput<TAlias>>,
  >(
    alias: TAlias,
    fields: (query: FieldsQuery<TAlias>) => TSelection
  ): SelectFrom<TAlias, ResolveSelectInput<TAlias, () => TSelection>>;

  selectNoLock(fieldsOrAlias?: unknown, fields?: unknown): any {
    return this.buildSelectQuery(fieldsOrAlias, fields, false, true);
  }

  /********************************************************************************************************************
   * selectCount
   * ******************************************************************************************************************/
  selectCount<const TArgs extends [name?: string]>(...args: TArgs): SelectCountFrom<TTable, TArgs[0]> {
    const [name = 'cnt'] = args;
    return this.select(() => ({ [name]: count() })) as SelectCountFrom<TTable, TArgs[0]>;
  }

  selectCountNoLock<const TArgs extends [name?: string]>(...args: TArgs): SelectCountFrom<TTable, TArgs[0]> {
    const [name = 'cnt'] = args;
    return this.selectNoLock(() => ({ [name]: count() })) as SelectCountFrom<TTable, TArgs[0]>;
  }

  /********************************************************************************************************************
   * selectDistinct
   * ******************************************************************************************************************/

  selectDistinct<const TArgs extends SelectArgs<TTable>>(
    ...args: TArgs
  ): TArgs extends readonly [infer TAlias extends MsSqlTable, ...infer TRest]
    ? SelectFrom<TAlias, ResolveSelectInput<TAlias, TRest[0]>>
    : SelectFrom<TTable, ResolveSelectInput<TTable, TArgs[0]>>;

  selectDistinct<
    TAlias extends MsSqlAliasTable<TTable, string>,
    const TSelection extends FieldSet | SelectionGroups<SelectFieldInput<TAlias>>,
  >(
    alias: TAlias,
    fields: (query: FieldsQuery<TAlias>) => TSelection
  ): SelectFrom<TAlias, ResolveSelectInput<TAlias, () => TSelection>>;

  selectDistinct<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(
    source: TSource,
    ...args: TArgs
  ): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;

  selectDistinct(fieldsOrAlias?: unknown, fields?: unknown): any {
    return this.buildSelectQuery(fieldsOrAlias, fields, true);
  }

  selectDistinctNoLock<const TArgs extends SelectArgs<TTable>>(
    ...args: TArgs
  ): TArgs extends readonly [infer TAlias extends MsSqlTable, ...infer TRest]
    ? SelectFrom<TAlias, ResolveSelectInput<TAlias, TRest[0]>>
    : SelectFrom<TTable, ResolveSelectInput<TTable, TArgs[0]>>;

  selectDistinctNoLock<
    TAlias extends MsSqlAliasTable<TTable, string>,
    const TSelection extends FieldSet | SelectionGroups<SelectFieldInput<TAlias>>,
  >(
    alias: TAlias,
    fields: (query: FieldsQuery<TAlias>) => TSelection
  ): SelectFrom<TAlias, ResolveSelectInput<TAlias, () => TSelection>>;

  selectDistinctNoLock(fieldsOrAlias?: unknown, fields?: unknown): any {
    return this.buildSelectQuery(fieldsOrAlias, fields, true, true);
  }

  /********************************************************************************************************************
   * (PRIVATE) buildSelectQuery
   * ******************************************************************************************************************/
  private buildSelectQuery(fieldsOrAlias: unknown, fields: unknown, distinct: boolean, fromNoLock = false): any {
    const tx = this.getTx();

    const isAlias = isTable(fieldsOrAlias) || is(fieldsOrAlias, Subquery);
    const table = isAlias ? (fieldsOrAlias as MsSqlTable | Subquery) : this.t;
    if (fromNoLock) requireNoLockTable(table);
    const selectedFields = this.resolveFields(isAlias ? fields : fieldsOrAlias, table);
    const selectBuilder = distinct
      ? tx.selectDistinct(selectedFields ?? sourceColumns(table))
      : tx.select(selectedFields ?? sourceColumns(table));
    const enhancedQueries = new WeakSet<object>();
    const enhance = (query: unknown): unknown => {
      if (typeof query !== 'object' || query === null) return query;
      // JOIN은 같은 빌더를 반환하므로 기존 래퍼를 다시 감싸지 않는다.
      if (enhancedQueries.has(query)) return query;
      enhancedQueries.add(query);
      if (fromNoLock || hasNoLock(table)) configureSelectNoLock(query, fromNoLock);

      const builder = query as { where: (condition: unknown) => unknown };
      const originalWhere = builder.where.bind(query);
      const orderBy = (query as { orderBy?: (...args: unknown[]) => unknown }).orderBy;
      const originalOrderBy = typeof orderBy === 'function' ? orderBy.bind(query) : undefined;
      const bindCondition =
        (operator: string, conditionTable: MsSqlTable | Subquery = table) =>
        (input: unknown): SQL | undefined => {
          const orGroup = operator.startsWith('or') && operator !== 'or';
          const baseOperator = orGroup ? operator.charAt(2).toLowerCase() + operator.slice(3) : operator;
          const join = orGroup || operator === 'or' ? drizzleOr : drizzleAnd;
          const conditionOperator = (this.drizzle as unknown as Record<string, (...args: unknown[]) => unknown>)[
            operator
          ];
          if (isTable(conditionTable)) {
            return Reflect.apply(conditionOperator!, undefined, [conditionTable, input]) as SQL | undefined;
          }

          if (baseOperator === 'isNull' || baseOperator === 'isNotNull') {
            const names = Array.isArray(input) ? input : [input];
            return join(
              ...names
                .filter((name) => name !== undefined)
                .map((name) => {
                  const column = (conditionTable as unknown as Record<string, unknown>)[String(name)];
                  if (column === undefined) throw new Error(`Condition: unknown column "${name}".`);
                  return Reflect.apply(this.drizzle[baseOperator as 'isNull' | 'isNotNull'], undefined, [
                    column,
                  ]) as SQL;
                })
            );
          }

          if (operator === 'and' || operator === 'or') {
            if (typeof input !== 'object' || input === null || Array.isArray(input)) {
              throw new Error(`${operator}: expected a condition object.`);
            }
            const conditions: (SQL | undefined)[] = Object.entries(input).map(([nestedOperator, values]) =>
              bindCondition(nestedOperator, conditionTable)(values)
            );
            return Reflect.apply(join, undefined, conditions as SQL[]) as SQL | undefined;
          }

          if (typeof input !== 'object' || input === null || Array.isArray(input)) {
            throw new Error(`${operator}: expected a column/value object.`);
          }
          const conditions = Object.entries(input)
            .filter(([, value]) => value !== undefined)
            .map(([name, value]) => {
              const column = (conditionTable as unknown as Record<string, unknown>)[name];
              if (column === undefined) throw new Error(`Condition: unknown column "${name}".`);
              if (value === null && (baseOperator === 'eq' || baseOperator === 'ne')) {
                return Reflect.apply(this.drizzle[baseOperator === 'eq' ? 'isNull' : 'isNotNull'], undefined, [column]);
              }
              const nativeOperator = this.drizzle[baseOperator as 'eq'];
              if (baseOperator === 'between' || baseOperator === 'notBetween') {
                if (!Array.isArray(value) || value.length !== 2) {
                  throw new Error(`${operator}: expected two bounds.`);
                }
                return Reflect.apply(nativeOperator, undefined, [column, value[0], value[1]]);
              }
              return Reflect.apply(nativeOperator, undefined, [column, value]);
            });
          return join(...(conditions as SQL[]));
        };
      const combineCallbackConditions = (
        operator: 'and' | 'or',
        conditionTable: MsSqlTable | Subquery,
        inputs: unknown[]
      ): SQL | undefined => {
        const conditions: (SQLWrapper | undefined | false)[] = [];
        for (const input of inputs) {
          if (input === undefined || input === false) continue;
          if (typeof input === 'object' && input !== null && 'getSQL' in input && typeof input.getSQL === 'function') {
            conditions.push(input as SQLWrapper);
            continue;
          }
          if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
            conditions.push(bindCondition(operator, conditionTable)(input));
            continue;
          }
          throw new Error(`${operator}: expected SQL conditions or a condition object.`);
        }
        const filtered = conditions.filter((condition): condition is SQLWrapper | undefined => condition !== false);
        return operator === 'and' ? drizzleAnd(...filtered) : drizzleOr(...filtered);
      };
      const conditionQuery = (conditionTable: MsSqlTable | Subquery, contextTable: MsSqlTable | Subquery) =>
        ({
          t: contextTable,
          eq: bindCondition('eq', conditionTable),
          ne: bindCondition('ne', conditionTable),
          gt: bindCondition('gt', conditionTable),
          gte: bindCondition('gte', conditionTable),
          lt: bindCondition('lt', conditionTable),
          lte: bindCondition('lte', conditionTable),
          inArray: bindCondition('inArray', conditionTable),
          notInArray: bindCondition('notInArray', conditionTable),
          between: bindCondition('between', conditionTable),
          notBetween: bindCondition('notBetween', conditionTable),
          like: bindCondition('like', conditionTable),
          notLike: bindCondition('notLike', conditionTable),
          ilike: bindCondition('ilike', conditionTable),
          notIlike: bindCondition('notIlike', conditionTable),
          isNull: bindCondition('isNull', conditionTable),
          isNotNull: bindCondition('isNotNull', conditionTable),
          and: (...conditions: unknown[]) => combineCallbackConditions('and', conditionTable, conditions),
          or: (...conditions: unknown[]) => combineCallbackConditions('or', conditionTable, conditions),
          orEq: bindCondition('orEq', conditionTable),
          orNe: bindCondition('orNe', conditionTable),
          orIsNotNull: bindCondition('orIsNotNull', conditionTable),
          orIsNull: bindCondition('orIsNull', conditionTable),
          orNotLike: bindCondition('orNotLike', conditionTable),
          orLike: bindCondition('orLike', conditionTable),
          orIlike: bindCondition('orIlike', conditionTable),
          orNotIlike: bindCondition('orNotIlike', conditionTable),
          orNotBetween: bindCondition('orNotBetween', conditionTable),
          orBetween: bindCondition('orBetween', conditionTable),
          orNotInArray: bindCondition('orNotInArray', conditionTable),
          orInArray: bindCondition('orInArray', conditionTable),
          orLte: bindCondition('orLte', conditionTable),
          orLt: bindCondition('orLt', conditionTable),
          orGte: bindCondition('orGte', conditionTable),
          orGt: bindCondition('orGt', conditionTable),
        }) as unknown as SelectConditionQuery<MsSqlTable>;
      const whereQuery = conditionQuery(table, table);
      const orderByColumns = (direction: typeof drizzleAsc | typeof drizzleDesc, name: string, ...names: string[]) => {
        const orders = [name, ...names].map((columnName) => direction(this.resolveOrderColumn(columnName, table)));
        return orders.length === 1 ? orders[0]! : orders;
      };
      const orderByQuery: SelectOrderByQuery<MsSqlTable | Subquery> = {
        t: table,
        asc: (name, ...names) => orderByColumns(drizzleAsc, name, ...names),
        desc: (name, ...names) => orderByColumns(drizzleDesc, name, ...names),
      };
      const enhancements: Record<string, unknown> = {
        where: (condition: unknown) =>
          originalWhere(
            typeof condition === 'function'
              ? () => {
                  const resolved = (condition as (query: SelectConditionQuery<MsSqlTable>) => unknown)(whereQuery);
                  return resolved === false ? undefined : resolved;
                }
              : condition === false
                ? undefined
                : condition
          ),
        top: (count: number) =>
          typeof selectBuilder.top === 'function' ? enhance(selectBuilder.top(count).from(table)) : query,
      };
      if (originalOrderBy) {
        enhancements.orderBy = (...args: unknown[]) => {
          if (typeof args[0] === 'function') {
            const result = (args[0] as (query: SelectOrderByQuery<MsSqlTable | Subquery>) => unknown)(orderByQuery);
            const columns = Array.isArray(result) ? result.flat(Infinity) : [result];
            return originalOrderBy(...columns.filter((column) => column !== false && column !== undefined));
          }
          return originalOrderBy(...args.flat(Infinity).filter((column) => column !== false && column !== undefined));
        };
      }
      for (const setOperator of ['union', 'unionAll', 'intersect', 'except']) {
        const operation = (query as Record<string, unknown>)[setOperator];
        if (typeof operation !== 'function') continue;
        enhancements[setOperator] = (...args: unknown[]) => {
          const result = Reflect.apply(operation, query, args);
          return result === query ? query : enhance(result);
        };
      }
      for (const joinMethod of ['innerJoin', 'leftJoin', 'rightJoin', 'fullJoin', 'crossJoin', 'outerApply', 'crossApply']) {
        const join = (query as Record<string, unknown>)[joinMethod];
        if (typeof join !== 'function') continue;
        const invoke = (joinedTable: unknown, on?: unknown) => {
          const condition = typeof on === 'function' && (isTable(joinedTable) || is(joinedTable, Subquery))
            ? () => (on as (query: unknown) => unknown)(conditionQuery(joinedTable, table))
            : on;
          const result = Reflect.apply(join, query, joinMethod === 'crossJoin' ? [joinedTable] : [joinedTable, condition]);
          if (hasNoLock(joinedTable) && typeof result === 'object' && result !== null) {
            configureSelectNoLock(result, fromNoLock);
          }
          return enhance(result);
        };
        enhancements[joinMethod] = invoke;
        enhancements[`${joinMethod}NoLock`] = (joinedTable: unknown, on?: unknown) => {
          requireNoLockTable(joinedTable);
          if ((joinMethod === 'outerApply' || joinMethod === 'crossApply') && on !== undefined) {
            throw new TypeError('NoLock: APPLY does not accept an ON condition.');
          }
          return invoke(noLock(joinedTable), on);
        };
      }
      return Object.assign(query, enhancements);
    };

    return enhance(selectBuilder.from(table));
  }

  /********************************************************************************************************************
   * find
   * ******************************************************************************************************************/

  async find(where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<FindResult<TTable, undefined>>;

  async find(fields: readonly [], where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<FindResult<TTable, {}>>;

  async find<N extends MsSqlColumnSelectionName<TTable>>(
    fields: readonly N[],
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<TTable, MsSqlSelectedNamedColumns<TTable, readonly N[]>>>;

  async find<const T extends readonly FieldInput[]>(
    fields: (query: FieldsQuery<TTable>) => T,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<TTable, MergeFields<T>>>;

  async find<const T extends readonly (FieldInput | MsSqlColumnSelectionName<TTable>)[]>(
    fields: T,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<TTable, MergeFields<NamedFields<TTable, T>>>>;

  async find<const TSelection extends StringColumnSelection<TTable>>(
    fields: TSelection,
    where: (query: WhereQuery<MsSqlQuery<TTable, AD, ED, AR>>) => SQL | undefined
  ): Promise<FindResult<TTable, StringColumnSelectionFields<TTable, TSelection>>>;

  async find<const TSelection extends StringColumnSelection<TTable>>(
    fields: TSelection,
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<TTable, StringColumnSelectionFields<TTable, TSelection>>>;

  async find<TSelection extends SelectedFields<MsSqlColumn, TTable>>(
    fields: Fields<FieldsQuery<TTable>, TSelection>,
    where: (query: WhereQuery<MsSqlQuery<TTable, AD, ED, AR>>) => SQL | undefined
  ): Promise<FindResult<TTable, TSelection>>;

  async find<TSelection extends SelectedFields<MsSqlColumn, TTable>>(
    fields: Fields<FieldsQuery<TTable>, TSelection>,
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<TTable, TSelection>>;

  async find<TAlias extends string>(
    alias: MsSqlAliasTable<TTable, TAlias>,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<MsSqlAliasTable<TTable, TAlias>, undefined>>;

  async find<TAlias extends string>(
    alias: MsSqlAliasTable<TTable, TAlias>,
    fields: readonly [],
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<MsSqlAliasTable<TTable, TAlias>, {}>>;

  async find<TAlias extends string, N extends MsSqlColumnSelectionName<MsSqlAliasTable<TTable, TAlias>>>(
    alias: MsSqlAliasTable<TTable, TAlias>,
    fields: readonly N[],
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<
    FindResult<
      MsSqlAliasTable<TTable, TAlias>,
      MsSqlSelectedNamedColumns<MsSqlAliasTable<TTable, TAlias>, readonly N[]>
    >
  >;

  async find<TAlias extends string, const T extends readonly FieldInput[]>(
    alias: MsSqlAliasTable<TTable, TAlias>,
    fields: (query: FieldsQuery<MsSqlAliasTable<TTable, TAlias>>) => T,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<MsSqlAliasTable<TTable, TAlias>, MergeFields<T>>>;

  async find<
    TAlias extends string,
    const T extends readonly (FieldInput | MsSqlColumnSelectionName<MsSqlAliasTable<TTable, TAlias>>)[],
  >(
    alias: MsSqlAliasTable<TTable, TAlias>,
    fields: T,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<MsSqlAliasTable<TTable, TAlias>, MergeFields<NamedFields<MsSqlAliasTable<TTable, TAlias>, T>>>>;

  async find<TAlias extends string, TSelection extends SelectedFields<MsSqlColumn, MsSqlAliasTable<TTable, TAlias>>>(
    alias: MsSqlAliasTable<TTable, TAlias>,
    fields: Fields<FieldsQuery<MsSqlAliasTable<TTable, TAlias>>, TSelection>,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ): Promise<FindResult<MsSqlAliasTable<TTable, TAlias>, TSelection>>;

  async find(...args: FindArguments<TTable, AD, ED, AR>): Promise<unknown> {
    return this.findQuery(false, args);
  }

  readonly findNoLock = ((...args: FindArguments<TTable, AD, ED, AR>) =>
    this.findQuery(true, args)) as MsSqlQuery<TTable, AD, ED, AR>['find'];

  private async findQuery(noLock: boolean, args: FindArguments<TTable, AD, ED, AR>): Promise<unknown> {
    const [aliasOrFieldsOrWhere, fieldsOrWhere, where] = args;
    const hasAlias = isTable(aliasOrFieldsOrWhere);
    const fieldsOrCondition = hasAlias ? fieldsOrWhere : aliasOrFieldsOrWhere;
    const hasFields = args.length === (hasAlias ? 3 : 2);

    const isCondition = (value: unknown): value is BaseWhere<MsSqlQuery<TTable, AD, ED, AR>> =>
      is(value, SQL) || typeof value === 'function';

    const table = hasAlias ? (aliasOrFieldsOrWhere as MsSqlTable) : this.t;
    const selectedFields = this.resolveFields(
      !hasFields && isCondition(fieldsOrCondition) ? undefined : fieldsOrCondition,
      table
    );

    const conditionInput =
      !hasFields && isCondition(fieldsOrCondition)
        ? fieldsOrCondition
        : hasAlias
          ? where
          : isCondition(fieldsOrWhere)
            ? fieldsOrWhere
            : undefined;

    const condition = typeof conditionInput === 'function' ? conditionInput(this) : conditionInput;

    if (condition !== undefined && !is(condition, SQL)) {
      throw new Error('find: the where callback must return SQL or undefined.');
    }

    const builder = (() => {
      if (noLock) return this.buildSelectQuery(table, selectedFields, false, true);
      if (hasAlias) {
        type AliasTable = MsSqlAliasTable<TTable, string>;

        const alias = aliasOrFieldsOrWhere as AliasTable;

        if (selectedFields === undefined) {
          return this.select(alias);
        }

        return this.select(alias, selectedFields as SelectedFields<MsSqlColumn, AliasTable>);
      }

      return selectedFields === undefined
        ? this.select()
        : this.select(selectedFields as SelectedFields<MsSqlColumn, TTable>);
    })();

    const [result] = await builder.top(1).where(condition);
    return result;
  }

  /********************************************************************************************************************
   * findByPrimaryKey
   * ******************************************************************************************************************/

  // 오버로드 해석 실패 시 TypeScript는 인자 수를 만족하는 첫 시그니처로 자동완성하므로 컬럼명 배열을 맨 앞에 둔다.
  findByPrimaryKey<N extends MsSqlColumnSelectionName<TTable>>(
    fields: readonly N[],
    key: PrimaryKeyInput<TTable>
  ): Promise<FindResult<TTable, MsSqlSelectedNamedColumns<TTable, readonly N[]>>>;

  findByPrimaryKey(key: PrimaryKeyInput<TTable>): Promise<FindResult<TTable, undefined>>;

  findByPrimaryKey(fields: readonly [], key: PrimaryKeyInput<TTable>): Promise<FindResult<TTable, {}>>;

  findByPrimaryKey<const T extends readonly FieldInput[]>(
    fields: (query: FieldsQuery<TTable>) => T,
    key: PrimaryKeyInput<TTable>
  ): Promise<FindResult<TTable, MergeFields<T>>>;

  findByPrimaryKey<const T extends readonly (FieldInput | MsSqlColumnSelectionName<TTable>)[]>(
    fields: T,
    key: PrimaryKeyInput<TTable>
  ): Promise<FindResult<TTable, MergeFields<NamedFields<TTable, T>>>>;

  findByPrimaryKey<const TSelection extends StringColumnSelection<TTable>>(
    fields: TSelection,
    key: PrimaryKeyInput<TTable>
  ): Promise<FindResult<TTable, StringColumnSelectionFields<TTable, TSelection>>>;

  findByPrimaryKey<TSelection extends SelectedFields<MsSqlColumn, TTable>>(
    fields: Fields<FieldsQuery<TTable>, TSelection>,
    key: PrimaryKeyInput<TTable>
  ): Promise<FindResult<TTable, TSelection>>;

  async findByPrimaryKey(...args: [fieldsOrKey: unknown, key?: unknown]): Promise<unknown> {
    return this.findByPrimaryKeyQuery(false, args);
  }

  readonly findByPrimaryKeyNoLock = ((...args: [fieldsOrKey: unknown, key?: unknown]) =>
    this.findByPrimaryKeyQuery(true, args)) as MsSqlQuery<TTable, AD, ED, AR>['findByPrimaryKey'];

  private async findByPrimaryKeyQuery(noLock: boolean, args: [fieldsOrKey: unknown, key?: unknown]): Promise<unknown> {
    const [fieldsOrKey, key] = args;
    const hasFields = args.length === 2;
    const primaryKeyValue = hasFields ? key : fieldsOrKey;
    const condition = this.primaryKeyCondition(primaryKeyValue, 'findByPrimaryKey');
    const find = (noLock ? this.findNoLock : this.find).bind(this);

    if (hasFields) {
      return find(this.resolveFields(fieldsOrKey) as SelectedFields<MsSqlColumn, TTable>, condition);
    }

    return find(condition);
  }

  /********************************************************************************************************************
   * primaryKeyCondition
   * ******************************************************************************************************************/
  private primaryKeyCondition(primaryKeyValue: unknown, method: string): SQL {
    // 固定された MsSqlTable 型で取得し、ジェネリックによる型の拡大を避ける。
    const table: MsSqlTable = this.t;
    const config = getTableConfig(table);
    const columns = getTableColumns(table);

    const primaryColumns = new Set<MsSqlColumn>(config.columns.filter((column) => column.primary));

    for (const primaryKey of config.primaryKeys) {
      for (const column of primaryKey.columns) {
        primaryColumns.add(column);
      }
    }

    const primaryEntries = Object.entries(columns).filter(([, column]) => primaryColumns.has(column));

    if (primaryEntries.length === 0) {
      throw new Error(`${method}: ${config.name} has no primary key.`);
    }

    const isKeyObject =
      typeof primaryKeyValue === 'object' && primaryKeyValue !== null && !Array.isArray(primaryKeyValue);

    if (primaryEntries.length > 1 && !isKeyObject) {
      throw new Error(`${method}: ${config.name} requires a composite key object.`);
    }

    const keyObject = isKeyObject ? (primaryKeyValue as Record<string, unknown>) : undefined;

    if (
      keyObject &&
      Object.keys(keyObject).some((name) => !primaryEntries.some(([primaryName]) => primaryName === name))
    ) {
      throw new Error(`${method}: ${config.name} received an unknown primary key field.`);
    }

    const conditions = primaryEntries.map(([name, column]) => {
      if (keyObject && !Object.hasOwn(keyObject, name)) {
        throw new Error(`${method}: missing primary key field "${name}".`);
      }

      const value = keyObject ? keyObject[name] : primaryKeyValue;

      if (value === undefined || value === null) {
        throw new Error(`${method}: primary key field "${name}" must have a value.`);
      }

      return eq(column, value);
    });

    const condition = drizzleAnd(...conditions);

    if (!condition) {
      throw new Error(`${method}: failed to build the primary key condition.`);
    }

    return condition;
  }

  /********************************************************************************************************************
   * exists
   * ******************************************************************************************************************/
  async exists(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<boolean> {
    return this.existsQuery(false, where);
  }

  async existsNoLock(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<boolean> {
    return this.existsQuery(true, where);
  }

  private async existsQuery(noLock: boolean, where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<boolean> {
    const condition = typeof where === 'function' ? where(this) : where;

    if (condition !== undefined && !is(condition, SQL)) {
      throw new Error('exists: the where callback must return SQL or undefined.');
    }

    const fields = { matched: this.drizzle.sqlNumber(1) };
    const select = noLock ? this.selectNoLock(fields) : this.select(fields);
    const [result] = await select
      .where(condition)
      .orderBy(sql`(select 0)`)
      .offset(0)
      .fetch(1);

    return result !== undefined;
  }

  /********************************************************************************************************************
   * existsByPrimarykey
   * ******************************************************************************************************************/
  async existsByPrimaryKey(key: PrimaryKeyInput<TTable>): Promise<boolean> {
    const result = await this.findByPrimaryKey({ matched: this.drizzle.sqlNumber(1) }, key);

    return result !== undefined;
  }

  async existsByPrimaryKeyNoLock(key: PrimaryKeyInput<TTable>): Promise<boolean> {
    return (await this.findByPrimaryKeyNoLock({ matched: this.drizzle.sqlNumber(1) }, key)) !== undefined;
  }

  /********************************************************************************************************************
   * notExists
   * ******************************************************************************************************************/
  async notExists(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<boolean> {
    return !(await this.exists(where));
  }

  async notExistsNoLock(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<boolean> {
    return !(await this.existsNoLock(where));
  }

  /********************************************************************************************************************
   * notExistsByPrimaryKey
   * ******************************************************************************************************************/
  async notExistsByPrimaryKey(key: PrimaryKeyInput<TTable>): Promise<boolean> {
    return !(await this.existsByPrimaryKey(key));
  }

  async notExistsByPrimaryKeyNoLock(key: PrimaryKeyInput<TTable>): Promise<boolean> {
    return !(await this.existsByPrimaryKeyNoLock(key));
  }

  /********************************************************************************************************************
   * count
   * ******************************************************************************************************************/
  async count(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<number> {
    return this.countQuery(false, where);
  }

  async countNoLock(where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<number> {
    return this.countQuery(true, where);
  }

  private async countQuery(noLock: boolean, where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>): Promise<number> {
    const condition = typeof where === 'function' ? where(this) : where;

    if (condition !== undefined && !is(condition, SQL)) {
      throw new Error('count: the where callback must return SQL or undefined.');
    }

    const builder = noLock ? this.selectCountNoLock() : this.selectCount();
    const [row] = await builder.where(condition);

    return row?.cnt ?? 0;
  }

  /********************************************************************************************************************
   * (PRIVATE) prepareValues
   * ******************************************************************************************************************/
  private prepareValues(input: object, operation: 'insert' | 'update'): Record<string, unknown> {
    const values = { ...input } as Record<string, unknown>;
    const columns = getTableColumns(this.t);
    const policies = getColumnPolicies(this.t);
    let timestamp: unknown;
    let generated = false;
    for (const [key, column] of Object.entries(columns)) {
      const policy = policies[key] ?? {};
      const auto = 'identity' in column && column.identity !== undefined;
      const rule = operation === 'insert' ? policy.insert : policy.update;
      const primary = column.primary;
      const blocked =
        (operation === 'update' && policy.timestamp === 'created' && rule !== 'allowed') ||
        rule === 'blocked' ||
        (operation === 'update' && primary && rule !== 'allowed') ||
        (auto && rule !== 'allowed' && rule !== 'required');
      if (blocked && Object.hasOwn(values, key)) throw new Error(`${operation}: column "${key}" is blocked.`);
      if (
        operation === 'update' &&
        !blocked &&
        rule === 'required' &&
        policy.timestamp !== 'updated' &&
        values[key] === undefined
      ) {
        throw new Error(`update: column "${key}" is required.`);
      }
      if (policy.timestamp && values[key] === undefined && (operation === 'insert' || policy.timestamp === 'updated')) {
        if (!generated) {
          const getTimestamp = this.getTimestamp ?? this.current.getTimestamp;
          if (!getTimestamp) throw new Error('timestamp generator is not configured');
          timestamp = getTimestamp();
          generated = true;
        }
        values[key] = timestamp;
      }
    }
    return values;
  }

  /********************************************************************************************************************
   * (PRIVATE) executeInsert
   * ******************************************************************************************************************/
  private async executeInsert(value: MsSqlInsertValue<TTable> | MsSqlInsertValue<TTable>[]): Promise<AR | AR[]> {
    const tx = this.getTx();

    const keys = this.insertPrimaryKeys();
    if (keys.length === 0) {
      await tx.insert(this.t).values(value as MsSqlInsertValue<TTable>);
      return (Array.isArray(value) ? value.map(() => undefined) : undefined) as AR | AR[];
    }
    const rows = (await tx
      .insert(this.t)
      .output()
      .values(value as MsSqlInsertValue<TTable>)) as unknown as Record<string, unknown>[];
    const results = rows.map((row) => this.insertPrimaryResult(row, keys));
    return Array.isArray(value) ? results : (results[0] as AR);
  }

  private insertPrimaryKeys(): string[] {
    const table: MsSqlTable = this.t;
    const config = getTableConfig(table);
    const primary = new Set(config.columns.filter((column) => column.primary));
    for (const key of config.primaryKeys) for (const column of key.columns) primary.add(column);
    return Object.entries(getTableColumns(table))
      .filter(([, column]) => primary.has(column))
      .map(([name]) => name);
  }

  private insertPrimaryResult(row: Record<string, unknown>, keys: string[]): AR {
    return (keys.length === 1 ? row[keys[0]!] : Object.fromEntries(keys.map((key) => [key, row[key]]))) as AR;
  }

  /********************************************************************************************************************
   * addData
   * ******************************************************************************************************************/
  addData(values: AD[]): AD[];
  addData(values: AD): AD;
  addData(values: AD | AD[]): AD | AD[] {
    return values;
  }

  /********************************************************************************************************************
   * editData
   * ******************************************************************************************************************/
  editData(values: ED): ED {
    return values;
  }

  /********************************************************************************************************************
   * add
   * ******************************************************************************************************************/
  add(value: AD): Promise<AR>;

  add(value: AD[]): Promise<AR[]>;

  add<TSelection extends Record<string, unknown>>(value: TypedQueryBuilder<TSelection>): Promise<AR[]>;

  add(value: AD | AD[] | TypedQueryBuilder<Record<string, unknown>>) {
    if (is(value, MsSqlSelectBase)) {
      return this.executeInsertSelect(value as TypedQueryBuilder<Record<string, unknown>>);
    }

    const items = Array.isArray(value) ? value : [value];
    const values = items.map((item) => this.prepareValues(item, 'insert'));
    return this.executeInsert((Array.isArray(value) ? values : values[0]) as unknown as MsSqlInsertValue<TTable>);
  }

  private async executeInsertSelect(selectQuery: TypedQueryBuilder<Record<string, unknown>>): Promise<AR[]> {
    const policies = getColumnPolicies(this.t);
    const timestampColumns = Object.entries(policies).filter(
      ([, policy]) => policy.timestamp === 'created' || policy.timestamp === 'updated'
    );
    let timestamp: unknown;
    let generated = false;
    const getTimestamp = this.getTimestamp ?? this.current.getTimestamp;
    const selectedFields = (selectQuery as any).getSelectedFields() as Record<string, unknown>;
    const missingTimestamps = timestampColumns.filter(([name]) => !Object.hasOwn(selectedFields, name));

    if (missingTimestamps.length > 0) {
      if (!getTimestamp) throw new Error('timestamp generator is not configured');

      const source = (selectQuery as any).as('__insert_source');
      const fields = Object.fromEntries(Object.keys(selectedFields).map((name) => [name, source[name]])) as Record<
        string,
        unknown
      >;

      for (const [name] of missingTimestamps) {
        if (!generated) {
          timestamp = getTimestamp();
          generated = true;
        }
        fields[name] = sql`${timestamp}`.as(name);
      }

      selectQuery = this.getTx()
        .select(fields as any)
        .from(source) as TypedQueryBuilder<Record<string, unknown>>;
    }

    const keys = this.insertPrimaryKeys();
    const rows = (await this.getTx()
      .insert(this.t)
      .output()
      .select(selectQuery as any)) as Record<string, unknown>[];
    return rows.map((row) => (keys.length ? this.insertPrimaryResult(row, keys) : (undefined as AR)));
  }

  /********************************************************************************************************************
   * edit
   * ******************************************************************************************************************/
  edit(
    this: this & (TableMutationPolicy<TTable> extends { updateBlocked: true } ? never : unknown),
    set: ED,
    where: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ) {
    this.assertMutationAllowed('update', 'edit');
    const condition = typeof where === 'function' ? where(this) : where;

    if (!is(condition, SQL)) {
      throw new Error('edit: a SQL where condition is required.');
    }

    const tx = this.getTx();

    return tx
      .update(this.t)
      .set(this.prepareValues(set, 'update') as MsSqlUpdateSetSource<TTable>)
      .where(condition);
  }

  /********************************************************************************************************************
   * editByPrimaryKey
   * ******************************************************************************************************************/
  editByPrimaryKey(
    this: this & (TableMutationPolicy<TTable> extends { updateBlocked: true } ? never : unknown),
    set: ED,
    key: PrimaryKeyInput<TTable>
  ) {
    this.assertMutationAllowed('update', 'editByPrimaryKey');
    return this.edit(set, this.primaryKeyCondition(key, 'editByPrimaryKey'));
  }

  /********************************************************************************************************************
   * remove
   * ******************************************************************************************************************/
  remove(
    this: this & (TableMutationPolicy<TTable> extends { deleteBlocked: true } ? never : unknown),
    where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>
  ) {
    this.assertMutationAllowed('delete', 'remove');
    const tx = this.getTx();

    if (arguments.length === 0) {
      return tx.delete(this.t);
    }

    const condition = typeof where === 'function' ? where(this) : where;

    if (!is(condition, SQL)) {
      throw new Error('remove: a SQL where condition is required.');
    }

    return tx.delete(this.t).where(condition);
  }

  /********************************************************************************************************************
   * removeByPrimaryKey
   * ******************************************************************************************************************/
  removeByPrimaryKey(
    this: this & (TableMutationPolicy<TTable> extends { deleteBlocked: true } ? never : unknown),
    key: PrimaryKeyInput<TTable>
  ) {
    this.assertMutationAllowed('delete', 'removeByPrimaryKey');
    return this.remove(this.primaryKeyCondition(key, 'removeByPrimaryKey'));
  }

  private assertMutationAllowed(operation: 'update' | 'delete', method: string): void {
    const policy = getTablePolicy(this.t);
    if (operation === 'update' ? policy.updateBlocked : policy.deleteBlocked) {
      throw new Error(`${method}: ${operation} is blocked for table "${getTableConfig(this.t).name}".`);
    }
  }

  /********************************************************************************************************************
   * eq
   * ******************************************************************************************************************/
  eq(values: MsSqlCompareValues<TTable>): SQL | undefined;

  eq<N extends MsSqlColumnName<TTable>>(name: N, value: Required<MsSqlCompareValues<TTable>>[N]): SQL;

  eq<TAlias extends string, N extends MsSqlColumnName<MsSqlAliasTable<TTable, TAlias>>>(
    table: MsSqlAliasTable<TTable, TAlias>,
    name: N,
    value: Required<MsSqlCompareValues<MsSqlAliasTable<TTable, TAlias>>>[N]
  ): SQL;

  eq(
    tableOrValues: MsSqlTable | string | MsSqlCompareValues<TTable>,
    nameOrValue?: unknown,
    value?: unknown
  ): SQL | undefined {
    if (typeof tableOrValues === 'string') {
      return eq(this.resolveConditionColumn(tableOrValues, this.t), nameOrValue as SQLWrapper);
    }
    if (isTable(tableOrValues)) {
      return eq(this.resolveConditionColumn(nameOrValue as string, tableOrValues), value as SQLWrapper);
    }
    return this.drizzle.eq(this.t, tableOrValues);
  }

  orGt(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orGt(this.t, values);
  }

  orGte(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orGte(this.t, values);
  }

  orLt(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orLt(this.t, values);
  }

  orLte(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orLte(this.t, values);
  }

  orInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orInArray(this.t, values);
  }

  orNotInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orNotInArray(this.t, values);
  }

  orBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orBetween(this.t, values);
  }

  orNotBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orNotBetween(this.t, values);
  }

  orIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined { return this.drizzle.orIlike(this.t, values); }
  orNotIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined { return this.drizzle.orNotIlike(this.t, values); }

  orLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orLike(this.t, values);
  }

  orNotLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orNotLike(this.t, values);
  }

  orIsNull(values: MsSqlNullConditionInput<TTable>): SQL | undefined {
    return this.drizzle.orIsNull(this.t, values);
  }

  orIsNotNull(values: MsSqlNullConditionInput<TTable>): SQL | undefined {
    return this.drizzle.orIsNotNull(this.t, values);
  }

  /** 객체의 컬럼별 동등 비교를 OR로 결합한다. */
  orEq(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orEq(this.t, values);
  }

  /** 객체의 컬럼별 비동등 비교를 OR로 결합한다. */
  orNe(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.orNe(this.t, values);
  }

  /********************************************************************************************************************
   * ne
   * ******************************************************************************************************************/
  ne(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.ne(this.t, values);
  }

  /********************************************************************************************************************
   * gt
   * ******************************************************************************************************************/
  gt(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.gt(this.t, values);
  }

  /********************************************************************************************************************
   * gte
   * ******************************************************************************************************************/
  gte(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.gte(this.t, values);
  }

  /********************************************************************************************************************
   * lt
   * ******************************************************************************************************************/
  lt(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.lt(this.t, values);
  }

  /********************************************************************************************************************
   * lte
   * ******************************************************************************************************************/
  lte(values: MsSqlCompareValues<TTable>): SQL | undefined {
    return this.drizzle.lte(this.t, values);
  }

  /********************************************************************************************************************
   * lte
   * ******************************************************************************************************************/
  inArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined {
    return this.drizzle.inArray(this.t, values);
  }

  /********************************************************************************************************************
   * notInArray
   * ******************************************************************************************************************/
  notInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined {
    return this.drizzle.notInArray(this.t, values);
  }

  /********************************************************************************************************************
   * between
   * ******************************************************************************************************************/
  between(values: MsSqlRangeCompareValues<TTable>): SQL | undefined {
    return this.drizzle.between(this.t, values);
  }

  /********************************************************************************************************************
   * notBetween
   * ******************************************************************************************************************/
  notBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined {
    return this.drizzle.notBetween(this.t, values);
  }

  /********************************************************************************************************************
   * like
   * ******************************************************************************************************************/
  ilike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined { return this.drizzle.ilike(this.t, values); }
  notIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined { return this.drizzle.notIlike(this.t, values); }

  like(values: MsSqlPatternCompareValues<TTable>): SQL | undefined {
    return this.drizzle.like(this.t, values);
  }

  /********************************************************************************************************************
   * notLike
   * ******************************************************************************************************************/
  notLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined {
    return this.drizzle.notLike(this.t, values);
  }

  /********************************************************************************************************************
   * isNull
   * ******************************************************************************************************************/
  isNull(name: MsSqlColumnName<TTable>): SQL;
  isNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined;
  isNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined {
    return this.drizzle.isNull(this.t, names);
  }

  /********************************************************************************************************************
   * isNotNull
   * ******************************************************************************************************************/
  isNotNull(name: MsSqlColumnName<TTable>): SQL;
  isNotNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined;
  isNotNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined {
    return this.drizzle.isNotNull(this.t, names);
  }

  /********************************************************************************************************************
   * and
   * ******************************************************************************************************************/
  and(options: MsSqlAndConditions<TTable>): SQL | undefined;
  and(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
  and(
    options: MsSqlAndConditions<TTable> | SQLWrapper | false | undefined,
    ...conditions: (SQLWrapper | false | undefined)[]
  ): SQL | undefined {
    if (typeof options === 'object' && options !== null && !('getSQL' in options)) {
      return this.drizzle.and(this.t, options as MsSqlAndConditions<TTable>);
    }
    return drizzleAnd(
      ...[options, ...conditions].filter((condition): condition is SQLWrapper | undefined => condition !== false)
    );
  }

  /********************************************************************************************************************
   * or
   * ******************************************************************************************************************/
  or(options: MsSqlOrConditions<TTable>): SQL | undefined;
  or(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
  or(
    options: MsSqlOrConditions<TTable> | SQLWrapper | false | undefined,
    ...conditions: (SQLWrapper | false | undefined)[]
  ): SQL | undefined {
    if (typeof options === 'object' && options !== null && !('getSQL' in options)) {
      return this.drizzle.or(this.t, options as MsSqlOrConditions<TTable>);
    }
    return drizzleOr(
      ...[options, ...conditions].filter((condition): condition is SQLWrapper | undefined => condition !== false)
    );
  }
}

/********************************************************************************************************************
 * types
 * ******************************************************************************************************************/

declare const countSelectionMarker: unique symbol;
type CountSelection = SQL<number> & { readonly [countSelectionMarker]: true };
type CountAliased = SQL.Aliased<number> & { readonly [countSelectionMarker]: true };

// normalizeFields는 이름이 붙은 SQL 표현식을 런타임에 .as(name)으로 변환한다.
// 빌더 타입도 이 변환을 반영해야 .as() 서브쿼리에서 해당 필드를 참조할 수 있다.
type AliasedSelection<T extends FieldSet> = {
  [K in keyof T]: T[K] extends CountSelection ? CountAliased : T[K] extends SQL<infer D> ? SQL.Aliased<D> : T[K];
};

type SelectQueryBase<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
> = MsSqlSelectBase<
  GetSelectTableName<TTable>,
  TSelection extends undefined ? SourceSelection<TTable> : AliasedSelection<NonNullable<TSelection>>,
  'partial',
  NodeMsSqlPreparedQueryHKT,
  TBranch
>;

type TableWhere<TTable extends MsSqlTable | Subquery> =
  SQL | false | undefined | ((query: SelectConditionQuery<TTable>) => SQL | false | undefined);

type OrderByValue = MsSqlColumn | SQL | SQL.Aliased;
type OptionalOrderByValue = OrderByValue | false | undefined;
type OrderByInput = OptionalOrderByValue | readonly OptionalOrderByValue[];
type SelectOrderByQuery<TTable extends MsSqlTable | Subquery> = {
  readonly t: TTable;
  asc(name: SourceColumnName<TTable>, ...names: SourceColumnName<TTable>[]): SQL | SQL[];
  desc(name: SourceColumnName<TTable>, ...names: SourceColumnName<TTable>[]): SQL | SQL[];
};
type OrderByCallback<TTable extends MsSqlTable | Subquery> = (
  query: SelectOrderByQuery<TTable>
) => OrderByInput | readonly OrderByInput[];
type GroupByCallback<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
> = (aliases: SelectQueryBase<TTable, TSelection, TBranch>['_']['selection']) => OrderByValue | OrderByValue[];
type HavingCondition<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
> = SQL | undefined | ((aliases: SelectQueryBase<TTable, TSelection, TBranch>['_']['selection']) => SQL | undefined);
type OrderByPreserved<TQuery, TTable extends MsSqlTable | Subquery> = Omit<TQuery, 'orderBy'> &
  SetOperatorNoLockJoins<TQuery, TTable> & {
    orderBy(builder: OrderByCallback<TTable>): Omit<OrderByPreserved<TQuery, TTable>, 'orderBy'>;
    orderBy(...columns: OrderByInput[]): Omit<OrderByPreserved<TQuery, TTable>, 'orderBy'>;
  };
type SelectSetOperatorMethod<
  TQuery extends { readonly _: { readonly result: any[] }; union: (...args: any[]) => any },
  TTable extends MsSqlTable | Subquery,
> = <TValue extends MsSqlSetOperatorWithResult<TQuery['_']['result']>>(
  rightSelection:
    | ((setOperators: GetMsSqlSetOperators) => SetOperatorRightSelect<TValue, TQuery['_']['result']>)
    | SetOperatorRightSelect<TValue, TQuery['_']['result']>
) => OrderByPreserved<ReturnType<TQuery['union']>, TTable>;
type DynamicSelect<
  TQuery extends AnyMsSqlSelectQueryBuilder,
  TTable extends MsSqlTable | Subquery,
> = Omit<
  ReturnType<TQuery['$dynamic']>,
  'where' | 'groupBy' | 'orderBy' | 'having' | 'offset' | 'fetch' | '$dynamic'
> & NoLockJoinMethods<TTable, undefined, TQuery['_']['branch'], ReturnType<TQuery['$dynamic']>, true> & {
  where(condition: TableWhere<TTable>): DynamicSelect<TQuery, TTable>;
  groupBy(builder: (aliases: TQuery['_']['selection']) => OrderByValue | OrderByValue[]): DynamicSelect<TQuery, TTable>;
  groupBy(...columns: OrderByValue[]): DynamicSelect<TQuery, TTable>;
  orderBy(builder: OrderByCallback<TTable>): DynamicSelect<TQuery, TTable>;
  orderBy(...columns: OrderByInput[]): DynamicSelect<TQuery, TTable>;
  having(
    condition: SQL | undefined | ((aliases: TQuery['_']['selection']) => SQL | undefined)
  ): DynamicSelect<TQuery, TTable>;
  offset(value: number | Placeholder): DynamicSelect<TQuery, TTable>;
  fetch(value: number | Placeholder): DynamicSelect<TQuery, TTable>;
  $dynamic(): DynamicSelect<TQuery, TTable>;
};

type JoinConditionValues<TJoinedTable extends Joinable> = TJoinedTable extends MsSqlTable
  ? MsSqlCompareValues<TJoinedTable>
  : TJoinedTable extends Subquery<string, infer TFields>
    ? { [K in keyof TFields]?: unknown }
    : never;
type JoinConditionQuery<
  TTable extends MsSqlTable | Subquery,
  TJoinedTable extends Joinable,
> = TJoinedTable extends MsSqlTable
  ? Omit<SelectConditionQuery<TJoinedTable>, 't'> & { readonly t: TTable }
  : { readonly t: TTable; eq(values: JoinConditionValues<TJoinedTable>): SQL | undefined };
type Joinable = MsSqlTable | Subquery | MsSqlViewBase | SQL;
type JoinCondition<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
  TJoinedTable extends Joinable,
> = TJoinedTable extends MsSqlTable | Subquery
  ? SQL | undefined | ((query: JoinConditionQuery<TTable, TJoinedTable>) => SQL | undefined)
  : SQL | undefined | ((aliases: SelectQueryBase<TTable, TSelection, TBranch>['_']['selection']) => SQL | undefined);
// Drizzle의 Omit 반환값을 메타데이터로 복원해 다음 JOIN에 누적한다.
type RestoreSelect<T extends { readonly _: AnyMsSqlSelectQueryBuilder['_'] }> = MsSqlSelectKind<
  MsSqlSelectHKT,
  T['_']['tableName'],
  T['_']['selection'],
  T['_']['selectMode'],
  T['_']['preparedQueryHKT'],
  T['_']['branch'],
  T['_']['nullabilityMap'],
  false,
  T['_']['excludedMethods'],
  T['_']['result'],
  T['_']['selectedFields']
>;
type JoinedQuery<
  TQuery extends AnyMsSqlSelectQueryBuilder,
  TKind extends 'inner' | 'left' | 'right' | 'full' | 'cross',
  TJoinedTable extends Joinable,
> =
  MsSqlJoin<TQuery, false, TKind, TJoinedTable> extends infer TNext extends {
    readonly _: AnyMsSqlSelectQueryBuilder['_'];
  }
    ? RestoreSelect<TNext>
    : never;
type RowRemovingSelectMethod = 'groupBy' | 'having' | 'offset' | 'fetch';
type PreserveSelectClauses<TCurrent, TNext> = Omit<TNext, Exclude<RowRemovingSelectMethod, keyof TCurrent>>;

type SelectClauseMethods<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
> = {
  where<TCurrent>(this: TCurrent, condition: TableWhere<TTable>): Omit<TCurrent, 'where'>;
  having<TCurrent>(this: TCurrent, condition: HavingCondition<TTable, TSelection, TBranch>): Omit<TCurrent, 'having'>;
  groupBy<TCurrent>(this: TCurrent, builder: GroupByCallback<TTable, TSelection, TBranch>): Omit<TCurrent, 'groupBy'>;
  groupBy<TCurrent>(this: TCurrent, ...columns: OrderByValue[]): Omit<TCurrent, 'groupBy'>;
  orderBy<TCurrent>(this: TCurrent, builder: OrderByCallback<TTable>): TCurrent;
  orderBy<TCurrent>(this: TCurrent, ...columns: OrderByInput[]): TCurrent;
  offset<TCurrent>(this: TCurrent, value: number | Placeholder): Omit<TCurrent, 'offset'>;
  fetch<TCurrent>(this: TCurrent, value: number | Placeholder): Omit<TCurrent, 'fetch'>;
};

type JoinedSelect<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
  TJoinedTable extends Joinable,
  TKind extends 'inner' | 'left' | 'right' | 'full' | 'cross',
  TQuery extends AnyMsSqlSelectQueryBuilder,
> = Omit<
  MsSqlJoin<TQuery, false, TKind, TJoinedTable>,
  | 'where'
  | 'having'
  | 'groupBy'
  | 'orderBy'
  | 'offset'
  | 'fetch'
  | keyof SelectJoinMethods<TTable, TSelection, TBranch, JoinedQuery<TQuery, TKind, TJoinedTable>>
> &
  SelectJoinMethods<TTable, TSelection, TBranch, JoinedQuery<TQuery, TKind, TJoinedTable>> &
  SelectClauseMethods<TTable, TSelection, TBranch>;
type JoinKinds = {
  innerJoin: 'inner';
  leftJoin: 'left';
  rightJoin: 'right';
  crossJoin: 'cross';
  fullJoin: 'full';
  outerApply: 'left';
  crossApply: 'cross';
};

type NoLockJoinMethods<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
  TQuery extends AnyMsSqlSelectQueryBuilder,
  TDynamic extends boolean = false,
> = {
  [K in keyof JoinKinds as `${K}NoLock`]: <TCurrent, TJoinedTable extends MsSqlTable>(
    this: TCurrent,
    table: TJoinedTable,
    ...condition: K extends 'crossJoin' | 'outerApply' | 'crossApply'
      ? [on?: undefined]
      : [on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>]
  ) => TDynamic extends true
    ? DynamicSelect<MsSqlJoin<TQuery, true, JoinKinds[K], TJoinedTable>, TTable>
    : PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, JoinKinds[K], TQuery>>;
};

type SetOperatorNoLockJoins<TQuery, TTable extends MsSqlTable | Subquery> = TQuery extends {
  readonly _: AnyMsSqlSelectQueryBuilder['_'];
}
  ? Pick<
      NoLockJoinMethods<TTable, undefined, TQuery['_']['branch'], RestoreSelect<TQuery>>,
      `${Extract<keyof TQuery, keyof JoinKinds>}NoLock`
    >
  : {};

type SelectJoinMethods<
  TTable extends MsSqlTable | Subquery,
  TSelection extends FieldSet | undefined,
  TBranch extends 'from' | 'top',
  TQuery extends AnyMsSqlSelectQueryBuilder = SelectQueryBase<TTable, TSelection, TBranch>,
> = {
  innerJoin<TCurrent, TJoinedTable extends Joinable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'inner', TQuery>>;
  leftJoin<TCurrent, TJoinedTable extends Joinable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'left', TQuery>>;
  rightJoin<TCurrent, TJoinedTable extends Joinable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'right', TQuery>>;
  crossJoin<TCurrent, TJoinedTable extends Joinable>(
    this: TCurrent,
    table: TJoinedTable
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'cross', TQuery>>;
  fullJoin<TCurrent, TJoinedTable extends Joinable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'full', TQuery>>;
  outerApply<TCurrent, TJoinedTable extends MsSqlTable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'left', TQuery>>;
  crossApply<TCurrent, TJoinedTable extends MsSqlTable>(
    this: TCurrent,
    table: TJoinedTable,
    on: JoinCondition<TTable, TSelection, TBranch, TJoinedTable>
  ): PreserveSelectClauses<TCurrent, JoinedSelect<TTable, TSelection, TBranch, TJoinedTable, 'cross', TQuery>>;
} & NoLockJoinMethods<TTable, TSelection, TBranch, TQuery>;

type SelectTopFrom<TTable extends MsSqlTable | Subquery, TSelection extends FieldSet | undefined> = Omit<
  SelectQueryBase<TTable, TSelection, 'top'>,
  | 'where'
  | 'having'
  | 'groupBy'
  | 'orderBy'
  | 'offset'
  | 'fetch'
  | '$dynamic'
  | 'union'
  | 'unionAll'
  | 'intersect'
  | 'except'
  | keyof SelectJoinMethods<TTable, TSelection, 'top'>
> &
  SelectJoinMethods<TTable, TSelection, 'top'> & {
    $dynamic(): DynamicSelect<SelectQueryBase<TTable, TSelection, 'top'>, TTable>;
    union: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'top'>, TTable>;
    unionAll: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'top'>, TTable>;
    intersect: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'top'>, TTable>;
    except: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'top'>, TTable>;
    where(condition: TableWhere<TTable>): Omit<SelectTopFrom<TTable, TSelection>, 'where'>;
    having(condition: HavingCondition<TTable, TSelection, 'top'>): Omit<SelectTopFrom<TTable, TSelection>, 'having'>;
    groupBy(builder: GroupByCallback<TTable, TSelection, 'top'>): Omit<SelectTopFrom<TTable, TSelection>, 'groupBy'>;
    groupBy(...columns: OrderByValue[]): Omit<SelectTopFrom<TTable, TSelection>, 'groupBy'>;
    orderBy(builder: OrderByCallback<TTable>): Omit<SelectTopFrom<TTable, TSelection>, 'orderBy'>;
    orderBy(...columns: OrderByInput[]): Omit<SelectTopFrom<TTable, TSelection>, 'orderBy'>;
    offset(value: number | Placeholder): Omit<SelectTopFrom<TTable, TSelection>, 'offset'>;
    fetch(value: number | Placeholder): Omit<SelectTopFrom<TTable, TSelection>, 'fetch'>;
  };

export type SelectCountFrom<TTable extends MsSqlTable | Subquery, TName extends string | undefined> = SelectFrom<
  TTable,
  TName extends string ? Record<TName, CountSelection> : { cnt: CountSelection }
>;

export type SelectFrom<TTable extends MsSqlTable | Subquery, TSelection extends FieldSet | undefined> = Omit<
  SelectQueryBase<TTable, TSelection, 'from'>,
  | 'where'
  | 'having'
  | 'groupBy'
  | 'orderBy'
  | 'offset'
  | 'fetch'
  | '$dynamic'
  | 'union'
  | 'unionAll'
  | 'intersect'
  | 'except'
  | keyof SelectJoinMethods<TTable, TSelection, 'from'>
> &
  SelectJoinMethods<TTable, TSelection, 'from'> &
  SelectClauseMethods<TTable, TSelection, 'from'> & {
    $dynamic(): DynamicSelect<SelectQueryBase<TTable, TSelection, 'from'>, TTable>;
    union: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'from'>, TTable>;
    unionAll: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'from'>, TTable>;
    intersect: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'from'>, TTable>;
    except: SelectSetOperatorMethod<SelectQueryBase<TTable, TSelection, 'from'>, TTable>;
    top(count: number): SelectTopFrom<TTable, TSelection>;
  };

type FindResult<TTable extends MsSqlTable, TSelection extends FieldSet | undefined> =
  Awaited<SelectFrom<TTable, TSelection>>[number] | undefined;

type WhereQueryEq<TTable extends MsSqlTable> = {
  (values: MsSqlCompareValues<TTable>): SQL | undefined;
  <N extends MsSqlColumnName<TTable>>(name: N, value: Required<MsSqlCompareValues<TTable>>[N]): SQL;
  <TAlias extends string, N extends MsSqlColumnName<MsSqlAliasTable<TTable, TAlias>>>(
    table: MsSqlAliasTable<TTable, TAlias>,
    name: N,
    value: Required<MsSqlCompareValues<MsSqlAliasTable<TTable, TAlias>>>[N]
  ): SQL;
};

type QueryTable<TQuery> = TQuery extends { readonly t: infer TTable extends MsSqlTable } ? TTable : never;

type WhereQuery<TQuery> = Omit<
  Pick<
    TQuery,
    Extract<
      keyof TQuery,
      | 't'
      | 'eq'
      | 'ne'
      | 'orEq'
      | 'orNe'
      | 'orIsNotNull'
      | 'orIsNull'
      | 'orNotLike'
      | 'orIlike' | 'orNotIlike' | 'orLike'
      | 'orNotBetween'
      | 'orBetween'
      | 'orNotInArray'
      | 'orInArray'
      | 'orLte'
      | 'orLt'
      | 'orGte'
      | 'orGt'
      | 'gt'
      | 'gte'
      | 'lt'
      | 'lte'
      | 'inArray'
      | 'notInArray'
      | 'between'
      | 'notBetween'
      | 'like'
      | 'ilike' | 'notIlike' | 'notLike'
      | 'isNull'
      | 'isNotNull'
      | 'and'
      | 'or'
    >
  >,
  'eq'
> & {
  eq: WhereQueryEq<QueryTable<TQuery>>;
};
type SelectConditionQuery<TSource extends MsSqlTable | Subquery> = TSource extends MsSqlTable
  ? TableConditionQuery<TSource>
  : TSource extends Subquery
    ? SubqueryConditionQuery<TSource>
    : never;
type TableConditionQuery<TTable extends MsSqlTable> = {
  readonly t: TTable;
  eq(values: MsSqlCompareValues<TTable>): SQL | undefined;
  ne(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orEq(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orNe(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orIsNotNull(values: MsSqlNullConditionInput<TTable>): SQL | undefined;
  orIsNull(values: MsSqlNullConditionInput<TTable>): SQL | undefined;
  orNotLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  orIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  orNotIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  orLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  orNotBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined;
  orBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined;
  orNotInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined;
  orInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined;
  orLte(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orLt(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orGte(values: MsSqlCompareValues<TTable>): SQL | undefined;
  orGt(values: MsSqlCompareValues<TTable>): SQL | undefined;
  gt(values: MsSqlCompareValues<TTable>): SQL | undefined;
  gte(values: MsSqlCompareValues<TTable>): SQL | undefined;
  lt(values: MsSqlCompareValues<TTable>): SQL | undefined;
  lte(values: MsSqlCompareValues<TTable>): SQL | undefined;
  inArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined;
  notInArray(values: MsSqlArrayCompareValues<TTable>): SQL | undefined;
  between(values: MsSqlRangeCompareValues<TTable>): SQL | undefined;
  notBetween(values: MsSqlRangeCompareValues<TTable>): SQL | undefined;
  ilike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  notIlike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  like(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  notLike(values: MsSqlPatternCompareValues<TTable>): SQL | undefined;
  isNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined;
  isNotNull(names: MsSqlNullConditionInput<TTable>): SQL | undefined;
  and(options: MsSqlAndConditions<TTable>): SQL | undefined;
  and(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
  or(options: MsSqlOrConditions<TTable>): SQL | undefined;
  or(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
};
type BaseWhere<TQuery> = SQL | undefined | ((query: WhereQuery<TQuery>) => SQL | undefined);

type FindArguments<TTable extends MsSqlTable, AD extends MsSqlAddData<TTable>, ED extends MsSqlEditData<TTable>, AR> = [
  aliasOrFieldsOrWhere: unknown,
  fieldsOrWhere?: unknown,
  where?: BaseWhere<MsSqlQuery<TTable, AD, ED, AR>>,
];

type FieldSet = SelectedFields<MsSqlColumn, MsSqlTable>;
type MixedSelection<TTable extends MsSqlTable> = Record<
  string,
  FieldSet[string] | MsSqlColumnName<TTable> | SQLWrapper
>;
type ResolveMixedSelection<TTable extends MsSqlTable, TSelection> = {
  [K in keyof TSelection]: TSelection[K] extends MsSqlColumnName<TTable>
    ? TTable['_']['columns'][TSelection[K]]
    : TSelection[K] extends MsSqlColumn
      ? TSelection[K]
      : TSelection[K] extends { _: { result: unknown } }
        ? SQL.Aliased<SelectBuilderFieldData<TSelection[K]>>
        : TSelection[K] extends SQLWrapper<infer TData>
          ? SQL.Aliased<TData>
          : Extract<TSelection[K], FieldSet[string]>;
};
type SelectBuilderFieldData<TBuilder> = TBuilder extends { _: { result: unknown } }
  ? Awaited<TBuilder> extends readonly (infer TRow)[]
    ? TRow extends Record<string, unknown>
      ? TRow[keyof TRow]
      : unknown
    : unknown
  : unknown;
type StringColumnSelection<TTable extends MsSqlTable> = Record<string, keyof TTable['_']['columns'] & string>;
type StringColumnSelectionFields<TTable extends MsSqlTable, TSelection extends StringColumnSelection<TTable>> = {
  [K in keyof TSelection]: TTable['_']['columns'][TSelection[K]] extends MsSqlColumn<infer TConfig>
    ? SQL.Aliased<TConfig['data']>
    : never;
};
type FieldInput = FieldSet | false | undefined;
type FieldsQuery<TTable extends MsSqlTable> = {
  readonly t: TTable;
  col(): MsSqlSelectedTableColumns<TTable>;
  col<N extends MsSqlColumnSelectionName<TTable>>(...names: N[]): MsSqlSelectedNamedColumnUnion<TTable, N>;
  min: MsSqlQuery<TTable>['min'];
  max: MsSqlQuery<TTable>['max'];
};
type Fields<TQuery, TSelection> = TSelection | ((query: TQuery) => TSelection);
type SelectFieldInput<TTable extends MsSqlTable> = FieldInput | MixedSelection<TTable>;
// 콜백이 반환하는 배열 리터럴은 튜플로 추론하고, 미리 선언한 배열도 허용한다.
type SelectionGroups<T> = readonly T[] | readonly [];
export type SelectInput<TTable extends MsSqlTable> =
  | readonly (SelectFieldInput<TTable> | MsSqlColumnSelectionName<TTable>)[]
  | MixedSelection<TTable>
  | ((query: FieldsQuery<TTable>) => FieldSet | SelectionGroups<SelectFieldInput<TTable>>);
type SelectArgs<TTable extends MsSqlTable> =
  | readonly [fields?: SelectInput<TTable>]
  | readonly [
      alias: MsSqlAliasTable<TTable, string>,
      fields?: Exclude<SelectInput<TTable>, (...args: never[]) => unknown>,
    ];
export type ResolveSelectInput<TTable extends MsSqlTable, T> = T extends undefined
  ? undefined
  : T extends (...args: never[]) => infer R
    ? R extends readonly SelectFieldInput<TTable>[]
      ? MergeSelectFields<TTable, R>
      : Extract<R, FieldSet>
    : T extends readonly (SelectFieldInput<TTable> | MsSqlColumnSelectionName<TTable>)[]
      ? MergeSelectFields<TTable, SelectNamedFields<TTable, T>>
      : T extends StringColumnSelection<TTable>
        ? StringColumnSelectionFields<TTable, T>
        : ResolveMixedSelection<TTable, T>;
type NamedFields<TTable extends MsSqlTable, T extends readonly (FieldInput | MsSqlColumnSelectionName<TTable>)[]> = {
  [I in keyof T]: T[I] extends MsSqlColumnSelectionName<TTable>
    ? MsSqlSelectedNamedColumns<TTable, readonly [T[I]]>
    : Extract<T[I], FieldInput>;
};
type SelectNamedFields<
  TTable extends MsSqlTable,
  T extends readonly (SelectFieldInput<TTable> | MsSqlColumnSelectionName<TTable>)[],
> = {
  [I in keyof T]: T[I] extends MsSqlColumnSelectionName<TTable>
    ? MsSqlSelectedNamedColumns<TTable, readonly [T[I]]>
    : T[I] extends SelectFieldInput<TTable>
      ? T[I]
      : never;
};
type ResolveSelectField<TTable extends MsSqlTable, TField> = TField extends FieldSet
  ? TField
  : TField extends MixedSelection<TTable>
    ? ResolveMixedSelection<TTable, TField>
    : never;
type MergeSelectFields<TTable extends MsSqlTable, T extends readonly unknown[], Result = {}> = T extends readonly [
  infer First,
  ...infer Rest,
]
  ? MergeSelectFields<
      TTable,
      Rest,
      First extends FieldSet | MixedSelection<TTable>
        ? Omit<Result, keyof First> & ResolveSelectField<TTable, First>
        : Result
    >
  : number extends T['length']
    ? ResolveSelectField<TTable, Exclude<T[number], false | undefined>>
    : Result extends unknown
      ? { [P in keyof Result]: Result[P] }
      : never;
type MergeField<First, Result> = First extends FieldSet
  ? Result extends unknown
    ? Omit<Result, keyof First> & First
    : never
  : Result;
type MergeFields<T extends readonly FieldInput[], Result = {}> = T extends readonly [
  infer First extends FieldInput,
  ...infer Rest extends readonly FieldInput[],
]
  ? MergeFields<Rest, MergeField<First, Result>>
  : number extends T['length']
    ? Exclude<T[number], false | undefined>
    : Result extends unknown
      ? { [P in keyof Result]: Result[P] }
      : never;

function getSqlDecoder(field: SQL): DriverValueDecoder<unknown, unknown> {
  return (field as SQL & { decoder: DriverValueDecoder<unknown, unknown> }).decoder;
}

function normalizeSqlSelection(field: SQL): SQL {
  const first = field.queryChunks[0];
  const select = is(first, StringChunk) ? /^\s*(\(\s*)*select\b/i.exec(first.value) : null;
  const hasAliasColumn = field.queryChunks.some(
    (chunk) => is(chunk, MsSqlColumn) && isTableAlias(getColumnTable(chunk))
  );
  if (!select && !hasAliasColumn) return field;

  // Drizzle은 단일 테이블 SELECT에서 최상위 컬럼의 접두사를 제거하므로 표현식을 중첩한다.
  const expression = select && !select[1] ? sql`(${field})` : sql`${field}`;
  return expression.mapWith(getSqlDecoder(field));
}

const normalizeFields = (fields: unknown, table?: MsSqlTable | Subquery): FieldSet | undefined => {
  if (fields === undefined) return undefined;
  const groups = Array.isArray(fields) ? fields : [fields];
  const result: FieldSet = {};
  for (const group of groups) {
    if (Array.isArray(fields) && (group === false || group === undefined)) continue;
    if (Array.isArray(fields) && typeof group === 'string') {
      if (!table) throw new Error('fields: a table is required for column-name selections.');
      Object.assign(result, sourceColumns(table, [group]));
      continue;
    }
    if (typeof group !== 'object' || group === null || Array.isArray(group) || isTable(group) || is(group, SQL)) {
      throw new Error('fields: expected a selection object or an array of selection objects.');
    }
    Object.assign(result, group);
  }
  for (const [name, field] of Object.entries(result)) {
    if (typeof field === 'string') {
      const column = table && (is(table, Subquery) ? sourceColumns(table) : getTableColumns(table))[field];
      if (!column) throw new Error(`select: unknown column "${field}".`);
      if (is(column, MsSqlColumn) && column.name === name) {
        result[name] = column;
        continue;
      }
      const decoder = is(column, MsSqlColumn)
        ? column
        : is(column, SQL.Aliased)
          ? getSqlDecoder(column.sql)
          : (value: unknown) => value;
      result[name] = sql`${column}`.mapWith(decoder).as(name);
      continue;
    }
    if (is(field, SQL)) {
      result[name] = normalizeSqlSelection(field).as(name);
      continue;
    }
    if (is(field, SQL.Aliased)) {
      const isSelectionField = (field as SQL.Aliased & { isSelectionField?: boolean }).isSelectionField;
      if (isSelectionField && field.fieldAlias !== name) {
        result[name] = sql`${field}`.mapWith(getSqlDecoder(field.sql)).as(name);
      } else if (!isSelectionField) {
        const expression = normalizeSqlSelection(field.sql);
        if (expression !== field.sql) result[name] = expression.as(field.fieldAlias);
      }
      continue;
    }
    if (is(field, MsSqlColumn)) {
      if (field.name !== name) result[name] = sql`${field}`.mapWith(field).as(name);
      continue;
    }
    if (typeof field === 'object' && field !== null && 'getSQL' in field && typeof field.getSQL === 'function') {
      result[name] = sql`${field}`.as(name);
    }
  }
  return result;
};

type PrimaryKeyNames<T extends MsSqlTable> =
  | {
      [P in keyof T['_']['columns']]: T['_']['columns'][P]['_'] extends {
        isPrimaryKey: true;
      }
        ? P
        : never;
    }[keyof T['_']['columns']]
  | Extract<
      ExtraColumnKey<TablePrimaryKeyColumns<T> extends readonly (infer C)[] ? C : never>,
      keyof T['_']['columns']
    >;

type PrimaryKeyObject<T extends MsSqlTable> = {
  [P in PrimaryKeyNames<T>]: T['_']['columns'][P]['_']['data'];
};

type IsUnion<T, U = T> = T extends U ? ([U] extends [T] ? false : true) : never;

type PrimaryKeyInput<T extends MsSqlTable> = [PrimaryKeyNames<T>] extends [never]
  ? Partial<{ [P in keyof T['_']['columns']]: T['_']['columns'][P]['_']['data'] }>
  : IsUnion<PrimaryKeyNames<T>> extends true
    ? PrimaryKeyObject<T>
    : PrimaryKeyObject<T> | PrimaryKeyObject<T>[PrimaryKeyNames<T>];

type AddResult<T extends MsSqlTable> = [PrimaryKeyNames<T>] extends [never]
  ? unknown
  : IsUnion<PrimaryKeyNames<T>> extends true
    ? PrimaryKeyObject<T>
    : PrimaryKeyObject<T>[PrimaryKeyNames<T>];

function sourceColumns(source: MsSqlTable | Subquery, names: string[] = []): FieldSet {
  return is(source, Subquery)
    ? (TableColumns(source, ...names) as FieldSet)
    : TableColumns(source, ...(names as MsSqlColumnSelectionName<MsSqlTable>[]));
}

type SourceSelection<T extends MsSqlTable | Subquery> = T extends MsSqlTable
  ? MsSqlSelectedTableColumns<T>
  : T extends Subquery
    ? T['_']['selectedFields']
    : never;
type SourceColumnName<T extends MsSqlTable | Subquery> = T extends MsSqlTable
  ? MsSqlColumnName<T>
  : keyof SourceSelection<T> & string;
type SubqueryFieldsQuery<T extends Subquery> = {
  readonly t: T;
  col(): T['_']['selectedFields'];
  col<N extends keyof T['_']['selectedFields'] & string>(...names: N[]): Pick<T['_']['selectedFields'], N>;
  min<N extends keyof T['_']['selectedFields'] & string>(
    name: N
  ): SQL<SubqueryFieldData<T['_']['selectedFields'][N]> | null>;
  min<TResult>(name: keyof T['_']['selectedFields'] & string): SQL<TResult>;
  max<N extends keyof T['_']['selectedFields'] & string>(
    name: N
  ): SQL<SubqueryFieldData<T['_']['selectedFields'][N]> | null>;
  max<TResult>(name: keyof T['_']['selectedFields'] & string): SQL<TResult>;
};
type SubquerySelection<T extends Subquery> = Record<string, FieldSet[string] | SourceColumnName<T> | SQLWrapper>;
type SubqueryFieldInput<T extends Subquery> = SubquerySelection<T> | false | undefined;
export type SubquerySelectInput<T extends Subquery> =
  | readonly (SubqueryFieldInput<T> | SourceColumnName<T>)[]
  | SubquerySelection<T>
  | ((query: SubqueryFieldsQuery<T>) => SubquerySelection<T> | SelectionGroups<SubqueryFieldInput<T>>);
export type ResolveSubquerySelectInput<T extends Subquery, V> = Extract<
  ResolvedSubqueryInput<T, V>,
  FieldSet | undefined
>;
type ResolvedSubqueryInput<T extends Subquery, V> = V extends undefined
  ? undefined
  : V extends (...args: never[]) => infer R
    ? ResolvedSubqueryInput<T, R>
    : V extends readonly unknown[]
      ? MergeFields<{
          [I in keyof V]: ResolveSubqueryField<T, V[I]>;
        }>
      : ResolveSubqueryField<T, V>;
type ResolveSubqueryField<T extends Subquery, V> = V extends SourceColumnName<T>
  ? Extract<Pick<T['_']['selectedFields'], V>, FieldSet>
  : V extends SubquerySelection<T>
    ? Extract<{ [K in keyof V]: ResolveSubqueryFieldValue<T, V[K]> }, FieldSet>
    : Extract<V, FieldInput>;
type ResolveSubqueryFieldValue<T extends Subquery, V> = V extends SourceColumnName<T>
  ? T['_']['selectedFields'][V]
  : V extends FieldSet[string]
    ? V
    : V extends SQLWrapper<infer D>
      ? V extends { _: { result: unknown } }
        ? SQL.Aliased<SelectBuilderFieldData<V> | ScalarSubqueryNull<V>>
        : SQL.Aliased<D>
      : never;
// 동적 빌더에서는 이미 호출한 절을 타입만으로 판별할 수 없다.
type ScalarSubqueryNull<T> = T extends { _: { selection: infer S; branch: 'from'; dynamic: false } } &
  Record<RowRemovingSelectMethod, unknown>
  ? S[keyof S] extends CountAliased
    ? never
    : null
  : null;
type SubqueryFieldData<F> = F extends MsSqlColumn
  ? F['_']['data'] | (F['_']['notNull'] extends true ? never : null)
  : F extends SQL<infer D> | SQL.Aliased<infer D>
    ? D
    : unknown;
type SubqueryValues<T extends Subquery> = {
  [K in keyof T['_']['selectedFields']]?: SubqueryFieldData<T['_']['selectedFields'][K]> | SQLWrapper;
};
type SubqueryArrayValues<T extends Subquery> = {
  [K in keyof T['_']['selectedFields']]?:
    (NonNullable<SubqueryFieldData<T['_']['selectedFields'][K]>> | SQLWrapper)[] | SQLWrapper;
};
type SubqueryRangeValues<T extends Subquery> = {
  [K in keyof T['_']['selectedFields']]?: [
    NonNullable<SubqueryFieldData<T['_']['selectedFields'][K]>> | SQLWrapper,
    NonNullable<SubqueryFieldData<T['_']['selectedFields'][K]>> | SQLWrapper,
  ];
};
type SubqueryPatternValues<T extends Subquery> = {
  [
    K in keyof T['_']['selectedFields'] as NonNullable<SubqueryFieldData<T['_']['selectedFields'][K]>> extends string
      ? K
      : never
  ]?: string;
};
type SubqueryAtomicMethods<T extends Subquery> = Pick<
  {
    [K in 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte']: (values: SubqueryValues<T>) => SQL | undefined;
  } & { [K in 'inArray' | 'notInArray']: (values: SubqueryArrayValues<T>) => SQL | undefined } & {
    [K in 'between' | 'notBetween']: (values: SubqueryRangeValues<T>) => SQL | undefined;
  } & { [K in 'like' | 'ilike' | 'notIlike' | 'notLike']: (values: SubqueryPatternValues<T>) => SQL | undefined } & {
    isNull(names: SourceColumnName<T> | undefined | readonly (SourceColumnName<T> | undefined)[]): SQL | undefined;
    isNotNull(names: SourceColumnName<T> | undefined | readonly (SourceColumnName<T> | undefined)[]): SQL | undefined;
  },
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'inArray'
  | 'notInArray'
  | 'between'
  | 'notBetween'
  | 'like'
  | 'ilike' | 'notIlike' | 'notLike'
  | 'isNull'
  | 'isNotNull'
>;
type SubqueryAtomicConditions<T extends Subquery> = {
  [K in keyof SubqueryAtomicMethods<T>]?: Parameters<SubqueryAtomicMethods<T>[K]>[0];
} & {
  [K in keyof SubqueryAtomicMethods<T> as `or${Capitalize<K>}`]?: Parameters<SubqueryAtomicMethods<T>[K]>[0];
};
type SubqueryAndConditions<T extends Subquery> = SubqueryAtomicConditions<T> & {
  or?: SubqueryOrConditions<T>;
};
type SubqueryOrConditions<T extends Subquery> = SubqueryAtomicConditions<T> & {
  and?: SubqueryAndConditions<T>;
};
type BaseSubqueryConditionQuery<T extends Subquery> = {
  readonly t: T;
} & { [K in 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte']: (values: SubqueryValues<T>) => SQL | undefined } & {
  [K in 'inArray' | 'notInArray']: (values: SubqueryArrayValues<T>) => SQL | undefined;
} & { [K in 'between' | 'notBetween']: (values: SubqueryRangeValues<T>) => SQL | undefined } & {
  [K in 'like' | 'ilike' | 'notIlike' | 'notLike']: (values: SubqueryPatternValues<T>) => SQL | undefined;
} & {
  isNull(names: SourceColumnName<T> | undefined | readonly (SourceColumnName<T> | undefined)[]): SQL | undefined;
  isNotNull(names: SourceColumnName<T> | undefined | readonly (SourceColumnName<T> | undefined)[]): SQL | undefined;
  and(values: SubqueryAndConditions<T>): SQL | undefined;
  and(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
  or(values: SubqueryOrConditions<T>): SQL | undefined;
  or(...conditions: (SQLWrapper | false | undefined)[]): SQL | undefined;
};
type SubqueryConditionQuery<T extends Subquery> = BaseSubqueryConditionQuery<T> & {
  [
    K in keyof Omit<BaseSubqueryConditionQuery<T>, 't' | 'and' | 'or'> as `or${Capitalize<K>}`
  ]: BaseSubqueryConditionQuery<T>[K];
};
