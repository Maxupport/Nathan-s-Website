const syntax=/^[-a-zA-Z0-9.!#$%&'*+/=?^_`{|}~]+@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;
const providerTypos={
  'gmail.comcom':'gmail.com', 'gmail.com.com':'gmail.com', 'gmail.comm':'gmail.com',
  'gmail.cmo':'gmail.com', 'gmail.con':'gmail.com', 'googlemail.comcom':'googlemail.com',
  'outlook.comcom':'outlook.com', 'hotmail.comcom':'hotmail.com',
  'icloud.comcom':'icloud.com', 'yahoo.comcom':'yahoo.com',
};

// Suggest a correction; never silently change a private report's recipient.
export function recipientEmailError(value) {
  const email=typeof value==='string'?value.trim().toLowerCase():'';
  if(!email||email.length>254||!syntax.test(email))return '請填寫完整且正確的 Email。';
  const domain=email.slice(email.lastIndexOf('@')+1);
  if(Object.hasOwn(providerTypos,domain))return `Email 網域「${domain}」可能拼錯了，請確認是否為「${providerTypos[domain]}」，再重新送出。`;
  return '';
}
