/**
 * Problem: Address Lookup (SQL)
 *
 * Equivalent to LeetCode 175 "Combine Two Tables"; statement and tests are written for this
 * project. Teaches the outer join: every person appears, with or without an address.
 * SQL problem format: docs/PROBLEM_FORMAT.md, "SQL problems".
 */

import { mulberry32 } from '../../engine/rng.js';
import { parseTablesInput } from '../../engine/sql.js';

const COLUMNS = ['firstName', 'lastName', 'city', 'state'];

/**
 * Reference: one row per (person, address of that person), or one row with NULL city and state
 * for a person without any address. Addresses of unknown people are dropped.
 * @param {[number, string, string][]} persons rows [personId, lastName, firstName]
 * @param {[number, number, string, string][]} addresses rows [addressId, personId, city, state]
 * @returns {{ columns: string[], rows: (string|null)[][] }}
 */
export function reference(persons, addresses) {
  const byPerson = new Map();
  for (const [, personId, city, state] of addresses) {
    if (!byPerson.has(personId)) byPerson.set(personId, []);
    byPerson.get(personId).push([city, state]);
  }
  const rows = [];
  for (const [personId, lastName, firstName] of persons) {
    const found = byPerson.get(personId);
    if (!found) rows.push([firstName, lastName, null, null]);
    else for (const [city, state] of found) rows.push([firstName, lastName, city, state]);
  }
  return { columns: COLUMNS, rows };
}

const signature = {
  kind: 'sql',
  tables: [
    {
      name: 'Person',
      columns: [
        { name: 'personId', type: 'int', primaryKey: true },
        { name: 'lastName', type: 'string' },
        { name: 'firstName', type: 'string' },
      ],
    },
    {
      name: 'Address',
      columns: [
        { name: 'addressId', type: 'int', primaryKey: true },
        { name: 'personId', type: 'int' },
        { name: 'city', type: 'string' },
        { name: 'state', type: 'string' },
      ],
    },
  ],
  result: { columns: COLUMNS, ordered: false },
};

const FIRST = ['Ada', 'Ben', 'Chen', 'Dana', 'Eli', 'Fay', 'Gil', 'Hila', 'Ido', 'Joy'];
const LAST = ['Levi', 'Cohen', 'Mizrahi', 'Peretz', 'Biton', 'Dahan', 'Avraham', 'Friedman'];
const PLACES = [['Haifa', 'North'], ['Eilat', 'South'], ['Tel Aviv', 'Center'], ['New York', 'NY'], ['Austin', 'TX'], ['Boston', 'MA']];

/**
 * Deterministic tables: some people have no address, some have several, and some addresses
 * point at people who do not exist. Names repeat, so a result can legitimately hold equal rows.
 */
function randomTables(seed, nPersons, nAddresses) {
  const rnd = mulberry32(seed);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const persons = Array.from({ length: nPersons }, (_, i) => [i + 1, pick(LAST), pick(FIRST)]);
  const addresses = Array.from({ length: nAddresses }, (_, i) => {
    const [city, state] = pick(PLACES);
    // Up to 10% more ids than people exist: those addresses belong to nobody.
    return [i + 1, 1 + Math.floor(rnd() * Math.ceil(nPersons * 1.1)), city, state];
  });
  return [persons, addresses];
}

const visibleArgs = [
  [
    [[1, 'Wang', 'Allen'], [2, 'Alice', 'Bob']],
    [[1, 2, 'New York City', 'New York'], [2, 3, 'Leetcode', 'California']],
  ],
  [[[1, 'Levi', 'Dana']], []],
  [[[1, 'Cohen', 'Eli'], [2, 'Biton', 'Fay']], [[10, 1, 'Haifa', 'North'], [11, 2, 'Eilat', 'South']]],
  [[[5, 'Dahan', 'Gil']], [[1, 5, 'Haifa', 'North'], [2, 5, 'Austin', 'TX']]],
  [[], [[1, 1, 'Boston', 'MA']]],
];
const notes = [
  'Allen has no address, so city and state are NULL. Address 2 belongs to nobody.',
  'With no addresses at all, every person still appears.',
  'Everyone has exactly one address.',
];

// Hidden tests target: INNER JOIN (drops people without an address), joining on the wrong
// column (addressId instead of personId), starting from Address, deduplicating legitimate
// repeated rows, and two large tables.
const hiddenArgs = [
  [[], []],
  [[[1, 'Levi', 'Ada']], [[1, 2, 'Haifa', 'North']]],
  [[[1, 'Levi', 'Ada'], [2, 'Cohen', 'Ben']], [[2, 1, 'Haifa', 'North']]],
  [[[1, 'Levi', 'Ada'], [2, 'Levi', 'Ada']], [[1, 1, 'Eilat', 'South'], [2, 2, 'Eilat', 'South']]],
  [[[3, 'Peretz', 'Joy'], [4, 'Biton', 'Ido']], [[7, 3, 'Boston', 'MA'], [8, 3, 'Boston', 'MA'], [9, 9, 'Austin', 'TX']]],
  [[[100, 'Friedman', 'Hila']], [[100, 1, 'Austin', 'TX']]],
  randomTables(5, 40, 30),
  randomTables(9, 300, 500),
  randomTables(13, 4000, 3000),
  randomTables(21, 6000, 8000),
];

