/**
 * Problem: Green Products (SQL)
 *
 * Equivalent to LeetCode 1757 "Recyclable and Low Fat Products"; statement and tests are written
 * for this project. The first SQL problem in the ladder: one table, a WHERE with two conditions.
 * SQL problem format: docs/PROBLEM_FORMAT.md, "SQL problems".
 */

import { mulberry32 } from '../../engine/rng.js';
import { parseTablesInput } from '../../engine/sql.js';

const COLUMNS = ['product_id'];

/**
 * Reference: products that are both low fat and recyclable.
 * @param {[number, string, string][]} products rows [product_id, low_fats, recyclable]
 * @returns {{ columns: string[], rows: number[][] }}
 */
export function reference(products) {
  return { columns: COLUMNS, rows: products.filter(([, fat, rec]) => fat === 'Y' && rec === 'Y').map(([id]) => [id]) };
}

const signature = {
  kind: 'sql',
  tables: [
    {
      name: 'Products',
      columns: [
        { name: 'product_id', type: 'int', primaryKey: true },
        { name: 'low_fats', type: 'string', values: ['Y', 'N'] },
        { name: 'recyclable', type: 'string', values: ['Y', 'N'] },
      ],
    },
  ],
  result: { columns: COLUMNS, ordered: false },
};

/** Deterministic table: ids are distinct and shuffled so insertion order carries no meaning. */
function randomProducts(seed, n, yesShare) {
  const rnd = mulberry32(seed);
  const ids = Array.from({ length: n }, (_, i) => i * 3 + 1);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const yn = () => (rnd() < yesShare ? 'Y' : 'N');
  return [ids.map((id) => [id, yn(), yn()])];
}

const visibleArgs = [
  [[[0, 'Y', 'N'], [1, 'Y', 'Y'], [2, 'N', 'Y'], [3, 'Y', 'Y'], [4, 'N', 'N']]],
  [[[10, 'Y', 'N'], [11, 'N', 'Y']]],
  [[[7, 'Y', 'Y'], [8, 'Y', 'Y']]],
  [[]],
  [[[5, 'N', 'N'], [6, 'Y', 'Y'], [9, 'N', 'Y']]],
];
const notes = [
  'Products 1 and 3 are both low fat and recyclable.',
  'Each product meets only one of the two conditions.',
  'Every product qualifies.',
];

// Hidden tests target: OR instead of AND, checking one column twice, returning extra columns,
// treating an empty table as an error, and two large tables.
const hiddenArgs = [
  [[[1, 'Y', 'Y']]],
  [[[1, 'N', 'Y']]],
  [[[1, 'Y', 'N'], [2, 'Y', 'N'], [3, 'Y', 'N']]],
  [[[1, 'N', 'Y'], [2, 'N', 'Y'], [3, 'Y', 'Y']]],
  [[[1000000, 'Y', 'Y'], [0, 'Y', 'Y'], [500, 'N', 'N']]],
  [[]],
  randomProducts(17, 60, 0.5),
  randomProducts(29, 200, 0.8),
  randomProducts(41, 5000, 0.5),
  randomProducts(53, 8000, 0.3),
];

