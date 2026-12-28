/* 42 Hand-Crafted, Runtime-Verified Coding & SQL Challenges
 * 12 SQL + 12 Java 21 + 10 JavaScript + 8 TypeScript
 */

const CODING_PROBLEMS = [
  // ═══════════════════ SQL (12 Challenges) ═══════════════════
  {
    uid: "SQL-C01", slug: "sql-dept-employee-count",
    title: "Employee Count Including Empty Departments",
    language: "sql", problemType: "sql", topic: "Joins", subtopic: "LEFT JOIN & COUNT",
    difficulty: "Easy", datasetId: "company_hr", estimatedMinutes: 8, points: 10,
    statement: "Return every department name (`dept_name`) and its number of employees (`emp_count`), **including departments with 0 employees** (like Legal). Order by `dept_name` ascending.",
    constraints: ["Return columns: dept_name, emp_count", "Departments with 0 employees must show 0, NOT 1"],
    examples: [{ input: "company_hr dataset", output: "Engineering: 3, HR: 1, Legal: 0, Sales: 3", explanation: "Use COUNT(e.emp_id) rather than COUNT(*) after LEFT JOIN." }],
    hints: ["Start FROM departments and LEFT JOIN employees.", "COUNT(*) counts NULL-padded rows as 1; count a non-nullable right-table column instead."],
    starterCode: "SELECT d.dept_name, 0 AS emp_count\nFROM departments d\nORDER BY d.dept_name ASC;",
    referenceSolution: "SELECT d.dept_name, COUNT(e.emp_id) AS emp_count\nFROM departments d\nLEFT JOIN employees e ON d.dept_id = e.dept_id\nGROUP BY d.dept_name\nORDER BY d.dept_name ASC;",
    explanation: "LEFT JOIN keeps Legal padded with NULL employee columns. COUNT(e.emp_id) ignores NULLs and accurately produces 0.",
    complexity: { time: "O(D + E)", space: "O(D)" },
    commonMistakes: ["Using COUNT(*) instead of COUNT(e.emp_id)", "Using INNER JOIN which drops Legal"],
    learningOutcome: "Prevent the empty-group LEFT JOIN COUNT(*) bug.",
    tags: ["sql", "left-join", "count", "null-handling"], companyTags: ["Infosys", "TCS", "Wipro"],
    testCases: [
      { name: "Public check (company_hr)", referenceSql: "SELECT d.dept_name, COUNT(e.emp_id) AS emp_count FROM departments d LEFT JOIN employees e ON d.dept_id = e.dept_id GROUP BY d.dept_name ORDER BY d.dept_name ASC;", orderSensitive: true, isHidden: false },
      { name: "Hidden edge dataset (2 empty depts)", overrideSeedSql: "INSERT INTO departments VALUES (1,'Eng',100),(2,'EmptyA',50),(3,'EmptyB',50); INSERT INTO employees VALUES (1,'X',1,NULL,100,2022);", referenceSql: "SELECT d.dept_name, COUNT(e.emp_id) AS emp_count FROM departments d LEFT JOIN employees e ON d.dept_id = e.dept_id GROUP BY d.dept_name ORDER BY d.dept_name ASC;", orderSensitive: true, isHidden: true },
    ],
  },
  {
    uid: "SQL-C02", slug: "sql-employees-earning-more-than-manager",
    title: "Employees Earning More Than Their Manager",
    language: "sql", problemType: "sql", topic: "Joins", subtopic: "SELF JOIN",
    difficulty: "Easy", datasetId: "company_hr", estimatedMinutes: 10, points: 15,
    statement: "Find all employees whose salary is strictly greater than their direct manager's salary. Return `emp_name`, `emp_salary`, and `mgr_salary`, ordered by `emp_name`.",
    constraints: ["Ignore employees with NULL manager_id", "Columns: emp_name, emp_salary, mgr_salary"],
    examples: [{ input: "company_hr dataset", output: "No rows (or matching rows on hidden dataset)", explanation: "Self-join employees e with employees m on e.manager_id = m.emp_id." }],
    hints: ["Alias employees twice: e (employee) and m (manager).", "Filter with e.salary > m.salary."],
    starterCode: "SELECT e.emp_name, e.salary AS emp_salary, m.salary AS mgr_salary\nFROM employees e\n-- JOIN managers here\nORDER BY e.emp_name;",
    referenceSolution: "SELECT e.emp_name, e.salary AS emp_salary, m.salary AS mgr_salary\nFROM employees e\nINNER JOIN employees m ON e.manager_id = m.emp_id\nWHERE e.salary > m.salary\nORDER BY e.emp_name;",
    explanation: "Self-joining `employees` links each employee to their manager row, enabling direct comparison of `e.salary` vs `m.salary`.",
    complexity: { time: "O(E)", space: "O(1)" },
    commonMistakes: ["Joining m.manager_id = e.emp_id (reversed direction)", "Forgetting to test salary inequality strictly (>)"],
    learningOutcome: "Write hierarchical self-joins fluently.",
    tags: ["sql", "self-join", "interview"], companyTags: ["Amazon", "Infosys", "Wipro"],
    testCases: [
      { name: "Default HR dataset", referenceSql: "SELECT e.emp_name, e.salary AS emp_salary, m.salary AS mgr_salary FROM employees e INNER JOIN employees m ON e.manager_id = m.emp_id WHERE e.salary > m.salary ORDER BY e.emp_name;", orderSensitive: true, isHidden: false },
      { name: "Hidden dataset with higher-earning IC", overrideSeedSql: "INSERT INTO employees VALUES (1,'Boss',1,NULL,100,2020),(2,'Star',1,1,130,2022),(3,'Peer',1,1,100,2022);", referenceSql: "SELECT e.emp_name, e.salary AS emp_salary, m.salary AS mgr_salary FROM employees e INNER JOIN employees m ON e.manager_id = m.emp_id WHERE e.salary > m.salary ORDER BY e.emp_name;", orderSensitive: true, isHidden: true },
    ],
  },
  {
    uid: "SQL-C03", slug: "sql-non-managers-null-safe",
    title: "Find Non-Managers (NULL-Safe Anti-Join)",
    language: "sql", problemType: "sql", topic: "Subqueries", subtopic: "NOT EXISTS",
    difficulty: "Medium", datasetId: "company_hr", estimatedMinutes: 10, points: 15,
    statement: "Return the `emp_name` of all employees who do **not** manage anyone. Note that the CEO's `manager_id` is `NULL`, so avoid the classic `NOT IN` trap! Order by `emp_name` ascending.",
    constraints: ["Return single column: emp_name", "Must work when manager_id contains NULL"],
    examples: [{ input: "company_hr dataset", output: "Ananya, Diya, Kabir, Rohan, Vikram", explanation: "Aarav (1) and Meera (4) manage others; the remaining 5 manage nobody." }],
    hints: ["Why does `NOT IN (SELECT manager_id FROM employees)` return 0 rows?", "Use `NOT EXISTS (SELECT 1 FROM employees sub WHERE sub.manager_id = e.emp_id)`."],
    starterCode: "SELECT e.emp_name\nFROM employees e\nORDER BY e.emp_name;",
    referenceSolution: "SELECT e.emp_name\nFROM employees e\nWHERE NOT EXISTS (\n  SELECT 1 FROM employees sub\n  WHERE sub.manager_id = e.emp_id\n)\nORDER BY e.emp_name;",
    explanation: "`NOT EXISTS` handles NULLs safely because it tests row existence rather than three-valued SQL inequality against every value including NULL.",
    complexity: { time: "O(E)", space: "O(1)" },
    commonMistakes: ["Using NOT IN without filtering `WHERE manager_id IS NOT NULL`"],
    learningOutcome: "Always prefer NOT EXISTS over NOT IN on nullable columns.",
    tags: ["sql", "null-trap", "not-exists", "subquery"], companyTags: ["TCS", "Infosys", "Product"],
    testCases: [
      { name: "HR dataset with NULL CEO manager_id", referenceSql: "SELECT e.emp_name FROM employees e WHERE NOT EXISTS (SELECT 1 FROM employees sub WHERE sub.manager_id = e.emp_id) ORDER BY e.emp_name;", orderSensitive: true, isHidden: false },
      { name: "Hidden dataset", overrideSeedSql: "INSERT INTO employees VALUES (1,'CEO',1,NULL,200,2018),(2,'VP',1,1,150,2019),(3,'Dev',1,2,100,2022);", referenceSql: "SELECT e.emp_name FROM employees e WHERE NOT EXISTS (SELECT 1 FROM employees sub WHERE sub.manager_id = e.emp_id) ORDER BY e.emp_name;", orderSensitive: true, isHidden: true },
    ],
  },
  {
    uid: "SQL-C04", slug: "sql-same-salary-unique-pairs",
    title: "Unique Employee Pairs Sharing Salary",
    language: "sql", problemType: "sql", topic: "Joins", subtopic: "Mirror-free Pairs",
    difficulty: "Easy", datasetId: "company_hr", estimatedMinutes: 8, points: 10,
    statement: "Find unordered unique pairs of employees in the same department who earn the exact same salary. Return `emp1`, `emp2`, `salary` ordered by `emp1`.",
    constraints: ["No self-pairs (A, A)", "No mirror duplicates (output Diya-Rohan, NOT Rohan-Diya)"],
    examples: [{ input: "company_hr dataset", output: "Diya | Rohan | 115000", explanation: "Condition `e1.emp_id < e2.emp_id` removes self and mirror pairs." }],
    hints: ["Self-join matching dept_id AND salary.", "Add `e1.emp_id < e2.emp_id`."],
    starterCode: "SELECT e1.emp_name AS emp1, e2.emp_name AS emp2, e1.salary\nFROM employees e1\nJOIN employees e2 ON e1.dept_id = e2.dept_id\nWHERE e1.salary = e2.salary\nORDER BY emp1;",
    referenceSolution: "SELECT e1.emp_name AS emp1, e2.emp_name AS emp2, e1.salary\nFROM employees e1\nJOIN employees e2 ON e1.dept_id = e2.dept_id AND e1.emp_id < e2.emp_id\nWHERE e1.salary = e2.salary\nORDER BY emp1;",
    explanation: "`e1.emp_id < e2.emp_id` guarantees each unordered pair appears exactly once with no self-joins.",
    complexity: { time: "O(E²)", space: "O(1)" },
    commonMistakes: ["Using != instead of < which emits both (A,B) and (B,A)"],
    learningOutcome: "Eliminate self and duplicate mirror pairs cleanly.",
    tags: ["sql", "self-join", "pairs"], companyTags: ["Wipro", "Infosys"],
    testCases: [
      { name: "Public check", referenceSql: "SELECT e1.emp_name AS emp1, e2.emp_name AS emp2, e1.salary FROM employees e1 JOIN employees e2 ON e1.dept_id = e2.dept_id AND e1.emp_id < e2.emp_id WHERE e1.salary = e2.salary ORDER BY emp1;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C05", slug: "sql-high-value-regions",
    title: "Sales Regions Above $8,000 Total",
    language: "sql", problemType: "sql", topic: "Aggregation", subtopic: "GROUP BY & HAVING",
    difficulty: "Beginner", datasetId: "company_hr", estimatedMinutes: 6, points: 10,
    statement: "List every `region` and its total sales (`total_sales`) where total sales strictly exceed `8000`. Order by `total_sales` descending.",
    constraints: ["Return columns: region, total_sales"],
    examples: [{ input: "company_hr dataset", output: "East: 10900, North: 10000, South: 8400", explanation: "West totals 6000 so it is excluded." }],
    hints: ["Group by region and filter aggregated SUM(amount) in HAVING."],
    starterCode: "SELECT region, SUM(amount) AS total_sales\nFROM sales\nGROUP BY region;",
    referenceSolution: "SELECT region, SUM(amount) AS total_sales\nFROM sales\nGROUP BY region\nHAVING SUM(amount) > 8000\nORDER BY total_sales DESC;",
    explanation: "Aggregate filters belong in `HAVING`, evaluated after `GROUP BY` sums each region.",
    complexity: { time: "O(S)", space: "O(R)" },
    commonMistakes: ["Putting SUM(amount) inside WHERE (syntax error)"],
    learningOutcome: "Distinguish WHERE vs HAVING cleanly.",
    tags: ["sql", "group-by", "having"], companyTags: ["TCS", "Wipro"],
    testCases: [
      { name: "Public check", referenceSql: "SELECT region, SUM(amount) AS total_sales FROM sales GROUP BY region HAVING SUM(amount) > 8000 ORDER BY total_sales DESC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C06", slug: "sql-customers-without-orders",
    title: "Inactive Customers With Zero Paid Orders",
    language: "sql", problemType: "sql", topic: "Subqueries", subtopic: "LEFT JOIN Filter",
    difficulty: "Medium", datasetId: "ecommerce_orders", estimatedMinutes: 10, points: 15,
    statement: "Find the `name` of customers who have **zero PAID orders** (note: cancelled orders do NOT count as paid!). Order by `name`.",
    constraints: ["Return single column: name"],
    examples: [{ input: "ecommerce_orders dataset", output: "Dev", explanation: "Dev placed no orders at all; Neha, Arjun, and Sara each have >=1 PAID order." }],
    hints: ["Either use NOT EXISTS checking status = 'PAID', or LEFT JOIN with status='PAID' inside ON."],
    starterCode: "SELECT c.name\nFROM customers c\nORDER BY c.name;",
    referenceSolution: "SELECT c.name\nFROM customers c\nWHERE NOT EXISTS (\n  SELECT 1 FROM orders o\n  WHERE o.customer_id = c.customer_id AND o.status = 'PAID'\n)\nORDER BY c.name;",
    explanation: "Checking `status = 'PAID'` inside the correlated subquery correctly classifies customers who only have CANCELLED orders as having zero PAID orders.",
    complexity: { time: "O(C + O)", space: "O(1)" },
    commonMistakes: ["Putting status = 'PAID' in WHERE after LEFT JOIN"],
    learningOutcome: "Handle optional status predicates correctly in anti-joins.",
    tags: ["sql", "anti-join", "ecommerce"], companyTags: ["Infosys", "Flipkart"],
    testCases: [
      { name: "Public dataset", referenceSql: "SELECT c.name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'PAID') ORDER BY c.name;", orderSensitive: true, isHidden: false },
      { name: "Hidden: customer w/ only cancelled order", overrideSeedSql: "INSERT INTO customers VALUES (1,'A','X'),(2,'B','Y'); INSERT INTO orders VALUES (1,1,'PAID','2026-01-01'),(2,2,'CANCELLED','2026-01-02');", referenceSql: "SELECT c.name FROM customers c WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = c.customer_id AND o.status = 'PAID') ORDER BY c.name;", orderSensitive: true, isHidden: true },
    ],
  },
  {
    uid: "SQL-C07", slug: "sql-paid-revenue-by-city",
    title: "Paid Revenue by Customer City (CTE)",
    language: "sql", problemType: "sql", topic: "CTEs", subtopic: "Multi-Table Revenue",
    difficulty: "Medium", datasetId: "ecommerce_orders", estimatedMinutes: 12, points: 20,
    statement: "Compute total **PAID** revenue (`qty * price`) for each customer `city`. Return `city` and `revenue`, ordered by `revenue` descending.",
    constraints: ["Exclude CANCELLED orders", "Columns: city, revenue"],
    examples: [{ input: "ecommerce_orders dataset", output: "Bengaluru: 520, Pune: 260, Delhi: 160", explanation: "Join customers → orders(PAID) → order_items → products." }],
    hints: ["Build a CTE joining paid orders to order_items and products.", "Sum qty * price grouped by customer city."],
    starterCode: "WITH paid_lines AS (\n  SELECT o.customer_id, oi.qty * p.price AS line_total\n  FROM orders o\n  JOIN order_items oi ON o.order_id = oi.order_id\n  JOIN products p ON oi.product_id = p.product_id\n  WHERE o.status = 'PAID'\n)\nSELECT c.city, SUM(pl.line_total) AS revenue\nFROM paid_lines pl\nJOIN customers c ON c.customer_id = pl.customer_id\nGROUP BY c.city;",
    referenceSolution: "WITH paid_lines AS (\n  SELECT o.customer_id, oi.qty * p.price AS line_total\n  FROM orders o\n  JOIN order_items oi ON o.order_id = oi.order_id\n  JOIN products p ON oi.product_id = p.product_id\n  WHERE o.status = 'PAID'\n)\nSELECT c.city, SUM(pl.line_total) AS revenue\nFROM paid_lines pl\nJOIN customers c ON c.customer_id = pl.customer_id\nGROUP BY c.city\nORDER BY revenue DESC;",
    explanation: "Separating line-item revenue calculation in a CTE keeps the final aggregation readable and easy to audit.",
    complexity: { time: "O(I)", space: "O(C)" },
    commonMistakes: ["Forgetting to multiply qty by unit price", "Missing ORDER BY revenue DESC"],
    learningOutcome: "Structure multi-table revenue reporting cleanly with CTEs.",
    tags: ["sql", "cte", "revenue", "ecommerce"], companyTags: ["Amazon", "Infosys"],
    testCases: [
      { name: "Public dataset", referenceSql: "WITH paid_lines AS (SELECT o.customer_id, oi.qty * p.price AS line_total FROM orders o JOIN order_items oi ON o.order_id = oi.order_id JOIN products p ON oi.product_id = p.product_id WHERE o.status = 'PAID') SELECT c.city, SUM(pl.line_total) AS revenue FROM paid_lines pl JOIN customers c ON c.customer_id = pl.customer_id GROUP BY c.city ORDER BY revenue DESC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C08", slug: "sql-second-highest-distinct-salary",
    title: "2nd Highest Distinct Salary (Window Function)",
    language: "sql", problemType: "sql", topic: "Window Functions", subtopic: "DENSE_RANK",
    difficulty: "Medium", datasetId: "company_hr", estimatedMinutes: 10, points: 15,
    statement: "Return every employee (`emp_name`, `salary`) earning the **2nd highest distinct salary** across the company. Order by `emp_name` ascending.",
    constraints: ["Handle ties accurately (both Diya & Rohan earn 115000!)", "Columns: emp_name, salary"],
    examples: [{ input: "company_hr dataset", output: "Diya: 115000, Rohan: 115000", explanation: "DENSE_RANK() assigns rank 1 to 140000 and rank 2 to both 115000 rows." }],
    hints: ["Why does ROW_NUMBER() fail on ties?", "Wrap `DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk` in a CTE and filter `rnk = 2`."],
    starterCode: "WITH ranked AS (\n  SELECT emp_name, salary,\n         DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n)\nSELECT emp_name, salary FROM ranked;",
    referenceSolution: "WITH ranked AS (\n  SELECT emp_name, salary,\n         DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk\n  FROM employees\n)\nSELECT emp_name, salary\nFROM ranked\nWHERE rnk = 2\nORDER BY emp_name ASC;",
    explanation: "`DENSE_RANK()` preserves distinct salary tiers with no gaps, returning all tied earners at rank 2.",
    complexity: { time: "O(E log E)", space: "O(E)" },
    commonMistakes: ["Using LIMIT 1 OFFSET 1 (misses ties)", "Using ROW_NUMBER() instead of DENSE_RANK()"],
    learningOutcome: "Apply DENSE_RANK() for tie-safe top-N distinct salary queries.",
    tags: ["sql", "window-function", "dense-rank"], companyTags: ["Amazon", "Infosys", "TCS"],
    testCases: [
      { name: "Public dataset with tie", referenceSql: "WITH ranked AS (SELECT emp_name, salary, DENSE_RANK() OVER (ORDER BY salary DESC) AS rnk FROM employees) SELECT emp_name, salary FROM ranked WHERE rnk = 2 ORDER BY emp_name ASC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C09", slug: "sql-top-earner-per-department",
    title: "Highest Paid Employee(s) Per Department",
    language: "sql", problemType: "sql", topic: "Window Functions", subtopic: "PARTITION BY",
    difficulty: "Intermediate", datasetId: "company_hr", estimatedMinutes: 12, points: 20,
    statement: "Return `dept_name`, `emp_name`, and `salary` for the top earner(s) inside **each department**. Order by `dept_name` ascending.",
    constraints: ["Empty departments excluded", "Columns: dept_name, emp_name, salary"],
    examples: [{ input: "company_hr dataset", output: "Engineering: Aarav 140000, HR: Vikram 90000, Sales: Meera 105000", explanation: "Partition DENSE_RANK() by dept_id." }],
    hints: ["Use `DENSE_RANK() OVER (PARTITION BY dept_id ORDER BY salary DESC)` inside a CTE."],
    starterCode: "WITH dept_rank AS (\n  SELECT d.dept_name, e.emp_name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.dept_id\n)\nSELECT dept_name, emp_name, salary FROM dept_rank;",
    referenceSolution: "WITH dept_rank AS (\n  SELECT d.dept_name, e.emp_name, e.salary,\n         DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk\n  FROM employees e\n  JOIN departments d ON e.dept_id = d.dept_id\n)\nSELECT dept_name, emp_name, salary\nFROM dept_rank\nWHERE rnk = 1\nORDER BY dept_name ASC;",
    explanation: "`PARTITION BY e.dept_id` restarts ranking per department, cleanly handling top-N-per-group queries.",
    complexity: { time: "O(E log E)", space: "O(E)" },
    commonMistakes: ["Filtering window function inside WHERE directly without CTE"],
    learningOutcome: "Solve Top-N per group interviews cleanly using PARTITION BY.",
    tags: ["sql", "window-function", "partition-by"], companyTags: ["Google", "Infosys", "Wipro"],
    testCases: [
      { name: "Public dataset", referenceSql: "WITH dept_rank AS (SELECT d.dept_name, e.emp_name, e.salary, DENSE_RANK() OVER (PARTITION BY e.dept_id ORDER BY e.salary DESC) AS rnk FROM employees e JOIN departments d ON e.dept_id = d.dept_id) SELECT dept_name, emp_name, salary FROM dept_rank WHERE rnk = 1 ORDER BY dept_name ASC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C10", slug: "sql-running-monthly-sales",
    title: "Monthly Sales With Running Total",
    language: "sql", problemType: "sql", topic: "Window Functions", subtopic: "Running Sum",
    difficulty: "Intermediate", datasetId: "company_hr", estimatedMinutes: 12, points: 20,
    statement: "Compute `sale_month`, `monthly_total`, and cumulative `running_total` ordered by `sale_month` ascending.",
    constraints: ["Aggregate by sale_month first, then compute running sum over months"],
    examples: [{ input: "company_hr dataset", output: "2026-01: 7300 / 7300, 2026-02: 13300 / 20600, 2026-03: 14700 / 35300", explanation: "Aggregate in a CTE, then SUM(monthly_total) OVER (ORDER BY sale_month)." }],
    hints: ["First CTE: GROUP BY sale_month.", "Outer query: `SUM(monthly_total) OVER (ORDER BY sale_month)`."],
    starterCode: "WITH monthly AS (\n  SELECT sale_month, SUM(amount) AS monthly_total\n  FROM sales\n  GROUP BY sale_month\n)\nSELECT sale_month, monthly_total, 0 AS running_total\nFROM monthly;",
    referenceSolution: "WITH monthly AS (\n  SELECT sale_month, SUM(amount) AS monthly_total\n  FROM sales\n  GROUP BY sale_month\n)\nSELECT sale_month, monthly_total,\n       SUM(monthly_total) OVER (ORDER BY sale_month) AS running_total\nFROM monthly\nORDER BY sale_month ASC;",
    explanation: "Pre-aggregating monthly totals avoids summing individual sale rows prematurely inside the window.",
    complexity: { time: "O(S + M log M)", space: "O(M)" },
    commonMistakes: ["Mixing GROUP BY directly with unaggregated columns"],
    learningOutcome: "Build financial cumulative running totals using CTE + window SUM.",
    tags: ["sql", "window-function", "running-total"], companyTags: ["Stripe", "Infosys"],
    testCases: [
      { name: "Public dataset", referenceSql: "WITH monthly AS (SELECT sale_month, SUM(amount) AS monthly_total FROM sales GROUP BY sale_month) SELECT sale_month, monthly_total, SUM(monthly_total) OVER (ORDER BY sale_month) AS running_total FROM monthly ORDER BY sale_month ASC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C11", slug: "sql-mom-sales-delta-lag",
    title: "Month-over-Month Sales Change (LAG)",
    language: "sql", problemType: "sql", topic: "Window Functions", subtopic: "LAG",
    difficulty: "Advanced", datasetId: "company_hr", estimatedMinutes: 14, points: 25,
    statement: "Return `sale_month`, `monthly_total`, and `prev_diff` (`monthly_total - previous_month_total`, NULL for the first month), ordered by `sale_month` ascending.",
    constraints: ["First row must have NULL for prev_diff", "Columns: sale_month, monthly_total, prev_diff"],
    examples: [{ input: "company_hr dataset", output: "2026-01: 7300 / NULL, 2026-02: 13300 / 6000, 2026-03: 14700 / 1400", explanation: "Use LAG(monthly_total) OVER (ORDER BY sale_month)." }],
    hints: ["Aggregate by month in a CTE first.", "Subtract `LAG(monthly_total) OVER (ORDER BY sale_month)`."],
    starterCode: "WITH monthly AS (\n  SELECT sale_month, SUM(amount) AS monthly_total\n  FROM sales\n  GROUP BY sale_month\n)\nSELECT sale_month, monthly_total, NULL AS prev_diff\nFROM monthly;",
    referenceSolution: "WITH monthly AS (\n  SELECT sale_month, SUM(amount) AS monthly_total\n  FROM sales\n  GROUP BY sale_month\n)\nSELECT sale_month, monthly_total,\n       monthly_total - LAG(monthly_total) OVER (ORDER BY sale_month) AS prev_diff\nFROM monthly\nORDER BY sale_month ASC;",
    explanation: "`LAG()` reaches back one ordered row without an expensive self-join, yielding NULL cleanly on the very first month.",
    complexity: { time: "O(S + M log M)", space: "O(M)" },
    commonMistakes: ["Passing default 0 to LAG() when NULL is expected for the first row"],
    learningOutcome: "Compute period-over-period growth metrics with LAG().",
    tags: ["sql", "window-function", "lag", "analytics"], companyTags: ["Amazon", "Swiggy"],
    testCases: [
      { name: "Public dataset", referenceSql: "WITH monthly AS (SELECT sale_month, SUM(amount) AS monthly_total FROM sales GROUP BY sale_month) SELECT sale_month, monthly_total, monthly_total - LAG(monthly_total) OVER (ORDER BY sale_month) AS prev_diff FROM monthly ORDER BY sale_month ASC;", orderSensitive: true, isHidden: false },
    ],
  },
  {
    uid: "SQL-C12", slug: "sql-learner-track-averages",
    title: "Average Score per Learning Track",
    language: "sql", problemType: "sql", topic: "Aggregation", subtopic: "JOIN & ROUND",
    difficulty: "Easy", datasetId: "streaming_analytics", estimatedMinutes: 8, points: 10,
    statement: "Return each `track` with at least 1 completion, its `completions_count`, and rounded average score (`avg_score`, 1 decimal place), ordered by `avg_score` descending.",
    constraints: ["Columns: track, completions_count, avg_score"],
    examples: [{ input: "streaming_analytics dataset", output: "TS: 1 / 94.0, SQL: 3 / 90.0, Java: 3 / 83.3, JS: 1 / 80.0", explanation: "Join lessons to completions and ROUND(AVG(score), 1)." }],
    hints: ["Use `ROUND(AVG(c.score), 1)` with `INNER JOIN` so uncompleted tracks are skipped."],
    starterCode: "SELECT l.track, COUNT(*) AS completions_count, ROUND(AVG(c.score), 1) AS avg_score\nFROM completions c\nJOIN lessons l ON c.lesson_id = l.lesson_id\nGROUP BY l.track;",
    referenceSolution: "SELECT l.track, COUNT(*) AS completions_count, ROUND(AVG(c.score), 1) AS avg_score\nFROM completions c\nJOIN lessons l ON c.lesson_id = l.lesson_id\nGROUP BY l.track\nORDER BY avg_score DESC;",
    explanation: "Standard analytics aggregation combining JOIN, COUNT, ROUND(AVG()), and descending sort.",
    complexity: { time: "O(C)", space: "O(T)" },
    commonMistakes: ["Forgetting ORDER BY avg_score DESC"],
    learningOutcome: "Build clean KPI track rollups in SQL.",
    tags: ["sql", "aggregation", "analytics"], companyTags: ["TCS", "Infosys"],
    testCases: [
      { name: "Public dataset", referenceSql: "SELECT l.track, COUNT(*) AS completions_count, ROUND(AVG(c.score), 1) AS avg_score FROM completions c JOIN lessons l ON c.lesson_id = l.lesson_id GROUP BY l.track ORDER BY avg_score DESC;", orderSensitive: true, isHidden: false },
    ],
  },

  // ═══════════════════ JAVA 21 (12 Challenges) ═══════════════════
  {
    uid: "JAVA-C01", slug: "java-palindrome-string",
    title: "Check Alphanumeric Palindrome",
    language: "java", problemType: "coding", topic: "Strings", subtopic: "Two Pointers",
    difficulty: "Beginner", estimatedMinutes: 10, points: 10,
    statement: "Read one line from stdin. Print `true` if it is a palindrome ignoring case and non-alphanumeric characters, otherwise print `false`.",
    constraints: ["Length up to 10^5", "Use O(1) extra space with two pointers"],
    examples: [{ input: "A man, a plan, a canal: Panama", output: "true", explanation: "Cleaned string is 'amanaplanacanalpanama'." }],
    hints: ["Keep left & right pointers moving inward while skipping `!Character.isLetterOrDigit(...)`."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine() : "";
    // TODO: print true or false
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine() : "";
    int l = 0, r = s.length() - 1;
    boolean ok = true;
    while (l < r) {
      while (l < r && !Character.isLetterOrDigit(s.charAt(l))) l++;
      while (l < r && !Character.isLetterOrDigit(s.charAt(r))) r--;
      if (Character.toLowerCase(s.charAt(l)) != Character.toLowerCase(s.charAt(r))) {
        ok = false; break;
      }
      l++; r--;
    }
    System.out.println(ok);
  }
}`,
    explanation: "Two pointers scan from both ends ignoring punctuation/spaces in O(n) time and O(1) extra memory.",
    complexity: { time: "O(n)", space: "O(1)" },
    commonMistakes: ["Forgetting to lowercase before comparison", "Building reversed copy inside loop"],
    learningOutcome: "Apply two-pointer string scanning cleanly.",
    tags: ["java", "strings", "two-pointers"], companyTags: ["TCS", "Wipro", "Infosys"],
    testCases: [
      { name: "Classic phrase", input: "A man, a plan, a canal: Panama", expectedOutput: "true", isHidden: false },
      { name: "Non-palindrome", input: "race a car", expectedOutput: "false", isHidden: false },
      { name: "Hidden digits", input: "12321!", expectedOutput: "true", isHidden: true },
      { name: "Hidden mixed false", input: "codingLAB", expectedOutput: "false", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C02", slug: "java-two-sum-indices",
    title: "Two Sum (Return Pair Indices)",
    language: "java", problemType: "dsa", topic: "Collections", subtopic: "HashMap",
    difficulty: "Easy", estimatedMinutes: 12, points: 15,
    statement: "Input format: line 1 has `n` and `target`; line 2 has `n` space-separated integers. Print the two 0-based indices `i j` (with `i < j`) whose values sum to `target`, or `-1` if none exists.",
    constraints: ["Solve in O(n) time using HashMap", "2 <= n <= 10^5"],
    examples: [{ input: "4 9\n2 7 11 15", output: "0 1", explanation: "nums[0] + nums[1] = 2 + 7 = 9." }],
    hints: ["Store value -> index in a HashMap while iterating.", "Before inserting nums[i], check if `target - nums[i]` is already in the map."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt(), target = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    // TODO: print "i j" or "-1"
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt(), target = sc.nextInt();
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < n; i++) {
      int x = sc.nextInt();
      int need = target - x;
      if (seen.containsKey(need)) {
        System.out.println(seen.get(need) + " " + i);
        return;
      }
      seen.put(x, i);
    }
    System.out.println("-1");
  }
}`,
    explanation: "One-pass HashMap lookup trades O(n) memory to cut brute-force O(n²) down to O(n) time.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Checking after putting the element (reuses same index)", "O(n²) nested loop on large input"],
    learningOutcome: "Master HashMap complement lookups.",
    tags: ["java", "hashmap", "dsa", "interview"], companyTags: ["Amazon", "Infosys", "TCS"],
    testCases: [
      { name: "Sample", input: "4 9\n2 7 11 15", expectedOutput: "0 1", isHidden: false },
      { name: "Duplicate values", input: "3 6\n3 2 3", expectedOutput: "0 2", isHidden: false },
      { name: "Hidden negative", input: "4 -1\n5 -3 2 4", expectedOutput: "1 2", isHidden: true },
      { name: "Hidden no answer", input: "3 100\n1 2 3", expectedOutput: "-1", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C03", slug: "java-valid-anagram",
    title: "Check Valid Anagram",
    language: "java", problemType: "coding", topic: "Strings", subtopic: "Frequency Count",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Read two lowercase words from stdin (space or newline separated). Print `true` if they are anagrams of each other, else `false`.",
    constraints: ["Lowercase ASCII letters a–z"],
    examples: [{ input: "listen silent", output: "true", explanation: "Both words have identical letter frequencies." }],
    hints: ["Use an `int[26]` counter array: increment for s, decrement for t."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String a = sc.next(), b = sc.next();
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String a = sc.next(), b = sc.next();
    if (a.length() != b.length()) { System.out.println(false); return; }
    int[] freq = new int[26];
    for (int i = 0; i < a.length(); i++) {
      freq[a.charAt(i) - 'a']++;
      freq[b.charAt(i) - 'a']--;
    }
    for (int c : freq) if (c != 0) { System.out.println(false); return; }
    System.out.println(true);
  }
}`,
    explanation: "Fixed `int[26]` counting runs in O(n) time and O(1) space — faster than sorting O(n log n).",
    complexity: { time: "O(n)", space: "O(1)" },
    commonMistakes: ["Skipping length check before indexing"],
    learningOutcome: "Use fixed alphabet arrays for frequency comparisons.",
    tags: ["java", "strings", "arrays"], companyTags: ["Wipro", "TCS"],
    testCases: [
      { name: "Anagram", input: "listen silent", expectedOutput: "true", isHidden: false },
      { name: "Not anagram", input: "rat car", expectedOutput: "false", isHidden: false },
      { name: "Hidden length mismatch", input: "abc ab", expectedOutput: "false", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C04", slug: "java-fibonacci-iterative",
    title: "Nth Fibonacci Number (DP)",
    language: "java", problemType: "dsa", topic: "Dynamic Programming", subtopic: "Iteration",
    difficulty: "Beginner", estimatedMinutes: 8, points: 10,
    statement: "Given integer `n` (`0 <= n <= 50`), print the `n`-th Fibonacci number where `F(0)=0, F(1)=1`.",
    constraints: ["Use `long` to avoid 32-bit int overflow!", "O(n) time, O(1) space"],
    examples: [{ input: "10", output: "55", explanation: "0,1,1,2,3,5,8,13,21,34,55" }],
    hints: ["F(50) overflows `int` — declare variables as `long`."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    // TODO: print F(n) using long
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    if (n <= 1) { System.out.println(n); return; }
    long a = 0, b = 1;
    for (int i = 2; i <= n; i++) {
      long next = a + b;
      a = b;
      b = next;
    }
    System.out.println(b);
  }
}`,
    explanation: "Bottom-up rolling variables avoid exponential recursion and 32-bit overflow.",
    complexity: { time: "O(n)", space: "O(1)" },
    commonMistakes: ["Using int instead of long", "Naive recursion causing TLE for n=50"],
    learningOutcome: "Recognize integer overflow and replace recursion with O(1) DP.",
    tags: ["java", "dp", "overflow"], companyTags: ["TCS", "Infosys", "Wipro"],
    testCases: [
      { name: "Base case", input: "0", expectedOutput: "0", isHidden: false },
      { name: "n=10", input: "10", expectedOutput: "55", isHidden: false },
      { name: "Hidden large n=50", input: "50", expectedOutput: "12586269025", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C05", slug: "java-valid-parentheses",
    title: "Balanced Brackets Validator",
    language: "java", problemType: "dsa", topic: "Collections", subtopic: "ArrayDeque Stack",
    difficulty: "Easy", estimatedMinutes: 12, points: 15,
    statement: "Given a string containing only `()[]{}`, print `true` if brackets are properly nested and balanced, otherwise `false`.",
    constraints: ["Use ArrayDeque as a stack"],
    examples: [{ input: "{[()]}", output: "true", explanation: "Every closing bracket matches the latest opening bracket." }],
    hints: ["Push opening brackets; on closing bracket check stack is non-empty and top matches."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNext() ? sc.next() : "";
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNext() ? sc.next() : "";
    Deque<Character> st = new ArrayDeque<>();
    for (char ch : s.toCharArray()) {
      if (ch == '(' || ch == '[' || ch == '{') st.push(ch);
      else {
        if (st.isEmpty()) { System.out.println(false); return; }
        char top = st.pop();
        if ((ch == ')' && top != '(') || (ch == ']' && top != '[') || (ch == '}' && top != '{')) {
          System.out.println(false); return;
        }
      }
    }
    System.out.println(st.isEmpty());
  }
}`,
    explanation: "`ArrayDeque` avoids synchronized legacy `Stack` overhead while enforcing strict LIFO bracket matching.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Forgetting final `st.isEmpty()` check (returns true for '(((')"],
    learningOutcome: "Use Deque for classic stack interview problems.",
    tags: ["java", "stack", "deque", "dsa"], companyTags: ["Amazon", "Infosys", "Wipro"],
    testCases: [
      { name: "Nested valid", input: "{[()]}", expectedOutput: "true", isHidden: false },
      { name: "Mismatched", input: "([)]", expectedOutput: "false", isHidden: false },
      { name: "Hidden unclosed", input: "(((", expectedOutput: "false", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C06", slug: "java-first-non-repeating-char",
    title: "First Non-Repeating Character",
    language: "java", problemType: "coding", topic: "Collections", subtopic: "LinkedHashMap",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Given a string, print the **first character** appearing exactly once, or `-1` if all characters repeat.",
    constraints: ["Preserve insertion order"],
    examples: [{ input: "swiss", output: "w", explanation: "s appears 3 times, w appears once first." }],
    hints: ["LinkedHashMap preserves insertion order as you count frequencies."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine() : "";
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine() : "";
    Map<Character, Integer> freq = new LinkedHashMap<>();
    for (char c : s.toCharArray()) freq.merge(c, 1, Integer::sum);
    for (var e : freq.entrySet()) {
      if (e.getValue() == 1) { System.out.println(e.getKey()); return; }
    }
    System.out.println("-1");
  }
}`,
    explanation: "`LinkedHashMap` preserves exact first-appearance order while `merge(c, 1, Integer::sum)` cleanly counts frequencies.",
    complexity: { time: "O(n)", space: "O(k)" },
    commonMistakes: ["Using plain HashMap which loses character order"],
    learningOutcome: "Choose LinkedHashMap when order matters during frequency scans.",
    tags: ["java", "hashmap", "linkedhashmap"], companyTags: ["Infosys", "TCS"],
    testCases: [
      { name: "swiss", input: "swiss", expectedOutput: "w", isHidden: false },
      { name: "all repeat", input: "aabbcc", expectedOutput: "-1", isHidden: false },
      { name: "Hidden", input: "leetcode", expectedOutput: "l", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C07", slug: "java-kadane-max-subarray",
    title: "Maximum Subarray Sum (Kadane's Algorithm)",
    language: "java", problemType: "dsa", topic: "Arrays", subtopic: "Kadane's Algorithm",
    difficulty: "Intermediate", estimatedMinutes: 15, points: 20,
    statement: "Line 1: integer `n`. Line 2: `n` integers (may all be negative!). Print the maximum sum of any contiguous non-empty subarray.",
    constraints: ["1 <= n <= 10^5", "Handle all-negative arrays accurately!"],
    examples: [{ input: "9\n-2 1 -3 4 -1 2 1 -5 4", output: "6", explanation: "Subarray [4, -1, 2, 1] sums to 6." }],
    hints: ["Initialize `cur = arr[0]` and `best = arr[0]` (NOT 0!)."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    int cur = sc.nextInt();
    int best = cur;
    for (int i = 1; i < n; i++) {
      int x = sc.nextInt();
      cur = Math.max(x, cur + x);
      best = Math.max(best, cur);
    }
    System.out.println(best);
  }
}`,
    explanation: "At each element, decide whether to extend the previous subarray or restart at `x`. Initializing from element 0 handles all-negative inputs.",
    complexity: { time: "O(n)", space: "O(1)" },
    commonMistakes: ["Initializing best = 0 (breaks on [-5, -2, -8])"],
    learningOutcome: "Solve optimal contiguous subarray problems in linear time.",
    tags: ["java", "arrays", "kadane", "dsa"], companyTags: ["Amazon", "Infosys", "TCS"],
    testCases: [
      { name: "Classic mixed", input: "9\n-2 1 -3 4 -1 2 1 -5 4", expectedOutput: "6", isHidden: false },
      { name: "All negative", input: "3\n-5 -2 -8", expectedOutput: "-2", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C08", slug: "java-binary-search-first-index",
    title: "Binary Search (Return Index)",
    language: "java", problemType: "dsa", topic: "Searching", subtopic: "Binary Search",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Line 1: `n` and `target`. Line 2: `n` sorted integers (ascending). Print the 0-based index of `target`, or `-1` if absent.",
    constraints: ["Avoid mid overflow: use `lo + (hi - lo) / 2`"],
    examples: [{ input: "5 7\n1 3 5 7 9", output: "3", explanation: "7 is located at index 3." }],
    hints: ["Keep `lo <= hi` and shrink search space by half every step."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt(), target = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt(), target = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
      int mid = lo + (hi - lo) / 2;
      if (arr[mid] == target) { System.out.println(mid); return; }
      if (arr[mid] < target) lo = mid + 1;
      else hi = mid - 1;
    }
    System.out.println("-1");
  }
}`,
    explanation: "Standard overflow-safe binary search halves the range each iteration in O(log n) time.",
    complexity: { time: "O(log n)", space: "O(1)" },
    commonMistakes: ["Writing `(lo + hi) / 2` which can overflow", "Using `lo < hi` and missing single-element match"],
    learningOutcome: "Write bug-free overflow-safe binary search.",
    tags: ["java", "binary-search", "dsa"], companyTags: ["TCS", "Infosys", "Wipro"],
    testCases: [
      { name: "Found", input: "5 7\n1 3 5 7 9", expectedOutput: "3", isHidden: false },
      { name: "Missing", input: "4 6\n1 3 5 7", expectedOutput: "-1", isHidden: false },
      { name: "Hidden single element", input: "1 42\n42", expectedOutput: "0", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C09", slug: "java-debug-off-by-one-reverse",
    title: "Debug: Reverse Array In-Place",
    language: "java", problemType: "debugging", topic: "Arrays", subtopic: "Off-by-One Bug",
    difficulty: "Beginner", estimatedMinutes: 7, points: 10,
    statement: "The starter code throws `ArrayIndexOutOfBoundsException` AND swaps twice (undoing the reverse!). Fix the bugs so it prints the reversed array space-separated.",
    constraints: ["Fix in-place without creating a second array"],
    examples: [{ input: "5\n1 2 3 4 5", output: "5 4 3 2 1", explanation: "Swap i with n - 1 - i only up to i < n / 2." }],
    hints: ["Bug 1: `arr[n - i]` goes out of bounds when `i = 0`.", "Bug 2: Looping `i < n` swaps every pair twice!"],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    // BUGGY LOOP: fix both bugs!
    for (int i = 0; i < n; i++) {
      int tmp = arr[i];
      arr[i] = arr[n - i];
      arr[n - i] = tmp;
    }
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < n; i++) sb.append(i > 0 ? " " : "").append(arr[i]);
    System.out.println(sb);
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    int[] arr = new int[n];
    for (int i = 0; i < n; i++) arr[i] = sc.nextInt();
    for (int i = 0; i < n / 2; i++) {
      int tmp = arr[i];
      arr[i] = arr[n - 1 - i];
      arr[n - 1 - i] = tmp;
    }
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < n; i++) sb.append(i > 0 ? " " : "").append(arr[i]);
    System.out.println(sb);
  }
}`,
    explanation: "Stopping at `n / 2` ensures each symmetric pair swaps exactly once, and `n - 1 - i` keeps indices inside `[0, n-1]`.",
    complexity: { time: "O(n)", space: "O(1)" },
    commonMistakes: ["Fixing only the index bound while leaving `i < n`"],
    learningOutcome: "Spot and fix classic off-by-one and double-swap bugs.",
    tags: ["java", "debugging", "arrays"], companyTags: ["Wipro", "TCS"],
    testCases: [
      { name: "Odd length", input: "5\n1 2 3 4 5", expectedOutput: "5 4 3 2 1", isHidden: false },
      { name: "Even length", input: "4\n10 20 30 40", expectedOutput: "40 30 20 10", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C10", slug: "java-reverse-words",
    title: "Reverse Words in a Sentence",
    language: "java", problemType: "coding", topic: "Strings", subtopic: "Tokenizing",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Given a line of text (possibly with extra leading/trailing/multiple spaces), print its words in reverse order separated by a single space.",
    constraints: ["Collapse consecutive spaces into one"],
    examples: [{ input: "  learn   java  fast  ", output: "fast java learn", explanation: "Trim and split on \\s+." }],
    hints: ["Call `s.trim().split(\"\\\\s+\")` and loop backwards."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine() : "";
    // TODO
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    String s = sc.hasNextLine() ? sc.nextLine().trim() : "";
    if (s.isEmpty()) { System.out.println(""); return; }
    String[] parts = s.split("\\s+");
    StringBuilder sb = new StringBuilder();
    for (int i = parts.length - 1; i >= 0; i--) {
      if (sb.length() > 0) sb.append(' ');
      sb.append(parts[i]);
    }
    System.out.println(sb);
  }
}`,
    explanation: "`trim()` + `split(\"\\\\s+\")` safely collapses multiple spaces before reversing word order.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Splitting on single space ' ' which leaves empty strings"],
    learningOutcome: "Cleanly normalize whitespace while tokenizing strings.",
    tags: ["java", "strings", "regex"], companyTags: ["TCS", "Infosys"],
    testCases: [
      { name: "Extra spaces", input: "  learn   java  fast  ", expectedOutput: "fast java learn", isHidden: false },
      { name: "Hidden single word", input: "codingLAB", expectedOutput: "codingLAB", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C11", slug: "java-oop-bank-account",
    title: "OOP: Encapsulated BankAccount Class",
    language: "java", problemType: "oop", topic: "OOP", subtopic: "Encapsulation",
    difficulty: "Easy", estimatedMinutes: 12, points: 15,
    statement: "Read initial balance, then `k` commands (`DEPOSIT x` or `WITHDRAW x`). Withdrawals exceeding current balance or non-positive amounts must be ignored. Print final balance.",
    constraints: ["Balance can never drop below 0"],
    examples: [{ input: "100\n3\nDEPOSIT 50\nWITHDRAW 200\nWITHDRAW 30", output: "120", explanation: "WITHDRAW 200 is rejected; final = 100 + 50 - 30 = 120." }],
    hints: ["Keep `balance` private inside `BankAccount` and validate inside `deposit`/`withdraw`."],
    starterCode: `import java.util.*;

class BankAccount {
  private int balance;
  BankAccount(int initial) { this.balance = Math.max(0, initial); }
  // TODO: deposit(int amt), withdraw(int amt), getBalance()
}

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    BankAccount acc = new BankAccount(sc.nextInt());
    int k = sc.nextInt();
    for (int i = 0; i < k; i++) {
      String cmd = sc.next();
      int amt = sc.nextInt();
      // TODO: call acc methods
    }
    // TODO: print final balance
  }
}`,
    referenceSolution: `import java.util.*;

class BankAccount {
  private int balance;
  BankAccount(int initial) { this.balance = Math.max(0, initial); }
  void deposit(int amt) { if (amt > 0) balance += amt; }
  void withdraw(int amt) { if (amt > 0 && amt <= balance) balance -= amt; }
  int getBalance() { return balance; }
}

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    BankAccount acc = new BankAccount(sc.nextInt());
    int k = sc.nextInt();
    for (int i = 0; i < k; i++) {
      String cmd = sc.next();
      int amt = sc.nextInt();
      if ("DEPOSIT".equals(cmd)) acc.deposit(amt);
      else if ("WITHDRAW".equals(cmd)) acc.withdraw(amt);
    }
    System.out.println(acc.getBalance());
  }
}`,
    explanation: "Encapsulation guards class invariants (no negative balance or invalid deposit) inside controlled methods rather than exposing fields.",
    complexity: { time: "O(k)", space: "O(1)" },
    commonMistakes: ["Using == to compare Java Strings instead of .equals()"],
    learningOutcome: "Enforce business invariants using encapsulated OOP classes.",
    tags: ["java", "oop", "encapsulation"], companyTags: ["Infosys", "Wipro"],
    testCases: [
      { name: "Rejected overdraft", input: "100\n3\nDEPOSIT 50\nWITHDRAW 200\nWITHDRAW 30", expectedOutput: "120", isHidden: false },
      { name: "Hidden negative deposit", input: "50\n2\nDEPOSIT -20\nWITHDRAW 50", expectedOutput: "0", isHidden: true },
    ],
  },
  {
    uid: "JAVA-C12", slug: "java-streams-even-sum",
    title: "Streams: Sum Squares of Unique Even Numbers",
    language: "java", problemType: "coding", topic: "Streams & Lambdas", subtopic: "Pipeline",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Line 1: `n`. Line 2: `n` integers. Using Java Streams, compute the sum of squares of all **distinct even** integers.",
    constraints: ["Handle negative even integers too (e.g., (-2)^2 = 4)"],
    examples: [{ input: "6\n2 4 2 3 5 -2", output: "24", explanation: "Distinct evens: 2, 4, -2 -> 4 + 16 + 4 = 24." }],
    hints: ["Chain `.distinct().filter(x -> x % 2 == 0).mapToLong(x -> 1L * x * x).sum()`."],
    starterCode: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    List<Integer> nums = new ArrayList<>();
    for (int i = 0; i < n; i++) nums.add(sc.nextInt());
    // TODO: use Streams
  }
}`,
    referenceSolution: `import java.util.*;

public class Main {
  public static void main(String[] args) {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt();
    List<Integer> nums = new ArrayList<>();
    for (int i = 0; i < n; i++) nums.add(sc.nextInt());
    long res = nums.stream()
      .distinct()
      .filter(x -> x % 2 == 0)
      .mapToLong(x -> 1L * x * x)
      .sum();
    System.out.println(res);
  }
}`,
    explanation: "Concise declarative stream pipeline combining `distinct`, `filter`, primitive `mapToLong`, and terminal `sum`.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Checking `x % 2 == 1` or overflowing int on square"],
    learningOutcome: "Build clean primitive Java Stream aggregation pipelines.",
    tags: ["java", "streams", "lambdas"], companyTags: ["Infosys", "Product"],
    testCases: [
      { name: "With duplicates & negative", input: "6\n2 4 2 3 5 -2", expectedOutput: "24", isHidden: false },
      { name: "Hidden all odd", input: "3\n1 3 5", expectedOutput: "0", isHidden: true },
    ],
  },

  // ═══════════════════ JAVASCRIPT (10 Challenges) ═══════════════════
  {
    uid: "JS-C01", slug: "js-fizzbuzz-json",
    title: "FizzBuzz Range Printer",
    language: "javascript", problemType: "coding", topic: "Fundamentals", subtopic: "Control Flow",
    difficulty: "Beginner", estimatedMinutes: 6, points: 10,
    statement: "Read integer `n` from stdin and print `1..n` comma-separated, replacing multiples of 3 with `Fizz`, 5 with `Buzz`, and both with `FizzBuzz`.",
    constraints: ["1 <= n <= 100"],
    examples: [{ input: "5", output: "1,2,Fizz,4,Buzz", explanation: "3 -> Fizz, 5 -> Buzz." }],
    hints: ["Check `% 15 === 0` before `% 3` or `% 5`."],
    starterCode: `const fs = require('fs');
const n = Number(fs.readFileSync(0, 'utf8').trim());
// TODO: console.log(...)`,
    referenceSolution: `const fs = require('fs');
const n = Number(fs.readFileSync(0, 'utf8').trim());
const out = [];
for (let i = 1; i <= n; i++) {
  if (i % 15 === 0) out.push('FizzBuzz');
  else if (i % 3 === 0) out.push('Fizz');
  else if (i % 5 === 0) out.push('Buzz');
  else out.push(String(i));
}
console.log(out.join(','));`,
    explanation: "Checking divisibility by 15 first ensures multiples of both 3 and 5 print `FizzBuzz` rather than `Fizz`.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Putting `% 3` check before `% 15`"],
    learningOutcome: "Structure mutually exclusive branching cleanly.",
    tags: ["javascript", "basics"], companyTags: ["Wipro", "TCS"],
    testCases: [
      { name: "n=5", input: "5", expectedOutput: "1,2,Fizz,4,Buzz", isHidden: false },
      { name: "Hidden n=15", input: "15", expectedOutput: "1,2,Fizz,4,Buzz,Fizz,7,8,Fizz,Buzz,11,Fizz,13,14,FizzBuzz", isHidden: true },
    ],
  },
  {
    uid: "JS-C02", slug: "js-debug-var-loop-closure",
    title: "Debug: Closure Loop Printing 3 3 3",
    language: "javascript", problemType: "debugging", topic: "Closures & Scope", subtopic: "Block Scope",
    difficulty: "Easy", estimatedMinutes: 7, points: 10,
    statement: "The starter code currently outputs `3 3 3` because of `var` function scoping. Fix it so it prints `0 1 2` (space-separated) using block scoping.",
    constraints: ["Keep the callback array pattern intact"],
    examples: [{ input: "", output: "0 1 2", explanation: "Each iteration needs its own lexical binding." }],
    hints: ["Replace `var i` with `let i`."],
    starterCode: `const fns = [];
for (var i = 0; i < 3; i++) {
  fns.push(() => i);
}
console.log(fns.map(fn => fn()).join(' '));`,
    referenceSolution: `const fns = [];
for (let i = 0; i < 3; i++) {
  fns.push(() => i);
}
console.log(fns.map(fn => fn()).join(' '));`,
    explanation: "`let` creates a fresh lexical binding per loop iteration, so each closure captures its own value (`0`, `1`, `2`).",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Mutating outer variable instead of creating block binding"],
    learningOutcome: "Master closure capture across loop iterations.",
    tags: ["javascript", "closures", "debugging"], companyTags: ["Infosys", "Frontend"],
    testCases: [
      { name: "Prints 0 1 2", input: "", expectedOutput: "0 1 2", isHidden: false },
    ],
  },
  {
    uid: "JS-C03", slug: "js-flatten-array",
    title: "Flatten Nested Array (Recursive)",
    language: "javascript", problemType: "coding", topic: "Arrays & Objects", subtopic: "Recursion",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Read a JSON array (arbitrarily nested) from stdin and print its completely flattened JSON array **without** calling `.flat()`.",
    constraints: ["No Array.prototype.flat()"],
    examples: [{ input: "[1,[2,[3,4]],5]", output: "[1,2,3,4,5]", explanation: "Recursively push non-array items into result." }],
    hints: ["Check `Array.isArray(item)` recursively."],
    starterCode: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8'));
function flatten(input) {
  // TODO
  return input;
}
console.log(JSON.stringify(flatten(arr)));`,
    referenceSolution: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8'));
function flatten(input, out = []) {
  for (const item of input) {
    if (Array.isArray(item)) flatten(item, out);
    else out.push(item);
  }
  return out;
}
console.log(JSON.stringify(flatten(arr)));`,
    explanation: "Passing an accumulator array avoids O(n²) intermediate array concatenations.",
    complexity: { time: "O(n)", space: "O(d)" },
    commonMistakes: ["Calling `.concat()` inside recursion creating unnecessary copies"],
    learningOutcome: "Flatten recursive tree/array structures efficiently.",
    tags: ["javascript", "recursion", "arrays"], companyTags: ["Frontend", "Swiggy"],
    testCases: [
      { name: "Nested", input: "[1,[2,[3,4]],5]", expectedOutput: "[1,2,3,4,5]", isHidden: false },
      { name: "Hidden empty inner", input: "[[],1,[[2]],[]]", expectedOutput: "[1,2]", isHidden: true },
    ],
  },
  {
    uid: "JS-C04", slug: "js-group-by-key",
    title: "Implement GroupBy Utility",
    language: "javascript", problemType: "coding", topic: "Arrays & Objects", subtopic: "reduce",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Stdin is JSON `{ \"items\": [...], \"key\": \"role\" }`. Group the objects by `item[key]` and print the resulting JSON object with keys sorted alphabetically.",
    constraints: ["Return arrays preserving original order within each group"],
    examples: [{ input: "{\"items\":[{\"n\":\"a\",\"r\":\"dev\"},{\"n\":\"b\",\"r\":\"qa\"}],\"key\":\"r\"}", output: "{\"dev\":[{\"n\":\"a\",\"r\":\"dev\"}],\"qa\":[{\"n\":\"b\",\"r\":\"qa\"}]}", explanation: "Use reduce and sort keys before JSON.stringify." }],
    hints: ["Create `Object.create(null)` or plain object, initialize `acc[k] ??= []`."],
    starterCode: `const fs = require('fs');
const { items, key } = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO: group and sort keys`,
    referenceSolution: `const fs = require('fs');
const { items, key } = JSON.parse(fs.readFileSync(0, 'utf8'));
const grouped = {};
for (const item of items) {
  const k = String(item[key]);
  if (!Object.prototype.hasOwnProperty.call(grouped, k)) grouped[k] = [];
  grouped[k].push(item);
}
const sorted = {};
for (const k of Object.keys(grouped).sort()) sorted[k] = grouped[k];
console.log(JSON.stringify(sorted));`,
    explanation: "`Object.prototype.hasOwnProperty` safely guards against prototype key collisions (like `'constructor'`).",
    complexity: { time: "O(n + k log k)", space: "O(n)" },
    commonMistakes: ["Mutating `Object.prototype` keys blindly"],
    learningOutcome: "Build safe dictionary grouping utilities in JS.",
    tags: ["javascript", "objects", "reduce"], companyTags: ["Frontend", "Infosys"],
    testCases: [
      { name: "Role grouping", input: "{\"items\":[{\"n\":\"a\",\"r\":\"qa\"},{\"n\":\"b\",\"r\":\"dev\"},{\"n\":\"c\",\"r\":\"dev\"}],\"key\":\"r\"}", expectedOutput: "{\"dev\":[{\"n\":\"b\",\"r\":\"dev\"},{\"n\":\"c\",\"r\":\"dev\"}],\"qa\":[{\"n\":\"a\",\"r\":\"qa\"}]}", isHidden: false },
    ],
  },
  {
    uid: "JS-C05", slug: "js-chunk-array",
    title: "Chunk Array Into Fixed Size",
    language: "javascript", problemType: "coding", topic: "Arrays & Objects", subtopic: "slice",
    difficulty: "Beginner", estimatedMinutes: 7, points: 10,
    statement: "Stdin JSON: `{ \"arr\": [...], \"size\": k }`. Split `arr` into chunks of length `k` (last chunk may be smaller) and print JSON.",
    constraints: ["size >= 1"],
    examples: [{ input: "{\"arr\":[1,2,3,4,5],\"size\":2}", output: "[[1,2],[3,4],[5]]", explanation: "Step i by size and slice(i, i + size)." }],
    hints: ["Loop `for (let i = 0; i < arr.length; i += size)`."],
    starterCode: `const fs = require('fs');
const { arr, size } = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO`,
    referenceSolution: `const fs = require('fs');
const { arr, size } = JSON.parse(fs.readFileSync(0, 'utf8'));
const res = [];
for (let i = 0; i < arr.length; i += size) res.push(arr.slice(i, i + size));
console.log(JSON.stringify(res));`,
    explanation: "`slice()` never mutates the source array and handles tail chunks automatically.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Using splice() inside loop and skipping elements"],
    learningOutcome: "Chunk paginated data cleanly without mutation.",
    tags: ["javascript", "arrays"], companyTags: ["TCS", "Wipro"],
    testCases: [
      { name: "Odd tail", input: "{\"arr\":[1,2,3,4,5],\"size\":2}", expectedOutput: "[[1,2],[3,4],[5]]", isHidden: false },
      { name: "Hidden exact fit", input: "{\"arr\":[1,2,3,4],\"size\":2}", expectedOutput: "[[1,2],[3,4]]", isHidden: true },
    ],
  },
  {
    uid: "JS-C06", slug: "js-memoize-function",
    title: "Implement Memoize Wrapper",
    language: "javascript", problemType: "coding", topic: "Closures & Scope", subtopic: "Caching",
    difficulty: "Intermediate", estimatedMinutes: 12, points: 20,
    statement: "Implement `memoize(fn)` using a `Map`. Stdin is JSON list of integer inputs to feed into memoized `square(x)`. Print `calls:<count> results:<json>`.",
    constraints: ["Cache identical inputs so `fn` runs only once per unique key"],
    examples: [{ input: "[2,3,2,4,3]", output: "calls:3 results:[4,9,4,16,9]", explanation: "2 and 3 hit cache on repeat calls." }],
    hints: ["Check `cache.has(key)` (not truthiness!) so cached `0` is still returned."],
    starterCode: `const fs = require('fs');
const inputs = JSON.parse(fs.readFileSync(0, 'utf8'));
let calls = 0;
function memoize(fn) {
  // TODO
  return fn;
}
const sq = memoize((x) => { calls++; return x * x; });
const results = inputs.map((x) => sq(x));
console.log(\`calls:\${calls} results:\${JSON.stringify(results)}\`);`,
    referenceSolution: `const fs = require('fs');
const inputs = JSON.parse(fs.readFileSync(0, 'utf8'));
let calls = 0;
function memoize(fn) {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key);
    const val = fn(...args);
    cache.set(key, val);
    return val;
  };
}
const sq = memoize((x) => { calls++; return x * x; });
const results = inputs.map((x) => sq(x));
console.log(\`calls:\${calls} results:\${JSON.stringify(results)}\`);`,
    explanation: "`cache.has(key)` handles falsy cached values like `0`, `false`, or `\"\"` accurately.",
    complexity: { time: "O(1) per lookup", space: "O(u)" },
    commonMistakes: ["Writing `if (cache.get(key))` which misses cached `0`!"],
    learningOutcome: "Build production-safe closure memoization caches.",
    tags: ["javascript", "closures", "memoization"], companyTags: ["Frontend", "Amazon"],
    testCases: [
      { name: "With repeats", input: "[2,3,2,4,3]", expectedOutput: "calls:3 results:[4,9,4,16,9]", isHidden: false },
      { name: "Hidden falsy zero", input: "[0,0,5]", expectedOutput: "calls:2 results:[0,0,25]", isHidden: true },
    ],
  },
  {
    uid: "JS-C07", slug: "js-second-largest-distinct",
    title: "Second Largest Distinct Number",
    language: "javascript", problemType: "coding", topic: "Arrays & Objects", subtopic: "Numeric Sort Trap",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Stdin is a JSON array of numbers. Print the 2nd largest **distinct** number, or `null` if fewer than 2 distinct numbers exist.",
    constraints: ["Do NOT rely on default `.sort()` lexicographical order!"],
    examples: [{ input: "[10, 2, 10, 5]", output: "5", explanation: "Distinct sorted descending: [10, 5, 2]." }],
    hints: ["Deduplicate via `new Set(arr)` and sort with `(a, b) => b - a`."],
    starterCode: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO`,
    referenceSolution: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8'));
const uniq = [...new Set(arr)].sort((a, b) => b - a);
console.log(uniq.length >= 2 ? uniq[1] : null);`,
    explanation: "Passing `(a, b) => b - a` avoids JS's default string-comparison sort bug (`'10' < '2'`).",
    complexity: { time: "O(n log n)", space: "O(n)" },
    commonMistakes: ["Forgetting numeric comparator inside `.sort()`"],
    learningOutcome: "Avoid the JS lexicographical sort pitfall.",
    tags: ["javascript", "arrays", "sort"], companyTags: ["TCS", "Wipro"],
    testCases: [
      { name: "With duplicate max", input: "[10, 2, 10, 5]", expectedOutput: "5", isHidden: false },
      { name: "Hidden all equal", input: "[7, 7, 7]", expectedOutput: "null", isHidden: true },
    ],
  },
  {
    uid: "JS-C08", slug: "js-promise-event-loop-predict",
    title: "Predict Event Loop Execution Order",
    language: "javascript", problemType: "output", topic: "Async & Event Loop", subtopic: "Microtasks",
    difficulty: "Medium", estimatedMinutes: 5, points: 10,
    statement: "Modify the starter code's `answer` string ONLY (do not add timers) so it prints the exact space-separated order logged by:\n`console.log('A'); setTimeout(()=>console.log('B'),0); Promise.resolve().then(()=>console.log('C')); console.log('D');`",
    constraints: ["Exact order separated by single spaces"],
    examples: [{ input: "", output: "A D C B", explanation: "Sync -> Microtasks -> Macrotasks." }],
    hints: ["Promises run in the microtask queue before setTimeout macrotasks."],
    starterCode: `const answer = "A B C D"; // TODO: fix execution order
console.log(answer);`,
    referenceSolution: `const answer = "A D C B";
console.log(answer);`,
    explanation: "Synchronous logs (`A`, `D`) execute first, then microtasks (`C`), then macrotasks (`B`).",
    complexity: { time: "O(1)", space: "O(1)" },
    commonMistakes: ["Assuming setTimeout(..., 0) runs before Promise.then"],
    learningOutcome: "Predict JS Event Loop microtask vs macrotask order.",
    tags: ["javascript", "event-loop", "promises"], companyTags: ["Frontend", "Infosys"],
    testCases: [
      { name: "Exact order", input: "", expectedOutput: "A D C B", isHidden: false },
    ],
  },
  {
    uid: "JS-C09", slug: "js-promise-all-settled-summary",
    title: "Async: Summarize Mixed Promise Results",
    language: "javascript", problemType: "coding", topic: "Async & Event Loop", subtopic: "Promise.allSettled",
    difficulty: "Intermediate", estimatedMinutes: 10, points: 15,
    statement: "Stdin is a JSON array of numbers. Positive numbers resolve to themselves; negative/zero reject. Use `Promise.allSettled` and print `ok:<sum> failed:<count>`.",
    constraints: ["Do NOT fail fast with Promise.all"],
    examples: [{ input: "[10, -2, 5, 0]", output: "ok:15 failed:2", explanation: "10+5 fulfilled, -2 and 0 rejected." }],
    hints: ["Check `r.status === 'fulfilled'` vs `'rejected'`."],
    starterCode: `const fs = require('fs');
const nums = JSON.parse(fs.readFileSync(0, 'utf8'));
const check = (x) => x > 0 ? Promise.resolve(x) : Promise.reject('bad');
(async () => {
  // TODO: use Promise.allSettled
})();`,
    referenceSolution: `const fs = require('fs');
const nums = JSON.parse(fs.readFileSync(0, 'utf8'));
const check = (x) => x > 0 ? Promise.resolve(x) : Promise.reject('bad');
(async () => {
  const results = await Promise.allSettled(nums.map(check));
  let ok = 0, failed = 0;
  for (const r of results) {
    if (r.status === 'fulfilled') ok += r.value;
    else failed++;
  }
  console.log(\`ok:\${ok} failed:\${failed}\`);
})();`,
    explanation: "`Promise.allSettled` collects every outcome so one rejected promise never hides fulfilled values.",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Using Promise.all which jumps straight to catch"],
    learningOutcome: "Handle partial async failures safely with Promise.allSettled.",
    tags: ["javascript", "async", "promises"], companyTags: ["Frontend", "Node.js"],
    testCases: [
      { name: "Mixed batch", input: "[10, -2, 5, 0]", expectedOutput: "ok:15 failed:2", isHidden: false },
      { name: "Hidden all fail", input: "[-1, -5]", expectedOutput: "ok:0 failed:2", isHidden: true },
    ],
  },
  {
    uid: "JS-C10", slug: "js-longest-common-prefix",
    title: "Longest Common Prefix",
    language: "javascript", problemType: "coding", topic: "Strings", subtopic: "Prefix Scan",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Stdin is a JSON array of strings. Print their longest common prefix (empty string if none).",
    constraints: ["Array may contain 1 to 100 strings"],
    examples: [{ input: "[\"flower\",\"flow\",\"flight\"]", output: "fl", explanation: "All three start with 'fl'." }],
    hints: ["Start with `prefix = strs[0]` and trim until every string `.startsWith(prefix)`."],
    starterCode: `const fs = require('fs');
const strs = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO`,
    referenceSolution: `const fs = require('fs');
const strs = JSON.parse(fs.readFileSync(0, 'utf8'));
let prefix = strs[0] || "";
for (let i = 1; i < strs.length; i++) {
  while (!strs[i].startsWith(prefix)) {
    prefix = prefix.slice(0, -1);
    if (!prefix) break;
  }
}
console.log(prefix);`,
    explanation: "Horizontal prefix shrinking terminates early whenever no shared prefix remains.",
    complexity: { time: "O(total chars)", space: "O(1)" },
    commonMistakes: ["Forgetting empty prefix guard"],
    learningOutcome: "Use horizontal scanning for shared string prefixes.",
    tags: ["javascript", "strings"], companyTags: ["TCS", "Infosys"],
    testCases: [
      { name: "Common fl", input: "[\"flower\",\"flow\",\"flight\"]", expectedOutput: "fl", isHidden: false },
      { name: "Hidden none", input: "[\"dog\",\"racecar\",\"car\"]", expectedOutput: "", isHidden: true },
    ],
  },

  // ═══════════════════ TYPESCRIPT (8 Challenges) ═══════════════════
  {
    uid: "TS-C01", slug: "ts-generic-pick-keys",
    title: "Implement Generic pickKeys<T, K>",
    language: "typescript", problemType: "coding", topic: "Generics", subtopic: "keyof Constraints",
    difficulty: "Intermediate", estimatedMinutes: 10, points: 20,
    statement: "Implement a strictly typed `pickKeys<T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K>`. Must pass **TypeScript type-checking (`tsc`)** and print the picked JSON object.",
    constraints: ["Must compile cleanly with zero TS errors", "No `any` types"],
    examples: [{ input: "{\"obj\":{\"id\":1,\"name\":\"Asha\",\"pw\":\"secret\"},\"keys\":[\"id\",\"name\"]}", output: "{\"id\":1,\"name\":\"Asha\"}", explanation: "Returns only selected keys with inferred Pick<T,K> type." }],
    hints: ["Declare `const out = {} as Pick<T, K>;` and copy each key `k`."],
    starterCode: `import * as fs from 'fs';

function pickKeys<T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> {
  // TODO
  return obj as unknown as Pick<T, K>;
}

const { obj, keys } = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(pickKeys(obj, keys)));`,
    referenceSolution: `import * as fs from 'fs';

function pickKeys<T extends object, K extends keyof T>(obj: T, keys: K[]): Pick<T, K> {
  const out = {} as Pick<T, K>;
  for (const k of keys) {
    if (k in obj) out[k] = obj[k];
  }
  return out;
}

const { obj, keys } = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(pickKeys(obj, keys)));`,
    explanation: "`K extends keyof T` restricts keys at compile time, and `Pick<T, K>` preserves exact property types in the returned object.",
    complexity: { time: "O(k)", space: "O(k)" },
    commonMistakes: ["Using `Record<string, any>` which destroys type safety"],
    learningOutcome: "Combine generics, keyof constraints, and Pick utility type.",
    tags: ["typescript", "generics", "utility-types"], companyTags: ["Frontend", "Product"],
    testCases: [
      { name: "Pick id & name", input: "{\"obj\":{\"id\":1,\"name\":\"Asha\",\"pw\":\"secret\"},\"keys\":[\"id\",\"name\"]}", expectedOutput: "{\"id\":1,\"name\":\"Asha\"}", isHidden: false },
    ],
  },
  {
    uid: "TS-C02", slug: "ts-generic-stack",
    title: "Implement Generic Stack<T>",
    language: "typescript", problemType: "oop", topic: "Generics", subtopic: "Generic Classes",
    difficulty: "Easy", estimatedMinutes: 10, points: 15,
    statement: "Complete the generic `Stack<T>` class with `push(item: T)`, `pop(): T | undefined`, `size(): number`. Stdin is JSON commands like `[\"push:10\",\"push:20\",\"pop\"]`; print popped items comma-separated.",
    constraints: ["Keep items array private", "Strict return type T | undefined on pop()"],
    examples: [{ input: "[\"push:10\",\"push:20\",\"pop\",\"pop\"]", output: "20,10", explanation: "LIFO order." }],
    hints: ["Store `private items: T[] = [];`."],
    starterCode: `import * as fs from 'fs';

class Stack<T> {
  private items: T[] = [];
  // TODO: push, pop, size
}

const cmds: string[] = JSON.parse(fs.readFileSync(0, 'utf8'));
const st = new Stack<string>();
const out: string[] = [];
for (const c of cmds) {
  if (c.startsWith('push:')) (st as any).push(c.slice(5));
  else if (c === 'pop') { const v = (st as any).pop(); if (v !== undefined) out.push(v); }
}
console.log(out.join(','));`,
    referenceSolution: `import * as fs from 'fs';

class Stack<T> {
  private items: T[] = [];
  push(item: T): void { this.items.push(item); }
  pop(): T | undefined { return this.items.pop(); }
  size(): number { return this.items.length; }
}

const cmds: string[] = JSON.parse(fs.readFileSync(0, 'utf8'));
const st = new Stack<string>();
const out: string[] = [];
for (const c of cmds) {
  if (c.startsWith('push:')) st.push(c.slice(5));
  else if (c === 'pop') {
    const v = st.pop();
    if (v !== undefined) out.push(v);
  }
}
console.log(out.join(','));`,
    explanation: "Generic classes parameterize element types cleanly while `T | undefined` models empty-stack pops safely.",
    complexity: { time: "O(1) push/pop", space: "O(n)" },
    commonMistakes: ["Typing pop() as T instead of T | undefined"],
    learningOutcome: "Build reusable generic data structures in TypeScript.",
    tags: ["typescript", "generics", "oop"], companyTags: ["Frontend", "Infosys"],
    testCases: [
      { name: "Push and pop", input: "[\"push:10\",\"push:20\",\"pop\",\"pop\"]", expectedOutput: "20,10", isHidden: false },
      { name: "Hidden empty pop", input: "[\"pop\",\"push:a\",\"pop\"]", expectedOutput: "a", isHidden: true },
    ],
  },
  {
    uid: "TS-C03", slug: "ts-discriminated-union-area",
    title: "Discriminated Union: Shape Area Calculator",
    language: "typescript", problemType: "coding", topic: "Type Narrowing", subtopic: "Exhaustive Switch",
    difficulty: "Easy", estimatedMinutes: 8, points: 15,
    statement: "Calculate the area (rounded to 2 decimals) of a `Shape` discriminated union (`circle`, `rect`, `square`) using an **exhaustive switch** (`never` check).",
    constraints: ["Handle all 3 union members cleanly with zero TS errors"],
    examples: [{ input: "{\"kind\":\"rect\",\"w\":4,\"h\":5}", output: "20.00", explanation: "4 * 5 = 20.00." }],
    hints: ["Switch on `shape.kind` and assign `const _exhaustive: never = shape;` in default."],
    starterCode: `import * as fs from 'fs';

type Shape =
  | { kind: 'circle'; r: number }
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'square'; side: number };

function area(shape: Shape): number {
  // TODO: exhaustive switch
  return 0;
}

const s: Shape = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(area(s).toFixed(2));`,
    referenceSolution: `import * as fs from 'fs';

type Shape =
  | { kind: 'circle'; r: number }
  | { kind: 'rect'; w: number; h: number }
  | { kind: 'square'; side: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case 'circle': return Math.PI * shape.r * shape.r;
    case 'rect': return shape.w * shape.h;
    case 'square': return shape.side * shape.side;
    default: {
      const _check: never = shape;
      return _check;
    }
  }
}

const s: Shape = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(area(s).toFixed(2));`,
    explanation: "Assigning the default branch to `never` forces TypeScript to throw a compile error if a new union variant is added later without handling it.",
    complexity: { time: "O(1)", space: "O(1)" },
    commonMistakes: ["Using optional properties on one fat interface instead of discriminated union"],
    learningOutcome: "Enforce exhaustive union handling at compile time.",
    tags: ["typescript", "unions", "narrowing"], companyTags: ["Frontend", "Product"],
    testCases: [
      { name: "Rectangle", input: "{\"kind\":\"rect\",\"w\":4,\"h\":5}", expectedOutput: "20.00", isHidden: false },
      { name: "Hidden square", input: "{\"kind\":\"square\",\"side\":3}", expectedOutput: "9.00", isHidden: true },
    ],
  },
  {
    uid: "TS-C04", slug: "ts-safe-sum-unknown",
    title: "Narrow unknown[] and Sum Finite Numbers",
    language: "typescript", problemType: "coding", topic: "Type Narrowing", subtopic: "Type Predicates",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Stdin is a JSON array mixing numbers, strings, booleans, and nulls. Write a type guard `isFiniteNumber(x: unknown): x is number` and sum only real finite numbers.",
    constraints: ["No `any`", "Exclude numeric strings like '10' and booleans"],
    examples: [{ input: "[1, \"2\", true, 4.5, null, 3]", output: "8.5", explanation: "Only 1 + 4.5 + 3 count." }],
    hints: ["Return `typeof x === 'number' && Number.isFinite(x)`."],
    starterCode: `import * as fs from 'fs';

const data: unknown[] = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO: type guard isFiniteNumber`,
    referenceSolution: `import * as fs from 'fs';

function isFiniteNumber(x: unknown): x is number {
  return typeof x === 'number' && Number.isFinite(x);
}

const data: unknown[] = JSON.parse(fs.readFileSync(0, 'utf8'));
const total = data.filter(isFiniteNumber).reduce((a, b) => a + b, 0);
console.log(total);`,
    explanation: "Passing a type predicate `x is number` into `.filter()` automatically narrows the resulting array type to `number[]`!",
    complexity: { time: "O(n)", space: "O(n)" },
    commonMistakes: ["Using `!isNaN(Number(x))` which wrongly accepts strings and booleans"],
    learningOutcome: "Author custom TypeScript type predicates cleanly.",
    tags: ["typescript", "type-guard", "unknown"], companyTags: ["Frontend"],
    testCases: [
      { name: "Mixed array", input: "[1, \"2\", true, 4.5, null, 3]", expectedOutput: "8.5", isHidden: false },
      { name: "Hidden none", input: "[\"x\", null, false]", expectedOutput: "0", isHidden: true },
    ],
  },
  {
    uid: "TS-C05", slug: "ts-type-safe-api-response",
    title: "Handle Type-Safe ApiResult<T>",
    language: "typescript", problemType: "coding", topic: "Type Narrowing", subtopic: "API Responses",
    difficulty: "Intermediate", estimatedMinutes: 10, points: 15,
    statement: "Given `type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }`, parse stdin JSON and print `DATA:<name>` on success or `ERR:<error>` on failure.",
    constraints: ["Strict narrowing via `res.ok`"],
    examples: [{ input: "{\"ok\":true,\"data\":{\"name\":\"codingLAB\"}}", output: "DATA:codingLAB", explanation: "Narrow on res.ok." }],
    hints: ["Check `if (res.ok)` so TS knows `res.data` exists."],
    starterCode: `import * as fs from 'fs';

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };
interface User { name: string }

const res: ApiResult<User> = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO`,
    referenceSolution: `import * as fs from 'fs';

type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };
interface User { name: string }

function format(res: ApiResult<User>): string {
  return res.ok ? \`DATA:\${res.data.name}\` : \`ERR:\${res.error}\`;
}

const res: ApiResult<User> = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(format(res));`,
    explanation: "Result unions eliminate null-checking guesswork by making success and failure mutually exclusive states.",
    complexity: { time: "O(1)", space: "O(1)" },
    commonMistakes: ["Modeling both `data?: T` and `error?: string` on a single object"],
    learningOutcome: "Design explicit Result<T> API response types.",
    tags: ["typescript", "api", "unions"], companyTags: ["Frontend", "Product"],
    testCases: [
      { name: "Success", input: "{\"ok\":true,\"data\":{\"name\":\"codingLAB\"}}", expectedOutput: "DATA:codingLAB", isHidden: false },
      { name: "Hidden failure", input: "{\"ok\":false,\"error\":\"Unauthorized\"}", expectedOutput: "ERR:Unauthorized", isHidden: true },
    ],
  },
  {
    uid: "TS-C06", slug: "ts-partial-user-update",
    title: "Refactor User Patch With Partial<User>",
    language: "typescript", problemType: "refactoring", topic: "Advanced Types", subtopic: "Utility Types",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Implement `updateUser(user: User, patch: Partial<User>): User` returning a new immutable object. Stdin: `{\"user\":{...},\"patch\":{...}}`.",
    constraints: ["Do not mutate input user object"],
    examples: [{ input: "{\"user\":{\"id\":1,\"name\":\"A\",\"role\":\"dev\"},\"patch\":{\"role\":\"lead\"}}", output: "{\"id\":1,\"name\":\"A\",\"role\":\"lead\"}", explanation: "Spread user then patch." }],
    hints: ["Return `{ ...user, ...patch }`."],
    starterCode: `import * as fs from 'fs';

interface User { id: number; name: string; role: string }

function updateUser(user: User, patch: Partial<User>): User {
  // TODO
  return user;
}

const { user, patch } = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(updateUser(user, patch)));`,
    referenceSolution: `import * as fs from 'fs';

interface User { id: number; name: string; role: string }

function updateUser(user: User, patch: Partial<User>): User {
  return { ...user, ...patch };
}

const { user, patch } = JSON.parse(fs.readFileSync(0, 'utf8'));
console.log(JSON.stringify(updateUser(user, patch)));`,
    explanation: "`Partial<User>` makes every property optional while preserving exact value types for patch payloads.",
    complexity: { time: "O(k)", space: "O(k)" },
    commonMistakes: ["Mutating `user` directly with Object.assign(user, patch)"],
    learningOutcome: "Derive immutable patch types via Partial<T>.",
    tags: ["typescript", "partial", "refactoring"], companyTags: ["Frontend"],
    testCases: [
      { name: "Update role", input: "{\"user\":{\"id\":1,\"name\":\"A\",\"role\":\"dev\"},\"patch\":{\"role\":\"lead\"}}", expectedOutput: "{\"id\":1,\"name\":\"A\",\"role\":\"lead\"}", isHidden: false },
    ],
  },
  {
    uid: "TS-C07", slug: "ts-readonly-config-merge",
    title: "Build Readonly Config With Record<string, string>",
    language: "typescript", problemType: "coding", topic: "Advanced Types", subtopic: "Record & Readonly",
    difficulty: "Easy", estimatedMinutes: 8, points: 10,
    statement: "Given JSON key-value overrides, merge them onto defaults `{ env: 'dev', host: 'localhost' }` and print the sorted keys as `k=v` joined by `;`.",
    constraints: ["Use `Readonly<Record<string, string>>` return type"],
    examples: [{ input: "{\"host\":\"prod.local\"}", output: "env=dev;host=prod.local", explanation: "Sorted keys joined by ';'." }],
    hints: ["Spread defaults then overrides and type result as `Readonly<Record<string, string>>`."],
    starterCode: `import * as fs from 'fs';

type EnvConfig = Readonly<Record<string, string>>;
const defaults: EnvConfig = { env: 'dev', host: 'localhost' };
const overrides: Record<string, string> = JSON.parse(fs.readFileSync(0, 'utf8'));
// TODO`,
    referenceSolution: `import * as fs from 'fs';

type EnvConfig = Readonly<Record<string, string>>;
const defaults: EnvConfig = { env: 'dev', host: 'localhost' };
const overrides: Record<string, string> = JSON.parse(fs.readFileSync(0, 'utf8'));
const merged: EnvConfig = { ...defaults, ...overrides };
console.log(Object.keys(merged).sort().map((k) => \`\${k}=\${merged[k]}\`).join(';'));`,
    explanation: "`Readonly<Record<string, string>>` documents and enforces immutability on configuration dictionaries at compile time.",
    complexity: { time: "O(k log k)", space: "O(k)" },
    commonMistakes: ["Mutating defaults object directly"],
    learningOutcome: "Combine Record and Readonly for immutable config maps.",
    tags: ["typescript", "record", "readonly"], companyTags: ["Frontend"],
    testCases: [
      { name: "Override host", input: "{\"host\":\"prod.local\"}", expectedOutput: "env=dev;host=prod.local", isHidden: false },
    ],
  },
  {
    uid: "TS-C08", slug: "ts-fix-compiler-error-optional",
    title: "Debug: Fix TypeScript Strict Null Error",
    language: "typescript", problemType: "debugging", topic: "Type Narrowing", subtopic: "Compiler Errors",
    difficulty: "Beginner", estimatedMinutes: 6, points: 10,
    statement: "The starter code triggers a real TypeScript error when `user.email` is undefined (`string | undefined`). Fix it using optional chaining and nullish coalescing so it prints uppercase email or `NONE`.",
    constraints: ["Zero `tsc` errors; use `?.` and `??`"],
    examples: [{ input: "{\"name\":\"A\"}", output: "NONE", explanation: "Missing email safely defaults to NONE." }],
    hints: ["Replace `user.email.toUpperCase()` with `user.email?.toUpperCase() ?? 'NONE'`."],
    starterCode: `import * as fs from 'fs';

interface User { name: string; email?: string }
const user: User = JSON.parse(fs.readFileSync(0, 'utf8'));
// Fix type mismatch if email is undefined (no 'as any'!)
const out: string = user.email.toUpperCase();
console.log(out);`,
    referenceSolution: `import * as fs from 'fs';

interface User { name: string; email?: string }
const user: User = JSON.parse(fs.readFileSync(0, 'utf8'));
const out: string = user.email?.toUpperCase() ?? 'NONE';
console.log(out);`,
    explanation: "Optional chaining (`?.`) short-circuits on `undefined`, and nullish coalescing (`??`) supplies `'NONE'` cleanly while keeping type `string`.",
    complexity: { time: "O(1)", space: "O(1)" },
    commonMistakes: ["Silencing compiler with `!` non-null assertion (crashes at runtime!)"],
    learningOutcome: "Resolve strict optional property errors safely.",
    tags: ["typescript", "debugging", "optional-chaining"], companyTags: ["Frontend", "Infosys"],
    testCases: [
      { name: "Missing email", input: "{\"name\":\"A\"}", expectedOutput: "NONE", isHidden: false },
      { name: "Hidden present", input: "{\"name\":\"A\",\"email\":\"hi@codinglab.dev\"}", expectedOutput: "HI@CODINGLAB.DEV", isHidden: true },
    ],
  },
];

module.exports = { CODING_PROBLEMS };
