import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync, unlinkSync } from "node:fs";
import { resolve, join } from "node:path";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { generateTypes } from "./types.mjs";
import { race } from "./concurrency.mjs";
import { checkApi } from "./api.mjs";
import { checkoutRaces } from "./checkout.mjs";

const requireTool = createRequire(resolve(".tools/db/package.json"));
const { Client } = requireTool("pg");
const bin = process.env.PG_TEST_BIN || resolve(".tools/db/node_modules/@embedded-postgres/windows-x64/native/bin");
const sql = path => readFileSync(path, "utf8");
const migrations = readdirSync("supabase/migrations").filter(n => n.endsWith(".sql")).sort();
assert.match(sql("supabase/config.toml"), /^schemas = \["api"\]\r?$/m);
const run = (tool, args) => execFileSync(join(bin, tool), args, {
  // A Windows server can inherit pipes from pg_ctl and prevent its caller returning.
  stdio: tool === "pg_ctl" ? "ignore" : "pipe", windowsHide: true, encoding: "utf8",
  env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toUpperCase().startsWith("PG"))),
});

async function freePort() {
  const socket = createServer();
  await new Promise(resolve => socket.listen(0, "127.0.0.1", resolve));
  const { port } = socket.address();
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function replay(upgrade) {
  // New cluster per run. Never read a project URL, connect remotely or reset a database.
  const data = mkdtempSync(resolve(".tools/db/cluster-"));
  const password = randomBytes(32).toString("hex");
  const host = "127.0.0.1";
  const port = await freePort();
  const pw = data + ".pw";
  writeFileSync(pw, password + "\n", { flag: "wx", mode: 0o600 });
  try {
    run("initdb", ["-D", data, "-U", "postgres", "-A", "scram-sha-256", "--pwfile=" + pw, "--locale=C", "-E", "UTF8"]);
  } finally {
    unlinkSync(pw);
  }
  const ctl = args => run("pg_ctl", ["-D", data, "-w", ...args]);
  ctl(["-l", join(data,"server.log"), "-o", "-h 127.0.0.1 -p " + port, "start"]);
  const client = new Client({ user:"postgres", database:"postgres", password, host, port, ssl:false });
  const query = async source => {
    try { return await client.query(source); }
    catch (e) {
      console.error(e.code, e.message, e.where, e.position && source.slice(+e.position-1,+e.position+70));
      throw e;
    }
  };
  try {
    await client.connect();
    if (process.argv.includes("--auth")) {
      const {localAuth} = await import("../auth/local.mjs");
      return await localAuth({ client, port, bin, freePort, migrations });
    }
    await query(sql("tests/db/platform.sql"));
    await query(sql("tests/db/storage.sql"));
    for (const [i, name] of migrations.entries()) {
      await query("begin;\n" + sql("supabase/migrations/" + name) + "\ncommit;");
      if (upgrade && i === 0) await query(sql("tests/db/fixture.sql"));
      if (i === 1) await query(sql("tests/db/permissions.sql"));
    }
    if (!upgrade) await query(sql("tests/db/fixture.sql"));
    const types = await generateTypes(query);
    const catalog = (await query(sql("tests/db/catalog.sql"))).rows;
    await query(sql("tests/db/auth.sql"));
    await query(sql("tests/db/integrity.sql"));
    await query(sql("tests/db/catalogue.sql"));
    await query(sql("tests/db/storefront.sql"));
    await query(sql("tests/db/checkout.sql"));
    const checkoutFixture = sql("tests/db/checkout.sql").split("reset role;")[0];
    await query(checkoutFixture + "reset role;\n" + sql("tests/db/payments.sql"));
    await query(checkoutFixture + "reset role;\n" + sql("tests/db/orders.sql"));
    await query(checkoutFixture + "reset role;\n" + sql("tests/db/mail.sql"));
    console.log("Mail leases, safe replay, review, legal holds and purge passed");
    const connect = () => new Client({user:"postgres",database:"postgres",password,host,port,ssl:false});
    await race(client,connect());
    await checkoutRaces(client,connect);
    await checkApi(query, port, await freePort(), bin);
    console.log(upgrade ? "Populated upgrade passed" : "Clean replay passed", catalog.length, "catalog entries");
    return { types, catalog };
  } finally {
    await client.end();
    ctl(["stop", "-m", "fast"]);
  }
}

const clean = await replay(false);
if (process.argv.includes("--auth")) process.exit(0);
assert.deepEqual(await replay(true), clean);
const output = "src/types/database/index.ts";
if (process.argv.includes("--generate")) {
  mkdirSync("src/types/database", { recursive: true });
  writeFileSync(output, clean.types);
}
else assert.equal(sql(output).replaceAll("\r\n", "\n"), clean.types);
console.log("Catalog, privileges and types agree.");
