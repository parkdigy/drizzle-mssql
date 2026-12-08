import { sqlNumber, sqlString, sqlBoolean } from './mappedSql';
import { coalesce, coalesceNumber, coalesceString, coalesceBoolean } from './coalesce';
import { drizzle, getMsSqlConnectionParams } from 'drizzle-orm/node-mssql';
import mssql, { type config as MsSqlConfig } from 'mssql';
import { count, defineRelations, getTableColumns, is, isTable, SQL, sql, type Subquery } from 'drizzle-orm';
import { alias, type MsSqlTable } from 'drizzle-orm/mssql-core';
import { sum, sumDistinct, avg, avgDistinct, sumNumber, sumBoolean, sumString, sumDistinctNumber, sumDistinctBoolean, sumDistinctString, avgNumber, avgBoolean, avgString, avgDistinctNumber, avgDistinctBoolean, avgDistinctString, min, max } from './aggregate';
import { AsyncLocalStorage } from 'node:async_hooks';
import * as native from 'drizzle-orm';
import { createAlias, type MsSqlAliases } from './alias';
import { createConditions, type MsSqlSchemaConditions } from './conditions';
import { noLock, requireNoLockTable, subqueryNoLock } from './noLock';
import { TableColumns } from './columns';
import type { MsSqlColumnName } from './@types';
import {
  MsSqlQuery,
  type SelectCountFrom,
  type SelectFrom,
  type SelectInput,
  type ResolveSelectInput,
  type SubquerySelectInput,
  type ResolveSubquerySelectInput,
} from './MsSqlQuery';

export type DrizzleMsSqlOptions<TSchema extends Record<string, MsSqlTable>> = {
  schema: TSchema;
  getTimestamp?: () => unknown;
} & (
  | ({ url: string } & Omit<MsSqlConfig, 'server' | 'port' | 'user' | 'password' | 'database'>)
  | (MsSqlConfig & { url?: never })
);

export interface MsSqlTransactionHandle {
  /** 롤백 완료를 await한 뒤 후속 쿼리를 실행한다. */
  rollback(): Promise<void>;
}

type MsSqlConnection<TSchema extends Record<string, MsSqlTable>> = ReturnType<typeof createConnection<TSchema>>;

type PageableSelect<TResult extends unknown[]> = {
  offset(offset: number): { fetch(limit: number): PromiseLike<TResult>; as(alias: string): Subquery };
  as(alias: string): Subquery;
};

type MutablePageableSelect<TResult extends unknown[]> = PromiseLike<TResult> & {
  offset(offset: number): unknown;
  fetch(limit: number): unknown;
  as(alias: string): Subquery;
};

type SelectTable<TSchema, TSource> = TSource extends MsSqlTable
  ? TSource
  : TSource extends keyof TSchema
    ? Extract<TSchema[TSource], MsSqlTable>
    : never;

type CountSource<TSchema, TSource> = TSource extends Subquery ? TSource : SelectTable<TSchema, TSource>;

interface MsSqlDatabaseHelpers<TSchema extends Record<string, MsSqlTable>> extends MsSqlNativeHelpers {
  s: TSchema;
  a: MsSqlAliases<TSchema>;
  col: typeof TableColumns;
  noLock: typeof noLock;
  alias: typeof alias;
  coalesce: typeof coalesce;
  coalesceNumber: typeof coalesceNumber;
  coalesceString: typeof coalesceString;
  coalesceBoolean: typeof coalesceBoolean;