export const problem = {
  id: 'address-lookup',
  title: 'Address Lookup',
  difficulty: 'Easy',
  topics: ['sql'],
  patterns: ['LEFT JOIN', 'NULL handling'],
  timeLimitMs: 2000,

  statementHtml: `
    <p>The table <code>Person</code> holds people: <code>personId</code> is its primary key,
    and each row has a <code>lastName</code> and a <code>firstName</code>.</p>
    <p>The table <code>Address</code> holds addresses: <code>addressId</code> is its primary key,
    <code>personId</code> says whose address it is, and each row has a <code>city</code> and a
    <code>state</code>. A <code>personId</code> in <code>Address</code> may not exist in
    <code>Person</code>.</p>
    <p>Write a query that reports <code>firstName</code>, <code>lastName</code>,
    <code>city</code> and <code>state</code> for <b>every</b> person in <code>Person</code>. A
    person with no address appears once, with <code>NULL</code> city and state. A person with
    several addresses appears once per address.</p>
    <p>Return the result in any order, with the columns in that order and with those names.</p>
  `,
  constraints: [
    'Person(personId INT PRIMARY KEY, lastName VARCHAR, firstName VARCHAR)',
    'Address(addressId INT PRIMARY KEY, personId INT, city VARCHAR, state VARCHAR)',
    '0 <= rows per table <= 10^4',
    'Dialect: SQLite. One SELECT (or WITH) statement.',
  ],
  examples: visibleArgs.slice(0, 3).map((args, i) => ({
    input: `Person = ${JSON.stringify(args[0])}\nAddress = ${JSON.stringify(args[1])}`,
    output: JSON.stringify(reference(...args)),
    explanation: notes[i],
  })),

  hints: [
    'Which table must every output row come from, so that nobody goes missing?',
    'What does a plain JOIN do to a person who has no matching address?',
    'Which column links an address to its owner: addressId or personId?',
    'If a person has no address, what values should city and state hold?',
  ],

  // Walkthrough prose, shown after a solve (docs/PROBLEM_FORMAT.md).
  explanationHtml: `
    <h4>Idea</h4>
    <p>Start from <code>Person</code> and <code>LEFT JOIN</code> <code>Address</code> on
    <code>personId</code>, then select <code>firstName</code>, <code>lastName</code>,
    <code>city</code> and <code>state</code> in that order.</p>
    <h4>Why it works</h4>
    <p>A left join keeps every row of the left table. A person with matching addresses produces one
    row per match, and a person with none produces one row with <code>NULL</code> in the
    <code>Address</code> columns, which is exactly what the statement asks for. Addresses whose
    <code>personId</code> is not in <code>Person</code> have no left row to attach to, so they never
    appear.</p>
    <h4>Complexity</h4>
    <p>O(n + m) for n people and m addresses with a hash join or an index on
    <code>Address.personId</code>; without either, a nested-loop join can cost O(n * m). The output has
    at most n + m rows.</p>
    <h4>Pitfall</h4>
    <p>Using a plain <code>JOIN</code>: it is an inner join and silently drops every person without an
    address. Joining on <code>addressId</code> instead of <code>personId</code> is the other common slip,
    since both tables have an id column that looks plausible.</p>
    <h4>Brute force first</h4>
    <p>Build the two halves separately: an inner join for people with addresses, plus a
    <code>UNION ALL</code> of people where <code>NOT EXISTS</code> a matching address. It is correct,
    but without an index on <code>Address.personId</code> each correlated <code>NOT EXISTS</code> scans
    the whole <code>Address</code> table, O(n * m): about 10^4 * 10^4 = 10^8 row comparisons at the
    limits. Correlated scalar subqueries for <code>city</code> and <code>state</code> are worse: the same
    cost, and they can return only one address per person.</p>
    <h4>Trace</h4>
    <p>Visible test 4: one person, two addresses, both his. The left join walks <code>Person</code>:</p>
    <table class="trace" data-case="4">
      <thead><tr><th>personId</th><th>lastName</th><th>firstName</th><th>matching addresses</th></tr></thead>
      <tbody>
        <tr><td>5</td><td>Dahan</td><td>Gil</td><td>1 and 2: two output rows</td></tr>
      </tbody>
    </table>
    <table class="trace">
      <thead><tr><th>addressId</th><th>personId</th><th>city</th><th>state</th><th>joins to</th></tr></thead>
      <tbody>
        <tr><td>1</td><td>5</td><td>Haifa</td><td>North</td><td>Gil</td></tr>
        <tr><td>2</td><td>5</td><td>Austin</td><td>TX</td><td>Gil</td></tr>
      </tbody>
    </table>
    <p>Result: <code>[["Gil","Dahan","Haifa","North"],["Gil","Dahan","Austin","TX"]]</code>. A person
    with no address (visible test 2) would instead give one row ending in <code>null, null</code>.</p>
    <h4>Follow-ups</h4>
    <ul>
      <li>Show each person once, even with several addresses: <code>GROUP BY</code> the person and pick one address, or aggregate them with <code>GROUP_CONCAT(city)</code>.</li>
      <li>List only people with no address: the same left join with <code>WHERE a.addressId IS NULL</code> (an anti-join).</li>
      <li>Filter addresses to one state without losing people: put <code>a.state = 'TX'</code> in the <code>ON</code> clause, not in <code>WHERE</code>, which would turn the left join back into an inner one.</li>
    </ul>
    <h4>What interviewers look for</h4>
    <p>That you pick <code>LEFT JOIN</code> from the word "every", put <code>Person</code> on the left,
    join on <code>personId</code>, and know the difference between a condition in <code>ON</code> and the
    same condition in <code>WHERE</code>.</p>
  `,

  signature,

  visibleTests: visibleArgs.map((args) => ({ args, expected: reference(...args) })),
  hiddenTests: hiddenArgs.map((args) => ({ args, expected: reference(...args) })),

  /** Custom input: {"Person": [[personId, lastName, firstName], ...], "Address": [[addressId, personId, city, state], ...]}. */
  parseCustomInput: (raw) => parseTablesInput(signature, raw),

  solveReference: (args) => reference(...args),
};

export default problem;
