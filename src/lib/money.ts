// Display only. Amounts arrive as integer paise from the database.
export function money(paise:number){
  return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:paise%100?2:0}).format(paise/100);
}