  sql: typeof sql;
  sqlNumber: typeof sqlNumber;
  sqlString: typeof sqlString;
  sqlBoolean: typeof sqlBoolean;
  current: MsSqlConnection<TSchema>['current'];
  trans: MsSqlConnection<TSchema>['trans'];
  paginate: MsSqlConnection<TSchema>['paginate'];
  close: MsSqlConnection<TSchema>['close'];
  select<
    TSource extends (keyof TSchema & string) | MsSqlTable,
    const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>],
  >(
    table: TSource,
    ...args: TArgs
  ): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
  selectNoLock<
    TSource extends (keyof TSchema & string) | MsSqlTable,
    const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>],
  >(
    table: TSource,
    ...args: TArgs
  ): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
  select<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(
    source: TSource,
    ...args: TArgs
  ): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;
  selectCount<TSource extends (keyof TSchema & string) | MsSqlTable | Subquery, const TArgs extends [name?: string]>(
    table: TSource,
    ...args: TArgs
  ): SelectCountFrom<CountSource<TSchema, TSource>, TArgs[0]>;
  selectCountNoLock<TSource extends (keyof TSchema & string) | MsSqlTable | Subquery, const TArgs extends [name?: string]>(
    table: TSource,
    ...args: TArgs
  ): SelectCountFrom<CountSource<TSchema, TSource>, TArgs[0]>;
  selectDistinct<
    TSource extends (keyof TSchema & string) | MsSqlTable,
    const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>],
  >(
    table: TSource,
    ...args: TArgs
  ): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
  selectDistinctNoLock<
    TSource extends (keyof TSchema & string) | MsSqlTable,
    const TArgs extends readonly [fields?: SelectInput<SelectTable<TSchema, TSource>>],
  >(
    table: TSource,
    ...args: TArgs
  ): SelectFrom<SelectTable<TSchema, TSource>, ResolveSelectInput<SelectTable<TSchema, TSource>, TArgs[0]>>;
  selectDistinct<TSource extends Subquery, const TArgs extends readonly [fields?: SubquerySelectInput<TSource>]>(
    source: TSource,
    ...args: TArgs
  ): SelectFrom<TSource, ResolveSubquerySelectInput<TSource, TArgs[0]>>;
  query<TTable extends MsSqlTable>(table: TTable): MsSqlQuery<TTable>;
}

type OrderByColumn = Parameters<typeof native.asc>[0];
type AliasOrderByHelper = {
  <TTable extends MsSqlTable>(table: TTable, name: MsSqlColumnName<TTable>): SQL;
  <TTable extends MsSqlTable>(
    table: TTable,
    first: MsSqlColumnName<TTable>,
    second: MsSqlColumnName<TTable>,
    ...rest: MsSqlColumnName<TTable>[]
  ): SQL[];
};
type MultiColumnOrderHelper = {
  (column: OrderByColumn): SQL;
  (first: OrderByColumn, second: OrderByColumn, ...rest: OrderByColumn[]): SQL[];
} & AliasOrderByHelper;

const createOrderByHelper = (direction: (column: OrderByColumn) => SQL): MultiColumnOrderHelper => {
  const implementation = (...args: [OrderByColumn | MsSqlTable, ...(OrderByColumn | string)[]]) => {
    let columns: OrderByColumn[];
    if (isTable(args[0])) {
      const [table, ...names] = args;
      const tableColumns = getTableColumns(table);
      columns = (names as string[]).map((name) => {
        const column = tableColumns[name];
        if (!column) throw new Error(`orderBy: unknown column "${name}".`);
        return column;
      });
    } else {
      columns = args as OrderByColumn[];
    }
    const orders = columns.map(direction);
    return orders.length === 1 ? orders[0] : orders;
  };
  return implementation as MultiColumnOrderHelper;
};

type MsSqlNativeHelpers = Omit<
  Pick<
    typeof native,
    | 'count'
    | 'countDistinct'
    | 'not'
    | 'exists'
    | 'notExists'
    | 'arrayContains'
    | 'arrayContained'
    | 'arrayOverlaps'
  >,
  'asc' | 'desc'
> & {
  min: typeof min;
  max: typeof max;
  avg: typeof avg;
  avgDistinct: typeof avgDistinct;
  sumDistinctNumber: typeof sumDistinctNumber;
  sumDistinctBoolean: typeof sumDistinctBoolean;
  sumDistinctString: typeof sumDistinctString;
  avgNumber: typeof avgNumber;
  avgBoolean: typeof avgBoolean;
  avgString: typeof avgString;
  avgDistinctNumber: typeof avgDistinctNumber;
  avgDistinctBoolean: typeof avgDistinctBoolean;
  avgDistinctString: typeof avgDistinctString;
  sumNumber: typeof sumNumber;
  sumBoolean: typeof sumBoolean;
  sumString: typeof sumString;
  sum: typeof sum;
  sumDistinct: typeof sumDistinct;
  asc: MultiColumnOrderHelper;
  desc: MultiColumnOrderHelper;
};

const asc = createOrderByHelper(native.asc);
const desc = createOrderByHelper(native.desc);

export type DrizzleMsSql<TSchema extends Record<string, MsSqlTable>> = MsSqlDatabaseHelpers<TSchema> &
  MsSqlSchemaConditions<TSchema>;

