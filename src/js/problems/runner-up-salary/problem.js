/**
 * Problem: Runner-up Salary (SQL)
 *
 * Equivalent to LeetCode 176 "Second Highest Salary"; statement and tests are written for this
 * project. The trap is the empty answer: the query must still return one row, holding NULL.
 * SQL problem format: docs/PROBLEM_FORMAT.md, "SQL problems".
 */

import { mulberry32 } from '../../engine/rng.js';
import { parseTablesInput } from '../../engine/sql.js';

const COLUMNS = ['SecondHighestSalary'];

/**
 * Reference: the second largest distinct salary, or NULL. Always exactly one row.
 * @param {[number, number][]} employees rows [id, salary]
 * @returns {{ columns: string[], rows: (number|null)[][] }}
 */
export function reference(employees) {
  const distinct = [...new Set(employees.map(([, s]) => s))].sort((a, b) => b - a);
  return { columns: COLUMNS, rows: [[distinct.length > 1 ? distinct[1] : null]] };
}

const signature = {
  kind: 'sql',
  tables: [
    {
      name: 'Employee',
      columns: [
        { name: 'id', type: 'int', primaryKey: true },
        { name: 'salary', type: 'int' },
      ],
    },
  ],
  result: { columns: COLUMNS, ordered: false },
};

/** Deterministic table with salaries in [0, maxSalary]; a small range forces many ties. */
function randomEmployees(seed, n, maxSalary) {
  const rnd = mulberry32(seed);
  return [Array.from({ length: n }, (_, i) => [i + 1, Math.floor(rnd() * (maxSalary + 1))])];
}

/** Many employees share the top salary: only a DISTINCT-aware query finds the real runner-up. */
function tiedAtTop(n) {
  return [Array.from({ length: n }, (_, i) => [i + 1, i % 50 === 0 ? 70000 : 99999])];
}

const visibleArgs = [
  [[[1, 100], [2, 200], [3, 300]]],
  [[[1, 100]]],
  [[[1, 300], [2, 300], [3, 200]]],
  [[[1, 500], [2, 500]]],
  [[[4, 0], [9, 10], [2, 10], [7, 5]]],
];
const notes = [
  'The salaries are 300, 200 and 100: the second highest is 200.',
  'There is only one salary, so there is no second highest: one row holding NULL.',
  'Two people earn 300. The second highest distinct salary is 200, not 300.',
];

// Hidden tests target: no DISTINCT (returns the top salary again), an empty result instead of a
// NULL row, MIN instead of the second value, a zero salary, and two large tables.
const hiddenArgs = [
  [[]],
  [[[1, 0], [2, 1]]],
  [[[1, 7], [2, 7], [3, 7], [4, 7]]],
  [[[1, 50], [2, 40], [3, 30], [4, 20], [5, 10]]],
  [[[10, 100000], [20, 0], [30, 100000]]],
  randomEmployees(3, 30, 5),
  randomEmployees(7, 500, 1000000),
  tiedAtTop(3000),
  randomEmployees(11, 8000, 100000),
  randomEmployees(13, 10000, 3),
];

