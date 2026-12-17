import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

const claims = n => JSON.stringify({ role: "authenticated", sub: "00000000-0000-4000-8000-00000000000" + n,
  session_id: "00000000-0000-4000-8000-00000000000" + n, aal: "aal2" });
const id = (group, n) => group + "0000000-0000-4000-8000-" + String(n).padStart(12, "0");
const BARRIER = 4242;

// Synchronized sessions: each buyer quotes, then waits on a shared advisory lock that the
// coordinator releases only once every contender is blocked on it.
async function together(main, contenders) {
  await main.query("select pg_advisory_lock($1)", [BARRIER]);
  const runs = contenders.map(async ({ db, buyer, work }) => {
    await db.query("begin; set local role authenticated");
    await db.query("select set_config('request.jwt.claims',$1,true)", [claims(buyer)]);
    try {
      const ready = await work.prepare?.(db);
      await db.query("select pg_advisory_xact_lock_shared($1)", [BARRIER]);
      const result = await work.run(db, ready);
      await db.query("commit");
      return result;
    } catch (error) {
      await db.query("rollback");
      return error.message;
    }
  });
  for (let waiting = 0, tries = 0; waiting < contenders.length; tries++) {
    if (tries > 5000) throw Error("Contenders never reached the barrier");
    await delay(2);
    ({ rows: [{ waiting }] } = await main.query(
      "select count(*)::int waiting from pg_locks where locktype='advisory' and objid=$1 and not granted", [BARRIER]));
  }
  await main.query("select pg_advisory_unlock($1)", [BARRIER]);
  return Promise.all(runs);
}

const checkout = (basket, lag = 0) => ({
  async prepare(db) {
    const { rows: [{ a }] } = await db.query("select (api.my_addresses()->0->>'id')::uuid a");
    const { rows: [{ q }] } = await db.query("select api.quote_checkout($1,$2,null) q", [JSON.stringify(basket), a]);
    assert.deepEqual(q.issues, []);
    return { a, token: q.token };
  },
  async run(db, { a, token }) {
    if (lag) await db.query("select pg_sleep($1)", [lag]);
    const { rows: [{ r }] } = await db.query("select api.reserve_checkout(gen_random_uuid(),$1,$2,null,$3) r",
      [JSON.stringify(basket), a, token]);
    return r.status;
  },
});