function createConnection<TSchema extends Record<string, MsSqlTable>>(options: DrizzleMsSqlOptions<TSchema>) {
  const { url, schema, getTimestamp, ...connectionOptions } = options;
  if (url && Object.keys(connectionOptions).some((key) => key !== 'options')) {
    throw new TypeError('url cannot be combined with direct connection settings.');
  }
  const connectionConfig: string | MsSqlConfig = url
    ? getMsSqlConnectionParams(url)
    : (connectionOptions as MsSqlConfig);
  const drizzleConnection =
    url && connectionOptions.options
      ? {
          ...(typeof connectionConfig === 'string'
            ? mssql.ConnectionPool.parseConnectionString(connectionConfig)
            : connectionConfig),
          options: connectionOptions.options,
        }
      : connectionConfig;
  // 현재 Drizzle 구현은 config 객체를 지원하지만 공개 타입은 connection을 string으로만 선언한다.
  const raw = drizzle({ connection: drizzleConnection as string, relations: defineRelations(schema) });
  const transactionDatabase = (client: mssql.Transaction) => drizzle({ client, relations: defineRelations(schema) });
  type TransactionContext = { database: ReturnType<typeof transactionDatabase>; active: boolean };
  const context = new AsyncLocalStorage<TransactionContext>();
  const timestampFactory = getTimestamp ?? (() => new Date());
  const current = Object.assign(() => {
    const tx = context.getStore();
    if (tx && !tx.active) throw new Error('Transaction has already ended.');
    return tx?.database ?? raw;
  }, { getTimestamp: timestampFactory });
  const trans = async <T>(callback: (trx: MsSqlTransactionHandle) => Promise<T>): Promise<T> => {
    const pool = await raw.$client.$instance();
    const transaction = pool.transaction();
    await transaction.begin();
    const frame = { database: transactionDatabase(transaction), active: true };
    let rollbackPromise: Promise<void> | undefined;
    const onRollback = () => { frame.active = false; };
    transaction.on('rollback', onRollback);
    const handle: MsSqlTransactionHandle = {
      rollback: () => {
        if (rollbackPromise) return rollbackPromise;
        if (!frame.active) return Promise.resolve();
        frame.active = false;
        rollbackPromise = transaction.rollback().then(() => undefined);
        return rollbackPromise;
      },
    };
    try {
      const result = await context.run(frame, () => callback(handle));
      if (rollbackPromise) await rollbackPromise;
      if (frame.active) {
        await transaction.commit();
        frame.active = false;
      }
      return result;
    } catch (error) {
      await handle.rollback().catch(() => {});
      throw error;
    } finally {
      transaction.removeListener('rollback', onRollback);
    }
  };
  const paginate = async <TResult extends unknown[]>(
    builder: PageableSelect<TResult> | MutablePageableSelect<TResult>,
    page: number,
    limit: number
  ) => {
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
      throw new RangeError('page and limit must be positive integers');
    }
    const offset = (page - 1) * limit;
    // Drizzle의 SQL Server 빌더는 offset/fetch가 호출된 빌더의 설정을 직접 변경한다.
    // 집계와 데이터 조회 모두 SQL Server 2012의 ORDER BY ... OFFSET 문법을 따라야 한다.
    const config = (
      builder as unknown as {
        config: {
          orderBy?: unknown[];
          fetch?: unknown;
          setOperators: { orderBy?: unknown[]; fetch?: unknown }[];
        };
        orderBy(value: SQL): unknown;
      }
    ).config;
    const tail = config.setOperators[config.setOperators.length - 1] ?? config;
    if (!tail.orderBy?.length) {
      (builder as unknown as { orderBy(value: SQL): unknown }).orderBy(sql`(select 0)`);
    }
    // 같은 빌더로 재호출할 때 이전 페이지의 FETCH가 전체 건수에 섞이지 않도록 한다.
    tail.fetch = undefined;
    const query = builder as PageableSelect<TResult>;
    const [countRow] = await current().select({ total: count() }).from(query.offset(0).as('a'));
    const total = countRow?.total ?? 0;
    const data = await query.offset(offset).fetch(limit);
    return {
      data,
      paging: {
        current_page: page,
        per_page: limit,
        last_page: Math.ceil(total / limit),
        total,
        from: offset,
        to: offset + data.length,
      },
    };
  };
  return { current, trans, paginate, close: async () => (await raw.$client.$instance()).close() };
}

