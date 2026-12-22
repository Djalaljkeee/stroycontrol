/** ИНН: 10 цифр у организации, 12 у предпринимателя; последние — контрольные. */
export function isInn(inn: string): boolean {
  if (!/^(\d{10}|\d{12})$/.test(inn)) return false;
  const weights = [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8];
  const check = (length: number) =>
    ([...inn.slice(0, length)].reduce((acc, d, i) => acc + Number(d) * weights[weights.length - length + i], 0) % 11) % 10 ===
    Number(inn[length]);
  return inn.length === 10 ? check(9) : check(10) && check(11);
}
