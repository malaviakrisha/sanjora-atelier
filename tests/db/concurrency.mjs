import assert from "node:assert/strict";

export async function race(client,second) {
  await client.query(`update auth.users set email_confirmed_at=now();
    insert into auth.sessions(id,user_id,aal,factor_id) select id,id,'aal2',id from auth.users;
    insert into auth.mfa_factors select id,id,'totp','verified' from auth.users;`);
  const {rows:[{rev,id}]}=await client.query("select updated_at::text rev,product_id id from app_private.inventory");
  await second.connect();
  try {
    const commands=[client,second].map(async db=>{
      await db.query(`begin; set local role authenticated;
        set local request.jwt.claims='{"role":"authenticated","sub":"00000000-0000-4000-8000-000000000003","session_id":"00000000-0000-4000-8000-000000000003","aal":"aal2"}'`);
      try {
        await db.query("select api.adjust_stock($1,gen_random_uuid(),2,$2,'received')",[id,rev]);
        await db.query("commit");
        return "saved";
      } catch(e) {
        await db.query("rollback");
        return e.message;
      }
    });
    assert.deepEqual((await Promise.all(commands)).sort(),["Stock changed or reserved","saved"]);
    const {rows}=await client.query("select on_hand,(select sum(delta)::int from app_private.inventory_movements) total from app_private.inventory");
    assert.deepEqual(rows,[{on_hand:2,total:2}]);
  } finally { await second.end(); }
}
