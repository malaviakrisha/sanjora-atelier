import {test} from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {encode} from "../src/server/media/encode.ts";

test("sanitized still images, bounded dimensions, no metadata",async()=>{
  for(const format of ["webp","jpeg","png"]) {
    const bytes=await sharp({create:{width:1800,height:60,channels:3,background:"red"}})
      .withMetadata().toFormat(format).toBuffer();
    const result=await encode(new File([bytes],"test",{type:"image/"+format}));
    const meta=await sharp(result).metadata();
    assert.equal(meta.format,"webp");
    assert.equal(meta.width,1600);
    assert.equal(meta.exif,undefined);
    await assert.rejects(encode(new File([bytes],"test",{type:"image/svg+xml"})));
  }
});
test("reject disguised, corrupt and oversized uploads",async()=>{
  const huge=await sharp({create:{width:4000,height:3100,channels:3,background:"red"}}).png().toBuffer();
  for(const input of ["<svg/>","<html>",Buffer.from([137,80,78,71,13,10,26,10]),Buffer.alloc(900001),huge])
    await assert.rejects(encode(new File([input],"x.png",{type:"image/png"})));
});
