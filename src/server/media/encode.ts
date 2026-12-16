import sharp from "sharp";

export async function encode(file: File) {
  if (!file.size || file.size > 900_000) throw Error("size");
  const input = Buffer.from(await file.arrayBuffer());
  const format = input.subarray(0,3).equals(Buffer.from([255,216,255])) ? "jpeg" :
    input.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? "png" :
    input.toString("latin1",0,4)==="RIFF" && input.toString("latin1",8,12)==="WEBP" ? "webp" : null;
  if (!format || file.type !== "image/"+format) throw Error("type");
  const image = sharp(input,{limitInputPixels:12_000_000,failOn:"warning"});
  const meta = await image.metadata();
  if (meta.format!==format || (meta.pages ?? 1)>1 || meta.width>6000 || meta.height>6000)
    throw Error("dimensions");
  const bytes = await image.rotate().resize(1600,1600,{fit:"inside",withoutEnlargement:true})
    .webp({quality:82}).toBuffer();
  if (bytes.length>1048576) throw Error("output");
  return bytes;
}