export function drizzleMsSql<TSchema extends Record<string, MsSqlTable>>(
  options: DrizzleMsSqlOptions<TSchema>
): DrizzleMsSql<TSchema> {
  const connection = createConnection(options);
  function resolveSelectSource<TSource extends MsSqlTable | Subquery>(
    tableOrName: string | TSource,
    operation: 'select' | 'selectDistinct' | 'selectCount' | 'selectNoLock' | 'selectDistinctNoLock' | 'selectCountNoLock'
  ) {
    const table = typeof tableOrName === 'string' ? options.schema[tableOrName] : tableOrName;
    if (!table) throw new Error(`${operation}: unknown table "${tableOrName}".`);
    return table;
  }
  function selectSource(
    tableOrName: string | MsSqlTable | Subquery,
    fields: unknown,
    operation: 'select' | 'selectDistinct' | 'selectNoLock' | 'selectDistinctNoLock'
  ): unknown {
    let table = resolveSelectSource(tableOrName, operation);
    if (operation === 'selectNoLock' || operation === 'selectDistinctNoLock') {
      requireNoLockTable(table);
      table = noLock(table);
    }
    const distinct = operation === 'selectDistinct' || operation === 'selectDistinctNoLock';
    const query = new MsSqlQuery(table as MsSqlTable, connection.current);
    if (is(table, native.Subquery)) {
      return distinct ? query.selectDistinct(table, fields as SubquerySelectInput<Subquery>) : query.select(table, fields as SubquerySelectInput<Subquery>);
    }
    return distinct ? query.selectDistinct(fields as SelectInput<MsSqlTable>) : query.select(fields as SelectInput<MsSqlTable>);
  }
  function select(table: string | MsSqlTable | Subquery, fields?: unknown): unknown { return selectSource(table, fields, 'select'); }
  function selectDistinct(table: string | MsSqlTable | Subquery, fields?: unknown): unknown { return selectSource(table, fields, 'selectDistinct'); }
  function selectNoLock(table: string | MsSqlTable, fields?: unknown): unknown {
    return selectSource(table, fields, 'selectNoLock');
  }
  function selectDistinctNoLock(table: string | MsSqlTable, fields?: unknown): unknown {
    return selectSource(table, fields, 'selectDistinctNoLock');
  }
  function selectCount(tableOrName: string | MsSqlTable | Subquery, name?: string, hinted = false) {
    const table = resolveSelectSource(tableOrName, hinted ? 'selectCountNoLock' : 'selectCount');
    if (is(table, native.Subquery)) {
      return select(hinted ? subqueryNoLock(table) : table, { [name ?? 'cnt']: count() });
    }
    const query = new MsSqlQuery(table, connection.current);
    return hinted ? query.selectCountNoLock(name) : query.selectCount(name);
  }
  return {
    select: select as MsSqlDatabaseHelpers<TSchema>['select'],
    selectDistinct: selectDistinct as MsSqlDatabaseHelpers<TSchema>['selectDistinct'],
    selectCount: ((table: string | MsSqlTable | Subquery, name?: string) => selectCount(table, name)) as
      MsSqlDatabaseHelpers<TSchema>['selectCount'],
    selectNoLock: selectNoLock as MsSqlDatabaseHelpers<TSchema>['selectNoLock'],
    selectDistinctNoLock: selectDistinctNoLock as MsSqlDatabaseHelpers<TSchema>['selectDistinctNoLock'],
    selectCountNoLock: ((table: string | MsSqlTable | Subquery, name?: string) => selectCount(table, name, true)) as
      MsSqlDatabaseHelpers<TSchema>['selectCountNoLock'],
    noLock,
    asc,
    desc,
    count: native.count,
    countDistinct: native.countDistinct,
    avg,
    avgDistinct,
    sum,
    sumDistinct,
    sumDistinctNumber,
    sumDistinctBoolean,
    sumDistinctString,
    avgNumber,
    avgBoolean,
    avgString,
    avgDistinctNumber,
    avgDistinctBoolean,
    avgDistinctString,
    sumNumber,
    sumBoolean,
    sumString,
    max,
    min,
    not: native.not,
    exists: native.exists,
    notExists: native.notExists,
    arrayContains: native.arrayContains,
    arrayContained: native.arrayContained,
    arrayOverlaps: native.arrayOverlaps,
    s: options.schema,
    a: createAlias(options.schema),
    ...createConditions(options.schema),
    col: TableColumns,
    alias,
    sql,
    coalesce,
    coalesceNumber,
    coalesceString,
    coalesceBoolean,
    sqlNumber,
    sqlString,
    sqlBoolean,
    ...connection,
    query: <TTable extends MsSqlTable>(table: TTable): MsSqlQuery<TTable> => new MsSqlQuery(table, connection.current),
  };
}
