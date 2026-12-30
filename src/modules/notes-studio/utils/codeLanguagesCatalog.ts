export interface CodeLanguageSpec {
  id: string;
  label: string;
  category:
    | 'Web & Frontend'
    | 'Systèmes & Backend'
    | 'Python, Data & IA'
    | 'Bases de données & API'
    | 'Shell, DevOps & Config'
    | 'Mobile, Jeu & Science';
  snippet: string;
}

export const CODE_LANGUAGES_CATALOG: CodeLanguageSpec[] = [
  // Web & Frontend
  { id: 'typescript', label: 'TypeScript', category: 'Web & Frontend', snippet: 'export function solve(n: number): number {\n  return n * 2;\n}' },
  { id: 'javascript', label: 'JavaScript', category: 'Web & Frontend', snippet: 'export function solve(n) {\n  return n * 2;\n}' },
  { id: 'tsx', label: 'React TSX', category: 'Web & Frontend', snippet: 'export const Card = ({ title }: { title: string }) => <div>{title}</div>;' },
  { id: 'jsx', label: 'React JSX', category: 'Web & Frontend', snippet: 'export const Card = ({ title }) => <div>{title}</div>;' },
  { id: 'html', label: 'HTML5', category: 'Web & Frontend', snippet: '<section class="card">\n  <h1>Titre</h1>\n</section>' },
  { id: 'css', label: 'CSS3', category: 'Web & Frontend', snippet: '.card {\n  display: flex;\n  gap: 12px;\n}' },
  { id: 'scss', label: 'SCSS / Sass', category: 'Web & Frontend', snippet: '$accent: #ef4444;\n.btn {\n  color: $accent;\n}' },
  { id: 'json', label: 'JSON', category: 'Web & Frontend', snippet: '{\n  "name": "cryptinel",\n  "version": "1.3.0"\n}' },
  { id: 'vue', label: 'Vue SFC', category: 'Web & Frontend', snippet: '<template>\n  <div>{{ msg }}</div>\n</template>' },
  { id: 'svelte', label: 'Svelte', category: 'Web & Frontend', snippet: '<script>\n  let count = 0;\n</script>\n<button>{count}</button>' },

  // Systèmes & Backend
  { id: 'rust', label: 'Rust', category: 'Systèmes & Backend', snippet: 'pub fn main() {\n    println!("Bonjour Cryptinel !");\n}' },
  { id: 'c', label: 'C', category: 'Systèmes & Backend', snippet: '#include <stdio.h>\nint main(void) {\n    return 0;\n}' },
  { id: 'cpp', label: 'C++', category: 'Systèmes & Backend', snippet: '#include <iostream>\nint main() {\n    return 0;\n}' },
  { id: 'csharp', label: 'C#', category: 'Systèmes & Backend', snippet: 'public class Program {\n    public static void Main() {}\n}' },
  { id: 'java', label: 'Java', category: 'Systèmes & Backend', snippet: 'public class Main {\n    public static void main(String[] args) {}\n}' },
  { id: 'go', label: 'Go', category: 'Systèmes & Backend', snippet: 'package main\nfunc main() {\n    println("ok")\n}' },
  { id: 'zig', label: 'Zig', category: 'Systèmes & Backend', snippet: 'const std = @import("std");\npub fn main() void {}' },
  { id: 'php', label: 'PHP', category: 'Systèmes & Backend', snippet: '<?php\nfunction hello(string $name): string {\n    return "Bonjour $name";\n}' },
  { id: 'ruby', label: 'Ruby', category: 'Systèmes & Backend', snippet: 'def greet(name)\n  "Bonjour #{name}"\nend' },
  { id: 'elixir', label: 'Elixir', category: 'Systèmes & Backend', snippet: 'defmodule App do\n  def run(x), do: x * 2\nend' },
  { id: 'scala', label: 'Scala', category: 'Systèmes & Backend', snippet: 'object Main extends App {\n  println("ok")\n}' },
  { id: 'haskell', label: 'Haskell', category: 'Systèmes & Backend', snippet: 'double :: Int -> Int\ndouble x = x * 2' },
  { id: 'ocaml', label: 'OCaml', category: 'Systèmes & Backend', snippet: 'let rec fact n = if n <= 1 then 1 else n * fact (n - 1)' },
  { id: 'lua', label: 'Lua', category: 'Systèmes & Backend', snippet: 'local function add(a, b)\n  return a + b\nend' },
  { id: 'perl', label: 'Perl', category: 'Systèmes & Backend', snippet: 'my $name = "Cryptinel";\nprint "Bonjour $name\\n";' },
  { id: 'assembly', label: 'Assembly (x86/ARM)', category: 'Systèmes & Backend', snippet: '; x86-64\nmov rax, 1\nret' },

  // Python, Data & IA
  { id: 'python', label: 'Python', category: 'Python, Data & IA', snippet: 'def solve(items: list[int]) -> int:\n    return sum(items)' },
  { id: 'r', label: 'R (Statistiques)', category: 'Python, Data & IA', snippet: 'summary(lm(y ~ x, data = df))' },
  { id: 'julia', label: 'Julia', category: 'Python, Data & IA', snippet: 'function f(x)\n    return x^2 + 1\nend' },
  { id: 'matlab', label: 'MATLAB / Octave', category: 'Python, Data & IA', snippet: 'A = [1 2; 3 4];\ndisp(det(A));' },

  // Bases de données & API
  { id: 'oracle', label: 'Oracle SQL', category: 'Bases de données & API', snippet: 'SELECT employee_id, first_name, NVL(salary, 0)\nFROM hr.employees\nWHERE ROWNUM <= 20\nORDER BY employee_id;' },
  { id: 'plsql', label: 'Oracle PL/SQL', category: 'Bases de données & API', snippet: 'DECLARE\n  v_total NUMBER := 0;\nBEGIN\n  SELECT COUNT(*) INTO v_total FROM dual;\n  DBMS_OUTPUT.PUT_LINE(\'Total = \' || v_total);\nEXCEPTION\n  WHEN OTHERS THEN\n    ROLLBACK;\n    RAISE;\nEND;\n/' },
  { id: 'sqlplus', label: 'Oracle SQL*Plus', category: 'Bases de données & API', snippet: 'SET SERVEROUTPUT ON SIZE UNLIMITED\nSET LINESIZE 200 PAGESIZE 50\nSPOOL execution_oracle.log\nPROMPT --- Demarrage script Oracle ---\nSELECT SYSDATE FROM dual;\nSHOW ERRORS;\nSPOOL OFF\nEXIT;' },
  { id: 'sql', label: 'SQL Standard', category: 'Bases de données & API', snippet: 'SELECT id, nom, total\nFROM commandes\nWHERE statut = \'valide\';' },
  { id: 'postgres', label: 'PostgreSQL', category: 'Bases de données & API', snippet: 'SELECT date_trunc(\'day\', created_at), COUNT(*)\nFROM events\nGROUP BY 1;' },
  { id: 'mysql', label: 'MySQL / MariaDB', category: 'Bases de données & API', snippet: 'SELECT * FROM users WHERE active = 1 LIMIT 50;' },
  { id: 'tsql', label: 'SQL Server (T-SQL)', category: 'Bases de données & API', snippet: 'SELECT TOP 20 id, name FROM dbo.Users WHERE IsActive = 1;' },
  { id: 'sqlite', label: 'SQLite', category: 'Bases de données & API', snippet: 'CREATE TABLE notes (id TEXT PRIMARY KEY, title TEXT);' },
  { id: 'db2', label: 'IBM DB2 SQL', category: 'Bases de données & API', snippet: 'SELECT CURRENT TIMESTAMP FROM SYSIBM.SYSDUMMY1;' },
  { id: 'snowflake', label: 'Snowflake SQL', category: 'Bases de données & API', snippet: 'SELECT FLATTEN(input => parse_json(payload)) FROM raw_events;' },
  { id: 'bigquery', label: 'BigQuery SQL', category: 'Bases de données & API', snippet: 'SELECT DATE(ts) AS jour, COUNT(*) FROM `projet.dataset.logs` GROUP BY 1;' },
  { id: 'hive', label: 'Hive / Spark SQL', category: 'Bases de données & API', snippet: 'SELECT user_id, COUNT(*) FROM events PARTITIONED BY (dt) GROUP BY user_id;' },
  { id: 'graphql', label: 'GraphQL', category: 'Bases de données & API', snippet: 'query GetNote($id: ID!) {\n  note(id: $id) { id title }\n}' },
  { id: 'protobuf', label: 'Protocol Buffers', category: 'Bases de données & API', snippet: 'message Note {\n  string id = 1;\n  string title = 2;\n}' },
  { id: 'cypher', label: 'Cypher (Neo4j)', category: 'Bases de données & API', snippet: 'MATCH (a:Note)-[:LINK]->(b:Note) RETURN a, b LIMIT 25;' },
  { id: 'prisma', label: 'Prisma Schema', category: 'Bases de données & API', snippet: 'model Note {\n  id String @id @default(uuid())\n  title String\n}' },

  // Shell, DevOps & Config
  { id: 'bash', label: 'Bash / Shell', category: 'Shell, DevOps & Config', snippet: '#!/usr/bin/env bash\nset -euo pipefail\necho "OK"' },
  { id: 'powershell', label: 'PowerShell', category: 'Shell, DevOps & Config', snippet: '$files = Get-ChildItem -Recurse\n$files.Count' },
  { id: 'cmd', label: 'Batch (.bat/.cmd)', category: 'Shell, DevOps & Config', snippet: '@echo off\necho Execution terminee' },
  { id: 'dockerfile', label: 'Dockerfile', category: 'Shell, DevOps & Config', snippet: 'FROM node:22-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci' },
  { id: 'yaml', label: 'YAML', category: 'Shell, DevOps & Config', snippet: 'service:\n  name: cryptinel\n  port: 8080' },
  { id: 'toml', label: 'TOML', category: 'Shell, DevOps & Config', snippet: '[package]\nname = "cryptinel"\nversion = "1.3.0"' },
  { id: 'ini', label: 'INI / .env', category: 'Shell, DevOps & Config', snippet: '[database]\nhost=localhost\nport=5432' },
  { id: 'terraform', label: 'Terraform (HCL)', category: 'Shell, DevOps & Config', snippet: 'resource "aws_s3_bucket" "data" {\n  bucket = "cryptinel-notes"\n}' },
  { id: 'nginx', label: 'Nginx Config', category: 'Shell, DevOps & Config', snippet: 'server {\n  listen 80;\n  location / { proxy_pass http://127.0.0.1:3000; }\n}' },
  { id: 'makefile', label: 'Makefile', category: 'Shell, DevOps & Config', snippet: 'build:\n\tcargo build --release' },
  { id: 'cmake', label: 'CMake', category: 'Shell, DevOps & Config', snippet: 'cmake_minimum_required(VERSION 3.20)\nproject(App)' },
  { id: 'xml', label: 'XML / SVG', category: 'Shell, DevOps & Config', snippet: '<config enabled="true">\n  <item>Valeur</item>\n</config>' },
  { id: 'diff', label: 'Git Diff / Patch', category: 'Shell, DevOps & Config', snippet: '- ancien_code()\n+ nouveau_code()' },
  { id: 'regex', label: 'Regex', category: 'Shell, DevOps & Config', snippet: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-z]{2,}$' },

  // Mobile, Jeu & Science
  { id: 'kotlin', label: 'Kotlin (Android)', category: 'Mobile, Jeu & Science', snippet: 'fun main() {\n    println("Bonjour Kotlin")\n}' },
  { id: 'swift', label: 'Swift (iOS/macOS)', category: 'Mobile, Jeu & Science', snippet: 'struct Note {\n    let title: String\n}' },
  { id: 'dart', label: 'Dart / Flutter', category: 'Mobile, Jeu & Science', snippet: 'void main() => print("Flutter");' },
  { id: 'solidity', label: 'Solidity (Web3)', category: 'Mobile, Jeu & Science', snippet: 'pragma solidity ^0.8.20;\ncontract Vault {}' },
  { id: 'latex', label: 'LaTeX', category: 'Mobile, Jeu & Science', snippet: '\\begin{equation}\n  E = mc^2\n\\end{equation}' },
  { id: 'markdown', label: 'Markdown', category: 'Mobile, Jeu & Science', snippet: '# Sous-document\n- Élément 1' },
  { id: 'vhdl', label: 'VHDL / Verilog', category: 'Mobile, Jeu & Science', snippet: 'entity Gate is port (a, b: in bit); end Gate;' },
];
