export function Notice({value}:{value?:string}){
  if(typeof value!=="string" || !/^(saved|[a-z]+-[0-9a-f-]{36})$/.test(value)) return null;
  const messages:Record<string,string>={
    adjust:"Check the stock history before retrying. The balance may have changed or units may be reserved.",
    save:"Check the slug, price and groups. Under ₹999 requires a price below 99900 paise.",
    stage:"Check the file type, dimensions, size and description.",
    publish:"Review the image, approvals and visible main category. Publication is local only.",
  };
  return <p role="status" className="break-words rounded bg-white p-4 font-sans text-sm">{value==="saved"?"Changes saved.":
    <>Could not confirm the change. {Object.hasOwn(messages,value.split("-")[0])?messages[value.split("-")[0]]:"Refresh and check the current record."} Reference {value.slice(-36)}</>}</p>;
}