export const problem = {
  id: 'green-products',
  title: 'Green Products',
  difficulty: 'Easy',
  topics: ['sql'],
  patterns: ['SELECT', 'WHERE'],
  timeLimitMs: 2000,

  statementHtml: `
    <p>The table <code>Products</code> lists a store's products. <code>product_id</code> is the
    primary key. <code>low_fats</code> is <code>'Y'</code> when the product is low fat and
    <code>'N'</code> otherwise; <code>recyclable</code> is <code>'Y'</code> when its packaging is
    recyclable and <code>'N'</code> otherwise.</p>
    <p>Write a query that returns the <code>product_id</code> of every product that is
    <b>both</b> low fat and recyclable.</p>
    <p>Return the result in any order, with one column named <code>product_id</code>.</p>
  `,
  constraints: [
    'Products(product_id INT PRIMARY KEY, low_fats ENUM(\'Y\', \'N\'), recyclable ENUM(\'Y\', \'N\'))',
    '0 <= number of rows <= 10^4',
    '0 <= product_id <= 10^6',
    'Dialect: SQLite. One SELECT (or WITH) statement.',
  ],
  examples: visibleArgs.slice(0, 3).map((args, i) => ({
    input: `Products = ${JSON.stringify(args[0])}`,
    output: JSON.stringify(reference(...args)),
    explanation: notes[i],
  })),

  hints: [
    'Which rows should survive: products that pass one condition, or both?',
    'How do you combine two conditions in a WHERE clause so that both must hold?',
    'Are you returning only the column the task asks for, with that exact name?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>One table, one filter: select <code>product_id</code> from <code>Products</code> where
    <code>low_fats = 'Y'</code> <code>AND</code> <code>recyclable = 'Y'</code>.</p>
    <h4>Why it works</h4>
    <p>The <code>WHERE</code> clause is evaluated on each row on its own, and <code>AND</code> keeps a
    row only when both conditions hold, which is exactly "low fat and recyclable". Since
    <code>product_id</code> is the primary key, each product appears at most once in the table, so the
    result has no duplicates and needs no <code>DISTINCT</code>. The order does not matter, so no
    <code>ORDER BY</code> either.</p>
    <h4>Complexity</h4>
    <p>O(n) for n rows: the engine scans the table once and tests two columns per row. Output size is
    at most n.</p>
    <h4>Pitfall</h4>
    <p>Writing <code>OR</code> instead of <code>AND</code>, which returns products that pass only one of
    the two checks. Selecting <code>*</code> instead of the single <code>product_id</code> column is the
    other way to fail, because the result must have exactly that one column.</p>
    <h4>Brute force first</h4>
    <p>The query is already optimal: every row must be looked at once, so O(n). The naive shapes waste
    work around it. Intersecting two filters (<code>SELECT product_id ... WHERE low_fats = 'Y'
    INTERSECT SELECT product_id ... WHERE recyclable = 'Y'</code>) scans the table twice and then
    sorts or hashes both lists, O(n log n). Pulling all 10^4 rows into application code and filtering
    there is O(n) too, but ships every row and every column over the wire to keep a few ids.</p>
    <h4>Trace</h4>
    <p>The <code>WHERE</code> clause tests each row of visible test 1 on its own:</p>
    <table class="trace" data-case="1">
      <thead><tr><th>product_id</th><th>low_fats</th><th>recyclable</th><th>kept?</th></tr></thead>
      <tbody>
        <tr><td>0</td><td>Y</td><td>N</td><td>no: not recyclable</td></tr>
        <tr><td>1</td><td>Y</td><td>Y</td><td>yes</td></tr>
        <tr><td>2</td><td>N</td><td>Y</td><td>no: not low fat</td></tr>
        <tr><td>3</td><td>Y</td><td>Y</td><td>yes</td></tr>
        <tr><td>4</td><td>N</td><td>N</td><td>no</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[[1],[3]]</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>The table has millions of rows and few qualify: a composite index on
      <code>(low_fats, recyclable)</code>, or a partial index on rows where both are <code>'Y'</code>, turns the scan into a lookup.</li>
      <li>The flags may be <code>NULL</code>: <code>NULL = 'Y'</code> is unknown, so <code>WHERE</code> already drops those rows; say so rather than adding <code>IS NOT NULL</code> checks.</li>
      <li>Return products that meet exactly one condition: <code>(low_fats = 'Y') &lt;&gt; (recyclable = 'Y')</code>, an exclusive or.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you select only the asked-for column with its exact name, use <code>AND</code> without
    hesitation, and can say why no <code>DISTINCT</code> is needed (the primary key makes ids unique).</p>
  `,

  signature,

  visibleTests: visibleArgs.map((args) => ({ args, expected: reference(...args) })),
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /** Custom input: {"Products": [[product_id, low_fats, recyclable], ...]}. */
  parseCustomInput: (raw) => parseTablesInput(signature, raw),

  solveReference: (args) => reference(...args),
};

export default problem;
