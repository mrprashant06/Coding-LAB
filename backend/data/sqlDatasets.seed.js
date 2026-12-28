const SQL_DATASETS = [
  {
    datasetId: "company_hr",
    name: "Company HR & Sales",
    description: "Multi-table enterprise dataset with departments (including an empty Legal department), self-referencing manager_id (CEO has NULL), projects, and sales transactions.",
    tables: [
      {
        name: "departments",
        description: "Company departments including Legal (0 employees) to test LEFT JOIN edge cases.",
        columns: [
          { name: "dept_id", type: "INT PK", note: "Unique department ID" },
          { name: "dept_name", type: "TEXT", note: "Department name" },
          { name: "budget", type: "INT", note: "Annual budget ($)" },
        ],
      },
      {
        name: "employees",
        description: "Staff records with nullable manager_id for the CEO.",
        columns: [
          { name: "emp_id", type: "INT PK", note: "Employee ID" },
          { name: "emp_name", type: "TEXT", note: "Full name" },
          { name: "dept_id", type: "INT FK", note: "→ departments.dept_id" },
          { name: "manager_id", type: "INT FK NULL", note: "→ employees.emp_id" },
          { name: "salary", type: "INT", note: "Annual salary" },
          { name: "hire_year", type: "INT", note: "Year joined" },
        ],
      },
      {
        name: "sales",
        description: "Individual deal closures linked to employees.",
        columns: [
          { name: "sale_id", type: "INT PK", note: "Sale ID" },
          { name: "emp_id", type: "INT FK", note: "→ employees.emp_id" },
          { name: "region", type: "TEXT", note: "North | South | East | West" },
          { name: "amount", type: "INT", note: "Deal value ($)" },
          { name: "sale_month", type: "TEXT", note: "YYYY-MM" },
        ],
      },
    ],
    schemaSql: `
CREATE TABLE departments (dept_id INTEGER PRIMARY KEY, dept_name TEXT NOT NULL, budget INTEGER NOT NULL);
CREATE TABLE employees (emp_id INTEGER PRIMARY KEY, emp_name TEXT NOT NULL, dept_id INTEGER, manager_id INTEGER, salary INTEGER NOT NULL, hire_year INTEGER NOT NULL);
CREATE TABLE sales (sale_id INTEGER PRIMARY KEY, emp_id INTEGER NOT NULL, region TEXT NOT NULL, amount INTEGER NOT NULL, sale_month TEXT NOT NULL);
    `,
    seedSql: `
INSERT INTO departments VALUES (1,'Engineering',500000),(2,'Sales',320000),(3,'HR',150000),(4,'Legal',120000);
INSERT INTO employees VALUES
  (1,'Aarav',1,NULL,140000,2019),
  (2,'Diya',1,1,115000,2020),
  (3,'Rohan',1,1,115000,2021),
  (4,'Meera',2,1,105000,2020),
  (5,'Kabir',2,4,82000,2022),
  (6,'Ananya',2,4,76000,2023),
  (7,'Vikram',3,1,90000,2021);
INSERT INTO sales VALUES
  (101,4,'North',4200,'2026-01'),
  (102,4,'North',5800,'2026-02'),
  (103,5,'South',3100,'2026-01'),
  (104,5,'East',4900,'2026-02'),
  (105,6,'West',2600,'2026-02'),
  (106,4,'East',6000,'2026-03'),
  (107,5,'South',5300,'2026-03'),
  (108,6,'West',3400,'2026-03');
    `,
  },
  {
    datasetId: "ecommerce_orders",
    name: "E-Commerce Orders",
    description: "Normalized online store with customers (some with zero orders), products, orders, and order_items.",
    tables: [
      {
        name: "customers",
        description: "Registered customers (includes inactive user with 0 orders).",
        columns: [
          { name: "customer_id", type: "INT PK", note: "Customer ID" },
          { name: "name", type: "TEXT", note: "Customer name" },
          { name: "city", type: "TEXT", note: "City" },
        ],
      },
      {
        name: "products",
        description: "Product catalog with categories and unit prices.",
        columns: [
          { name: "product_id", type: "INT PK", note: "Product ID" },
          { name: "product_name", type: "TEXT", note: "Name" },
          { name: "category", type: "TEXT", note: "Category" },
          { name: "price", type: "INT", note: "Unit price" },
        ],
      },
      {
        name: "orders",
        description: "Order headers with status and date.",
        columns: [
          { name: "order_id", type: "INT PK", note: "Order ID" },
          { name: "customer_id", type: "INT FK", note: "→ customers.customer_id" },
          { name: "status", type: "TEXT", note: "PAID | CANCELLED" },
          { name: "order_date", type: "TEXT", note: "YYYY-MM-DD" },
        ],
      },
      {
        name: "order_items",
        description: "Line items inside each order.",
        columns: [
          { name: "item_id", type: "INT PK", note: "Line item ID" },
          { name: "order_id", type: "INT FK", note: "→ orders.order_id" },
          { name: "product_id", type: "INT FK", note: "→ products.product_id" },
          { name: "qty", type: "INT", note: "Quantity" },
        ],
      },
    ],
    schemaSql: `
CREATE TABLE customers (customer_id INTEGER PRIMARY KEY, name TEXT NOT NULL, city TEXT NOT NULL);
CREATE TABLE products (product_id INTEGER PRIMARY KEY, product_name TEXT NOT NULL, category TEXT NOT NULL, price INTEGER NOT NULL);
CREATE TABLE orders (order_id INTEGER PRIMARY KEY, customer_id INTEGER NOT NULL, status TEXT NOT NULL, order_date TEXT NOT NULL);
CREATE TABLE order_items (item_id INTEGER PRIMARY KEY, order_id INTEGER NOT NULL, product_id INTEGER NOT NULL, qty INTEGER NOT NULL);
    `,
    seedSql: `
INSERT INTO customers VALUES (1,'Neha','Bengaluru'),(2,'Arjun','Pune'),(3,'Sara','Delhi'),(4,'Dev','Hyderabad');
INSERT INTO products VALUES (10,'Keyboard','Hardware',80),(11,'Monitor','Hardware',320),(12,'USB Hub','Accessories',40),(13,'Laptop Stand','Accessories',60);
INSERT INTO orders VALUES
  (1001,1,'PAID','2026-01-10'),
  (1002,1,'PAID','2026-02-14'),
  (1003,2,'PAID','2026-01-20'),
  (1004,2,'CANCELLED','2026-02-05'),
  (1005,3,'PAID','2026-03-01');
INSERT INTO order_items VALUES
  (1,1001,10,2),(2,1001,12,1),
  (3,1002,11,1),
  (4,1003,13,3),(5,1003,10,1),
  (6,1004,11,2),
  (7,1005,12,4);
    `,
  },
  {
    datasetId: "streaming_analytics",
    name: "Developer Learning Analytics",
    description: "User watch-history events useful for window functions, retention, and ranking queries.",
    tables: [
      {
        name: "users",
        description: "Learner accounts with plan tier.",
        columns: [
          { name: "user_id", type: "INT PK", note: "User ID" },
          { name: "username", type: "TEXT", note: "Handle" },
          { name: "plan", type: "TEXT", note: "FREE | PRO" },
        ],
      },
      {
        name: "lessons",
        description: "Course lessons by track.",
        columns: [
          { name: "lesson_id", type: "INT PK", note: "Lesson ID" },
          { name: "track", type: "TEXT", note: "Java | SQL | JS | TS" },
          { name: "duration_min", type: "INT", note: "Minutes" },
        ],
      },
      {
        name: "completions",
        description: "Completed lesson logs with score.",
        columns: [
          { name: "comp_id", type: "INT PK", note: "Log ID" },
          { name: "user_id", type: "INT FK", note: "→ users.user_id" },
          { name: "lesson_id", type: "INT FK", note: "→ lessons.lesson_id" },
          { name: "score", type: "INT", note: "0..100" },
          { name: "completed_on", type: "TEXT", note: "YYYY-MM-DD" },
        ],
      },
    ],
    schemaSql: `
CREATE TABLE users (user_id INTEGER PRIMARY KEY, username TEXT NOT NULL, plan TEXT NOT NULL);
CREATE TABLE lessons (lesson_id INTEGER PRIMARY KEY, track TEXT NOT NULL, duration_min INTEGER NOT NULL);
CREATE TABLE completions (comp_id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, lesson_id INTEGER NOT NULL, score INTEGER NOT NULL, completed_on TEXT NOT NULL);
    `,
    seedSql: `
INSERT INTO users VALUES (1,'isha','PRO'),(2,'kiran','FREE'),(3,'om','PRO'),(4,'tara','FREE');
INSERT INTO lessons VALUES (1,'Java',25),(2,'Java',40),(3,'SQL',30),(4,'SQL',35),(5,'JS',20),(6,'TS',30);
INSERT INTO completions VALUES
  (1,1,1,92,'2026-03-01'),(2,1,2,88,'2026-03-02'),(3,1,3,95,'2026-03-03'),
  (4,2,1,70,'2026-03-01'),(5,2,5,80,'2026-03-04'),
  (6,3,3,85,'2026-03-02'),(7,3,4,90,'2026-03-05'),(8,3,6,94,'2026-03-06');
    `,
  },
];

module.exports = { SQL_DATASETS };