export async function checkoutRaces(main, connect) {
  const products = [...Array(100)].map((_, n) => id("4", n)).concat(
    [...Array(75)].map((_, n) => id("5", n)), [...Array(10)].map((_, n) => id("6", n)));
  // Generated synthetic UUIDs only, inlined because a multi-statement query takes no parameters.
  const list = "'{" + products.join(",") + "}'::uuid[]";
  await main.query(`
    update app_private.categories set published = slug='rings';
    insert into app_private.products(id,slug,name,description,material,hsn,price_paise,published)
      select p, 'race-'||p, 'Race item', 'Synthetic', 'Test', '7117', 60000, true from unnest($1::uuid[]) p;
    insert into app_private.product_images(product_id,object_path,alt,position)
      select p, 'products/'||p||'/race.webp', 'Race', 0 from unnest($1::uuid[]) p;
    insert into app_private.product_groups(product_id,category_id)
      select p, c.id from unnest($1::uuid[]) p, app_private.categories c where c.slug='rings';
    update app_private.inventory set on_hand=1 where product_id = any($1::uuid[]);
    insert into app_private.tax_policies values ('race-v1','MH','{"7117":300}',true);
    insert into app_private.service_areas values ('race-v1','{4}',true);
    insert into app_private.addresses(user_id,recipient,phone,line1,city,state_code,pin)
      select user_id,'Race Buyer','+919800000009','1 Race Road','Mumbai','MH','400001' from app_private.profiles;`
    .replaceAll("$1::uuid[]", list));
  const [one, two, owner] = [connect(), connect(), connect()];
  await Promise.all([one.connect(), two.connect(), owner.connect()]);
  // The checkout throttle is per buyer. Reset only these disposable counters between pairs.
  const reset = () => main.query("delete from app_private.rate_buckets where scope='checkout'");
  try {
    for (let n = 0; n < 100; n++) {
      await reset();
      const basket = [{ id: id("4", n), quantity: 1 }];
      const outcome = await together(main, [
        { db: one, buyer: 1, work: checkout(basket) }, { db: two, buyer: 2, work: checkout(basket) }]);
      assert.deepEqual(outcome.sort(), ["blocked", "reserved"], "last-unit race " + n);
    }
    // Overlapping baskets {X,Y} and {Y,Z}: one winner, and the loser holds nothing at all.
    for (let n = 0; n < 25; n++) {
      await reset();
      const [x, y, z] = [0, 1, 2].map(k => ({ id: id("5", n * 3 + k), quantity: 1 }));
      const outcome = await together(main, [
        { db: one, buyer: 1, work: checkout([x, y]) }, { db: two, buyer: 2, work: checkout([y, z]) }]);
      assert.deepEqual([...outcome].sort(), ["blocked", "reserved"], "basket race " + n);
      const { rows: [{ held }] } = await main.query(`select array_agg(l.product_id order by l.product_id)::text[] held
        from app_private.order_items l join app_private.reservations r using(order_id)
        where r.state='held' and l.product_id = any($1::uuid[])`, [[x.id, y.id, z.id]]);
      assert.deepEqual(held, outcome[0] === "reserved" ? [x.id, y.id] : [y.id, z.id]);
    }
    // An owner write-off and a checkout contend for the final unit. Half the buyers start
    // 50 ms late so both orders of arrival are exercised.
    const seen = new Set();
    for (let n = 0; n < 10; n++) {
      await reset();
      const item = id("6", n);
      const { rows: [{ rev }] } = await main.query(
        "select updated_at::text rev from app_private.inventory where product_id=$1", [item]);
      const outcome = await together(main, [
        { db: one, buyer: 1, work: checkout([{ id: item, quantity: 1 }], n % 2 ? 0.05 : 0) },
        { db: owner, buyer: 3, work: { async run(db) {
          await db.query("select api.adjust_stock($1,gen_random_uuid(),-1,$2,'damage')", [item, rev]);
          return "adjusted";
        } } }]);
      assert.ok(["blocked,adjusted", "reserved,Stock changed or reserved"].includes(outcome.join()), outcome.join());
      seen.add(outcome.join());
    }
    assert.equal(seen.size, 2, "both owner and buyer must win at least once");
    const { rows: [totals] } = await main.query(`select
      (select count(*)::int from app_private.reservations where state='held') holds,
      (select count(*)::int from app_private.orders o where not exists
        (select from app_private.reservations r where r.order_id=o.id)) unheld,
      (select count(*)::int from app_private.inventory where on_hand<0) negative,
      (select count(*)::int from (select l.product_id from app_private.order_items l
        join app_private.reservations r using(order_id) where r.state='held'
        group by l.product_id having sum(l.quantity) > 1) x) oversold`);
    assert.equal(totals.unheld, 0);
    assert.equal(totals.negative, 0);
    assert.equal(totals.oversold, 0);
    assert.ok(totals.holds >= 125 && totals.holds <= 135, "holds " + totals.holds);
    console.log("Checkout races passed: 100 last-unit pairs, 25 overlapping baskets and 10 owner adjustments,",
      totals.holds, "holds");
    // Reuse a real two-line hold, with separate service sessions at the same barrier.
    const {rows:[order]} = await main.query(`select id as "order", user_id as buyer, receipt, total_paise::int as amount
      from app_private.orders o where (select count(*) from app_private.order_items where order_id=o.id)=2
      and state='awaiting_payment' limit 1`);
    const pair = (operation, args) => together(main, [one,two].map((db,index) => ({
      db, buyer:1, work:{ async run(session) {
        await session.query("set local role service_role");
        const {rows:[row]}=await session.query("select api.payment_engine($1,$2)->>'state' as state",[operation,args(index)]);
        return row.state;
      } },
    })));
    assert.deepEqual((await pair("begin",()=>order)).sort(),["creating","new"]);
    const facts={gateway:"order_concurrent",receipt:order.receipt,amount:order.amount,currency:"INR",
      status:"captured",captured:true};
    await main.query("select api.payment_engine('link',$1)",[{order:order.order,facts}]);
    assert.deepEqual(await pair("capture",index=>({facts:{...facts,payment:"pay_race"+index}})),["done","done"]);
    assert.deepEqual(await pair("capture",index=>({facts:{...facts,payment:"pay_race"+index}})),["done","done"]);
    const {rows:[effects]} = await main.query(`select
      (select count(*)::int from app_private.inventory_movements where order_id=$1) movements,
      (select count(*)::int from app_private.reservations where order_id=$1 and state='consumed') consumed,
      (select count(*)::int from app_private.refunds r join app_private.payments p on r.payment_id=p.id
        where p.order_id=$1 and p.id<>o.accepted_payment_id) refunds from app_private.orders o where id=$1`,[order.order]);
    assert.deepEqual(effects,{movements:2,consumed:1,refunds:1});
    console.log("Concurrent provisioning, capture and replay passed");
    const operator = async db => {
      const jwt = {...JSON.parse(claims(3)),amr:[{method:"totp",timestamp:Math.floor(Date.now()/1000)}]};
      await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(jwt)]);
    };
    const change = async (db,op,fields={}) => (await db.query(
      "select api.orders_action($1,$2,$3)->>'status' as result",[op,order.order,fields])).rows[0].result;
    await owner.query("begin; set local role authenticated");
    await operator(owner);
    assert.equal(await change(owner,"processing"),"saved");
    await owner.query("commit");
    const outcome = await together(main, [
      {db:one,buyer:Number(order.buyer.slice(-1)),work:{run:db=>change(db,"cancel")}},
      {db:owner,buyer:3,work:{prepare:operator,run:db=>change(db,"packed")}},
    ]);
    assert.ok(["saved,blocked","cutoff,saved"].includes(outcome.join()),outcome.join());
    const {rows:[final]}=await main.query(`select state,
      (select state from app_private.shipments where order_id=$1) parcel,
      (select count(*)::int from app_private.inventory_movements where order_id=$1 and kind='restock') restored,
      (select count(*)::int from app_private.email_outbox where order_id=$1 and template='shipping') tracking
      from app_private.orders where id=$1`,[order.order]);
    assert.deepEqual(final,outcome[0]==="saved" ? {state:"cancelled",parcel:"cancelled",restored:2,tracking:0}
      : {state:"confirmed",parcel:"packed",restored:0,tracking:0});
    console.log("Concurrent cancellation and Ready to Ship cutoff passed");
    const mailClaims = await together(main, [one,two].map(db=>({
      db,buyer:1,work:{async run(session) {
        await session.query("set local role service_role");
        return (await session.query("select api.mail_worker('claim') as job")).rows[0].job;
      }},
    })));
    assert.ok(mailClaims.every(job=>job.id && job.token));
    assert.notEqual(mailClaims[0].id,mailClaims[1].id);
    assert.notEqual(mailClaims[0].token,mailClaims[1].token);
    console.log("Concurrent mail claims selected distinct messages");
  } finally {
    await Promise.all([one.end(), two.end(), owner.end()]);
  }
}
