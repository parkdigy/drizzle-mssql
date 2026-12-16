'use strict';Object.defineProperty(exports,'__esModule',{value:true});var native=require('drizzle-orm'),nodeMssql=require('drizzle-orm/node-mssql'),mssql=require('mssql'),mssqlCore=require('drizzle-orm/mssql-core'),node_async_hooks=require('node:async_hooks'),alias=require('drizzle-orm/mssql-core/alias'),common=require('drizzle-orm/mssql-core/columns/common');function _interopNamespaceDefault(e){var n=Object.create(null);if(e){Object.keys(e).forEach(function(k){if(k!=='default'){var d=Object.getOwnPropertyDescriptor(e,k);Object.defineProperty(n,k,d.get?d:{enumerable:true,get:function(){return e[k]}});}})}n.default=e;return Object.freeze(n)}var native__namespace=/*#__PURE__*/_interopNamespaceDefault(native);/******************************************************************************
Copyright (c) Microsoft Corporation.

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY
AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM
LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR
OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR
PERFORMANCE OF THIS SOFTWARE.
***************************************************************************** */
/* global Reflect, Promise, SuppressedError, Symbol, Iterator */


function __rest(s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
}

typeof SuppressedError === "function" ? SuppressedError : function (error, suppressed, message) {
    var e = new Error(message);
    return e.name = "SuppressedError", e.error = error, e.suppressed = suppressed, e;
};function createMappedSql(decoder) {
    return (first, ...values) => {
        const expression = Array.isArray(first)
            ? native.sql(first, ...values)
            : native.is(first, native.SQL)
                ? first
                : native.sql `${first}`;
        return expression.mapWith(decoder);
    };
}
const sqlNumber = createMappedSql(Number);
const sqlString = createMappedSql(String);
const sqlBoolean = createMappedSql((value) => {
    return Boolean(value);
});function coalesce(first, second, decoder) {
    const expression = native.sql `coalesce(${first}, ${second})`;
    return decoder === undefined ? expression : expression.mapWith(decoder);
}
function coalesceNumber(first, second) {
    return coalesce(first, second, Number);
}
function coalesceString(first, second) {
    return coalesce(first, second, String);
}
function coalesceBoolean(first, second) {
    return coalesce(first, second, Boolean);
}function sum(expression, decoder) {
    return native.sum(expression).mapWith(decoder);
}
function sumDistinct(expression, decoder) {
    return native.sumDistinct(expression).mapWith(decoder);
}
function avg(expression, decoder) {
    return native.avg(expression).mapWith(decoder);
}
function avgDistinct(expression, decoder) {
    return native.avgDistinct(expression).mapWith(decoder);
}
function sumNumber(expression) {
    return sum(expression, Number);
}
function sumBoolean(expression) {
    return sum(expression, Boolean);
}
function sumString(expression) {
    return sum(expression, String);
}
function sumDistinctNumber(expression) {
    return sumDistinct(expression, Number);
}
function sumDistinctBoolean(expression) {
    return sumDistinct(expression, Boolean);
}
function sumDistinctString(expression) {
    return sumDistinct(expression, String);
}
function avgNumber(expression) {
    return avg(expression, Number);
}
function avgBoolean(expression) {
    return avg(expression, Boolean);
}
function avgString(expression) {
    return avg(expression, String);
}
function avgDistinctNumber(expression) {
    return avgDistinct(expression, Number);
}
function avgDistinctBoolean(expression) {
    return avgDistinct(expression, Boolean);
}
function avgDistinctString(expression) {
    return avgDistinct(expression, String);
}
function min(expression) {
    return native.min(expression);
}
function max(expression) {
    return native.max(expression);
}function createAlias(schema) {
    /********************************************************************************************************************
     * getDefaultAlias
     * ******************************************************************************************************************/
    const getDefaultAlias = (tableName) => { var _a; return `${tableName[0]}${((_a = tableName.slice(1).match(/[A-Z]/g)) !== null && _a !== void 0 ? _a : []).join('')}`.toLowerCase(); };
    /********************************************************************************************************************
     * createAlias
     * ******************************************************************************************************************/
    const createAlias = (tableName) => (alias$1 = getDefaultAlias(tableName)) => alias.alias(schema[tableName], alias$1);
    /********************************************************************************************************************
     * alias
     * ******************************************************************************************************************/
    const alias$1 = (aliases) => {
        const tables = new Map();
        for (const [tableName, input] of Object.entries(aliases)) {
            if (!Object.hasOwn(schema, tableName))
                throw new Error(`a: unknown table "${tableName}".`);
            const names = Array.isArray(input) ? input : [input];
            for (const name of names) {
                if (typeof name !== 'string')
                    throw new Error(`a: expected a string alias for table "${tableName}".`);
                if (tables.has(name))
                    throw new Error(`a: duplicate alias "${name}".`);
                tables.set(name, createAlias(tableName)(name));
            }
        }
        return Object.fromEntries(tables);
    };
    for (const tableName of Object.keys(schema)) {
        Object.defineProperty(alias$1, tableName, {
            value: createAlias(tableName),
            enumerable: true,
            configurable: true,
            writable: true,
        });
    }
    return alias$1;
}function createConditions(schema) {
    const resolveTable = (table) => {
        if (typeof table !== 'string')
            return table;
        const resolved = schema[table];
        if (!Object.hasOwn(schema, table) || resolved === undefined) {
            throw new Error(`Condition: unknown table "${table}".`);
        }
        return resolved;
    };
    const getColumn = (table, name) => {
        const columns = native__namespace.getTableColumns(table);
        const column = columns[name];
        if (!Object.hasOwn(columns, name) || column === undefined) {
            throw new Error(`Condition: unknown column "${name}".`);
        }
        return column;
    };
    const recordEntries = (values) => {
        if (typeof values !== 'object' || values === null || Array.isArray(values)) {
            throw new Error('Condition: expected a column/value object.');
        }
        return Object.entries(values);
    };
    const isSQLWrapper = (value) => typeof value === 'object' && value !== null && 'getSQL' in value && typeof value.getSQL === 'function';
    const insensitivePattern = (column, value, negate = false) => native__namespace.sql `${column} collate Latin1_General_CI_AS ${native__namespace.sql.raw(negate ? 'not like' : 'like')} ${value}`;
    const compareValue = (column, value, operator) => {
        if (value === null) {
            if (operator === 'eq')
                return native__namespace.isNull(column);
            if (operator === 'ne')
                return native__namespace.isNotNull(column);
            throw new Error(`${operator}: column "${column.name}" must not be null.`);
        }
        switch (operator) {
            case 'eq':
                return native__namespace.eq(column, value);
            case 'ne':
                return native__namespace.ne(column, value);
            case 'gt':
                return native__namespace.gt(column, value);
            case 'gte':
                return native__namespace.gte(column, value);
            case 'lt':
                return native__namespace.lt(column, value);
            case 'lte':
                return native__namespace.lte(column, value);
            case 'inArray':
            case 'notInArray':
                if (!Array.isArray(value) && !isSQLWrapper(value)) {
                    throw new Error(`${operator}: expected an array or a SQL query.`);
                }
                return operator === 'inArray' ? native__namespace.inArray(column, value) : native__namespace.notInArray(column, value);
            case 'between':
            case 'notBetween':
                if (!Array.isArray(value) || value.length !== 2 || value.some((item) => item == null)) {
                    throw new Error(`${operator}: expected two non-null bounds.`);
                }
                return operator === 'between'
                    ? native__namespace.between(column, value[0], value[1])
                    : native__namespace.notBetween(column, value[0], value[1]);
            case 'ilike':
            case 'notIlike':
                if (typeof value !== 'string')
                    throw new Error(`${operator}: expected a string pattern.`);
                return insensitivePattern(column, value, operator === 'notIlike');
            default:
                if (typeof value !== 'string')
                    throw new Error(`${operator}: expected a string pattern.`);
                return native__namespace[operator](column, value);
        }
    };
    const valueConditions = (table, values, operator) => {
        const conditions = [];
        for (const [name, value] of recordEntries(values)) {
            const column = getColumn(table, name);
            if (value !== undefined)
                conditions.push(compareValue(column, value, operator));
        }
        return conditions;
    };
    function extendOperator(original, objectOperator) {
        return (...args) => {
            if (typeof args[0] === 'string' || native__namespace.is(args[0], mssqlCore.MsSqlTable)) {
                const table = typeof args[0] === 'string' ? resolveTable(args[0]) : args[0];
                return objectOperator(table, args[1]);
            }
            return Reflect.apply(original, undefined, args);
        };
    }
    const objectOperator = (operator, join = 'and') => (table, values) => native__namespace[join](...valueConditions(resolveTable(table), values, operator));
    const binaryOperator = (operator, join = 'and') => extendOperator(((left, right) => right === undefined ? undefined : native__namespace[operator](left, right)), objectOperator(operator, join));
    const optionalOperator = (original) => ((...args) => args.slice(1).some((value) => value === undefined)
        ? undefined
        : Reflect.apply(original, undefined, args));
    const arrayOperator = (operator, join = 'and') => extendOperator(optionalOperator(native__namespace[operator]), objectOperator(operator, join));
    const patternOperator = (operator, join = 'and') => {
        const direct = operator === 'ilike' || operator === 'notIlike'
            ? (column, value) => insensitivePattern(column, value, operator === 'notIlike')
            : native__namespace[operator];
        return extendOperator(optionalOperator(direct), objectOperator(operator, join));
    };
    const rangeOperator = (operator, join = 'and') => {
        const direct = optionalOperator(native__namespace[operator]);
        const withTuple = ((left, lower, ...upper) => {
            if (upper.length === 0 && Array.isArray(lower)) {
                if (lower.length !== 2)
                    throw new Error(`${operator}: expected two bounds.`);
                return direct(left, lower[0], lower[1]);
            }
            return direct(left, lower, upper[0]);
        });
        return extendOperator(withTuple, objectOperator(operator, join));
    };
    const nullOperator = (operator, join = 'and') => ((table, input) => {
        const names = typeof input === 'string' ? [input] : input === undefined ? [] : input;
        if (!Array.isArray(names))
            throw new Error(`${operator}: expected column names.`);
        const conditions = [];
        for (const name of names) {
            if (name === undefined)
                continue;
            if (typeof name !== 'string')
                throw new Error(`${operator}: expected a column name.`);
            conditions.push(native__namespace[operator](getColumn(resolveTable(table), name)));
        }
        return native__namespace[join](...conditions);
    });
    const orNullOperator = (operator) => extendOperator((first, ...rest) => native__namespace.or(native__namespace[operator](first), ...rest.map(native__namespace[operator])), nullOperator(operator, 'or'));
    const groupOperator = (operator) => (input, options) => {
        const table = resolveTable(input);
        const sqlConditions = [];
        for (const [name, values] of recordEntries(options)) {
            if (name === operator) {
                throw new Error(`Condition: cannot nest "${operator}" inside itself.`);
            }
            if (!Object.hasOwn(conditions, name)) {
                throw new Error(`Condition: unknown operator "${name}".`);
            }
            if (values === undefined)
                continue;
            const condition = Reflect.apply(conditions[name], undefined, [table, values]);
            if (condition !== undefined)
                sqlConditions.push(condition);
        }
        return native__namespace[operator](...sqlConditions);
    };
    const logicalOperator = (operator) => extendOperator((...conditions) => native__namespace[operator](...conditions.filter((condition) => condition !== false && condition !== undefined)), groupOperator(operator));
    const conditions = {
        eq: binaryOperator('eq'),
        ne: binaryOperator('ne'),
        orEq: binaryOperator('eq', 'or'),
        orNe: binaryOperator('ne', 'or'),
        gt: binaryOperator('gt'),
        gte: binaryOperator('gte'),
        lt: binaryOperator('lt'),
        lte: binaryOperator('lte'),
        inArray: arrayOperator('inArray'),
        notInArray: arrayOperator('notInArray'),
        between: rangeOperator('between'),
        notBetween: rangeOperator('notBetween'),
        like: patternOperator('like'),
        notLike: patternOperator('notLike'),
        ilike: patternOperator('ilike'),
        notIlike: patternOperator('notIlike'),
        isNull: extendOperator(native__namespace.isNull, nullOperator('isNull')),
        isNotNull: extendOperator(native__namespace.isNotNull, nullOperator('isNotNull')),
        orGt: binaryOperator('gt', 'or'),
        orGte: binaryOperator('gte', 'or'),
        orLt: binaryOperator('lt', 'or'),
        orLte: binaryOperator('lte', 'or'),
        orInArray: arrayOperator('inArray', 'or'),
        orNotInArray: arrayOperator('notInArray', 'or'),
        orBetween: rangeOperator('between', 'or'),
        orNotBetween: rangeOperator('notBetween', 'or'),
        orLike: patternOperator('like', 'or'),
        orNotLike: patternOperator('notLike', 'or'),
        orIlike: patternOperator('ilike', 'or'),
        orNotIlike: patternOperator('notIlike', 'or'),
        orIsNull: orNullOperator('isNull'),
        orIsNotNull: orNullOperator('isNotNull'),
        and: logicalOperator('and'),
        or: logicalOperator('or'),
    };
    return conditions;
}const hintedTables = new WeakMap();
const configuredBuilders = new WeakSet();
const noLockHint = native.sql ` with (nolock)`;
function noLock(table, enabled = true) {
    var _a;
    if (!native.is(table, mssqlCore.MsSqlTable))
        throw new TypeError('noLock: expected a SQL Server table.');
    if (!enabled)
        return ((_a = hintedTables.get(table)) !== null && _a !== void 0 ? _a : table);
    if (hintedTables.has(table))
        return table;
    const reference = new Proxy(table, {});
    hintedTables.set(reference, table);
    return reference;
}
function requireNoLockTable(table) {
    if (!native.is(table, mssqlCore.MsSqlTable))
        throw new TypeError('NoLock: expected a SQL Server table.');
}
function hasNoLock(table) {
    return native.is(table, mssqlCore.MsSqlTable) && hintedTables.has(table);
}
function configureSelectNoLock(query, from) {
    if (configuredBuilders.has(query) || !native.is(query, mssqlCore.MsSqlSelectBase))
        return;
    configuredBuilders.add(query);
    const builder = query;
    const dialect = builder.dialect;
    // 읽기 빌더의 dialect만 확장해 toSQL(), as(), prepare()에서 같은 SQL을 사용한다.
    builder.dialect = Object.create(dialect, {
        buildSelectQuery: {
            value(config) {
                var _a;
                const fromHint = from || hasNoLock(config.table);
                const joins = (_a = config.joins) === null || _a === void 0 ? void 0 : _a.map(({ table }) => hasNoLock(table));
                if (!fromHint && !(joins === null || joins === void 0 ? void 0 : joins.some(Boolean)))
                    return dialect.buildSelectQuery(config);
                if (!config.setOperators.length)
                    return addHints(dialect.buildSelectQuery(config), fromHint, joins);
                // UNION 등의 왼쪽 SELECT에 먼저 적용하고 오른쪽은 각 빌더에서 렌더링한다.
                const renderer = Object.create(dialect, {
                    buildSetOperations: {
                        value: ((left, fields, cast, operators) => dialect.buildSetOperations(addHints(left, fromHint, joins), fields, cast, operators)),
                    },
                });
                return dialect.buildSelectQuery.call(renderer, config);
            },
        },
    });
}
function isChunkText(chunk, text) {
    return native.is(chunk, native.StringChunk) && chunk.value === text;
}
function subqueryNoLock(source) {
    const metadata = source._;
    if (metadata.isWith)
        return source;
    const hinted = addSubqueryFromHint(metadata.sql);
    if (hinted === metadata.sql)
        return source;
    return new Proxy(source, {
        get: (target, key, receiver) => key === '_' ? Object.assign(Object.assign({}, metadata), { sql: hinted }) : Reflect.get(target, key, receiver),
    });
}
function addSubqueryFromHint(statement) {
    const chunks = [...statement.queryChunks];
    const from = findFromChunk(chunks);
    if (from >= 0) {
        const source = chunks[from + 1];
        if (native.is(source, native.Subquery)) {
            const hinted = subqueryNoLock(source);
            if (hinted === source)
                return statement;
            chunks[from + 1] = hinted;
        }
        else {
            if (!native.is(source, mssqlCore.MsSqlTable) && !isRenderedTableAlias(source))
                return statement;
            const hint = chunks[from + 2];
            if (native.is(hint, native.SQL) && isChunkText(hint.queryChunks[0], ' with (nolock)'))
                return statement;
            chunks.splice(from + 2, 0, noLockHint);
        }
    }
    else {
        // .as()는 집합 연산을 (왼쪽 SELECT) 연산자 (오른쪽 SELECT) 형태로 저장한다.
        const [left, operator, right] = chunks;
        if (!native.is(left, native.SQL) || !native.is(right, native.SQL) ||
            !native.is(operator, native.StringChunk) || !/^(union|intersect|except) (all )?$/.test(operator.value))
            return statement;
        const leftOperand = hintSetOperand(left);
        const rightOperand = hintSetOperand(right);
        if (leftOperand === left && rightOperand === right)
            return statement;
        chunks[0] = leftOperand;
        chunks[2] = rightOperand;
    }
    return Object.assign(new native.SQL(chunks), statement, { queryChunks: chunks });
}
function hintSetOperand(operand) {
    const [open, statement, close] = operand.queryChunks;
    if (!isChunkText(open, '(') || !native.is(statement, native.SQL))
        return operand;
    const hinted = addSubqueryFromHint(statement);
    return hinted === statement ? operand : native.sql `${open}${hinted}${close}`;
}
function isRenderedTableAlias(source) {
    if (!native.is(source, native.SQL))
        return false;
    const [name, separator, target] = source.queryChunks;
    if (source.queryChunks.length !== 3 || !native.is(name, native.Name))
        return false;
    return isChunkText(separator, ' ') ? native.is(target, native.Name) : isChunkText(separator, '.') && isRenderedTableAlias(target);
}
function findFromChunk(chunks) {
    return chunks.findIndex((chunk) => isChunkText(chunk, ' from '));
}
function addHints(statement, from, joins = []) {
    // Drizzle MSSQL rc.5는 FROM 키워드, 테이블, JOIN 묶음을 개별 SQL chunk로 렌더링한다.
    const chunks = statement.queryChunks;
    const fromIndex = findFromChunk(chunks);
    const joinBlock = chunks[fromIndex + 2];
    if (fromIndex < 0 || !native.is(joinBlock, native.SQL))
        throw new Error('NoLock: unsupported SELECT layout.');
    const joinStatements = joinBlock.queryChunks.filter((chunk) => native.is(chunk, native.SQL));
    if (joinStatements.length !== joins.length)
        throw new Error('NoLock: unsupported JOIN layout.');
    for (const [index, join] of joinStatements.entries()) {
        if (!joins[index])
            continue;
        const on = join.queryChunks.findIndex((chunk) => native.is(chunk, native.SQL) && isChunkText(chunk.queryChunks[0], ' on '));
        join.queryChunks.splice(on < 0 ? join.queryChunks.length : on, 0, noLockHint);
    }
    if (from)
        chunks.splice(fromIndex + 2, 0, noLockHint);
    return statement;
}function TableColumns(first, ...rest) {
    if (isColumnGroup(first)) {
        const result = {};
        for (const group of [first, ...rest]) {
            if (!isColumnGroup(group)) {
                throw new Error('col: expected a table or subquery with column names in a tuple.');
            }
            const [source, ...names] = group;
            Object.assign(result, selectSourceColumns(source, names));
        }
        return result;
    }
    if (native.is(first, native.Subquery) || native.isTable(first))
        return selectSourceColumns(first, rest);
    const columns = (Array.isArray(first) ? first : [first, ...rest]);
    return Object.fromEntries(columns.map((column) => {
        if (typeof column === 'string' || Array.isArray(column))
            throw new Error('col: expected a column object.');
        return [column.name, column];
    }));
}
function isColumnGroup(value) {
    return Array.isArray(value) && (native.isTable(value[0]) || native.is(value[0], native.Subquery));
}
function selectSourceColumns(source, names) {
    var _a, _b;
    const subquery = native.is(source, native.Subquery);
    if (!subquery && names.length === 0) {
        return Object.fromEntries(Object.values(native.getTableColumns(source)).map((column) => [column.name, column]));
    }
    const fields = (subquery ? source._.selectedFields : native.getTableColumns(source));
    if (names.length === 0)
        return fields;
    const selected = {};
    for (const selection of names) {
        if (typeof selection !== 'string')
            throw new Error('col: expected a column name.');
        const match = /^(.+?)\s+as\s+(.+)$/i.exec(selection.trim());
        const name = ((_a = match === null || match === void 0 ? void 0 : match[1]) !== null && _a !== void 0 ? _a : selection).trim();
        const field = fields[name];
        if (!Object.hasOwn(fields, name) || field === undefined)
            throw new Error(`col: unknown column "${name}".`);
        const alias = (_b = match === null || match === void 0 ? void 0 : match[2]) === null || _b === void 0 ? void 0 : _b.trim();
        if (alias)
            selected[alias] = native.sql `${field}`.as(alias);
        else
            selected[subquery ? name : field.name] = field;
    }
    return selected;
}function primaryKey(config) {
    return mssqlCore.primaryKey({ name: config.name, columns: [...config.columns] });
}
const policies = new WeakMap();
for (const [method, policy] of Object.entries({
    insertBlocked: { insert: 'blocked' },
    insertAllowed: { insert: 'allowed' },
    updateBlocked: { update: 'blocked' },
    updateAllowed: { update: 'allowed' },
    updateRequired: { update: 'required' },
    createdAt: { timestamp: 'created' },
    updatedAt: { timestamp: 'updated' },
})) {
    Object.defineProperty(common.MsSqlColumnBuilder.prototype, method, {
        configurable: true,
        value: function () {
            policies.set(this, Object.assign(Object.assign({}, policies.get(this)), policy));
            return this;
        },
    });
}
const tableMutationPolicies = new WeakMap();
const tablePolicies = new WeakMap();
function getColumnPolicies(table) {
    var _a;
    return (_a = tablePolicies.get(table)) !== null && _a !== void 0 ? _a : {};
}
function getTablePolicy(table) {
    var _a;
    return (_a = tableMutationPolicies.get(table)) !== null && _a !== void 0 ? _a : {};
}
function mssqlTable(name, columns, extraConfigOrPolicy, policy) {
    const extraConfig = typeof extraConfigOrPolicy === 'function' ? extraConfigOrPolicy : undefined;
    const mutationPolicy = typeof extraConfigOrPolicy === 'object' ? extraConfigOrPolicy : policy;
    let builders = {};
    const table = typeof columns === 'function'
        ? mssqlCore.mssqlTable(name, (types) => (builders = columns(types)), extraConfig)
        : mssqlCore.mssqlTable(name, (builders = columns), extraConfig);
    tablePolicies.set(table, Object.fromEntries(Object.entries(builders).map(([key, builder]) => { var _a; return [key, (_a = policies.get(builder)) !== null && _a !== void 0 ? _a : {}]; })));
    tableMutationPolicies.set(table, Object.assign({}, mutationPolicy));
    return table;
}/********************************************************************************************************************
 * MsSqlQuery
 * ******************************************************************************************************************/
