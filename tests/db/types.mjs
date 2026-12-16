export async function generateTypes(query) {
  const { rows } = await query(`
    select table_name, column_name, data_type, is_nullable
    from information_schema.columns where table_schema = 'app_private'
    order by table_name, ordinal_position`);
  const types = { uuid:"string", text:"string", character:"string", integer:"number",
    bigint:"string", boolean:"boolean", "timestamp with time zone":"Date", jsonb:"unknown", ARRAY:"string[]" };
  const lines = ["// Generated from PostgreSQL by tests/db/run.mjs. Private rows only.",
    "// int8 is decimal text at the driver boundary. Validate JSON before use.",
    "export interface PrivateRows {"];
  for (const [name, fields] of Object.entries(Object.groupBy(rows, row => row.table_name))) {
    lines.push("  " + name + ": {");
    for (const { column_name, data_type, is_nullable } of fields) {
      if (!types[data_type]) throw new Error(data_type);
      lines.push("    " + column_name + ": " + types[data_type] + (is_nullable === "YES" ? " | null" : "") + ";");
    }
    lines.push("  };");
  }
  return lines.concat("}", "").join("\n");
}
