import { is, SQL, sql, StringChunk } from 'drizzle-orm';
import { MsSqlSelectBase, MsSqlTable, type MsSqlDialect, type MsSqlSelectConfig } from 'drizzle-orm/mssql-core';

const hintedTables = new WeakMap<MsSqlTable, MsSqlTable>();
const configuredBuilders = new WeakSet<object>();

export function noLock<TTable extends MsSqlTable>(table: TTable, enabled = true): TTable {
  if (!is(table, MsSqlTable)) throw new TypeError('noLock: expected a SQL Server table.');
  if (!enabled) return (hintedTables.get(table) ?? table) as TTable;
  if (hintedTables.has(table)) return table;
  const reference = new Proxy(table, {});
  hintedTables.set(reference, table);
  return reference;
}

export function requireNoLockTable(table: unknown): asserts table is MsSqlTable {
  if (!is(table, MsSqlTable)) throw new TypeError('NoLock: expected a SQL Server table.');
}

export function hasNoLock(table: unknown): boolean {
  return is(table, MsSqlTable) && hintedTables.has(table);
}

export function configureSelectNoLock(query: object, from: boolean): void {
  if (configuredBuilders.has(query) || !is(query, MsSqlSelectBase)) return;
  configuredBuilders.add(query);
  const builder = query as unknown as { dialect: MsSqlDialect };
  const dialect = builder.dialect;
  // 읽기 빌더의 dialect만 확장해 toSQL(), as(), prepare()에서 같은 SQL을 사용한다.
  builder.dialect = Object.create(dialect, {
    buildSelectQuery: {
      value(config: MsSqlSelectConfig) {
        const fromHint = from || hasNoLock(config.table);
        const joins = config.joins?.map(({ table }) => hasNoLock(table));
        if (!fromHint && !joins?.some(Boolean)) return dialect.buildSelectQuery(config);

        if (!config.setOperators.length) return addHints(dialect.buildSelectQuery(config), fromHint, joins);
        // UNION 등의 왼쪽 SELECT에 먼저 적용하고 오른쪽은 각 빌더에서 렌더링한다.
        const renderer = Object.create(dialect, {
          buildSetOperations: {
            value: ((left, fields, cast, operators) =>
              dialect.buildSetOperations(addHints(left, fromHint, joins), fields, cast, operators)) satisfies
              MsSqlDialect['buildSetOperations'],
          },
        }) as MsSqlDialect;
        return dialect.buildSelectQuery.call(renderer, config);
      },
    },
  }) as MsSqlDialect;
}

function isChunkText(chunk: unknown, text: string): boolean {
  return is(chunk, StringChunk) && chunk.value === text;
}

function addHints(statement: SQL, from: boolean, joins: readonly boolean[] = []): SQL {
  // Drizzle MSSQL rc.5는 FROM 키워드, 테이블, JOIN 묶음을 개별 SQL chunk로 렌더링한다.
  const chunks = statement.queryChunks;
  const fromIndex = chunks.findIndex((chunk) => isChunkText(chunk, ' from '));
  const joinBlock = chunks[fromIndex + 2];
  if (fromIndex < 0 || !is(joinBlock, SQL)) throw new Error('NoLock: unsupported SELECT layout.');

  const joinStatements = joinBlock.queryChunks.filter((chunk): chunk is SQL => is(chunk, SQL));
  if (joinStatements.length !== joins.length) throw new Error('NoLock: unsupported JOIN layout.');
  for (const [index, join] of joinStatements.entries()) {
    if (!joins[index]) continue;
    const on = join.queryChunks.findIndex(
      (chunk) => is(chunk, SQL) && isChunkText(chunk.queryChunks[0], ' on ')
    );
    join.queryChunks.splice(on < 0 ? join.queryChunks.length : on, 0, sql` with (nolock)`);
  }
  if (from) chunks.splice(fromIndex + 2, 0, sql` with (nolock)`);
  return statement;
}