class MsSqlQuery {
    /********************************************************************************************************************
     * constructor
     * ******************************************************************************************************************/
    constructor(table, current, getTimestamp) {
        this.current = current;
        this.getTimestamp = getTimestamp;
        this.drizzle = Object.assign(Object.assign({}, createConditions({})), { sqlNumber: (value) => native.sql `${value}`.mapWith(Number) });
        this.findNoLock = ((...args) => this.findQuery(true, args));
        this.findByPrimaryKeyNoLock = ((...args) => this.findByPrimaryKeyQuery(true, args));
        this.t = table;
    }
    coalesce(first, fallback, decoder) {
        if (typeof first !== 'string')
            return coalesce(first, fallback, decoder);
        const columns = native.getTableColumns(this.t);
        const column = columns[first];
        if (!Object.hasOwn(columns, first) || column === undefined) {
            throw new Error(`coalesce: unknown column "${first}".`);
        }
        return coalesce(column, fallback, decoder);
    }
    coalesceNumber(first, fallback) {
        return this.coalesce(first, fallback, Number);
    }
    coalesceString(first, fallback) {
        return this.coalesce(first, fallback, String);
    }
    coalesceBoolean(first, fallback) {
        return this.coalesce(first, fallback, Boolean);
    }
    sum(columnOrName, decoder) {
        const expression = typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName;
        return sum(expression, decoder);
    }
    sumDistinct(columnOrName, decoder) {
        const expression = typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName;
        return sumDistinct(expression, decoder);
    }
    sumNumber(columnOrName) {
        return this.sum(columnOrName, Number);
    }
    sumBoolean(columnOrName) {
        return this.sum(columnOrName, Boolean);
    }
    sumString(columnOrName) {
        return this.sum(columnOrName, String);
    }
    sumDistinctNumber(columnOrName) {
        return this.sumDistinct(columnOrName, Number);
    }
    sumDistinctBoolean(columnOrName) {
        return this.sumDistinct(columnOrName, Boolean);
    }
    sumDistinctString(columnOrName) {
        return this.sumDistinct(columnOrName, String);
    }
    avgNumber(columnOrName) {
        return avg(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, Number);
    }
    avgBoolean(columnOrName) {
        return avg(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, Boolean);
    }
    avgString(columnOrName) {
        return avg(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, String);
    }
    avgDistinctNumber(columnOrName) {
        return avgDistinct(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, Number);
    }
    avgDistinctBoolean(columnOrName) {
        return avgDistinct(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, Boolean);
    }
    avgDistinctString(columnOrName) {
        return avgDistinct(typeof columnOrName === 'string' ? this.resolveAggregateColumn(columnOrName, this.t) : columnOrName, String);
    }
    /********************************************************************************************************************
     * alias
     * ******************************************************************************************************************/
    alias(name) {
        return alias.alias(this.t, name);
    }
    /********************************************************************************************************************
     * (PROTECTED) getTx
     * ******************************************************************************************************************/
    getTx() {
        return this.current();
    }
    col(...names) {
        const table = this.t;
        return TableColumns(table, ...names);
    }
    min(columnOrName) {
        return native.min(this.resolveAggregateColumn(columnOrName, this.t));
    }
    max(columnOrName) {
        return native.max(this.resolveAggregateColumn(columnOrName, this.t));
    }
    resolveAggregateColumn(columnOrName, table) {
        if (typeof columnOrName !== 'string')
            return columnOrName;
        const columns = native.is(table, native.Subquery) ? sourceColumns(table) : native.getTableColumns(table);
        if (!Object.hasOwn(columns, columnOrName))
            throw new Error(`aggregate: unknown column "${columnOrName}".`);
        return columns[columnOrName];
    }
    resolveOrderColumn(name, table) {
        if (name === undefined)
            throw new Error('orderBy: column name is required.');
        const columns = native.is(table, native.Subquery) ? sourceColumns(table) : native.getTableColumns(table);
        if (!Object.hasOwn(columns, name))
            throw new Error(`orderBy: unknown column "${name}".`);
        return columns[name];
    }
    resolveConditionColumn(name, table) {
        const columns = native.getTableColumns(table);
        if (!Object.hasOwn(columns, name))
            throw new Error(`Condition: unknown column "${name}".`);
        return columns[name];
    }
    asc(tableOrName, name) {
        const table = typeof tableOrName === 'string' ? this.t : tableOrName;
        const columnName = typeof tableOrName === 'string' ? tableOrName : name;
        return native.asc(this.resolveOrderColumn(columnName, table));
    }
    desc(tableOrName, name) {
        const table = typeof tableOrName === 'string' ? this.t : tableOrName;
        const columnName = typeof tableOrName === 'string' ? tableOrName : name;
        return native.desc(this.resolveOrderColumn(columnName, table));
    }
    resolveFields(fields, table = this.t) {
        if (Array.isArray(fields) && fields.length > 0 && fields.every((field) => typeof field === 'string')) {
            return sourceColumns(table, fields);
        }
        if (typeof fields !== 'function')
            return normalizeFields(fields, table);
        const query = {
            t: table,
            col: (...names) => sourceColumns(table, names),
            min: (columnOrName) => native.min(this.resolveAggregateColumn(columnOrName, table)),
            max: (columnOrName) => native.max(this.resolveAggregateColumn(columnOrName, table)),
        };
        return normalizeFields(fields(query), table);
    }
    select(fieldsOrAlias, fields) {
        return this.buildSelectQuery(fieldsOrAlias, fields, false);
    }
    selectNoLock(fieldsOrAlias, fields) {
        return this.buildSelectQuery(fieldsOrAlias, fields, false, true);
    }
    /********************************************************************************************************************
     * selectCount
     * ******************************************************************************************************************/
    selectCount(...args) {
        const [name = 'cnt'] = args;
        return this.select(() => ({ [name]: native.count() }));
    }
    selectCountNoLock(...args) {
        const [name = 'cnt'] = args;
        return this.selectNoLock(() => ({ [name]: native.count() }));
    }
    selectDistinct(fieldsOrAlias, fields) {
        return this.buildSelectQuery(fieldsOrAlias, fields, true);
    }
    selectDistinctNoLock(fieldsOrAlias, fields) {
        return this.buildSelectQuery(fieldsOrAlias, fields, true, true);
    }
    /********************************************************************************************************************
     * (PRIVATE) buildSelectQuery
     * ******************************************************************************************************************/
    buildSelectQuery(fieldsOrAlias, fields, distinct, fromNoLock = false) {
        const tx = this.getTx();
        const isAlias = native.isTable(fieldsOrAlias) || native.is(fieldsOrAlias, native.Subquery);
        const table = isAlias ? fieldsOrAlias : this.t;
        if (fromNoLock)
            requireNoLockTable(table);
        const selectedFields = this.resolveFields(isAlias ? fields : fieldsOrAlias, table);
        const selectBuilder = distinct
            ? tx.selectDistinct(selectedFields !== null && selectedFields !== void 0 ? selectedFields : sourceColumns(table))
            : tx.select(selectedFields !== null && selectedFields !== void 0 ? selectedFields : sourceColumns(table));
        const enhancedQueries = new WeakSet();
        const enhance = (query) => {
            if (typeof query !== 'object' || query === null)
                return query;
            // JOIN은 같은 빌더를 반환하므로 기존 래퍼를 다시 감싸지 않는다.
            if (enhancedQueries.has(query))
                return query;
            enhancedQueries.add(query);
            if (fromNoLock || hasNoLock(table))
                configureSelectNoLock(query, fromNoLock);
            const builder = query;
            const originalWhere = builder.where.bind(query);
            const orderBy = query.orderBy;
            const originalOrderBy = typeof orderBy === 'function' ? orderBy.bind(query) : undefined;
            const bindCondition = (operator, conditionTable = table) => (input) => {
                const orGroup = operator.startsWith('or') && operator !== 'or';
                const baseOperator = orGroup ? operator.charAt(2).toLowerCase() + operator.slice(3) : operator;
                const join = orGroup || operator === 'or' ? native.or : native.and;
                const conditionOperator = this.drizzle[operator];
                if (native.isTable(conditionTable)) {
                    return Reflect.apply(conditionOperator, undefined, [conditionTable, input]);
                }
                if (baseOperator === 'isNull' || baseOperator === 'isNotNull') {
                    const names = Array.isArray(input) ? input : [input];
                    return join(...names
                        .filter((name) => name !== undefined)
                        .map((name) => {
                        const column = conditionTable[String(name)];
                        if (column === undefined)
                            throw new Error(`Condition: unknown column "${name}".`);
                        return Reflect.apply(this.drizzle[baseOperator], undefined, [
                            column,
                        ]);
                    }));
                }
                if (operator === 'and' || operator === 'or') {
                    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
                        throw new Error(`${operator}: expected a condition object.`);
                    }
                    const conditions = Object.entries(input).map(([nestedOperator, values]) => bindCondition(nestedOperator, conditionTable)(values));
                    return Reflect.apply(join, undefined, conditions);
                }
                if (typeof input !== 'object' || input === null || Array.isArray(input)) {
                    throw new Error(`${operator}: expected a column/value object.`);
                }
                const conditions = Object.entries(input)
                    .filter(([, value]) => value !== undefined)
                    .map(([name, value]) => {
                    const column = conditionTable[name];
                    if (column === undefined)
                        throw new Error(`Condition: unknown column "${name}".`);
                    if (value === null && (baseOperator === 'eq' || baseOperator === 'ne')) {
                        return Reflect.apply(this.drizzle[baseOperator === 'eq' ? 'isNull' : 'isNotNull'], undefined, [column]);
                    }
                    const nativeOperator = this.drizzle[baseOperator];
                    if (baseOperator === 'between' || baseOperator === 'notBetween') {
                        if (!Array.isArray(value) || value.length !== 2) {
                            throw new Error(`${operator}: expected two bounds.`);
                        }
                        return Reflect.apply(nativeOperator, undefined, [column, value[0], value[1]]);
                    }
                    return Reflect.apply(nativeOperator, undefined, [column, value]);
                });
                return join(...conditions);
            };
            const combineCallbackConditions = (operator, conditionTable, inputs) => {
                const conditions = [];
                for (const input of inputs) {
                    if (input === undefined || input === false)
                        continue;
                    if (typeof input === 'object' && input !== null && 'getSQL' in input && typeof input.getSQL === 'function') {
                        conditions.push(input);
                        continue;
                    }
                    if (typeof input === 'object' && input !== null && !Array.isArray(input)) {
                        conditions.push(bindCondition(operator, conditionTable)(input));
                        continue;
                    }
                    throw new Error(`${operator}: expected SQL conditions or a condition object.`);
                }
                const filtered = conditions.filter((condition) => condition !== false);
                return operator === 'and' ? native.and(...filtered) : native.or(...filtered);
            };
            const conditionQuery = (conditionTable, contextTable) => ({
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
                and: (...conditions) => combineCallbackConditions('and', conditionTable, conditions),
                or: (...conditions) => combineCallbackConditions('or', conditionTable, conditions),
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
            });
            const whereQuery = conditionQuery(table, table);
            const orderByColumns = (direction, name, ...names) => {
                const orders = [name, ...names].map((columnName) => direction(this.resolveOrderColumn(columnName, table)));
                return orders.length === 1 ? orders[0] : orders;
            };
            const orderByQuery = {
                t: table,
                asc: (name, ...names) => orderByColumns(native.asc, name, ...names),
                desc: (name, ...names) => orderByColumns(native.desc, name, ...names),
            };
            const enhancements = {
                where: (condition) => originalWhere(typeof condition === 'function'
                    ? () => {
                        const resolved = condition(whereQuery);
                        return resolved === false ? undefined : resolved;
                    }
                    : condition === false
                        ? undefined
                        : condition),
                top: (count) => typeof selectBuilder.top === 'function' ? enhance(selectBuilder.top(count).from(table)) : query,
            };
            if (originalOrderBy) {
                enhancements.orderBy = (...args) => {
                    if (typeof args[0] === 'function') {
                        const result = args[0](orderByQuery);
                        const columns = Array.isArray(result) ? result.flat(Infinity) : [result];
                        return originalOrderBy(...columns.filter((column) => column !== false && column !== undefined));
                    }
                    return originalOrderBy(...args.flat(Infinity).filter((column) => column !== false && column !== undefined));
                };
            }
            for (const setOperator of ['union', 'unionAll', 'intersect', 'except']) {
                const operation = query[setOperator];
                if (typeof operation !== 'function')
                    continue;
                enhancements[setOperator] = (...args) => {
                    const result = Reflect.apply(operation, query, args);
                    return result === query ? query : enhance(result);
                };
            }
            for (const joinMethod of ['innerJoin', 'leftJoin', 'rightJoin', 'fullJoin', 'crossJoin', 'outerApply', 'crossApply']) {
                const join = query[joinMethod];
                if (typeof join !== 'function')
                    continue;
                const invoke = (joinedTable, on) => {
                    const condition = typeof on === 'function' && (native.isTable(joinedTable) || native.is(joinedTable, native.Subquery))
                        ? () => on(conditionQuery(joinedTable, table))
                        : on;
                    const result = Reflect.apply(join, query, joinMethod === 'crossJoin' ? [joinedTable] : [joinedTable, condition]);
                    if (hasNoLock(joinedTable) && typeof result === 'object' && result !== null) {
                        configureSelectNoLock(result, fromNoLock);
                    }
                    return enhance(result);
                };
                enhancements[joinMethod] = invoke;
                enhancements[`${joinMethod}NoLock`] = (joinedTable, on) => {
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
    async find(...args) {
        return this.findQuery(false, args);
    }
    async findQuery(noLock, args) {
        const [aliasOrFieldsOrWhere, fieldsOrWhere, where] = args;
        const hasAlias = native.isTable(aliasOrFieldsOrWhere);
        const fieldsOrCondition = hasAlias ? fieldsOrWhere : aliasOrFieldsOrWhere;
        const hasFields = args.length === (hasAlias ? 3 : 2);
        const isCondition = (value) => native.is(value, native.SQL) || typeof value === 'function';
        const table = hasAlias ? aliasOrFieldsOrWhere : this.t;
        const selectedFields = this.resolveFields(!hasFields && isCondition(fieldsOrCondition) ? undefined : fieldsOrCondition, table);
        const conditionInput = !hasFields && isCondition(fieldsOrCondition)
            ? fieldsOrCondition
            : hasAlias
                ? where
                : isCondition(fieldsOrWhere)
                    ? fieldsOrWhere
                    : undefined;
        const condition = typeof conditionInput === 'function' ? conditionInput(this) : conditionInput;
        if (condition !== undefined && !native.is(condition, native.SQL)) {
            throw new Error('find: the where callback must return SQL or undefined.');
        }
        const builder = (() => {
            if (noLock)
                return this.buildSelectQuery(table, selectedFields, false, true);
            if (hasAlias) {
                const alias = aliasOrFieldsOrWhere;
                if (selectedFields === undefined) {
                    return this.select(alias);
                }
                return this.select(alias, selectedFields);
            }
            return selectedFields === undefined
                ? this.select()
                : this.select(selectedFields);
        })();
        const [result] = await builder.top(1).where(condition);
        return result;
    }
    async findByPrimaryKey(...args) {
        return this.findByPrimaryKeyQuery(false, args);
    }
    async findByPrimaryKeyQuery(noLock, args) {
        const [fieldsOrKey, key] = args;
        const hasFields = args.length === 2;
        const primaryKeyValue = hasFields ? key : fieldsOrKey;
        const condition = this.primaryKeyCondition(primaryKeyValue, 'findByPrimaryKey');
        const find = (noLock ? this.findNoLock : this.find).bind(this);
        if (hasFields) {
            return find(this.resolveFields(fieldsOrKey), condition);
        }
        return find(condition);
    }
    /********************************************************************************************************************
     * primaryKeyCondition
     * ******************************************************************************************************************/
    primaryKeyCondition(primaryKeyValue, method) {
        // 固定された MsSqlTable 型で取得し、ジェネリックによる型の拡大を避ける。
        const table = this.t;
        const config = mssqlCore.getTableConfig(table);
        const columns = native.getTableColumns(table);
        const primaryColumns = new Set(config.columns.filter((column) => column.primary));
        for (const primaryKey of config.primaryKeys) {
            for (const column of primaryKey.columns) {
                primaryColumns.add(column);
            }
        }
        const primaryEntries = Object.entries(columns).filter(([, column]) => primaryColumns.has(column));
        if (primaryEntries.length === 0) {
            throw new Error(`${method}: ${config.name} has no primary key.`);
        }
        const isKeyObject = typeof primaryKeyValue === 'object' && primaryKeyValue !== null && !Array.isArray(primaryKeyValue);
        if (primaryEntries.length > 1 && !isKeyObject) {
            throw new Error(`${method}: ${config.name} requires a composite key object.`);
        }
        const keyObject = isKeyObject ? primaryKeyValue : undefined;
        if (keyObject &&
            Object.keys(keyObject).some((name) => !primaryEntries.some(([primaryName]) => primaryName === name))) {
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
            return native.eq(column, value);
        });
        const condition = native.and(...conditions);
        if (!condition) {
            throw new Error(`${method}: failed to build the primary key condition.`);
        }
        return condition;
    }
    /********************************************************************************************************************
     * exists
     * ******************************************************************************************************************/
    async exists(where) {
        return this.existsQuery(false, where);
    }
    async existsNoLock(where) {
        return this.existsQuery(true, where);
    }
    async existsQuery(noLock, where) {
        const condition = typeof where === 'function' ? where(this) : where;
        if (condition !== undefined && !native.is(condition, native.SQL)) {
            throw new Error('exists: the where callback must return SQL or undefined.');
        }
        const fields = { matched: this.drizzle.sqlNumber(1) };
        const select = noLock ? this.selectNoLock(fields) : this.select(fields);
        const [result] = await select
            .where(condition)
            .orderBy(native.sql `(select 0)`)
            .offset(0)
            .fetch(1);
        return result !== undefined;
    }
    /********************************************************************************************************************
     * existsByPrimarykey
     * ******************************************************************************************************************/
    async existsByPrimaryKey(key) {
        const result = await this.findByPrimaryKey({ matched: this.drizzle.sqlNumber(1) }, key);
        return result !== undefined;
    }
    async existsByPrimaryKeyNoLock(key) {
        return (await this.findByPrimaryKeyNoLock({ matched: this.drizzle.sqlNumber(1) }, key)) !== undefined;
    }
    /********************************************************************************************************************
     * notExists
     * ******************************************************************************************************************/
    async notExists(where) {
        return !(await this.exists(where));
    }
    async notExistsNoLock(where) {
        return !(await this.existsNoLock(where));
    }
    /********************************************************************************************************************
     * notExistsByPrimaryKey
     * ******************************************************************************************************************/
    async notExistsByPrimaryKey(key) {
        return !(await this.existsByPrimaryKey(key));
    }
    async notExistsByPrimaryKeyNoLock(key) {
        return !(await this.existsByPrimaryKeyNoLock(key));
    }
    /********************************************************************************************************************
     * count
     * ******************************************************************************************************************/
    async count(where) {
        return this.countQuery(false, where);
    }
    async countNoLock(where) {
        return this.countQuery(true, where);
    }
    async countQuery(noLock, where) {
        var _a;
        const condition = typeof where === 'function' ? where(this) : where;
        if (condition !== undefined && !native.is(condition, native.SQL)) {
            throw new Error('count: the where callback must return SQL or undefined.');
        }
        const builder = noLock ? this.selectCountNoLock() : this.selectCount();
        const [row] = await builder.where(condition);
        return (_a = row === null || row === void 0 ? void 0 : row.cnt) !== null && _a !== void 0 ? _a : 0;
    }
    /********************************************************************************************************************
     * (PRIVATE) prepareValues
     * ******************************************************************************************************************/
    prepareValues(input, operation) {
        var _a, _b;
        const values = Object.assign({}, input);
        const columns = native.getTableColumns(this.t);
        const policies = getColumnPolicies(this.t);
        let timestamp;
        let generated = false;
        for (const [key, column] of Object.entries(columns)) {
            const policy = (_a = policies[key]) !== null && _a !== void 0 ? _a : {};
            const auto = 'identity' in column && column.identity !== undefined;
            const rule = operation === 'insert' ? policy.insert : policy.update;
            const primary = column.primary;
            const blocked = (operation === 'update' && policy.timestamp === 'created' && rule !== 'allowed') ||
                rule === 'blocked' ||
                (operation === 'update' && primary && rule !== 'allowed') ||
                (auto && rule !== 'allowed' && rule !== 'required');
            if (blocked && Object.hasOwn(values, key))
                throw new Error(`${operation}: column "${key}" is blocked.`);
            if (operation === 'update' &&
                !blocked &&
                rule === 'required' &&
                policy.timestamp !== 'updated' &&
                values[key] === undefined) {
                throw new Error(`update: column "${key}" is required.`);
            }
            if (policy.timestamp && values[key] === undefined && (operation === 'insert' || policy.timestamp === 'updated')) {
                if (!generated) {
                    const getTimestamp = (_b = this.getTimestamp) !== null && _b !== void 0 ? _b : this.current.getTimestamp;
                    if (!getTimestamp)
                        throw new Error('timestamp generator is not configured');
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
    async executeInsert(value) {
        const tx = this.getTx();
        const keys = this.insertPrimaryKeys();
        if (keys.length === 0) {
            await tx.insert(this.t).values(value);
            return (Array.isArray(value) ? value.map(() => undefined) : undefined);
        }
        const rows = (await tx
            .insert(this.t)
            .output()
            .values(value));
        const results = rows.map((row) => this.insertPrimaryResult(row, keys));
        return Array.isArray(value) ? results : results[0];
    }
    insertPrimaryKeys() {
        const table = this.t;
        const config = mssqlCore.getTableConfig(table);
        const primary = new Set(config.columns.filter((column) => column.primary));
        for (const key of config.primaryKeys)
            for (const column of key.columns)
                primary.add(column);
        return Object.entries(native.getTableColumns(table))
            .filter(([, column]) => primary.has(column))
            .map(([name]) => name);
    }
    insertPrimaryResult(row, keys) {
        return (keys.length === 1 ? row[keys[0]] : Object.fromEntries(keys.map((key) => [key, row[key]])));
    }
    addData(values) {
        return values;
    }
    /********************************************************************************************************************
     * editData
     * ******************************************************************************************************************/
    editData(values) {
        return values;
    }
    add(value) {
        if (native.is(value, mssqlCore.MsSqlSelectBase)) {
            return this.executeInsertSelect(value);
        }
        const items = Array.isArray(value) ? value : [value];
        const values = items.map((item) => this.prepareValues(item, 'insert'));
        return this.executeInsert((Array.isArray(value) ? values : values[0]));
    }
    async executeInsertSelect(selectQuery) {
        var _a;
        const policies = getColumnPolicies(this.t);
        const timestampColumns = Object.entries(policies).filter(([, policy]) => policy.timestamp === 'created' || policy.timestamp === 'updated');
        let timestamp;
        let generated = false;
        const getTimestamp = (_a = this.getTimestamp) !== null && _a !== void 0 ? _a : this.current.getTimestamp;
        const selectedFields = selectQuery.getSelectedFields();
        const missingTimestamps = timestampColumns.filter(([name]) => !Object.hasOwn(selectedFields, name));
        if (missingTimestamps.length > 0) {
            if (!getTimestamp)
                throw new Error('timestamp generator is not configured');
            const source = selectQuery.as('__insert_source');
            const fields = Object.fromEntries(Object.keys(selectedFields).map((name) => [name, source[name]]));
            for (const [name] of missingTimestamps) {
                if (!generated) {
                    timestamp = getTimestamp();
                    generated = true;
                }
                fields[name] = native.sql `${timestamp}`.as(name);
            }
            selectQuery = this.getTx()
                .select(fields)
                .from(source);
        }
        const keys = this.insertPrimaryKeys();
        const rows = (await this.getTx()
            .insert(this.t)
            .output()
            .select(selectQuery));
        return rows.map((row) => (keys.length ? this.insertPrimaryResult(row, keys) : undefined));
    }
    /********************************************************************************************************************
     * edit
     * ******************************************************************************************************************/
    edit(set, where) {
        this.assertMutationAllowed('update', 'edit');
        const condition = typeof where === 'function' ? where(this) : where;
        if (!native.is(condition, native.SQL)) {
            throw new Error('edit: a SQL where condition is required.');
        }
        const tx = this.getTx();
        return tx
            .update(this.t)
            .set(this.prepareValues(set, 'update'))
            .where(condition);
    }
    /********************************************************************************************************************
     * editByPrimaryKey
     * ******************************************************************************************************************/
    editByPrimaryKey(set, key) {
        this.assertMutationAllowed('update', 'editByPrimaryKey');
        return this.edit(set, this.primaryKeyCondition(key, 'editByPrimaryKey'));
    }
    /********************************************************************************************************************
     * remove
     * ******************************************************************************************************************/
    remove(where) {
        this.assertMutationAllowed('delete', 'remove');
        const tx = this.getTx();
        if (arguments.length === 0) {
            return tx.delete(this.t);
        }
        const condition = typeof where === 'function' ? where(this) : where;
        if (!native.is(condition, native.SQL)) {
            throw new Error('remove: a SQL where condition is required.');
        }
        return tx.delete(this.t).where(condition);
    }
    /********************************************************************************************************************
     * removeByPrimaryKey
     * ******************************************************************************************************************/
    removeByPrimaryKey(key) {
        this.assertMutationAllowed('delete', 'removeByPrimaryKey');
        return this.remove(this.primaryKeyCondition(key, 'removeByPrimaryKey'));
    }
    assertMutationAllowed(operation, method) {
        const policy = getTablePolicy(this.t);
        if (operation === 'update' ? policy.updateBlocked : policy.deleteBlocked) {
            throw new Error(`${method}: ${operation} is blocked for table "${mssqlCore.getTableConfig(this.t).name}".`);
        }
    }
    eq(tableOrValues, nameOrValue, value) {
        if (typeof tableOrValues === 'string') {
            return native.eq(this.resolveConditionColumn(tableOrValues, this.t), nameOrValue);
        }
        if (native.isTable(tableOrValues)) {
            return native.eq(this.resolveConditionColumn(nameOrValue, tableOrValues), value);
        }
        return this.drizzle.eq(this.t, tableOrValues);
    }
    orGt(values) {
        return this.drizzle.orGt(this.t, values);
    }
    orGte(values) {
        return this.drizzle.orGte(this.t, values);
    }
    orLt(values) {
        return this.drizzle.orLt(this.t, values);
    }
    orLte(values) {
        return this.drizzle.orLte(this.t, values);
    }
    orInArray(values) {
        return this.drizzle.orInArray(this.t, values);
    }
    orNotInArray(values) {
        return this.drizzle.orNotInArray(this.t, values);
    }
    orBetween(values) {
        return this.drizzle.orBetween(this.t, values);
    }
    orNotBetween(values) {
        return this.drizzle.orNotBetween(this.t, values);
    }
    orIlike(values) { return this.drizzle.orIlike(this.t, values); }
    orNotIlike(values) { return this.drizzle.orNotIlike(this.t, values); }
    orLike(values) {
        return this.drizzle.orLike(this.t, values);
    }
    orNotLike(values) {
        return this.drizzle.orNotLike(this.t, values);
    }
    orIsNull(values) {
        return this.drizzle.orIsNull(this.t, values);
    }
    orIsNotNull(values) {
        return this.drizzle.orIsNotNull(this.t, values);
    }
    /** 객체의 컬럼별 동등 비교를 OR로 결합한다. */
    orEq(values) {
        return this.drizzle.orEq(this.t, values);
    }
    /** 객체의 컬럼별 비동등 비교를 OR로 결합한다. */
    orNe(values) {
        return this.drizzle.orNe(this.t, values);
    }
    /********************************************************************************************************************
     * ne
     * ******************************************************************************************************************/
    ne(values) {
        return this.drizzle.ne(this.t, values);
    }
    /********************************************************************************************************************
     * gt
     * ******************************************************************************************************************/
    gt(values) {
        return this.drizzle.gt(this.t, values);
    }
    /********************************************************************************************************************
     * gte
     * ******************************************************************************************************************/
    gte(values) {
        return this.drizzle.gte(this.t, values);
    }
    /********************************************************************************************************************
     * lt
     * ******************************************************************************************************************/
    lt(values) {
        return this.drizzle.lt(this.t, values);
    }
    /********************************************************************************************************************
     * lte
     * ******************************************************************************************************************/
    lte(values) {
        return this.drizzle.lte(this.t, values);
    }
    /********************************************************************************************************************
     * lte
     * ******************************************************************************************************************/
    inArray(values) {
        return this.drizzle.inArray(this.t, values);
    }
    /********************************************************************************************************************
     * notInArray
     * ******************************************************************************************************************/
    notInArray(values) {
        return this.drizzle.notInArray(this.t, values);
    }
    /********************************************************************************************************************
     * between
     * ******************************************************************************************************************/
    between(values) {
        return this.drizzle.between(this.t, values);
    }
    /********************************************************************************************************************
     * notBetween
     * ******************************************************************************************************************/
    notBetween(values) {
        return this.drizzle.notBetween(this.t, values);
    }
    /********************************************************************************************************************
     * like
     * ******************************************************************************************************************/
    ilike(values) { return this.drizzle.ilike(this.t, values); }
    notIlike(values) { return this.drizzle.notIlike(this.t, values); }
    like(values) {
        return this.drizzle.like(this.t, values);
    }
    /********************************************************************************************************************
     * notLike
     * ******************************************************************************************************************/
    notLike(values) {
        return this.drizzle.notLike(this.t, values);
    }
    isNull(names) {
        return this.drizzle.isNull(this.t, names);
    }
    isNotNull(names) {
        return this.drizzle.isNotNull(this.t, names);
    }
    and(options, ...conditions) {
        if (typeof options === 'object' && options !== null && !('getSQL' in options)) {
            return this.drizzle.and(this.t, options);
        }
        return native.and(...[options, ...conditions].filter((condition) => condition !== false));
    }
    or(options, ...conditions) {
        if (typeof options === 'object' && options !== null && !('getSQL' in options)) {
            return this.drizzle.or(this.t, options);
        }
        return native.or(...[options, ...conditions].filter((condition) => condition !== false));
    }
}
function getSqlDecoder(field) {
    return field.decoder;
}
function normalizeSqlSelection(field) {
    const first = field.queryChunks[0];
    const select = native.is(first, native.StringChunk) ? /^\s*(\(\s*)*select\b/i.exec(first.value) : null;
    const hasAliasColumn = field.queryChunks.some((chunk) => native.is(chunk, mssqlCore.MsSqlColumn) && native.isTableAlias(native.getColumnTable(chunk)));
    if (!select && !hasAliasColumn)
        return field;
    // Drizzle은 단일 테이블 SELECT에서 최상위 컬럼의 접두사를 제거하므로 표현식을 중첩한다.
    const expression = select && !select[1] ? native.sql `(${field})` : native.sql `${field}`;
    return expression.mapWith(getSqlDecoder(field));
}
const normalizeFields = (fields, table) => {
    if (fields === undefined)
        return undefined;
    const groups = Array.isArray(fields) ? fields : [fields];
    const result = {};
    for (const group of groups) {
        if (Array.isArray(fields) && (group === false || group === undefined))
            continue;
        if (Array.isArray(fields) && typeof group === 'string') {
            if (!table)
                throw new Error('fields: a table is required for column-name selections.');
            Object.assign(result, sourceColumns(table, [group]));
            continue;
        }
        if (typeof group !== 'object' || group === null || Array.isArray(group) || native.isTable(group) || native.is(group, native.SQL)) {
            throw new Error('fields: expected a selection object or an array of selection objects.');
        }
        Object.assign(result, group);
    }
    for (const [name, field] of Object.entries(result)) {
        if (typeof field === 'string') {
            const column = table && (native.is(table, native.Subquery) ? sourceColumns(table) : native.getTableColumns(table))[field];
            if (!column)
                throw new Error(`select: unknown column "${field}".`);
            if (native.is(column, mssqlCore.MsSqlColumn) && column.name === name) {
                result[name] = column;
                continue;
            }
            const decoder = native.is(column, mssqlCore.MsSqlColumn)
                ? column
                : native.is(column, native.SQL.Aliased)
                    ? getSqlDecoder(column.sql)
                    : (value) => value;
            result[name] = native.sql `${column}`.mapWith(decoder).as(name);
            continue;
        }
        if (native.is(field, native.SQL)) {
            result[name] = normalizeSqlSelection(field).as(name);
            continue;
        }
        if (native.is(field, native.SQL.Aliased)) {
            const isSelectionField = field.isSelectionField;
            if (isSelectionField && field.fieldAlias !== name) {
                result[name] = native.sql `${field}`.mapWith(getSqlDecoder(field.sql)).as(name);
            }
            else if (!isSelectionField) {
                const expression = normalizeSqlSelection(field.sql);
                if (expression !== field.sql)
                    result[name] = expression.as(field.fieldAlias);
            }
            continue;
        }
        if (native.is(field, mssqlCore.MsSqlColumn)) {
            if (field.name !== name)
                result[name] = native.sql `${field}`.mapWith(field).as(name);
            continue;
        }
        if (typeof field === 'object' && field !== null && 'getSQL' in field && typeof field.getSQL === 'function') {
            result[name] = native.sql `${field}`.as(name);
        }
    }
    return result;
};
function sourceColumns(source, names = []) {
    return native.is(source, native.Subquery)
        ? TableColumns(source, ...names)
        : TableColumns(source, ...names);
}const createOrderByHelper = (direction) => {
    const implementation = (...args) => {
        let columns;
        if (native.isTable(args[0])) {
            const [table, ...names] = args;
            const tableColumns = native.getTableColumns(table);
            columns = names.map((name) => {
                const column = tableColumns[name];
                if (!column)
                    throw new Error(`orderBy: unknown column "${name}".`);
                return column;
            });
        }
        else {
            columns = args;
        }
        const orders = columns.map(direction);
        return orders.length === 1 ? orders[0] : orders;
    };
    return implementation;
};
const asc = createOrderByHelper(native__namespace.asc);
const desc = createOrderByHelper(native__namespace.desc);
function createConnection(options) {
    const { url, schema, getTimestamp } = options, connectionOptions = __rest(options, ["url", "schema", "getTimestamp"]);
    if (url && Object.keys(connectionOptions).some((key) => key !== 'options')) {
        throw new TypeError('url cannot be combined with direct connection settings.');
    }
    const connectionConfig = url
        ? nodeMssql.getMsSqlConnectionParams(url)
        : connectionOptions;
    const drizzleConnection = url && connectionOptions.options
        ? Object.assign(Object.assign({}, (typeof connectionConfig === 'string'
            ? mssql.ConnectionPool.parseConnectionString(connectionConfig)
            : connectionConfig)), { options: connectionOptions.options }) : connectionConfig;
    // 현재 Drizzle 구현은 config 객체를 지원하지만 공개 타입은 connection을 string으로만 선언한다.
    const raw = nodeMssql.drizzle({ connection: drizzleConnection, relations: native.defineRelations(schema) });
    const transactionDatabase = (client) => nodeMssql.drizzle({ client, relations: native.defineRelations(schema) });
    const context = new node_async_hooks.AsyncLocalStorage();
    const timestampFactory = getTimestamp !== null && getTimestamp !== void 0 ? getTimestamp : (() => new Date());
    const current = Object.assign(() => {
        var _a;
        const tx = context.getStore();
        if (tx && !tx.active)
            throw new Error('Transaction has already ended.');
        return (_a = tx === null || tx === void 0 ? void 0 : tx.database) !== null && _a !== void 0 ? _a : raw;
    }, { getTimestamp: timestampFactory });
    const trans = async (callback) => {
        const pool = await raw.$client.$instance();
        const transaction = pool.transaction();
        await transaction.begin();
        const frame = { database: transactionDatabase(transaction), active: true };
        let rollbackPromise;
        const onRollback = () => { frame.active = false; };
        transaction.on('rollback', onRollback);
        const handle = {
            rollback: () => {
                if (rollbackPromise)
                    return rollbackPromise;
                if (!frame.active)
                    return Promise.resolve();
                frame.active = false;
                rollbackPromise = transaction.rollback().then(() => undefined);
                return rollbackPromise;
            },
        };
        try {
            const result = await context.run(frame, () => callback(handle));
            if (rollbackPromise)
                await rollbackPromise;
            if (frame.active) {
                await transaction.commit();
                frame.active = false;
            }
            return result;
        }
        catch (error) {
            await handle.rollback().catch(() => { });
            throw error;
        }
        finally {
            transaction.removeListener('rollback', onRollback);
        }
    };
    const paginate = async (builder, page, limit) => {
        var _a, _b, _c;
        if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1) {
            throw new RangeError('page and limit must be positive integers');
        }
        const offset = (page - 1) * limit;
        // Drizzle의 SQL Server 빌더는 offset/fetch가 호출된 빌더의 설정을 직접 변경한다.
        // 집계와 데이터 조회 모두 SQL Server 2012의 ORDER BY ... OFFSET 문법을 따라야 한다.
        const config = builder.config;
        const tail = (_a = config.setOperators[config.setOperators.length - 1]) !== null && _a !== void 0 ? _a : config;
        if (!((_b = tail.orderBy) === null || _b === void 0 ? void 0 : _b.length)) {
            builder.orderBy(native.sql `(select 0)`);
        }
        // 같은 빌더로 재호출할 때 이전 페이지의 FETCH가 전체 건수에 섞이지 않도록 한다.
        tail.fetch = undefined;
        const query = builder;
        const [countRow] = await current().select({ total: native.count() }).from(query.offset(0).as('a'));
        const total = (_c = countRow === null || countRow === void 0 ? void 0 : countRow.total) !== null && _c !== void 0 ? _c : 0;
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
function drizzleMsSql(options) {
    const connection = createConnection(options);
    function resolveSelectSource(tableOrName, operation) {
        const table = typeof tableOrName === 'string' ? options.schema[tableOrName] : tableOrName;
        if (!table)
            throw new Error(`${operation}: unknown table "${tableOrName}".`);
        return table;
    }
    function selectSource(tableOrName, fields, operation) {
        let table = resolveSelectSource(tableOrName, operation);
        if (operation === 'selectNoLock' || operation === 'selectDistinctNoLock') {
            requireNoLockTable(table);
            table = noLock(table);
        }
        const distinct = operation === 'selectDistinct' || operation === 'selectDistinctNoLock';
        const query = new MsSqlQuery(table, connection.current);
        if (native.is(table, native__namespace.Subquery)) {
            return distinct ? query.selectDistinct(table, fields) : query.select(table, fields);
        }
        return distinct ? query.selectDistinct(fields) : query.select(fields);
    }
    function select(table, fields) { return selectSource(table, fields, 'select'); }
    function selectDistinct(table, fields) { return selectSource(table, fields, 'selectDistinct'); }
    function selectNoLock(table, fields) {
        return selectSource(table, fields, 'selectNoLock');
    }
    function selectDistinctNoLock(table, fields) {
        return selectSource(table, fields, 'selectDistinctNoLock');
    }
    function selectCount(tableOrName, name, hinted = false) {
        const table = resolveSelectSource(tableOrName, hinted ? 'selectCountNoLock' : 'selectCount');
        if (native.is(table, native__namespace.Subquery)) {
            return select(hinted ? subqueryNoLock(table) : table, { [name !== null && name !== void 0 ? name : 'cnt']: native.count() });
        }
        const query = new MsSqlQuery(table, connection.current);
        return hinted ? query.selectCountNoLock(name) : query.selectCount(name);
    }
    return Object.assign(Object.assign(Object.assign(Object.assign({ select: select, selectDistinct: selectDistinct, selectCount: ((table, name) => selectCount(table, name)), selectNoLock: selectNoLock, selectDistinctNoLock: selectDistinctNoLock, selectCountNoLock: ((table, name) => selectCount(table, name, true)), noLock,
        asc,
        desc, count: native__namespace.count, countDistinct: native__namespace.countDistinct, avg,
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
        min, not: native__namespace.not, exists: native__namespace.exists, notExists: native__namespace.notExists, arrayContains: native__namespace.arrayContains, arrayContained: native__namespace.arrayContained, arrayOverlaps: native__namespace.arrayOverlaps, s: options.schema, a: createAlias(options.schema) }, createConditions(options.schema)), { col: TableColumns, alias: mssqlCore.alias,
        sql: native.sql,
        coalesce,
        coalesceNumber,
        coalesceString,
        coalesceBoolean,
        sqlNumber,
        sqlString,
        sqlBoolean }), connection), { query: (table) => new MsSqlQuery(table, connection.current) });
}Object.defineProperty(exports,"asc",{enumerable:true,get:function(){return native.asc}});Object.defineProperty(exports,"count",{enumerable:true,get:function(){return native.count}});Object.defineProperty(exports,"countDistinct",{enumerable:true,get:function(){return native.countDistinct}});Object.defineProperty(exports,"desc",{enumerable:true,get:function(){return native.desc}});Object.defineProperty(exports,"exists",{enumerable:true,get:function(){return native.exists}});Object.defineProperty(exports,"not",{enumerable:true,get:function(){return native.not}});Object.defineProperty(exports,"notExists",{enumerable:true,get:function(){return native.notExists}});Object.defineProperty(exports,"bigint",{enumerable:true,get:function(){return mssqlCore.bigint}});Object.defineProperty(exports,"binary",{enumerable:true,get:function(){return mssqlCore.binary}});Object.defineProperty(exports,"bit",{enumerable:true,get:function(){return mssqlCore.bit}});Object.defineProperty(exports,"char",{enumerable:true,get:function(){return mssqlCore.char}});Object.defineProperty(exports,"check",{enumerable:true,get:function(){return mssqlCore.check}});Object.defineProperty(exports,"customType",{enumerable:true,get:function(){return mssqlCore.customType}});Object.defineProperty(exports,"date",{enumerable:true,get:function(){return mssqlCore.date}});Object.defineProperty(exports,"datetime",{enumerable:true,get:function(){return mssqlCore.datetime}});Object.defineProperty(exports,"datetime2",{enumerable:true,get:function(){return mssqlCore.datetime2}});Object.defineProperty(exports,"datetimeoffset",{enumerable:true,get:function(){return mssqlCore.datetimeoffset}});Object.defineProperty(exports,"decimal",{enumerable:true,get:function(){return mssqlCore.decimal}});Object.defineProperty(exports,"float",{enumerable:true,get:function(){return mssqlCore.float}});Object.defineProperty(exports,"foreignKey",{enumerable:true,get:function(){return mssqlCore.foreignKey}});Object.defineProperty(exports,"index",{enumerable:true,get:function(){return mssqlCore.index}});Object.defineProperty(exports,"int",{enumerable:true,get:function(){return mssqlCore.int}});Object.defineProperty(exports,"mssqlSchema",{enumerable:true,get:function(){return mssqlCore.mssqlSchema}});Object.defineProperty(exports,"mssqlTableCreator",{enumerable:true,get:function(){return mssqlCore.mssqlTableCreator}});Object.defineProperty(exports,"mssqlView",{enumerable:true,get:function(){return mssqlCore.mssqlView}});Object.defineProperty(exports,"nchar",{enumerable:true,get:function(){return mssqlCore.nchar}});Object.defineProperty(exports,"ntext",{enumerable:true,get:function(){return mssqlCore.ntext}});Object.defineProperty(exports,"numeric",{enumerable:true,get:function(){return mssqlCore.numeric}});Object.defineProperty(exports,"nvarchar",{enumerable:true,get:function(){return mssqlCore.nvarchar}});Object.defineProperty(exports,"real",{enumerable:true,get:function(){return mssqlCore.real}});Object.defineProperty(exports,"smallint",{enumerable:true,get:function(){return mssqlCore.smallint}});Object.defineProperty(exports,"text",{enumerable:true,get:function(){return mssqlCore.text}});Object.defineProperty(exports,"time",{enumerable:true,get:function(){return mssqlCore.time}});Object.defineProperty(exports,"tinyint",{enumerable:true,get:function(){return mssqlCore.tinyint}});Object.defineProperty(exports,"unique",{enumerable:true,get:function(){return mssqlCore.unique}});Object.defineProperty(exports,"uniqueIndex",{enumerable:true,get:function(){return mssqlCore.uniqueIndex}});Object.defineProperty(exports,"varbinary",{enumerable:true,get:function(){return mssqlCore.varbinary}});Object.defineProperty(exports,"varchar",{enumerable:true,get:function(){return mssqlCore.varchar}});exports.MsSqlQuery=MsSqlQuery;exports.TableColumns=TableColumns;exports.avg=avg;exports.avgBoolean=avgBoolean;exports.avgDistinct=avgDistinct;exports.avgDistinctBoolean=avgDistinctBoolean;exports.avgDistinctNumber=avgDistinctNumber;exports.avgDistinctString=avgDistinctString;exports.avgNumber=avgNumber;exports.avgString=avgString;exports.coalesce=coalesce;exports.coalesceBoolean=coalesceBoolean;exports.coalesceNumber=coalesceNumber;exports.coalesceString=coalesceString;exports.createConditions=createConditions;exports.default=drizzleMsSql;exports.drizzleMsSql=drizzleMsSql;exports.max=max;exports.min=min;exports.mssqlTable=mssqlTable;exports.primaryKey=primaryKey;exports.sum=sum;exports.sumBoolean=sumBoolean;exports.sumDistinct=sumDistinct;exports.sumDistinctBoolean=sumDistinctBoolean;exports.sumDistinctNumber=sumDistinctNumber;exports.sumDistinctString=sumDistinctString;exports.sumNumber=sumNumber;exports.sumString=sumString;