export const problem = {
  id: 'runner-up-salary',
  title: 'Runner-up Salary',
  difficulty: 'Medium',
  topics: ['sql'],
  patterns: ['Subquery', 'DISTINCT', 'NULL result'],
  timeLimitMs: 2000,

  statementHtml: `
    <p>The table <code>Employee</code> has a primary key <code>id</code> and a
    <code>salary</code> column.</p>
    <p>Write a query that reports the <b>second highest distinct</b> salary. If there is no
    second highest salary (the table is empty, or everyone earns the same), report
    <code>NULL</code>.</p>
    <p>The result is always exactly one row with one column named
    <code>SecondHighestSalary</code>.</p>
  `,
  constraints: [
    'Employee(id INT PRIMARY KEY, salary INT)',
    '0 <= number of rows <= 10^4',
    '0 <= salary <= 10^6',
    'Dialect: SQLite. One SELECT (or WITH) statement.',
  ],
  examples: visibleArgs.slice(0, 3).map((args, i) => ({
    input: `Employee = ${JSON.stringify(args[0])}`,
    output: JSON.stringify(reference(...args)),
    explanation: notes[i],
  })),

  hints: [
    'If two people share the top salary, is the second row of a sorted list the answer?',
    'What does your query return when no row qualifies: zero rows, or one row holding NULL?',
    'A scalar subquery that finds nothing evaluates to what? Can you wrap your query in one?',
    'Could you describe the answer as the largest salary that is smaller than the largest salary?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Sort the distinct salaries from high to low and skip the first one with <code>LIMIT 1 OFFSET
    1</code>. Put that query inside a scalar subquery of an outer <code>SELECT</code> with no
    <code>FROM</code>, aliased <code>SecondHighestSalary</code>, so the result is always one row.</p>
    <h4>Why it works</h4>
    <p><code>DISTINCT</code> collapses ties before the offset is applied, so when several people share
    the top salary the query skips that value, not just one person. When there is no second value (an
    empty table, or everyone earns the same) the inner query returns no rows, and a scalar subquery with
    no rows evaluates to <code>NULL</code>. The outer <code>SELECT</code> produces exactly one row
    either way.</p>
    <h4>Complexity</h4>
    <p>O(n log n) for n rows: one scan of <code>Employee</code> plus sorting the distinct salaries. O(d)
    extra space for the d distinct values. An index on <code>salary</code> would let the database read
    the two largest values without sorting.</p>
    <h4>Pitfall</h4>
    <p>Running the inner query on its own. It is correct whenever a second salary exists, but on a table
    with one distinct salary it returns zero rows instead of one row holding <code>NULL</code>. Leaving
    out <code>DISTINCT</code> is the other slip: a tied top salary is then reported as its own
    runner-up.</p>
    <h4>Brute force first</h4>
    <p>A correlated subquery: keep the salary that has exactly one distinct salary above it,
    <code>WHERE (SELECT COUNT(DISTINCT e2.salary) FROM Employee e2 WHERE e2.salary &gt; e1.salary) =
    1</code>. It is correct (still wrapped so an empty answer becomes <code>NULL</code>), but each row
    rescans the table, O(n^2): about 10^8 row reads at 10^4 rows. Its one strength is that changing
    <code>1</code> to <code>N - 1</code> finds the Nth salary.</p>
    <h4>Trace</h4>
    <p>Visible test 5. <code>DISTINCT</code> merges the two tens, <code>ORDER BY salary DESC</code> ranks
    what is left, and <code>OFFSET 1</code> skips rank 1:</p>
    <table class="trace" data-case="5">
      <thead><tr><th>id</th><th>salary</th><th>distinct rank</th><th>picked?</th></tr></thead>
      <tbody>
        <tr><td>4</td><td>0</td><td>3</td><td>no</td></tr>
        <tr><td>9</td><td>10</td><td>1</td><td>no: skipped by the offset</td></tr>
        <tr><td>2</td><td>10</td><td>1 (same value as id 9)</td><td>no</td></tr>
        <tr><td>7</td><td>5</td><td>2</td><td>yes</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[[5]]</code>, one row in the column <code>SecondHighestSalary</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Without <code>LIMIT</code>: <code>SELECT MAX(salary) FROM Employee WHERE salary &lt; (SELECT MAX(salary) FROM Employee)</code>, two scans, O(n), and <code>MAX</code> of no rows is already <code>NULL</code>.</li>
      <li>The Nth highest: <code>OFFSET N - 1</code>, or <code>DENSE_RANK() OVER (ORDER BY salary DESC)</code> and filter on rank N.</li>
      <li>The runner-up per department: <code>DENSE_RANK()</code> with <code>PARTITION BY department</code>, keeping rank 2.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you handle both edge cases without being prompted: ties at the top (<code>DISTINCT</code>) and
    no second value (one row holding <code>NULL</code>, not zero rows), and can explain why the outer
    <code>SELECT</code> always returns exactly one row.</p>
  `,

  signature,

  visibleTests: visibleArgs.map((args) => ({ args, expected: reference(...args) })),
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /** Custom input: {"Employee": [[id, salary], ...]}. */
  parseCustomInput(raw) {
    const parsed = parseTablesInput(signature, raw);
    if (parsed.ok && parsed.args[0].some(([, s]) => s < 0 || s > 1e6)) return { ok: false, error: 'Salaries must be between 0 and 10^6.' };
    return parsed;
  },

  solveReference: (args) => reference(...args),
};

export default problem;
